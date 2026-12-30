// 需要先執行 npm run emulators。只連本機模擬器，不會碰到正式資料。
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { deleteApp, initializeApp } from 'firebase/app';
import { arrayRemove, arrayUnion, collection, connectFirestoreEmulator, deleteDoc, deleteField, doc, getDoc, getDocs, getFirestore, query, setDoc, setLogLevel, updateDoc, where, writeBatch } from 'firebase/firestore';

setLogLevel('silent');
const run = Date.now().toString(36);
const apps = [];
const as = (name, token) => {
  const app = initializeApp({ projectId: 'momey-84c2d', apiKey: 'x' }, name);
  apps.push(app);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8080, name === 'nobody' ? undefined : { mockUserToken: { sub: name + run, ...token } });
  return { uid: name + run, at: (...p) => doc(db, p.join('/')), list: (...p) => collection(db, p.join('/')), batch: () => writeBatch(db) };
};
const [host, friend, stranger] = ['host', 'friend', 'stranger'].map((name) => as(name));
const nobody = as('nobody');
const allow = (p) => p;
const deny = (p) => assert.rejects(p, { code: 'permission-denied' });
const person = (slot, extra) => ({ name: '小明', look: 'beer', color: 'mint', photo: '', diet: '', pay: '', birthday: '', guest: !slot, slot, joinedAt: 1, ...extra });
const T = `table${run}`;

const open = (u, tid, slot, extra) => {
  const b = u.batch();
  b.set(u.at('users', u.uid, 'worlds', slot), { tid });
  b.set(u.at('tables', tid), { name: '桌', hostId: u.uid, memberIds: [u.uid], people: { [u.uid]: person(slot, extra) }, off: [], theme: 'stirfry', createdAt: 1 });
  b.set(u.at('invites', tid), { name: '桌', hostName: '小明' });
  return b.commit();
};
const join = (u, tid, slot, extra) => {
  const b = u.batch();
  b.set(u.at('users', u.uid, 'worlds', slot), { tid });
  b.update(u.at('tables', tid), { memberIds: arrayUnion(u.uid), [`people.${u.uid}`]: person(slot, extra) });
  return b.commit();
};
const meet = (by) => ({ name: '聚', by, createdAt: 1, slots: {}, slotId: '', free: {}, places: {}, placeId: '', votes: {}, arrivals: {}, orders: {}, chores: {}, absent: {}, ratings: {}, games: {}, card: null, deadline: 0, note: '' });
const bill = (payerId) => ({ name: '晚餐', meetId: 'm', payerId, service: 0, discount: 0, items: [{ name: '菜', amount: 100, eaters: [payerId] }], createdAt: 1 });

before(async () => { await open(host, T, '1'); });
after(() => Promise.all(apps.map(deleteApp)));

test('沒登入的人什麼都讀不到', async () => {
  await deny(getDoc(nobody.at('tables', T)));
  await deny(getDoc(nobody.at('invites', T)));
});

test('個人空間只有本人能讀寫', async () => {
  const mine = ['users', host.uid, 'spends', 'a'];
  await allow(setDoc(host.at(...mine), { name: '早餐', amount: 65, createdAt: 1 }));
  await deny(getDoc(friend.at(...mine)));
  await deny(setDoc(friend.at(...mine), { name: 'x', amount: 1, createdAt: 1 }));
  await deny(getDoc(friend.at('users', host.uid)));
  await deny(setDoc(host.at('users', host.uid, 'spends', 'b'), { name: '早餐', amount: 0, createdAt: 1 }));
});

test('頭像不能放外部網址或過大的檔案', async () => {
  const p = { name: 'a', look: 'beer', color: 'mint', diet: '', pay: '', birthday: '' };
  await allow(setDoc(host.at('users', host.uid), { ...p, photo: 'data:image/jpeg;base64,AAAA' }));
  await deny(setDoc(host.at('users', host.uid), { ...p, photo: 'https://example.com/a.jpg' }));
  await deny(setDoc(host.at('users', host.uid), { ...p, photo: `data:image/jpeg;base64,${'A'.repeat(40001)}` }));
});

test('沒入座的人：看得到邀請卡，看不到桌內', async () => {
  await allow(getDoc(stranger.at('invites', T)));
  await deny(getDocs(stranger.list('invites')));
  await deny(getDoc(stranger.at('tables', T)));
  await deny(getDocs(stranger.list('tables', T, 'bills')));
  await deny(setDoc(stranger.at('tables', T, 'bills', 'x'), bill(host.uid)));
  await deny(updateDoc(stranger.at('tables', T), { name: '被改了' }));
});

test('入座只能加自己，而且要佔一個名額', async () => {
  await deny(updateDoc(friend.at('tables', T), { memberIds: arrayUnion(friend.uid), [`people.${friend.uid}`]: person('1') }));
  await deny(updateDoc(friend.at('tables', T), { memberIds: arrayUnion(stranger.uid), [`people.${stranger.uid}`]: person('1') }));
  await allow(join(friend, T, '1'));
  await allow(getDocs(query(friend.list('tables'), where('memberIds', 'array-contains', friend.uid))));
});

test('只能改自己的角色；代加朋友限桌長', async () => {
  await allow(updateDoc(friend.at('tables', T), { [`people.${friend.uid}.name`]: '小華' }));
  await deny(updateDoc(friend.at('tables', T), { [`people.${host.uid}.name`]: '笨蛋' }));
  await deny(updateDoc(friend.at('tables', T), { [`people.${friend.uid}.slot`]: '4' }));
  await deny(updateDoc(friend.at('tables', T), { 'people.guest1': person('') }));
  await allow(updateDoc(host.at('tables', T), { 'people.guest1': person('') }));
  await deny(updateDoc(host.at('tables', T), { [`people.${friend.uid}.name`]: 'x' }));
});

test('投票只能投自己的；時間地點由發起人決定', async () => {
  const m = ['tables', T, 'meets', 'm'];
  await deny(setDoc(friend.at(...m), meet(host.uid)));
  await allow(setDoc(friend.at(...m), meet(friend.uid)));
  await allow(updateDoc(friend.at(...m), { 'slots.s': 5, slotId: 's' }));
  await allow(updateDoc(host.at(...m), { [`votes.${host.uid}`]: 'p', [`arrivals.${host.uid}`]: 5 }));
  await deny(updateDoc(host.at(...m), { [`votes.${friend.uid}`]: 'p' }));
  await deny(updateDoc(host.at(...m), { [`arrivals.${friend.uid}`]: 5 }));
  await allow(setDoc(host.at('tables', T, 'meets', 'm2'), meet(host.uid)));
  await deny(updateDoc(friend.at('tables', T, 'meets', 'm2'), { slotId: 'x' }));
  await deny(updateDoc(friend.at('tables', T, 'meets', 'm2'), { name: '改名' }));
  await deny(updateDoc(friend.at('tables', T), { name: '改名' }));
  await deny(updateDoc(friend.at('invites', T), { name: '改名' }));
  await deny(updateDoc(friend.at('tables', T), { theme: 'beach' }));
  await allow(updateDoc(host.at('tables', T), { theme: 'beach', off: ['pool'] }));
  await deny(updateDoc(host.at('tables', T), { off: 'pool' }));
  await allow(updateDoc(host.at('users', host.uid), { theme: 'camp' }));
  await deny(updateDoc(friend.at('users', host.uid), { theme: 'camp' }));
  await allow(updateDoc(host.at('tables', T), { name: '新桌名' }));
  await allow(updateDoc(host.at('invites', T), { name: '新桌名' }));
  await deny(deleteDoc(friend.at('tables', T, 'meets', 'm2')));
});

test('帳單和轉帳', async () => {
  await allow(setDoc(friend.at('tables', T, 'bills', 'b'), bill(host.uid)));
  await deny(setDoc(friend.at('tables', T, 'bills', 'c'), bill('不存在的人')));
  const t = ['tables', T, 'transfers', 't'];
  await allow(setDoc(friend.at(...t), { from: friend.uid, to: host.uid, amount: 50, paid: false, createdAt: 1 }));
  await deny(updateDoc(friend.at(...t), { amount: 1 }));
  await allow(updateDoc(friend.at(...t), { paid: true }));
  await deny(deleteDoc(friend.at(...t)));
});

test('截止後不能投票；評分和公費', async () => {
  const m = ['tables', T, 'meets', 'm2'];
  await allow(updateDoc(friend.at(...m), { [`votes.${friend.uid}`]: 'a' }));
  await deny(updateDoc(friend.at(...m), { deadline: 1 }));
  await deny(updateDoc(friend.at(...m), { note: 'x' }));
  await deny(updateDoc(host.at(...m), { note: 'x'.repeat(201) }));
  await allow(updateDoc(host.at(...m), { note: '帶健保卡' }));
  await allow(updateDoc(host.at(...m), { deadline: Date.now() - 1000 }));
  await deny(updateDoc(friend.at(...m), { [`votes.${friend.uid}`]: 'b' }));
  await deny(updateDoc(friend.at(...m), { 'places.x': { name: 'x' } }));
  await allow(updateDoc(host.at(...m), { deadline: Date.now() + 60000 }));
  await allow(updateDoc(friend.at(...m), { [`votes.${friend.uid}`]: 'b' }));
  await allow(updateDoc(friend.at(...m), { [`ratings.${friend.uid}`]: { stars: 5, text: '' } }));
  await deny(updateDoc(friend.at(...m), { [`ratings.${host.uid}`]: { stars: 1, text: '' } }));
  const p = ['tables', T, 'pool', 'p'];
  await allow(setDoc(host.at(...p), { who: friend.uid, amount: 500, by: host.uid, createdAt: 1 }));
  await deny(updateDoc(friend.at(...p), { amount: 9 }));
  await deny(deleteDoc(friend.at(...p)));
  await deny(getDocs(stranger.list('tables', T, 'pool')));
  await allow(setDoc(friend.at('tables', T, 'bills', 'pb'), bill('pool')));
});

test('收款帳號：欠錢的人登記後才看得到，還清就關閉', async () => {
  const account = ['payouts', host.uid];
  await allow(setDoc(host.at(...account), { methods: [{ label: '玉山銀行（808）', account: '1234567890123' }] }));
  await deny(getDoc(friend.at(...account)));
  const t = ['tables', T, 'transfers', 'pay'];
  await allow(setDoc(host.at(...t), { from: friend.uid, to: host.uid, amount: 9, paid: false, createdAt: 1 }));
  await deny(getDoc(friend.at(...account)));
  const peek = { tid: T, transfer: 'pay', name: '小華', createdAt: 1 };
  await deny(setDoc(stranger.at(...account, 'peeks', stranger.uid), peek));
  await deny(setDoc(friend.at(...account, 'peeks', friend.uid), { ...peek, transfer: 't' }));
  await allow(setDoc(friend.at(...account, 'peeks', friend.uid), peek));
  await allow(getDoc(friend.at(...account)));
  await deny(getDoc(stranger.at(...account)));
  await deny(deleteDoc(friend.at(...account, 'peeks', friend.uid)));
  await allow(getDocs(host.list(...account, 'peeks')));
  await deny(setDoc(friend.at(...account), { methods: [] }));
  await allow(updateDoc(host.at(...t), { paid: true }));
  await deny(getDoc(friend.at(...account)));
});

test('最多 5 個世界：第 5 桌會被擋，離開後才空出名額', async () => {
  for (const n of ['2', '3', '4']) await allow(open(friend, `${T}f${n}`, n));
  await deny(open(friend, `${T}f5`, '5'));
  await deny(open(friend, `${T}f5`, '1'));
  await deny(deleteDoc(friend.at('users', friend.uid, 'worlds', '1')));
  const leave = friend.batch();
  leave.update(friend.at('tables', T), { memberIds: arrayRemove(friend.uid) });
  leave.delete(friend.at('users', friend.uid, 'worlds', '1'));
  await allow(leave.commit());
  await deny(getDoc(friend.at('tables', T)));
  await allow(open(friend, `${T}f5`, '1'));
});

test('只有桌長能收桌', async () => {
  await allow(join(stranger, T, '1'));
  await deny(deleteDoc(stranger.at('tables', T)));
  const b = host.batch();
  b.delete(host.at('invites', T));
  b.delete(host.at('tables', T));
  b.delete(host.at('users', host.uid, 'worlds', '1'));
  await allow(b.commit());
  await allow(open(stranger, `${T}s`, '1'));
});

test('手機通知：同桌讀得到，只能改自己的', async () => {
  const [host, friend] = ['pushHost', 'pushFriend'].map((name) => as(name));
  const tid = `push${run}`;
  await allow(open(host, tid, '1'));
  const b = friend.batch();
  b.set(friend.at('users', friend.uid, 'worlds', '1'), { tid });
  b.update(friend.at('tables', tid), { memberIds: arrayUnion(friend.uid), [`people.${friend.uid}`]: person('1') });
  await allow(b.commit());
  const subs = [{ endpoint: 'https://fcm.googleapis.com/x', p256dh: 'a', auth: 'b' }];
  await allow(setDoc(friend.at('tables', tid, 'push', friend.uid), { subs }));
  await allow(getDocs(host.list('tables', tid, 'push')));
  await deny(getDocs(stranger.list('tables', tid, 'push')));
  await deny(setDoc(stranger.at('tables', tid, 'push', stranger.uid), { subs }));
  await deny(setDoc(host.at('tables', tid, 'push', friend.uid), { subs }));
  await deny(setDoc(friend.at('tables', tid, 'push', friend.uid), { subs, more: 1 }));
  await deny(setDoc(friend.at('tables', tid, 'push', friend.uid), { subs: Array(6).fill(subs[0]) }));
  await deny(deleteDoc(stranger.at('tables', tid, 'push', friend.uid)));
  await allow(deleteDoc(host.at('tables', tid, 'push', friend.uid)));
});

const lover = (extra) => { const { guest, slot, ...p } = person('1', extra); return p; };
const couple = (u, extra) => ({ memberIds: [u.uid], people: { [u.uid]: lover() }, since: '2025-01-01', closed: false, createdAt: 1, ...extra });
const start = (u, cid, extra) => { const w = u.batch(); w.set(u.at('users', u.uid, 'love', 'now'), { cid }); w.set(u.at('couples', cid), couple(u, extra)); return w.commit(); };
const enter = (u, cid) => { const w = u.batch(); w.set(u.at('users', u.uid, 'love', 'now'), { cid }); w.update(u.at('couples', cid), { memberIds: arrayUnion(u.uid), [`people.${u.uid}`]: lover() }); return w.commit(); };

test('情侶世界：每人一個、只有兩個人、外人讀不到', async () => {
  const [a, b, c] = ['loveA', 'loveB', 'loveC'].map((name) => as(name));
  const L = `love${run}`;
  await deny(setDoc(a.at('couples', L), couple(a))); // 沒登記名額
  await deny(start(a, L, { since: '去年' }));
  await deny(start(a, L, { memberIds: [a.uid, b.uid] })); // 不能直接把別人拉進來
  await allow(start(a, L));
  await deny(start(a, `${L}2`)); // 第二個
  await deny(setDoc(a.at('users', a.uid, 'love', 'more'), { cid: `${L}2` }));
  await deny(deleteDoc(a.at('users', a.uid, 'love', 'now')));
  await deny(getDoc(nobody.at('couples', L)));
  await allow(getDoc(b.at('couples', L))); // 拿到邀請連結
  await deny(getDocs(b.list('couples', L, 'spends'))); // 還沒加入，看不到內容
  await deny(getDoc(b.at('users', a.uid, 'love', 'now')));
  await deny(updateDoc(b.at('couples', L), { memberIds: arrayUnion(b.uid), [`people.${b.uid}`]: lover() }));
  await allow(enter(b, L));
  await deny(enter(c, L)); // 第三個人
  await deny(getDoc(c.at('couples', L)));
  await deny(getDocs(c.list('couples', L, 'notes')));
  await allow(getDocs(query(a.list('couples'), where('memberIds', 'array-contains', a.uid))));

  const spend = { name: '晚餐', amount: 100, payer: b.uid, owe: 50, by: a.uid, createdAt: 1 };
  const s = (u, id) => u.at('couples', L, 'spends', id);
  await allow(setDoc(s(a, 'x'), spend));
  await deny(setDoc(s(b, 'x'), { ...spend, by: b.uid, amount: 1, owe: 0 })); // 不能偷改別人的，要刪掉重記
  await deny(setDoc(s(a, 'y'), { ...spend, by: b.uid }));
  await deny(setDoc(s(a, 'y'), { ...spend, payer: c.uid }));
  await deny(setDoc(s(a, 'y'), { ...spend, owe: 101 }));
  await deny(setDoc(s(a, 'y'), { ...spend, amount: 1.5 }));
  await deny(setDoc(s(c, 'y'), { ...spend, by: c.uid }));
  await deny(deleteDoc(s(c, 'x')));
  await allow(getDoc(s(b, 'x')));
  const note = { kind: 'letter', name: '紙條', text: '辛苦了', by: b.uid, createdAt: 1 };
  await allow(setDoc(b.at('couples', L, 'notes', 'n'), note));
  await deny(setDoc(b.at('couples', L, 'notes', 'm'), { ...note, text: '長'.repeat(301) }));
  await allow(setDoc(a.at('couples', L, 'push', a.uid), { subs: [] }));
  await deny(setDoc(a.at('couples', L, 'push', b.uid), { subs: [] }));

  await allow(updateDoc(b.at('couples', L), { since: '2024-05-20' }));
  await deny(updateDoc(b.at('couples', L), { [`people.${a.uid}.name`]: '改別人' }));
  await deny(updateDoc(b.at('couples', L), { memberIds: [b.uid], closed: true })); // 不能把對方踢掉
  await deny(deleteDoc(b.at('couples', L)));
  const out = a.batch();
  out.update(a.at('couples', L), { memberIds: arrayRemove(a.uid), closed: true });
  out.delete(a.at('users', a.uid, 'love', 'now'));
  await allow(out.commit());
  await deny(getDoc(a.at('couples', L)));
  await deny(enter(c, L)); // 有人離開後，舊連結不能再用
  await deny(updateDoc(b.at('couples', L), { closed: false }));
  await allow(start(a, `${L}3`)); // 離開後可以開新的
  await allow(getDocs(b.list('couples', L, 'spends')));
  const end = b.batch();
  end.delete(b.at('couples', L));
  end.delete(b.at('users', b.uid, 'love', 'now'));
  await allow(end.commit());
});

test('一人桌的新紀錄只有本人看得到', async () => {
  const note = host.at('users', host.uid, 'wishes', 'goal');
  await allow(setDoc(note, { kind: 'goal', name: '耳機', amount: 3000, createdAt: 1 }));
  await deny(getDoc(friend.at('users', host.uid, 'wishes', 'goal')));
  await allow(setDoc(host.at('users', host.uid, 'spends', 'in'), { kind: 'in', name: '薪水', amount: 100, cat: 'other', createdAt: 1 }));
});

const JPG = 'data:image/jpeg;base64,AAAA';
const talk = (by, extra) => ({ by, kind: 'text', text: '嗨', createdAt: 1, likes: {}, picks: {}, ...extra });
/** 兩種世界的聊天室規則一樣：owner 和 mate 在裡面，out 在外面。 */
async function chatRules(root, owner, mate, out) {
  const m = (u, id) => u.at(...root, 'chat', id);
  await allow(setDoc(m(mate, 'a'), talk(mate.uid)));
  await allow(getDocs(owner.list(...root, 'chat')));
  await deny(getDocs(out.list(...root, 'chat')));
  await deny(getDocs(nobody.list(...root, 'chat')));
  await deny(setDoc(m(out, 'b'), talk(out.uid)));
  await deny(setDoc(m(owner, 'b'), talk(mate.uid))); // 冒名
  for (const bad of [{ text: '' }, { text: '長'.repeat(301) }, { kind: 'html' }, { createdAt: '現在' }, { likes: { [mate.uid]: 'heart' } }, { more: 1 }]) await deny(setDoc(m(owner, 'b'), talk(owner.uid, bad)));
  await deny(updateDoc(m(mate, 'a'), { text: '改掉' })); // 送出後不能改
  await deny(updateDoc(m(owner, 'a'), { text: '改別人' }));
  await allow(updateDoc(m(owner, 'a'), { [`likes.${owner.uid}`]: 'laugh' }));
  await deny(updateDoc(m(owner, 'a'), { [`likes.${mate.uid}`]: 'laugh' }));
  await deny(updateDoc(m(owner, 'a'), { [`likes.${owner.uid}`]: '亂填' }));
  await deny(updateDoc(m(out, 'a'), { [`likes.${out.uid}`]: 'laugh' }));
  await allow(updateDoc(m(owner, 'a'), { [`likes.${owner.uid}`]: deleteField() }));
  await deny(updateDoc(m(owner, 'a'), { [`picks.${owner.uid}`]: 'rock' })); // 不是猜拳
  await allow(setDoc(m(owner, 'r'), talk(owner.uid, { kind: 'rps' })));
  await deny(updateDoc(m(mate, 'r'), { [`picks.${mate.uid}`]: '炸彈' }));
  await deny(updateDoc(m(mate, 'r'), { [`picks.${owner.uid}`]: 'rock' }));
  await allow(updateDoc(m(mate, 'r'), { [`picks.${mate.uid}`]: 'rock' }));
  await deny(updateDoc(m(mate, 'r'), { [`picks.${mate.uid}`]: 'paper' })); // 出了不能改
  await deny(deleteDoc(m(mate, 'r'))); // 不能刪別人的
  await deny(deleteDoc(m(out, 'a')));
}

test('群組聊天室和頭像', async () => {
  const [h, f, x] = ['chat1', 'chat2', 'chat3'].map((name) => as(name));
  const id = `chat${run}`;
  await open(h, id, '1');
  await join(f, id, '1');
  await chatRules(['tables', id], h, f, x);
  await allow(deleteDoc(h.at('tables', id, 'chat', 'a'))); // 桌長可以刪不適合的訊息
  await allow(updateDoc(h.at('tables', id), { photo: JPG }));
  await allow(updateDoc(h.at('tables', id), { photo: '' }));
  await deny(updateDoc(h.at('tables', id), { photo: 'https://example.com/a.jpg' }));
  await deny(updateDoc(h.at('tables', id), { photo: `${JPG}${'A'.repeat(40000)}` }));
  await deny(updateDoc(f.at('tables', id), { photo: JPG })); // 只有桌長能換
  await deny(updateDoc(x.at('tables', id), { photo: JPG }));
});

test('情侶聊天室和頭像', async () => {
  const [a, b, x] = ['chat4', 'chat5', 'chat6'].map((name) => as(name));
  const id = `lchat${run}`;
  await start(a, id);
  await deny(getDocs(b.list('couples', id, 'chat'))); // 還沒加入
  await enter(b, id);
  await chatRules(['couples', id], a, b, x);
  await deny(deleteDoc(a.at('couples', id, 'chat', 'a')));
  await allow(updateDoc(a.at('couples', id), { photo: JPG }));
  await allow(updateDoc(b.at('couples', id), { photo: '' }));
  await deny(updateDoc(x.at('couples', id), { photo: JPG }));
  await deny(updateDoc(b.at('couples', id), { photo: 'data:text/html;base64,AAAA' }));
  const out = a.batch();
  out.update(a.at('couples', id), { memberIds: arrayRemove(a.uid), closed: true });
  out.delete(a.at('users', a.uid, 'love', 'now'));
  await out.commit();
  await deny(getDocs(a.list('couples', id, 'chat')));
  await allow(deleteDoc(b.at('couples', id, 'chat', 'r'))); // 只剩自己，要能整個清掉
});

const mail = (name) => `${name}${run}@gmail.com`.toLowerCase(); // 名單裡都存小寫
/** 用 Google 登入的人；verified 是 false 時，代表 Email 沒有驗證過。 */
const google = (name, verified = true) => as(name, { email: `${name}${run}@Gmail.com`, email_verified: verified });

test('資產共用：可讀只能看，可寫能改，名單外和沒驗證的都看不到', async () => {
  const me = google('bookMe');
  const [reader, writer, other] = ['bookRead', 'bookWrite', 'bookOther'].map((n) => google(n));
  const fake = as('bookFake', { email: mail('bookRead'), email_verified: false }); // 冒用別人的信箱申請，但沒驗證
  const spend = { name: '晚餐', amount: 560, cat: 'food', createdAt: 1 };
  const lot = { kind: 'lot', market: 'TW', symbol: '2330', name: '台積電', shares: 10, price: 2150, date: '2026-11-26', createdAt: 1 };
  const at = (u, kind, id) => u.at('users', me.uid, kind, id);
  await allow(setDoc(at(me, 'spends', 'a'), spend));
  await allow(setDoc(at(me, 'assets', 'l'), lot));
  await deny(getDoc(at(reader, 'spends', 'a'))); // 還沒分享
  const book = { name: '我', emails: [mail('bookRead'), mail('bookWrite')], writers: [mail('bookWrite')], updatedAt: 1 };
  await deny(setDoc(reader.at('books', me.uid), book)); // 不能自己把自己加進去
  await deny(setDoc(me.at('books', me.uid), { ...book, emails: [mail('bookRead')] })); // 可寫的人一定要在名單裡
  await allow(setDoc(me.at('books', me.uid), book));
  for (const u of [reader, writer]) {
    await allow(getDocs(u.list('users', me.uid, 'spends')));
    await allow(getDocs(u.list('users', me.uid, 'assets')));
    await allow(getDocs(query(u.list('books'), where('emails', 'array-contains', mail(u.uid.replace(run, ''))))));
    await deny(getDoc(u.at('users', me.uid)));
    await deny(getDocs(u.list('users', me.uid, 'wishes'))); // 每月上限和固定支出不分享
    await deny(setDoc(u.at('books', me.uid), { ...book, writers: book.emails })); // 不能自己升級權限
  }
  await deny(setDoc(at(reader, 'spends', 'b'), spend));
  await deny(deleteDoc(at(reader, 'spends', 'a')));
  await deny(setDoc(at(reader, 'assets', 'l'), { ...lot, shares: 1 }));
  await allow(setDoc(at(writer, 'spends', 'b'), spend));
  await allow(setDoc(at(writer, 'assets', 'm'), { ...lot, symbol: '0050' }));
  await allow(deleteDoc(at(writer, 'spends', 'b')));
  for (const u of [other, fake, stranger, nobody]) {
    await deny(getDocs(u.list('users', me.uid, 'spends')));
    await deny(getDocs(u.list('users', me.uid, 'assets')));
    await deny(getDoc(u.at('books', me.uid)));
  }
  await allow(setDoc(me.at('books', me.uid), { ...book, emails: [mail('bookRead')], writers: [] })); // 移除可寫的人
  await deny(getDocs(writer.list('users', me.uid, 'spends')));
});

test('資產的內容不對就存不進去', async () => {
  const put = (data, id = 'x') => setDoc(host.at('users', host.uid, 'assets', id), { createdAt: 1, ...data });
  await allow(put({ kind: 'lot', market: 'US', symbol: 'MU', name: 'Micron', shares: 70, price: 770, date: '2026-07-29', fx: 32.1 }));
  await allow(put({ kind: 'fx', currency: 'USD', amount: 185000 }, 'f'));
  await allow(put({ kind: 'loan', name: '手機', principal: 36000, months: 12, apr: 0, fee: 0, start: '2026-12-01' }, 'n'));
  await allow(put({ kind: 'open', amount: -500 }, 'open'));
  await allow(put({ kind: 'open', amount: 500 }, 'open')); // 起始現金可以改
  for (const bad of [{ kind: 'lot', market: 'US', symbol: '<b>', name: 'x', shares: 1, price: 1, date: '2026-07-29' }, { kind: 'lot', market: 'TW', symbol: '2330', name: 'x', shares: 0, price: 1, date: '2026-07-29' },
    { kind: 'fx', currency: 'USD', amount: 1.5 }, { kind: 'loan', name: 'x', principal: 100, months: 0, apr: 0, fee: 0, start: '2026-12-01' }, { kind: 'gold', amount: 1 }]) await deny(put(bad, 'bad'));
});

test('旅程：綁定 Gmail 的成員能記帳，外人看不到，只有建立的人能改成員', async () => {
  const me = google('tripMe');
  const mate = google('tripMate');
  const out = google('tripOut');
  const fake = as('tripFake', { email: mail('tripMate'), email_verified: false });
  const id = `trip${run}`;
  const p = (name, email = '') => ({ name, email, look: 'crab', color: 'mint', joinedAt: 1 });
  const trip = { name: '日本東京跨年', owner: me.uid, start: '2026-12-26', end: '2027-01-03', currency: 'JPY', people: { [me.uid]: p('我', mail('tripMe')), w: p('Weichi', mail('tripMate')), r: p('兔兔') }, emails: [mail('tripMe'), mail('tripMate')], createdAt: 1 };
  await deny(setDoc(out.at('trips', id), trip)); // 不能用別人的名義建立
  await deny(setDoc(me.at('trips', id), { ...trip, end: '2026-12-01' })); // 結束比開始早
  await allow(setDoc(me.at('trips', id), trip));
  await allow(getDocs(query(mate.list('trips'), where('emails', 'array-contains', mail('tripMate')))));
  await allow(getDocs(query(me.list('trips'), where('owner', '==', me.uid))));
  const bill = { name: '成田特快車票', date: '2026-12-26', payerId: 'w', items: [{ name: '成田特快車票', amount: 15700, eaters: [me.uid, 'w', 'r'] }], custom: false, service: 0, discount: 0, cat: 'ride', cardId: '', rate: 0.2, rateDate: '2026-12-26', createdAt: 1 };
  await allow(setDoc(mate.at('trips', id, 'bills', 'a'), bill));
  await allow(setDoc(me.at('trips', id, 'bills', 'a'), { ...bill, name: '改名' }));
  await deny(setDoc(me.at('trips', id, 'bills', 'b'), { ...bill, payerId: '不在旅程裡的人' }));
  await deny(updateDoc(mate.at('trips', id), { name: '亂改' }));
  await deny(updateDoc(mate.at('trips', id), { emails: [mail('tripMate'), mail('tripOut')] })); // 不能自己拉人
  await deny(deleteDoc(mate.at('trips', id)));
  await allow(setDoc(mate.at('trips', id, 'paid', 'x'), { from: 'w', to: 'r', amount: 6990, createdAt: 1 }));
  await deny(setDoc(mate.at('trips', id, 'paid', 'x'), { from: 'w', to: 'r', amount: 1, createdAt: 1 })); // 記了不能偷改
  await deny(setDoc(mate.at('trips', id, 'paid', 'y'), { from: 'w', to: 'w', amount: 1, createdAt: 1 }));
  await allow(setDoc(mate.at('trips', id, 'cards', 'c'), { owner: 'w', name: '旅遊卡', rate: 3, fee: 1.5, cap: 500, createdAt: 1 }));
  await deny(setDoc(mate.at('trips', id, 'cards', 'd'), { owner: 'w', name: '旅遊卡', rate: 300, fee: 1.5, cap: 0, createdAt: 1 }));
  for (const u of [out, fake, stranger, nobody]) {
    await deny(getDoc(u.at('trips', id)));
    await deny(getDocs(u.list('trips', id, 'bills')));
    await deny(setDoc(u.at('trips', id, 'bills', 'z'), bill));
  }
  await allow(updateDoc(me.at('trips', id), { emails: [mail('tripMe')], [`people.w.email`]: '' })); // 解除綁定
  await deny(getDoc(mate.at('trips', id)));
});
