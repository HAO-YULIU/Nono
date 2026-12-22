import test from 'node:test';
import assert from 'node:assert/strict';
import { allocate, balances, billShares, billTotal, groupOrders, lateMinutes, leaders, needsSettling, removeEater, settle, suggestPayer, validateBill, yearReview } from '../src/logic.js';
import { POOL, checkSlot, doubtBill, nextStep, sameName, stageOf, badges, budgetResult, monthlyTotals, myBudget, splitTeams, withBudget, billsCsv, birthdayIn, waitingFor, currentMeet, countdown, foodMap, gameRanking, poolStatus, voteClosed } from '../src/logic.js';
import { DECKS, drawCard } from '../src/decks.js';
import { clockText, fromInput, phaseOf, taiwan, taiwanMidnight } from '../src/time.js';
import { makeMethod, mask, summarize } from '../src/pay.js';

const ids = ['明', '華', '美', '傑'];
const food = {
  name: '熱炒', payerId: '明', service: 82, discount: 0,
  items: [
    { name: '三杯雞', amount: 320, eaters: ids },
    { name: '蛤蜊湯', amount: 200, eaters: ids },
    { name: '啤酒', amount: 300, eaters: ['明', '華', '傑'] },
  ],
};
const ktv = { name: 'KTV', payerId: '華', service: 0, discount: 0, items: [{ name: '包廂', amount: 1200, eaters: ids }] };

const tw = (y, m, d, h = 0) => taiwanMidnight(y, m, d) + h * 3600000;

test('Story 6：逐項分帳含服務費，合計剛好', () => {
  assert.deepEqual(billShares(food, ids), { 明: 253, 華: 253, 美: 143, 傑: 253 });
  assert.equal(billTotal(food), 902);
});

test('Story 6：100 元三人分', () => {
  assert.deepEqual(allocate(100, [1, 1, 1, 0]), [34, 33, 33, 0]);
});

test('沒來的人從帳單扣掉，由其他人重新分', () => {
  const { items, emptied } = removeEater(food.items, '傑');
  assert.deepEqual(emptied, []);
  assert.deepEqual(billShares({ ...food, items }, ids), { 明: 357, 華: 356, 美: 189, 傑: 0 });
  assert.deepEqual(removeEater([{ name: '甜點', amount: 50, eaters: ['傑'] }], '傑').emptied, ['甜點']);
});

test('Story 7：合併結算三筆', () => {
  assert.deepEqual(settle(balances([food, ktv], [], ids), ids), [
    { from: '傑', to: '華', amount: 553 },
    { from: '美', to: '明', amount: 349 },
    { from: '美', to: '華', amount: 94 },
  ]);
});

test('已還的錢在重新結算時會保留', () => {
  const paid = [{ from: '傑', to: '華', amount: 553 }];
  const rest = settle(balances([food, ktv], paid, ids), ids);
  assert.equal(rest.reduce((s, t) => s + t.amount, 0), 443);
  assert.equal(needsSettling([food, ktv], [...paid, ...rest], ids), false);
  assert.equal(needsSettling([food], [...paid, ...rest], ids), true);
});

test('隨機帳單：分攤合計等於總額，結算後歸零', () => {
  let seed = 7;
  const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let i = 0; i < 500; i++) {
    const bill = {
      payerId: ids[rnd(4)], service: rnd(90), discount: 0,
      items: Array.from({ length: 1 + rnd(6) }, () => ({ amount: 1 + rnd(999), eaters: ids.filter((_, k) => k === 0 || rnd(2)) })),
    };
    bill.discount = rnd(billTotal(bill));
    const shares = Object.values(billShares(bill, ids));
    assert.equal(shares.reduce((a, b) => a + b, 0), billTotal(bill));
    assert.ok(shares.every((s) => s >= 0));
    assert.equal(needsSettling([bill], settle(balances([bill], [], ids), ids), ids), false);
  }
});

test('帳單檢查', () => {
  const bill = (item, rest) => ({ name: 'a', service: 0, discount: 0, items: [{ name: '菜', amount: 10, eaters: ['明'], ...item }], ...rest });
  assert.equal(validateBill(bill({})), '');
  for (const amount of [0, NaN, 1.5, -3]) assert.equal(validateBill(bill({ amount })), '請輸入大於 0 的整數金額');
  assert.match(validateBill(bill({ eaters: [] })), /請勾選誰有吃/);
  assert.equal(validateBill(bill({}, { discount: 11 })), '折扣不能超過總金額');
});

test('最高票與平手', () => {
  const o = [{ v: 2 }, { v: 2 }, { v: 1 }];
  assert.equal(leaders(o, (x) => x.v).length, 2);
  assert.deepEqual(leaders([{ v: 0 }], (x) => x.v), []);
});

test('Story 12：遲到分鐘', () => {
  const at = Date.UTC(2026, 11, 26, 10);
  assert.equal(lateMinutes(at, at - 2 * 60000), 0);
  assert.equal(lateMinutes(at, at + 12 * 60000), 12);
});

test('Story 13：建議欠最多的人先付', () => {
  assert.deepEqual(suggestPayer(balances([food, ktv], [], ids), ids), { id: '傑', owes: 553 });
  assert.equal(suggestPayer(balances([], [], ids), ids), null);
});

test('Story 14：點餐統計', () => {
  const list = groupOrders({ 明: '珍珠奶茶 微糖少冰', 美: '綠茶 無糖', 華: ' 珍珠奶茶  微糖少冰', 傑: ' ' });
  assert.deepEqual(list.map((o) => [o.text, o.ids.length]), [['珍珠奶茶 微糖少冰', 2], ['綠茶 無糖', 1]]);
});

test('Story 16：年度回顧', () => {
  const at = tw(2026, 12, 20, 18);
  const meet = (id, place) => ({ id, createdAt: at, slotId: 's', slots: { s: at }, placeId: 'p', places: { p: { name: place } }, arrivals: { 傑: at + 12 * 60000, 華: at }, absent: id === 'b' ? { 美: true } : {} });
  const old = { ...meet('c', '別家'), slots: { s: tw(2025, 2, 1) } };
  const r = yearReview([meet('a', '阿明熱炒'), meet('b', '阿明熱炒'), old], [{ ...food, meetId: 'a' }, { ...ktv, meetId: 'b' }, { ...ktv, meetId: 'c' }], 2026, { uid: '明', ids, now: at + 1 });
  assert.deepEqual(r.together, [['華', 2], ['傑', 2], ['美', 1]]);
  assert.deepEqual(r.advanced, [['華', 1200], ['明', 902]]);
  assert.equal(r.count, 2);
  assert.equal(r.spent, 2102);
  assert.deepEqual(r.places, [['阿明熱炒', 2]]);
  assert.deepEqual(r.late[0], ['傑', 24]);
});

test('收款方式：檢查銀行與帳號，摘要不含帳號', () => {
  assert.equal(makeMethod({ kind: 'bank', bank: '', account: '1234567890' }).error, '請選擇哪一家銀行');
  assert.equal(makeMethod({ kind: 'bank', bank: '808', account: '123' }).error, '銀行帳號應為 10 到 16 位數字');
  assert.ok(makeMethod({ kind: 'LINE Pay', bank: '', account: ' ' }).error);
  assert.ok(makeMethod({ kind: '現金', bank: '', account: '' }).method);
  const { method } = makeMethod({ kind: 'bank', bank: '808', account: '1234-567-890123' });
  assert.deepEqual(method, { label: '玉山銀行（808）', account: '1234567890123' });
  assert.equal(summarize([method, method, { label: 'LINE Pay', account: 'ming' }]), '玉山銀行（808）、LINE Pay');
  assert.equal(mask(method.account), '••••0123');
});

test('公費：付款不算誰欠誰，每人剩餘加總等於餘額', () => {
  const bill = { ...food, payerId: POOL };
  assert.deepEqual(balances([bill], [], ids), { 明: 0, 華: 0, 美: 0, 傑: 0 });
  const entries = ids.map((who) => ({ who, amount: 500 }));
  assert.deepEqual(poolStatus(entries, [bill, ktv], ids), { left: { 明: 247, 華: 247, 美: 357, 傑: 247 }, total: 1098 });
});

test('倒數、截止、計分、題庫', () => {
  const at = (d, h) => tw(2026, 12, d, h);
  assert.equal(countdown(at(25, 1), at(22, 23)), '還有 3 天');
  assert.equal(countdown(at(23, 1), at(22, 23)), '就在明天');
  assert.equal(countdown(at(22, 23), at(22, 20)), '就是今天');
  assert.equal(countdown(at(22, 18), at(22, 20)), '');
  assert.equal(voteClosed({ deadline: 0 }, 9), false);
  assert.equal(voteClosed({ deadline: 5 }, 5), true);
  assert.deepEqual(gameRanking({ a: { scores: { 明: 10, 華: 5 } }, b: { scores: { 明: -2, 華: 3, 美: 9 } } }).map((r) => [r.id, r.score, r.rank]), [['美', 9, 1], ['明', 8, 2], ['華', 8, 2]]);
  for (const kind of Object.keys(DECKS)) for (const r of [0, 0.5, 0.999]) assert.notEqual(drawCard(kind, DECKS[kind][0], () => r), DECKS[kind][0]);
});

test('美食清單：同一家店合併，還沒去的不算', () => {
  const m = (at, stars) => ({ slotId: 's', slots: { s: at }, placeId: 'p', places: { p: { name: '阿明熱炒' } }, ratings: { [at]: { stars, text: '' } } });
  const list = foodMap([m(1, 5), m(2, 4), m(99, 1)], 10);
  assert.deepEqual(list.map((x) => [x.name, x.visits, x.stars, x.last]), [['阿明熱炒', 2, 4.5, 2]]);
});

test('生日、還沒回覆、匯出帳目', () => {
  const now = tw(2026, 12, 22, 23);
  assert.equal(birthdayIn('', now), null);
  assert.equal(birthdayIn('12-22', now), 0);
  assert.equal(birthdayIn('12-25', now), 3);
  assert.equal(birthdayIn('01-01', now), 10);
  assert.equal(birthdayIn('12-21', now), 364);
  const people = ids.map((id) => ({ id, name: id }));
  const meet = { slots: { s: 1 }, slotId: '', places: { p: {} }, placeId: '', free: { 明: ['s'], 華: ['s'] }, votes: { 明: 'p' } };
  assert.deepEqual(waitingFor(meet, people).map((p) => p.id), ['華', '美', '傑']);
  assert.deepEqual(waitingFor({ ...meet, slotId: 's', placeId: 'p' }, people), []);
  const csv = billsCsv([{ ...food, name: '=1+1', meetId: 'a', createdAt: now }], [{ id: 'a', name: '吃,"飯"' }], people);
  assert.equal(csv, "日期,聚會,帳單,誰先付,總額,明,華,美,傑\r\n2026/12/22,\"吃,\"\"飯\"\"\",'=1+1,明,902,253,253,143,253");
});

test('台灣時間：不受裝置時區影響', () => {
  assert.equal(fromInput('2026-12-22T18:05'), Date.UTC(2026, 11, 22, 10, 5));
  assert.equal(clockText(Date.UTC(2026, 11, 22, 16, 5)), '00:05');
  assert.deepEqual(taiwan(Date.UTC(2026, 11, 31, 16)), { year: 2027, month: 1, day: 1, hour: 0, minute: 0 });
  assert.deepEqual([4.9, 5, 8.9, 9, 16.4, 16.5, 18.4, 18.5].map((h) => phaseOf(tw(2026, 12, 22, h))),
    ['night', 'morning', 'morning', 'day', 'day', 'dusk', 'dusk', 'night']);
});

test('大廳選出目前的聚會', () => {
  const m = (id, createdAt, at) => ({ id, createdAt, slotId: at ? 's' : '', slots: at ? { s: at } : {} });
  const H = 3600000;
  assert.equal(currentMeet([], 0), null);
  assert.equal(currentMeet([m('舊', 1, 1), m('明天', 2, 100 * H + 24 * H), m('剛開始', 3, 98 * H), m('沒定', 9)], 100 * H).id, '剛開始');
  assert.equal(currentMeet([m('舊', 1, 1), m('沒定', 2)], 100 * H).id, '沒定');
  assert.equal(currentMeet([m('舊', 1, 1), m('次舊', 2, 2)], 100 * H).id, '次舊');
});

test('每月花費：依台灣時間分月，跨年也接得起來', () => {
  const list = monthlyTotals([
    { at: tw(2026, 12, 31, 23), amount: 100 }, { at: tw(2027, 1, 1, 0), amount: 50 }, { at: tw(2026, 1, 1), amount: 999 },
  ], tw(2027, 1, 15));
  assert.deepEqual(list.map((m) => m.month), [8, 9, 10, 11, 12, 1]);
  assert.deepEqual(list.map((m) => m.total), [0, 0, 0, 0, 100, 50]);
});

test('預算投票：只留一個選項，不影響勾好的時段', () => {
  const meet = { free: { 明: ['s1', 'budget:400'], 華: ['budget:200'] }, slots: { s1: 1 }, places: {}, votes: {} };
  assert.deepEqual(withBudget(meet, '明', 600), ['s1', 'budget:600']);
  assert.deepEqual(withBudget(meet, '明', 0), ['s1']);
  assert.equal(myBudget(meet, '傑'), 0);
  const r = budgetResult(meet, ids);
  assert.equal(r.lowest, 200);
  assert.equal(r.total, 2);
  assert.deepEqual(waitingFor(meet, [{ id: '明' }, { id: '華' }]).map((p) => p.id), ['華'], '只選預算不算回覆時間');
});

test('分組：每人剛好一組，人數最多差 1', () => {
  const teams = splitTeams(['a', 'b', 'c', 'd', 'e'], 2);
  assert.deepEqual(teams.map((t) => t.length), [3, 2]);
  assert.deepEqual(teams.flat().sort(), ['a', 'b', 'c', 'd', 'e']);
});

test('徽章：並列都算，資格不到就沒有', () => {
  const at = tw(2026, 5, 1, 18);
  const m = (id, by, extra) => ({ id, by, createdAt: at, slotId: 's', slots: { s: at }, arrivals: {}, absent: {}, ratings: {}, games: {}, ...extra });
  const meets = [
    m('1', '明', { arrivals: { 明: at, 華: at + 600000 }, games: { g: { scores: { 明: 3, 華: 3 } } } }),
    m('2', '華', { arrivals: { 明: at - 1, 華: at }, absent: { 傑: true } }),
  ];
  const who = (data, now) => Object.fromEntries(badges(data, ids, now).map((b) => [b.id, b.who]));
  const got = who({ meets, bills: [food, ktv], transfers: [{ from: '傑', to: '華', amount: 1, paid: true }, { from: '美', to: '明', amount: 1, paid: false }] }, at + 1);
  assert.deepEqual(got, { full: ['明', '華', '美'], host: ['明', '華'], payer: ['華'], ontime: ['明'], clear: ['傑'], critic: [], gamer: ['明', '華'] });
  assert.ok(Object.values(who({ meets: [], bills: [], transfers: [] }, at)).every((x) => x.length === 0));
});

test('下一步：照進度一件一件提醒', () => {
  const now = tw(2026, 5, 1, 12);
  const at = now + 5 * 86400000;
  const m = { by: '明', slots: {}, slotId: '', free: {}, places: {}, placeId: '', votes: {}, arrivals: {}, absent: {}, deadline: 0 };
  const go = (meet, uid, extra = {}) => nextStep({ ...m, ...meet }, { uid, voters: [{ id: '明' }, { id: '華' }], canManage: uid === '明', bills: [], now, ...extra }).text;
  assert.match(go({}, '明'), /先加幾個時段/);
  assert.match(go({}, '華'), /等發起人/);
  const s = { slots: { s: at } };
  assert.match(go(s, '華'), /勾你有空/);
  assert.match(go({ ...s, free: { 華: ['s'] } }, '華'), /提名/);
  const p = { ...s, places: { p: { name: '店' } }, free: { 華: ['s'], 明: ['s'] } };
  assert.match(go(p, '華'), /投票/);
  assert.match(go({ ...p, votes: { 明: 'p' } }, '明'), /還有 1 人沒回覆/);
  assert.match(go({ ...p, votes: { 明: 'p', 華: 'p' } }, '明'), /選定時間/);
  const done = { ...p, slotId: 's', placeId: 'p' };
  assert.match(go(done, '華'), /當天再打開/);
  assert.match(go(done, '華', { now: at - 3600000 }), /我到了/);
  assert.match(go({ ...done, arrivals: { 華: at } }, '華', { now: at + 3600000 }), /記一筆帳/);
  assert.match(go(done, '華', { now: at + 3600000, bills: [food] }), /看誰要付/);
});

test('功能選單照現況先開對的分類', () => {
  const now = tw(2026, 5, 1, 12);
  const m = (ms) => ({ slotId: 's', slots: { s: ms } });
  assert.equal(stageOf(null, { now }), 'before');
  assert.equal(stageOf(m(now + 86400000), { now }), 'before');
  assert.equal(stageOf(m(now + 3600000), { now }), 'during');
  assert.equal(stageOf(m(now - 86400000), { now }), 'after');
  assert.equal(stageOf(m(now), { now, hasDebt: true }), 'money');
});

test('防呆：時段、同名、可疑帳單', () => {
  const now = tw(2026, 5, 1, 12);
  assert.ok(checkSlot(NaN, [], now).error);
  assert.ok(checkSlot(now + 1, [now + 1], now).error);
  assert.match(checkSlot(now - 1, [], now).warn, /已經過去/);
  assert.match(checkSlot(now + 400 * 86400000, [], now).warn, /年份/);
  assert.deepEqual(checkSlot(now + 86400000, [], now), {});
  assert.ok(sameName('ＫＴＶ 好樂迪', 'ktv好樂迪'));
  assert.ok(!sameName('小明', '小華'));
  const bill = (name, amount) => ({ name, items: [{ name, amount, eaters: ['明', '華'] }], service: 0, discount: 0 });
  assert.equal(doubtBill(bill('晚餐', 800), [bill('午餐', 800)]), '');
  assert.match(doubtBill(bill('晚餐', 800), [bill('晚餐', 800)]), /重複/);
  assert.match(doubtBill(bill('晚餐', 80000), []), /多打一個 0/);
});
