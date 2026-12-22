// 需要先執行 npm run emulators。只連本機模擬器，不會碰到正式資料。
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { deleteApp, initializeApp } from 'firebase/app';
import { arrayRemove, arrayUnion, collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, getFirestore, query, setDoc, setLogLevel, updateDoc, where, writeBatch } from 'firebase/firestore';

setLogLevel('silent');
const run = Date.now().toString(36);
const apps = [];
const as = (name) => {
  const app = initializeApp({ projectId: 'momey-84c2d', apiKey: 'x' }, name);
  apps.push(app);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8080, name === 'nobody' ? undefined : { mockUserToken: { sub: name + run } });
  return { uid: name + run, at: (...p) => doc(db, p.join('/')), list: (...p) => collection(db, p.join('/')), batch: () => writeBatch(db) };
};
const [host, friend, stranger] = ['host', 'friend', 'stranger'].map(as);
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
  const [host, friend] = ['pushHost', 'pushFriend'].map(as);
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
