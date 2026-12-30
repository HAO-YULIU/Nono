import { useEffect, useState } from 'react';
import { LOVERS } from './heroes.jsx';
import { follows } from './pet.js';
import {
  addDoc, arrayRemove, arrayUnion, collection, deleteDoc, deleteField, doc, getDoc, getDocs,
  limit, onSnapshot, orderBy, query, runTransaction, setDoc, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { db } from './firebase.js';
import { COUPLE_OPEN, WORLD_OPEN } from './features.js';
import { summarize } from './pay.js';
import { balances, removeEater, settle } from './logic.js';

const at = (...path) => doc(db, path.join('/'));
const list = (...path) => collection(db, path.join('/'));
const withId = (snap) => ({ id: snap.id, ...snap.data() });
// 網路不穩時，資料庫會先回「這台裝置沒有存過」，那不等於真的沒有；等伺服器確認空的才算。
const LIVE = { includeMetadataChanges: true };
const unsure = (snap) => snap.metadata.fromCache && (snap.docs ? snap.empty : !snap.exists());

/** 讀自己的資料不該出錯；出錯就過一下再試，三次都不行才放棄，免得把「讀不到」當成「沒有」。 */
function listen(start, giveUp) {
  let stop = () => {};
  let timer;
  let left = 3;
  const go = () => {
    stop = start((error) => {
      console.warn('讀取失敗', error.code);
      if (left-- > 0) timer = setTimeout(go, 1000);
      else giveUp();
    }, () => { left = 3; });
  };
  go();
  return () => { clearTimeout(timer); stop(); };
}
export const newId = () => doc(collection(db, 'tables')).id;

/** undefined = 載入中，null = 不存在或沒有權限 */
export function useDocument(path) {
  const [state, setState] = useState({});
  useEffect(() => (path ? onSnapshot(
    doc(db, path), LIVE,
    (snap) => { if (!unsure(snap)) setState({ path, value: snap.exists() ? withId(snap) : null }); },
    () => setState({ path, value: null }),
  ) : undefined), [path]);
  return path && state.path === path ? state.value : undefined;
}

/** 依建立時間由舊到新；undefined = 載入中，null = 讀取失敗 */
export function useList(path) {
  const [state, setState] = useState({});
  useEffect(() => onSnapshot(
    collection(db, path), LIVE,
    (snap) => { if (!unsure(snap)) setState({ path, value: snap.docs.map(withId).sort((a, b) => a.createdAt - b.createdAt) }); },
    () => setState({ path, value: null }),
  ), [path]);
  return state.path === path ? state.value : undefined;
}

/* ---------- 每個世界共用：聊天室和頭像。path 是 tables/編號 或 couples/編號 ---------- */

/** 最新的 max 則，由舊到新。加大 max 時先留著原本的，畫面才不會閃一下。 */
export function useChat(path, max) {
  const [state, setState] = useState({});
  useEffect(() => (WORLD_OPEN ? onSnapshot(
    query(collection(db, `${path}/chat`), orderBy('createdAt', 'desc'), limit(max)), LIVE,
    (snap) => { if (!unsure(snap)) setState({ path, value: snap.docs.map(withId).reverse() }); },
    () => setState({ path, value: null }),
  ) : undefined), [path, max]);
  return state.path === path ? state.value : undefined;
}
export async function say(path, uid, kind, text) {
  const id = newId();
  await setDoc(at(path, 'chat', id), { by: uid, kind, text, createdAt: Date.now(), likes: {}, picks: {} });
  return id;
}
export const like = (path, id, uid, face) => updateDoc(at(path, 'chat', id), { [`likes.${uid}`]: face || deleteField() });
export const throwHand = (path, id, uid, hand) => updateDoc(at(path, 'chat', id), { [`picks.${uid}`]: hand });
export const unsay = (path, id) => deleteDoc(at(path, 'chat', id));
export const setWorldPhoto = (path, photo) => updateDoc(at(path), { photo });
const CHAT = WORLD_OPEN ? ['chat'] : []; // 規則發布前讀不到聊天室，刪除時先略過

export function useMyTables(uid) {
  const [tables, setTables] = useState();
  useEffect(() => listen((fail, ok) => onSnapshot(
    query(collection(db, 'tables'), where('memberIds', 'array-contains', uid)), LIVE,
    (snap) => { ok(); if (!unsure(snap)) setTables(snap.docs.map(withId).sort((a, b) => a.createdAt - b.createdAt)); },
    fail,
  ), () => setTables(null)), [uid]);
  return tables;
}

/** 依入座順序排好的成員；已離開的人標成 gone，舊帳才對得起來。 */
export const peopleOf = (table) => Object.entries(table.people)
  .map(([id, person]) => ({ id, ...person, gone: !person.guest && !table.memberIds.includes(id) }))
  .sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1));

/* ---------- 記帳本：個人和情侶世界共用 ---------- */
// 每一筆只有新增和刪除，修改就是「刪舊的、加新的」一次送出，所以兩個人同時改也不會互相蓋掉。

export const soloBox = (uid) => ({ spends: `users/${uid}/spends`, notes: `users/${uid}/wishes`, assets: `users/${uid}/assets`, extra: {} });
export const coupleBox = (cid, uid) => ({ spends: `couples/${cid}/spends`, notes: `couples/${cid}/notes`, extra: { by: uid } });
const fresh = (box, data) => ({ createdAt: Date.now(), ...data, ...box.extra });
/** kind 是 spends、notes 或 assets。給固定的 id 時，同一件事不會存兩次。 */
export async function put(box, kind, data, id = newId()) {
  await setDoc(at(box[kind], id), fresh(box, data));
  return id;
}
export async function swap(box, kind, oldIds, data, id = newId()) {
  const batch = writeBatch(db);
  [oldIds].flat().forEach((old) => batch.delete(at(box[kind], old)));
  batch.set(at(box[kind], id), fresh(box, data));
  await batch.commit();
  return id;
}
export const drop = (box, kind, ids) => erase([ids].flat().map((id) => at(box[kind], id)));
/** 口袋名單跟其他個人筆記放在一起，沒有 kind 的才是店。 */
export const usePocket = (uid) => (useList(`users/${uid}/wishes`) || []).filter((w) => !w.kind);

/* ---------- 情侶世界 ---------- */

const lover = (profile) => ({ ...profileFields(profile), pay: '', joinedAt: Date.now() });
let opened = {}; // 剛開好或剛加入的情侶世界；讀取偶爾會慢一步，先相信自己剛存好的
/** 我的情侶世界：undefined 載入中，null 沒有。等名額真的存好才去讀，免得太早讀被拒絕。 */
export function useCouple(uid) {
  const [cid, setCid] = useState();
  useEffect(() => (COUPLE_OPEN ? listen((fail, ok) => onSnapshot(at('users', uid, 'love', 'now'), LIVE,
    (snap) => { ok(); if (!unsure(snap) && !snap.metadata.hasPendingWrites) setCid(snap.data()?.cid || opened[uid] || ''); }, fail), () => setCid('')) : setCid('')), [uid]);
  const [state, setState] = useState({});
  useEffect(() => (cid ? listen((fail, ok) => onSnapshot(at('couples', cid), LIVE,
    (snap) => { ok(); if (!unsure(snap)) setState({ cid, value: snap.exists() ? withId(snap) : null }); }, fail), () => setState({ cid, value: null })) : undefined), [cid]);
  return cid === undefined ? undefined : !cid ? null : state.cid === cid ? state.value : undefined;
}
export const loversOf = (couple) => Object.entries(couple.people).map(([id, p]) => ({ id, ...p, gone: !couple.memberIds.includes(id) })).sort((a, b) => a.joinedAt - b.joinedAt);

export async function createCouple(uid, profile, since) {
  const cid = newId();
  const batch = writeBatch(db);
  batch.set(at('users', uid, 'love', 'now'), { cid });
  batch.set(at('couples', cid), { memberIds: [uid], people: { [uid]: lover(profile) }, since, closed: false, createdAt: Date.now() });
  await batch.commit();
  opened = { [uid]: cid };
  return cid;
}
export async function joinCouple(cid, uid, profile) {
  // 用交易：等伺服器收下才換畫面。先換畫面的話，會太早去讀帳本而被拒絕。
  await runTransaction(db, async (tx) => {
    tx.set(at('users', uid, 'love', 'now'), { cid });
    tx.update(at('couples', cid), { memberIds: arrayUnion(uid), [`people.${uid}`]: lover(profile) });
  });
  opened = { [uid]: cid };
}
export const setSince = (cid, since) => updateDoc(at('couples', cid), { since });
/** 還有對方在：只有自己離開，紀錄留給對方。只剩自己：整個刪掉。 */
export async function leaveCouple(couple, uid) {
  const base = ['couples', couple.id];
  const alone = couple.memberIds.length === 1;
  if (alone) await wipe(base, ['spends', 'notes', 'push', ...CHAT]);
  const batch = writeBatch(db);
  if (alone) batch.delete(at(...base));
  else batch.update(at(...base), { memberIds: arrayRemove(uid), closed: true });
  batch.delete(at('users', uid, 'love', 'now'));
  opened = {};
  await batch.commit();
}
async function wipe(base, names) {
  const snaps = await Promise.all(names.map((name) => getDocs(list(...base, name))));
  return erase(snaps.flatMap((snap) => snap.docs.map((d) => d.ref)));
}
/** 一次最多送 400 筆，太多就分批。 */
async function erase(refs) {
  for (let i = 0; i < refs.length; i += 400) {
    const batch = writeBatch(db);
    refs.slice(i, i + 400).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
}

/* ---------- 理財共用名單 ---------- */

/** 幾個查詢合成一份清單；undefined 載入中，null 讀不到。 */
function useQueries(key, make) {
  const [state, setState] = useState({ key: '', parts: {} });
  useEffect(() => {
    const queries = make();
    const stops = queries.map((q, i) => listen((fail, ok) => onSnapshot(q, LIVE, (snap) => {
      ok();
      if (!unsure(snap)) setState((old) => ({ key, size: queries.length, parts: { ...(old.key === key ? old.parts : {}), [i]: snap.docs.map(withId) } }));
    }, fail), () => setState((old) => ({ key, size: queries.length, parts: { ...(old.key === key ? old.parts : {}), [i]: null } }))));
    return () => stops.forEach((stop) => stop());
  }, [key]);
  if (state.key !== key || Object.keys(state.parts).length < state.size) return undefined;
  const parts = Object.values(state.parts);
  if (parts.every((p) => p === null)) return null;
  return [...new Map(parts.flatMap((p) => p || []).map((d) => [d.id, d])).values()];
}
const mailOf = (user) => (user.verified && user.email ? user.email.toLowerCase() : '');
/** 別人分享給我看的理財資料。只有驗證過的 Email（例如 Google 登入）才查得到。 */
export function useSharedBooks(user) {
  const mail = mailOf(user);
  const books = useQueries(`books ${user.uid} ${mail}`, () => (mail ? [query(collection(db, 'books'), where('emails', 'array-contains', mail))] : []));
  return mail ? books?.filter((b) => b.id !== user.uid) : [];
}
export const saveBook = (uid, { name, emails, writers }) => setDoc(at('books', uid), { name, emails, writers, updatedAt: Date.now() });

/* ---------- 旅程 ---------- */

/** 我建立的，加上把我的 Gmail 綁成成員的。 */
export function useTrips(user) {
  const mail = mailOf(user);
  const trips = useQueries(`trips ${user.uid} ${mail}`, () => [
    query(collection(db, 'trips'), where('owner', '==', user.uid)),
    ...(mail ? [query(collection(db, 'trips'), where('emails', 'array-contains', mail))] : []),
  ]);
  return trips && trips.sort((a, b) => (a.start < b.start ? 1 : a.start > b.start ? -1 : b.createdAt - a.createdAt));
}
const mailsIn = (people) => [...new Set(Object.values(people).map((p) => p.email).filter(Boolean))];
export async function createTrip(uid, { name, start, end, currency }, members) {
  const tid = newId();
  const now = Date.now();
  const people = Object.fromEntries(members.map((m, i) => [m.id || newId(), { name: m.name, email: m.email || '', look: m.look, color: m.color, joinedAt: now + i }]));
  await setDoc(at('trips', tid), { name, owner: uid, start, end, currency, people, emails: mailsIn(people), createdAt: now });
  return tid;
}
/** 改旅程或成員：用資料庫最新的內容來改，再整份存回去。 */
export const changeTrip = (tid, change) => runTransaction(db, async (tx) => {
  const { id, ...trip } = withId(await tx.get(at('trips', tid)));
  const next = { ...trip, ...change(trip) };
  tx.set(at('trips', id), { ...next, emails: mailsIn(next.people) });
});
export async function deleteTrip(tid) {
  await wipe(['trips', tid], ['bills', 'paid', 'cards']);
  await deleteDoc(at('trips', tid));
}
export const saveTripBill = (tid, bill, old) => setDoc(at('trips', tid, 'bills', old?.id || newId()), { ...bill, createdAt: old?.createdAt || Date.now() });
export const removeTripBill = (tid, id) => deleteDoc(at('trips', tid, 'bills', id));
/** 編號由內容決定，連點或兩個人同時按都只會記一次。 */
export const payTrip = (tid, { from, to, amount }, round) => setDoc(at('trips', tid, 'paid', `${from}_${to}_${amount}_${round}`), { from, to, amount, createdAt: Date.now() });
export const unpayTrip = (tid, id) => deleteDoc(at('trips', tid, 'paid', id));
export const saveCard = (tid, card, id = newId()) => setDoc(at('trips', tid, 'cards', id), { ...card, createdAt: Date.now() });
export const removeCard = (tid, id) => deleteDoc(at('trips', tid, 'cards', id));

/* ---------- 角色和個人資料 ---------- */

const profileFields = ({ name, look, color, photo, diet, pay = '', birthday = '' }) => ({ name, look, color, photo, diet, pay, birthday });
const seat = (profile, slot) => ({ ...profileFields(profile), guest: !slot, slot, joinedAt: Date.now() });

/** 每人最多 4 張朋友的桌子。位子編號 1 到 4，由安全規則確認沒有超過。 */
export const MAX_TABLES = 4;
async function freeSlot(uid) {
  const mine = await getDocs(query(collection(db, 'tables'), where('memberIds', 'array-contains', uid)));
  const used = mine.docs.map((d) => d.data().people[uid].slot);
  const slot = ['1', '2', '3', '4'].find((n) => !used.includes(n));
  if (!slot) throw Object.assign(new Error('full'), { userMessage: '你已經有 4 張朋友的桌子了，先離開或收掉一桌再來' });
  return slot;
}

/** keep 是另外選過角色的世界，改個人資料時不蓋掉那裡的角色。 */
export function saveProfile(uid, profile, tableIds = [], cid = '', keep = []) {
  const batch = writeBatch(db);
  const fields = profileFields(profile);
  batch.set(at('users', uid), fields, { merge: true }); // 保留大廳風格
  const seats = (data) => Object.fromEntries(Object.entries(data).map(([key, value]) => [`people.${uid}.${key}`, value]));
  const { look, photo, ...rest } = fields;
  for (const tid of tableIds) batch.update(at('tables', tid), seats(keep.includes(tid) ? rest : fields));
  if (cid) batch.update(at('couples', cid), seats({ ...(keep.includes(cid) ? rest : fields), pay: '' }));
  return batch.commit();
}

/* ---------- 養角色 ---------- */
// 編號都固定，兩支手機同時按也只會存一次。

const petNotes = (uid) => `users/${uid}/wishes`;
export const pickEgg = (uid, hero) => put(soloBox(uid), 'notes', { kind: 'pet', name: '角色', hero }, `pet-${hero}`);
export const claimEnergy = (uid, { key, pool, day, amount }, hero) => put(soloBox(uid), 'notes', { kind: 'xp', name: '能量', pool, day, gain: { [hero]: amount } }, key);
export const foldEnergy = (uid, { id, ids, data }) => swap(soloBox(uid), 'notes', ids, data, id);
export const raisePet = (uid, hero, notes) => swap(soloBox(uid), 'notes', notes.filter((n) => n.kind === 'buddy' && LOVERS.includes(n.hero) === LOVERS.includes(hero)).map((n) => n.id), { kind: 'buddy', name: '換養', hero });

const wearing = (batch, uid, look, photo, { me, tables = [], couple }) => {
  const seat = { [`people.${uid}.look`]: look, [`people.${uid}.photo`]: photo };
  if (me) batch.update(at('users', uid), { look, photo });
  for (const t of tables) batch.update(at('tables', t.id), seat);
  if (couple) batch.update(at('couples', couple.id), seat);
};
/** 換角色。有 me 時，跟著我的頭像走的地方會一起換；另外選過的不動。 */
export function wearLook(uid, look, { me, tables = [], couple }, photo = '') {
  const batch = writeBatch(db);
  const along = (world) => !me || follows(me, world.people[uid]);
  wearing(batch, uid, look, photo, { me, tables: tables.filter(along), couple: couple && along(couple) ? couple : null });
  return batch.commit();
}
/** 孵化或進化；正在用前一段當頭像的地方，跟著換成新的樣子。回傳有沒有換到頭像。 */
export async function evolvePet(uid, hero, stage, { me, tables = [], couple }) {
  const batch = writeBatch(db);
  batch.set(at(petNotes(uid), `evo-${hero}-${stage}`), { kind: 'evo', name: '進化', hero, stage, createdAt: Date.now() });
  const old = `${hero}-${stage - 1}`;
  const uses = (p) => p && !p.photo && p.look === old;
  const on = { me: uses(me) ? me : null, tables: tables.filter((t) => uses(t.people[uid])), couple: couple && uses(couple.people[uid]) ? couple : null };
  wearing(batch, uid, `${hero}-${stage}`, '', on);
  await batch.commit();
  return !!(on.me || on.tables.length || on.couple);
}

/** 帳號另外存，只有本人和正要付錢的人讀得到；角色上只放「可收哪幾種」。 */
export const addPayout = (uid, method, tableIds) => changePayout(uid, (list) => [...list, method], tableIds);
export const removePayout = (uid, method, tableIds) => changePayout(uid, (list) => {
  const i = list.findIndex((m) => m.label === method.label && m.account === method.account);
  return list.filter((_, k) => k !== i);
}, tableIds);

/** 以資料庫的最新清單來改，不用畫面上的，才不會因為畫面還沒更新而蓋掉別筆帳號。 */
const changePayout = (uid, change, tableIds) => runTransaction(db, async (tx) => {
  const methods = change((await tx.get(at('payouts', uid))).data()?.methods || []);
  const pay = summarize(methods);
  tx.set(at('payouts', uid), { methods });
  tx.update(at('users', uid), { pay });
  tableIds.forEach((tid) => tx.update(at('tables', tid), { [`people.${uid}.pay`]: pay }));
  return methods;
});

/** 先登記「我因為哪一筆欠款要看」，安全規則確認屬實才會給帳號。 */
export async function revealPayout(tid, transfer, me) {
  await setDoc(at('payouts', transfer.to, 'peeks', me.id), { tid, transfer: transfer.id, name: me.name, createdAt: Date.now() });
  return (await getDoc(at('payouts', transfer.to))).data()?.methods || [];
}

/** 把聚會帳單裡自己的份記到一人桌。 */
export const addSpend = (uid, name, amount) => put(soloBox(uid), 'spends', { name, amount, cat: 'meet' });
export const addWish = (uid, name) => addDoc(list('users', uid, 'wishes'), { name, createdAt: Date.now() });
export const removeOwn = (uid, kind, id) => deleteDoc(at('users', uid, kind, id));

/* ---------- 桌 ---------- */

export async function createTable(uid, profile, name) {
  const tid = newId();
  const slot = await freeSlot(uid);
  const batch = writeBatch(db);
  batch.set(at('users', uid, 'worlds', slot), { tid });
  batch.set(at('tables', tid), { name, hostId: uid, memberIds: [uid], people: { [uid]: seat(profile, slot) }, off: [], theme: 'stirfry', createdAt: Date.now() });
  batch.set(at('invites', tid), { name, hostName: profile.name });
  await batch.commit();
  return tid;
}

export async function joinTable(tid, uid, profile) {
  const slot = await freeSlot(uid);
  const batch = writeBatch(db);
  batch.set(at('users', uid, 'worlds', slot), { tid });
  batch.update(at('tables', tid), { memberIds: arrayUnion(uid), [`people.${uid}`]: seat(profile, slot) });
  await batch.commit();
}

export function leaveTable(table, uid) {
  const batch = writeBatch(db);
  batch.update(at('tables', table.id), { memberIds: arrayRemove(uid) });
  batch.delete(at('users', uid, 'worlds', table.people[uid].slot));
  return batch.commit();
}

export const addGuest = (tid, name) =>
  updateDoc(at('tables', tid), {
    [`people.${newId()}`]: seat({ name, look: 'beer', color: 'steel', photo: '', diet: '' }, ''),
  });

export const saveTheme = (uid, theme) => updateDoc(at('users', uid), { theme });
/** 桌長布置這一桌。 */
export const setTableTheme = (tid, theme) => updateDoc(at('tables', tid), { theme });
export const setFeature = (tid, id, on) => updateDoc(at('tables', tid), { off: on ? arrayRemove(id) : arrayUnion(id) });

export function renameTable(tid, name) {
  const batch = writeBatch(db);
  batch.update(at('tables', tid), { name });
  batch.update(at('invites', tid), { name });
  return batch.commit();
}

export async function deleteTable({ id: tid, hostId, people }) {
  await wipe(['tables', tid], ['meets', 'bills', 'transfers', 'pool', 'push', ...CHAT]);
  const last = writeBatch(db);
  last.delete(at('invites', tid));
  last.delete(at('tables', tid));
  last.delete(at('users', hostId, 'worlds', people[hostId].slot));
  await last.commit();
}

/** 在所有桌同時亮燈，讓朋友知道我到幾點前都有空；0 代表關掉。 */
export function setFreeUntil(uid, until, tableIds) {
  const batch = writeBatch(db);
  tableIds.forEach((tid) => batch.update(at('tables', tid), { [`people.${uid}.freeUntil`]: until }));
  return batch.commit();
}

/** 手機通知的登記：每人每桌一份，最多記 5 台裝置。情侶世界的編號前面加 c: 。 */
const pushAt = (tid, uid) => (tid.startsWith('c:') ? at('couples', tid.slice(2), 'push', uid) : at('tables', tid, 'push', uid));
export const savePush = (tid, uid, sub) => runTransaction(db, async (tx) => {
  const old = (await tx.get(pushAt(tid, uid))).data()?.subs || [];
  tx.set(pushAt(tid, uid), { subs: [...old.filter((s) => s.endpoint !== sub.endpoint), sub].slice(-5) });
});
export const removePush = (tid, uid, endpoint) => runTransaction(db, async (tx) => {
  const old = (await tx.get(pushAt(tid, uid))).data()?.subs || [];
  tx.set(pushAt(tid, uid), { subs: old.filter((s) => s.endpoint !== endpoint) });
});

/** 公費進出：交錢是正數，退錢是負數。 */
export const addPool = (tid, uid, who, amount) => addDoc(list('tables', tid, 'pool'), { who, amount, by: uid, createdAt: Date.now() });
export const removePool = (tid, id) => deleteDoc(at('tables', tid, 'pool', id));

/* ---------- 聚會 ---------- */

export async function createMeet(tid, uid, name, chores = []) {
  const now = Date.now();
  const ref = await addDoc(list('tables', tid, 'meets'), {
    name, by: uid, createdAt: Date.now(), slots: {}, slotId: '', free: {}, places: {}, placeId: '',
    votes: {}, arrivals: {}, orders: {}, absent: {}, ratings: {}, games: {}, card: null, deadline: 0, note: '',
    chores: Object.fromEntries(chores.map((text, i) => [newId(), { text, who: '', done: false, createdAt: now + i }])),
  });
  return ref.id;
}

/** 用同樣的名稱、分工和店家再約一次；時間、投票和帳單都重新開始。 */
export async function repeatMeet(tid, uid, meet) {
  const chores = Object.values(meet.chores).sort((a, b) => a.createdAt - b.createdAt).slice(0, 10).map((c) => c.text);
  const mid = await createMeet(tid, uid, meet.name, chores);
  const place = meet.places[meet.placeId]?.name;
  if (place) await meetActions(tid, mid, uid).addPlace(place);
  return mid;
}

/** 某一場聚會的所有動作，已綁定桌、聚會與目前使用者。 */
export function meetActions(tid, mid, uid) {
  const patch = (data) => updateDoc(at('tables', tid, 'meets', mid), data);
  return {
    setNote: (note) => patch({ note }),
    rename: (name) => patch({ name }),
    removeSlot: (id) => patch({ [`slots.${id}`]: deleteField() }),
    removePlace: (id) => patch({ [`places.${id}`]: deleteField() }),
    addSlot: (ms) => patch({ [`slots.${newId()}`]: ms }),
    setFree: (slotId, on) => patch({ [`free.${uid}`]: on ? arrayUnion(slotId) : arrayRemove(slotId) }),
    setBudget: (list) => patch({ [`free.${uid}`]: list }),
    pickSlot: (slotId) => patch({ slotId }),
    addPlace: (name) => patch({ [`places.${newId()}`]: { name, by: uid, createdAt: Date.now() } }),
    vote: (placeId) => patch({ [`votes.${uid}`]: placeId }),
    pickPlace: (placeId) => patch({ placeId }),
    arrive: (ms) => patch({ [`arrivals.${uid}`]: ms }),
    undoArrive: () => patch({ [`arrivals.${uid}`]: deleteField() }),
    cancelOrder: () => patch({ [`orders.${uid}`]: deleteField() }),
    order: (text) => patch({ [`orders.${uid}`]: text }),
    addChore: (text, who) => patch({ [`chores.${newId()}`]: { text, who, done: false, createdAt: Date.now() } }),
    setChore: (id, done) => patch({ [`chores.${id}.done`]: done }),
    /** 兩個人同時按「我來」時，只有第一個算數。 */
    claimChore: (id) => runTransaction(db, async (tx) => {
      const chore = (await tx.get(at('tables', tid, 'meets', mid))).data()?.chores[id];
      if (!chore || chore.who) throw Object.assign(new Error('taken'), { userMessage: chore ? '剛剛已經有人說要做了' : '這件事剛被刪掉了' });
      tx.update(at('tables', tid, 'meets', mid), { [`chores.${id}.who`]: uid });
    }),
    setDeadline: (ms) => patch({ deadline: ms }),
    drawCard: (card) => patch({ card }),
    addGame: (name, scores) => patch({ [`games.${newId()}`]: { name, scores, createdAt: Date.now() } }),
    removeGame: (id) => patch({ [`games.${id}`]: deleteField() }),
    rate: (stars, text) => patch({ [`ratings.${uid}`]: { stars, text } }),
    removeChore: (id) => patch({ [`chores.${id}`]: deleteField() }),
    /** 標記沒來時，同時把他從這場聚會的帳單扣掉。 */
    setAbsent: (id, absent, bills) => {
      const batch = writeBatch(db);
      batch.update(at('tables', tid, 'meets', mid), { [`absent.${id}`]: absent ? true : deleteField() });
      for (const bill of absent ? bills.filter((b) => b.items.some((it) => it.eaters.includes(id))) : []) {
        const { items, emptied } = removeEater(bill.items, id);
        if (emptied.length) {
          return Promise.reject(Object.assign(new Error('emptied'), { userMessage: `「${bill.name}」的「${emptied[0]}」只有他吃，請先修改那張帳單` }));
        }
        batch.update(at('tables', tid, 'bills', bill.id), { items });
      }
      return batch.commit();
    },
    remove: () => deleteDoc(at('tables', tid, 'meets', mid)),
  };
}

/* ---------- 帳單與結算 ---------- */

export const saveBill = (tid, id, bill) =>
  (id ? updateDoc(at('tables', tid, 'bills', id), bill) : addDoc(list('tables', tid, 'bills'), { ...bill, createdAt: Date.now() }));
export const removeBill = (tid, id) => deleteDoc(at('tables', tid, 'bills', id));
export const markPaid = (tid, id, paid) => updateDoc(at('tables', tid, 'transfers', id), { paid });

/** 保留已還的轉帳，只重算還沒還的。編號由內容決定，兩人同時按也不會重複。 */
export function settleTable(tid, bills, transfers, ids) {
  const paid = transfers.filter((t) => t.paid);
  const next = settle(balances(bills, paid, ids), ids).map((t) => {
    const round = paid.filter((p) => p.from === t.from && p.to === t.to).length;
    return { id: `${t.from}_${t.to}_${t.amount}_${round}`, ...t };
  });
  const batch = writeBatch(db);
  transfers
    .filter((t) => !t.paid && !next.some((n) => n.id === t.id))
    .forEach((t) => batch.delete(at('tables', tid, 'transfers', t.id)));
  next
    .filter((n) => !transfers.some((t) => t.id === n.id))
    .forEach(({ id, ...data }, i) => batch.set(at('tables', tid, 'transfers', id), { ...data, paid: false, createdAt: Date.now() + i }));
  return batch.commit();
}
