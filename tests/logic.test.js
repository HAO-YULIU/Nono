import test from 'node:test';
import assert from 'node:assert/strict';
import { allocate, balances, billShares, billTotal, leaders, makeIcs, needsSettling, settle, validateBill } from '../src/logic.js';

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

test('Story 5：逐項分帳含服務費，合計剛好', () => {
  assert.deepEqual(billShares(food, ids), { 明: 253, 華: 253, 美: 143, 傑: 253 });
  assert.equal(billTotal(food), 902);
});

test('Story 5：100 元三人分', () => {
  assert.deepEqual(allocate(100, [1, 1, 1, 0]), [34, 33, 33, 0]);
});

test('Story 6：結算三筆', () => {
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

test('行事曆檔案', () => {
  const ics = makeIcs({ id: 'x', name: '期末,熱炒', at: Date.UTC(2027, 0, 9, 10), place: '阿明熱炒' }, 0);
  assert.match(ics, /DTSTART:20270109T100000Z/);
  assert.match(ics, /SUMMARY:期末\\,熱炒/);
  assert.match(ics, /LOCATION:阿明熱炒/);
});
