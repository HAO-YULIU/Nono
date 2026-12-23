// 需要先執行 npm run emulators。通知用假的送信函式，不會真的送出。
import test from 'node:test';
import assert from 'node:assert/strict';
import { deliver } from '../api/push.js';

const base = 'http://127.0.0.1:8080';
const run = Date.now().toString(36);
const token = (uid) => [{ alg: 'none' }, { sub: uid, user_id: uid, iat: 0, exp: 4e9, aud: 'momey-84c2d', iss: 'https://securetoken.google.com/momey-84c2d', auth_time: 0, firebase: { sign_in_provider: 'anonymous', identities: {} } }]
  .map((x) => Buffer.from(JSON.stringify(x)).toString('base64url')).join('.') + '.';
const wrap = (v) => (Array.isArray(v) ? { arrayValue: { values: v.map(wrap) } } : typeof v === 'number' ? { integerValue: String(v) } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'string' ? { stringValue: v } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, wrap(x)])) } });
const put = async (path, data) => { // 模擬器的管理者憑證，直接放測試資料
  const res = await fetch(`${base}/v1/projects/momey-84c2d/databases/(default)/documents/${path}`, { method: 'PATCH', headers: { authorization: 'Bearer owner', 'content-type': 'application/json' }, body: JSON.stringify({ fields: wrap(data).mapValue.fields }) });
  assert.equal(res.status, 200);
};
const T = `p${run}`;
const now = Date.now();
const [a, b, c, out] = ['a', 'b', 'c', 'out'].map((x) => x + run);
const box = [];
const call = (uid, kind, id, more = {}) => { box.length = 0; return deliver({ token: uid && token(uid), body: { tid: T, kind, id }, base, send: async (sub, text) => { box.push([sub.endpoint, JSON.parse(text)]); }, ...more }); };

test('手機通知只送給該收到的人', async (t) => {
  await put(`tables/${T}`, { name: '大學室友', hostId: a, memberIds: [a, b, c], people: { [a]: { name: '小明' }, [b]: { name: '小華' }, [c]: { name: '小美' } } });
  for (const u of [a, b, c]) await put(`tables/${T}/push/${u}`, { subs: [{ endpoint: `https://fcm.googleapis.com/${u}`, p256dh: 'k', auth: 'k' }] });
  await put(`tables/${T}/push/${out}`, { subs: [{ endpoint: 'https://fcm.googleapis.com/out', p256dh: 'k', auth: 'k' }] });
  const meet = { name: '火鍋', by: a, createdAt: now, slots: { s: now + 864e5 }, slotId: '', free: { [b]: ['s'] }, places: {}, placeId: '', votes: {}, absent: {} };
  await put(`tables/${T}/meets/m`, meet);

  await t.test('新聚會：送給另外兩人，不送自己和已離開的人', async () => {
    assert.deepEqual(await call(a, 'meet', 'm'), { status: 200, sent: 2 });
    assert.deepEqual(box.map(([e]) => e.split('/').at(-1)).sort(), [b, c].sort());
    assert.equal(box[0][1].title, '小明揪了「火鍋」');
    assert.equal(box[0][1].url, `/#/t/${T}/m/m`);
  });
  await t.test('一分鐘內重複按不會再送', async () => assert.equal((await call(a, 'meet', 'm')).status, 429));
  await t.test('不是發起人不能冒用', async () => assert.equal((await call(b, 'meet', 'm')).sent, 0));
  await t.test('催回覆只送給還沒回的人', async () => {
    assert.equal((await call(a, 'vote', 'm')).sent, 1);
    assert.ok(box[0][0].endsWith(c));
  });
  await t.test('時間還沒定，不會送「時間定了」；定了才送', async () => {
    assert.equal((await call(a, 'time', 'm')).sent, 0);
    await put(`tables/${T}/meets/m`, { ...meet, slotId: 's', absent: { [c]: true } });
    assert.equal((await call(a, 'time', 'm')).sent, 1);
    assert.ok(box[0][0].endsWith(b)); // 沒要去的人不打擾
  });
  await t.test('結算：各自看到自己要付的金額，還清的不送', async () => {
    await put(`tables/${T}/transfers/x`, { from: b, to: a, amount: 1280, paid: false });
    await put(`tables/${T}/transfers/y`, { from: c, to: a, amount: 50, paid: true });
    assert.equal((await call(a, 'settle')).sent, 1);
    assert.equal(box[0][1].title, '要付 1,280 元給小明');
    assert.equal((await call(c, 'paid', 'y')).sent, 1);
    assert.equal(box[0][1].title, '小美付給你 50 元了');
    assert.equal((await call(b, 'paid', 'x')).sent, 0);
  });
  await t.test('帳單只通知要分錢的人，舊帳單不送', async () => {
    await put(`tables/${T}/bills/n`, { name: '晚餐', meetId: 'm', createdAt: now, items: [{ name: '鍋', amount: 9, eaters: [a, b] }] });
    assert.equal((await call(a, 'bill', 'n')).sent, 1);
    assert.equal((await call(c, 'bill', 'n', { now: now + 36e5 })).sent, 0);
  });
  await t.test('外人、沒登入、亂填網址都擋下', async () => {
    assert.equal((await call(out, 'meet', 'm')).status, 403);
    assert.equal((await call('', 'meet', 'm')).status, 400);
    assert.equal((await call(a, 'meet', '../../users/x')).status, 400);
    await put(`tables/${T}/push/${b}`, { subs: [{ endpoint: 'https://evil.example/x', p256dh: 'k', auth: 'k' }, { endpoint: 'http://fcm.googleapis.com/x', p256dh: 'k', auth: 'k' }] });
    assert.equal((await call(a, 'owe', 'x')).sent, 0);
  });
});

test('情侶世界的通知：只送對方，不透露答案和紙條內容', async () => {
  const C = `c${run}`;
  const send = (uid, kind, id) => { box.length = 0; return deliver({ token: token(uid), body: { tid: `c:${C}`, kind, id }, base, send: async (sub, text) => { box.push([sub.endpoint, JSON.parse(text)]); } }); };
  await put(`couples/${C}`, { memberIds: [a, b], people: { [a]: { name: '小明' }, [b]: { name: '小華' } }, closed: false });
  for (const u of [a, b]) await put(`couples/${C}/push/${u}`, { subs: [{ endpoint: `https://fcm.googleapis.com/${u}`, p256dh: 'k', auth: 'k' }] });
  await put(`couples/${C}/spends/s`, { name: '晚餐', amount: 600, owe: 300, payer: a, by: a, createdAt: now });
  await put(`couples/${C}/notes/q`, { kind: 'answer', name: '題目', text: '秘密答案', by: a, createdAt: now });
  await put(`couples/${C}/notes/n`, { kind: 'letter', name: '紙條', text: '秘密紙條', by: b, createdAt: now });
  assert.equal((await send(a, 'spend', 's')).sent, 1);
  assert.ok(box[0][0].endsWith(b));
  assert.deepEqual([box[0][1].title, box[0][1].body, box[0][1].url], ['小明記了「晚餐」600 元', '你要分擔 300 元。', `/#/c/${C}/ledger`]);
  assert.equal((await send(b, 'spend', 's')).sent, 0); // 不是自己記的
  assert.equal((await send(a, 'ask', 'q')).sent, 1);
  assert.ok(!JSON.stringify(box).includes('秘密'));
  assert.equal((await send(b, 'note', 'n')).sent, 1);
  assert.ok(!JSON.stringify(box).includes('秘密'));
  assert.equal((await send(b, 'joined', b)).sent, 1);
  assert.equal((await send(a, 'joined', b)).sent, 0);
  assert.equal((await send(out, 'spend', 's')).status, 403);
});

test('聊天室的通知：一分鐘最多響一次，戳人只通知被戳的人', async () => {
  const R = `chat${run}`;
  const send = (uid, tid, kind, id) => { box.length = 0; return deliver({ token: token(uid), body: { tid, kind, id }, base, send: async (sub, text) => { box.push([sub.endpoint, JSON.parse(text)]); } }); };
  await put(`tables/${R}`, { name: '室友', hostId: a, memberIds: [a, b, c], people: { [a]: { name: '小明' }, [b]: { name: '小華' }, [c]: { name: '小美' } } });
  await put(`couples/${R}c`, { memberIds: [a, b], people: { [a]: { name: '小明' }, [b]: { name: '小華' } }, closed: false });
  for (const u of [a, b, c]) await put(`tables/${R}/push/${u}`, { subs: [{ endpoint: `https://fcm.googleapis.com/${u}`, p256dh: 'k', auth: 'k' }] });
  for (const u of [a, b]) await put(`couples/${R}c/push/${u}`, { subs: [{ endpoint: `https://fcm.googleapis.com/${u}`, p256dh: 'k', auth: 'k' }] });
  const msg = (kind, text) => ({ by: a, kind, text, createdAt: now, likes: {}, picks: {} });
  await put(`tables/${R}/chat/1`, msg('text', '晚上吃什麼'));
  await put(`tables/${R}/chat/2`, msg('sticker', 'yum'));
  await put(`tables/${R}/chat/3`, msg('poke', c));
  await put(`couples/${R}c/chat/1`, msg('text', '秘密訊息'));
  assert.equal((await send(b, R, 'chat', '1')).sent, 0); // 不是自己說的
  assert.equal((await send(a, R, 'chat', '1')).sent, 2);
  assert.deepEqual([box[0][1].title, box[0][1].body, box[0][1].url], ['小明（室友）', '晚上吃什麼', `/#/t/${R}/chat`]);
  assert.equal((await send(a, R, 'chat', '2')).status, 429);
  assert.equal((await send(a, R, 'poke', '3')).sent, 1);
  assert.ok(box[0][0].endsWith(c) && box[0][1].title === '小明戳了你一下');
  assert.equal((await send(out, R, 'chat', '1')).status, 403);
  assert.equal((await send(a, `c:${R}c`, 'chat', '1')).sent, 1);
  assert.ok(!JSON.stringify(box).includes('秘密'));
});
