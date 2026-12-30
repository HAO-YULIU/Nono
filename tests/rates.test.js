// 匯率和外幣金額；預期數字都是另外手算的，不是從程式抄來的。
import test from 'node:test';
import assert from 'node:assert/strict';
import { noonOf } from '../src/diary.js';
import { getRates, parseRates, rateOn, readMoney, showMoney, toTwd } from '../src/rates.js';

const near = (a, b, e = 0.005) => assert.ok(Math.abs(a - b) < e, `${a} 應該是 ${b}`);

test('金額：日圓沒有小數，美元到分', () => {
  assert.equal(readMoney('15700', 'JPY'), 15700);
  assert.ok(Number.isNaN(readMoney('15.5', 'JPY')));
  assert.equal(readMoney('12.5', 'USD'), 1250);
  assert.ok(Number.isNaN(readMoney('12.345', 'USD')) && Number.isNaN(readMoney('0', 'JPY')));
  assert.equal(showMoney(15700, 'JPY'), '¥15,700');
  assert.equal(showMoney(-1250, 'USD'), '-US$12.50');
  assert.equal(toTwd(1250, 'USD', 32), 400);
});

const fawaz = { date: '2026-12-29', usd: { usd: 1, twd: 33, jpy: 165, eur: 0.9375 } };
const open = { result: 'success', base_code: 'USD', time_last_update_unix: 1798502400, rates: { USD: 1, TWD: 33, JPY: 165 } };
const reply = (json, ok = true) => ({ ok, json: async () => json });

test('匯率：兩種來源都換成 1 外幣等於多少台幣', () => {
  near(parseRates(fawaz).twd.JPY, 0.2);
  near(parseRates(fawaz).twd.EUR, 35.2);
  near(parseRates(open).twd.USD, 33);
  assert.throws(() => parseRates({ usd: { twd: 0 } }));
});

test('匯率：第一個來源壞掉會換下一個，全部壞掉回傳 null', async () => {
  const asked = [];
  const r = await getRates('latest', { fetcher: async (url) => { asked.push(url); if (url.includes('er-api')) return reply(open); throw new Error('斷線'); } });
  assert.equal(r.source, 'ExchangeRate-API');
  assert.equal(asked.length, 3);
  assert.equal(await getRates('latest', { fetcher: async () => reply({}, false) }), null);
});

test('匯率：過去的日子用當天的，未來的日子用最新的，並說明用了哪一天', async () => {
  const fetcher = async (url) => reply(url.includes('2026-12-26') ? { date: '2026-12-26', usd: { usd: 1, twd: 32, jpy: 160 } } : fawaz);
  const now = noonOf('2026-12-30');
  const past = await rateOn('2026-12-26', 'USD', { fetcher, now });
  const future = await rateOn('2027-01-01', 'USD', { fetcher, now });
  assert.deepEqual([past.rate, past.date, future.rate, future.date], [32, '2026-12-26', 33, '2026-12-29']);
  assert.equal(await rateOn('2026-12-26', 'JPY', { fetcher: async () => { throw new Error('x'); }, now }), null);
});
