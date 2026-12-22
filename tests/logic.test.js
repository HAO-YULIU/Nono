import test from 'node:test';
import assert from 'node:assert/strict';
import { allocate, balances, billShares, billTotal, groupOrders, lateMinutes, leaders, needsSettling, removeEater, settle, suggestPayer, validateBill, yearReview } from '../src/logic.js';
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
  const at = new Date(2026, 11, 20, 18).getTime();
  const meet = (id, place) => ({ id, createdAt: at, slotId: 's', slots: { s: at }, placeId: 'p', places: { p: { name: place } }, arrivals: { 傑: at + 12 * 60000, 華: at } });
  const old = { ...meet('c', '別家'), slots: { s: new Date(2025, 1, 1).getTime() } };
  const r = yearReview([meet('a', '阿明熱炒'), meet('b', '阿明熱炒'), old], [{ ...food, meetId: 'a' }, { ...ktv, meetId: 'b' }, { ...ktv, meetId: 'c' }], 2026);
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
