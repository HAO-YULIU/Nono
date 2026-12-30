// 老師的「日本東京跨年」：2026/12/26 到 2027/1/3，日圓，5 個人、5 筆支出。
import test from 'node:test';
import assert from 'node:assert/strict';
import { billTotal } from '../src/logic.js';
import { bestCard, cardReport, checkTrip, cleanEmail, eatersOf, goodEmail, guessTripCat, memberTotals, settleTrip, splitItems, swipe, tripCat, tripCsv, tripDays, tripPeople, tripStats, whoAmI } from '../src/trip.js';

const ids = ['me', 'weichi', 'chi', 'tu', 'hachi'];
const trip = {
  name: '日本東京跨年', start: '2026-12-26', end: '2027-01-03', currency: 'JPY',
  people: { me: { name: '皓宇', email: '', joinedAt: 1 }, weichi: { name: 'Weichi', email: 'weichi@example.com', joinedAt: 2 }, chi: { name: '吉伊', email: '', joinedAt: 3 }, tu: { name: '兔兔', email: '', joinedAt: 4 }, hachi: { name: '小八', email: '', joinedAt: 5 } },
};
const bill = (date, name, payerId, amount, eaters, more) => ({ id: name, date, name, payerId, items: splitItems(name, amount, eaters), service: 0, discount: 0, cat: guessTripCat(name), createdAt: 1, ...more });
const bills = [
  bill('2026-12-26', '成田特快車票', 'weichi', 15700, ids),
  bill('2026-12-28', '敘敘院燒肉', 'tu', 35500, ids),
  bill('2026-12-29', '富士山娃娃', 'chi', 20500, ['me', 'tu', 'chi', 'hachi']),
  bill('2026-12-31', '迪士尼樂園門票', 'tu', 39800, ['tu', 'chi', 'me', 'weichi']),
  bill('2027-01-01', '開運御守', 'me', 5000, ['me', 'weichi']),
];

test('旅程：9 天、5 個人，日期和幣別都要對', () => {
  assert.equal(checkTrip(trip), '');
  assert.equal(tripDays(trip), 9);
  assert.deepEqual(tripPeople(trip).map((p) => p.name), ['皓宇', 'Weichi', '吉伊', '兔兔', '小八']);
  assert.ok(checkTrip({ ...trip, end: '2026-12-25' }));
  assert.ok(checkTrip({ ...trip, start: '' }));
  assert.ok(checkTrip({ ...trip, name: ' ' }));
});

test('綁定 Gmail 的人登入後，會被認成那個成員', () => {
  assert.equal(whoAmI(trip, { uid: 'google-user', email: 'Weichi@Example.com' }), 'weichi');
  assert.equal(whoAmI(trip, { uid: 'me', email: '' }), 'me');
  assert.equal(whoAmI(trip, { uid: 'other', email: 'x@example.com' }), '');
  assert.equal(whoAmI(trip, { uid: 'other', email: '' }), '');
  assert.equal(cleanEmail(' A@B.com '), 'a@b.com');
  assert.ok(goodEmail('a.b@gmail.com') && !goodEmail('a@b') && !goodEmail('a b@c.com'));
});

test('每個人先付和該付的金額', () => {
  const t = memberTotals(bills, ids);
  assert.deepEqual(ids.map((id) => [t[id].paid, t[id].share]), [[5000, 27815], [15700, 22690], [20500, 25315], [75300, 25315], [0, 15365]]);
  assert.equal(ids.reduce((s, id) => s + t[id].share, 0), 116500);
});

test('結算：四個人都付給兔兔，合計 49,985 円', () => {
  const { net, transfers } = settleTrip(bills, [], ids);
  assert.deepEqual(net, { me: -22815, weichi: -6990, chi: -4815, tu: 49985, hachi: -15365 });
  assert.deepEqual(transfers, [{ from: 'me', to: 'tu', amount: 22815 }, { from: 'hachi', to: 'tu', amount: 15365 }, { from: 'weichi', to: 'tu', amount: 6990 }, { from: 'chi', to: 'tu', amount: 4815 }]);
  const after = settleTrip(bills, [{ from: 'me', to: 'tu', amount: 22815 }], ids);
  assert.equal(after.net.me, 0);
  assert.equal(after.transfers.length, 3);
});

test('每人金額不同時，照填的金額分', () => {
  const b = { ...bill('2026-12-27', '晚餐', 'me', 0, []), items: splitItems('晚餐', 3000, ids, { me: 1000, tu: 2000, chi: 0 }) };
  assert.equal(billTotal(b), 3000);
  assert.deepEqual(eatersOf(b), ['me', 'tu']);
  assert.equal(memberTotals([b], ids).tu.share, 2000);
});

test('分類和統計', () => {
  assert.deepEqual(bills.map((b) => tripCat(b.cat)), ['交通', '美食', '購物', '門票', '購物']);
  const s = tripStats(bills);
  assert.equal(s.total, 116500);
  assert.deepEqual(s.cats.map((c) => [c.name, c.total]), [['門票', 39800], ['美食', 35500], ['購物', 25500], ['交通', 15700]]);
  assert.equal(s.days.length, 5);
});

test('海外刷卡：手續費、回饋和實際付出', () => {
  // 10,000 元、手續費 1.5%、回饋 3%
  assert.deepEqual(swipe({ rate: 3, fee: 1.5, cap: 0 }, 10000), { twd: 10000, fee: 150, full: 300, back: 300, capped: false, net: 150, pay: 9850 });
  const capped = swipe({ rate: 3, fee: 1.5, cap: 200 }, 10000);
  assert.deepEqual([capped.back, capped.capped, capped.pay], [200, true, 9950]);
});

test('回饋上限跨多筆累計，依日期先後扣', () => {
  const card = { id: 'c', name: '測試卡', rate: 3, fee: 1.5, cap: 300 };
  const list = [{ ...bills[3], cardId: 'c' }, { ...bills[1], cardId: 'c' }, bills[0]];
  const [r] = cardReport([card], list, 'JPY', () => 0.2);
  // 12/28：35,500 円 → 7,100 元 → 回饋 213；12/31：39,800 円 → 7,960 元 → 原本 239，只剩 87
  assert.deepEqual(r.rows.map((x) => [x.bill.name, x.twd, x.fee, x.back]), [['敘敘院燒肉', 7100, 107, 213], ['迪士尼樂園門票', 7960, 119, 87]]);
  assert.deepEqual([r.twd, r.fee, r.back, r.net, r.left], [15060, 226, 300, 74, 0]);
  assert.equal(cardReport([card], list, 'JPY', () => 0)[0].rows.length, 0);
});

test('刷哪張最划算：會考慮手續費和剩下的上限', () => {
  const cards = [{ id: 'a', rate: 5, fee: 1.5, cap: 100 }, { id: 'b', rate: 2.8, fee: 1.5, cap: 0 }, { id: 'c', rate: 1, fee: 0, cap: 0 }];
  const reports = cardReport(cards, [], 'JPY', () => 0.2);
  assert.deepEqual(bestCard(reports, 1000).map((x) => x.card.id), ['a', 'b', 'c']);
  assert.deepEqual(bestCard(reports, 20000).map((x) => x.card.id), ['b', 'c', 'a']);
});

test('匯出的表格有每個人要付的金額', () => {
  const rows = tripCsv(trip, bills, [], () => 0.2).split('\r\n');
  assert.equal(rows.length, 6);
  assert.equal(rows[1], '2026-12-26,成田特快車票,交通,Weichi,15700,0.2,3140,,3140,3140,3140,3140,3140');
});
