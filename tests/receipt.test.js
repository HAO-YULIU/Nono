import test from 'node:test';
import assert from 'node:assert/strict';
import { noonOf } from '../src/diary.js';
import { receiptDraft } from '../src/receipt.js';

const trip = { currency: 'JPY', start: '2026-12-26', end: '2027-01-03' };
const now = noonOf('2026-12-30');
const read = (json, t = trip) => receiptDraft({ isReceipt: true, name: '一蘭拉麵', total: 1980, currency: 'JPY', date: '2026-12-29', ...json }, t, now);

test('拍收據：讀清楚就全部填好', () => {
  assert.deepEqual(read(), { draft: { name: '一蘭拉麵', amount: '1980', date: '2026-12-29' }, note: '' });
  assert.equal(read({ total: 12.5, currency: 'USD' }, { ...trip, currency: 'USD' }).draft.amount, '12.5');
});
test('拍收據：看錯或沒看清楚的欄位不填，並說明', () => {
  assert.match(read({ total: 0 }).note, /金額沒看清楚/);
  assert.equal(read({ total: 1980.5 }).draft.amount, undefined, '日圓沒有小數');
  assert.match(read({ currency: 'TWD' }).note, /收據寫的是新台幣/);
  assert.equal(read({ currency: 'TWD' }).draft.amount, undefined);
  for (const date of ['2027-05-01', '2019-01-01', '12/29', '2026-13-40']) assert.equal(read({ date }).draft.date, undefined, date);
});
test('拍收據：不是收據就不記', () => {
  assert.ok(receiptDraft({ isReceipt: false }, trip, now).error);
  assert.ok(receiptDraft(null, trip, now).error);
  assert.ok(read({ name: '', total: 0 }).error);
});
