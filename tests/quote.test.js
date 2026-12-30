// 股價小程式：用假的回應測試，不連網路。
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import handler, { clearLists, quotesFor } from '../api/quote.js';

const now = Date.parse('2026-12-30T06:00:00Z');
const chart = (price, currency, name = 'X') => ({ chart: { result: [{ meta: { regularMarketPrice: price, regularMarketTime: now / 1000, currency, shortName: name, exchangeTimezoneName: 'Asia/Taipei' }, timestamp: [now / 1000 - 86400, now / 1000], indicators: { quote: [{ close: [price - 10, price] }] } }] } });
const ok = (body) => ({ ok: true, json: async () => body, text: async () => body });
const bad = (status) => ({ ok: false, status });
/** routes：網址片段 → 回應；沒列到的一律 404。 */
const net = (routes, seen = []) => async (url) => { seen.push(url); const hit = Object.entries(routes).find(([part]) => url.includes(part)); if (hit?.[1] instanceof Error) throw hit[1]; return hit ? hit[1] : bad(404); };
const TWSE = ok([{ Code: '2330', Name: '台積電', ClosingPrice: '2,300.0000', Date: '1151229' }, { Code: '0050', Name: '元大台灣50', ClosingPrice: '90.10', Date: '1151229' }]);
beforeEach(() => { clearLists(); console.warn = () => {}; });

test('台股和美股一起查，台股用中文名稱，並給前一天收盤', async () => {
  const { quotes, failed } = await quotesFor(['TW:2330', 'US:MU'], { now, fetcher: net({ '2330.TW?': ok(chart(2310, 'TWD', 'TSMC')), '/MU?': ok(chart(700, 'USD', 'Micron')), STOCK_DAY_ALL: TWSE }) });
  assert.deepEqual(failed, []);
  assert.deepEqual([quotes['TW:2330'].price, quotes['TW:2330'].before, quotes['TW:2330'].name, quotes['TW:2330'].source], [2310, 2300, '台積電', 'Yahoo 股市']);
  assert.deepEqual([quotes['US:MU'].price, quotes['US:MU'].name], [700, 'Micron']);
});

test('Yahoo 壞掉時，台股改用證交所收盤價，美股改用 Stooq', async () => {
  const { quotes, failed } = await quotesFor(['TW:2330', 'US:MU'], { now, fetcher: net({ yahoo: bad(429), STOCK_DAY_ALL: TWSE, stooq: ok('Symbol,Date,Time,Open,High,Low,Close,Volume,Name\r\nMU.US,2026-12-29,22:00:00,1,2,1,699.5,100,MICRON') }) });
  assert.deepEqual(failed, []);
  assert.deepEqual([quotes['TW:2330'].price, quotes['TW:2330'].source], [2300, '證交所']);
  assert.equal(quotes['TW:2330'].at, Date.parse('2026-12-29T13:30:00+08:00'));
  assert.deepEqual([quotes['US:MU'].price, quotes['US:MU'].source], [699.5, 'Stooq']);
});

test('全部查不到時老實說失敗，不給假的價格', async () => {
  const { quotes, failed } = await quotesFor(['TW:9999', 'US:ZZZZ'], { now, fetcher: net({ stooq: ok('Symbol,Date,Time,Open,High,Low,Close,Volume,Name\r\nZZZZ.US,N/D,N/D,N/D,N/D,N/D,N/D,N/D,ZZZZ'), yahoo: new Error('timeout') }) });
  assert.deepEqual(quotes, {});
  assert.deepEqual(failed.sort(), ['TW:9999', 'US:ZZZZ']);
});

test('幣別不對的資料不收', async () => {
  const { failed } = await quotesFor(['US:MU'], { now, fetcher: net({ '/MU?': ok(chart(700, 'TWD')) }) });
  assert.deepEqual(failed, ['US:MU']);
});

test('亂填的代號不會送出去，一次最多 20 檔', async () => {
  const seen = [];
  await quotesFor(['US:../etc', 'JP:7203', 'TW:abc', 'x'], { now, fetcher: net({}, seen) });
  assert.equal(seen.length, 0);
  const many = Array.from({ length: 30 }, (_, i) => `TW:${1000 + i}`);
  const { failed } = await quotesFor(many, { now, fetcher: net({}) });
  assert.equal(failed.length, 20);
});

test('只允許自己的網站跨網域使用', async () => {
  const call = async (origin, query = {}, method = 'GET') => {
    const out = { headers: {} };
    const res = { setHeader: (k, v) => { out.headers[k] = v; }, status: (s) => { out.status = s; return res; }, json: (b) => { out.body = b; return res; }, end: () => res };
    await handler({ method, headers: { origin }, query }, res);
    return out;
  };
  const mine = await call('https://hao-yuliu.github.io');
  assert.equal(mine.headers['access-control-allow-origin'], 'https://hao-yuliu.github.io');
  assert.equal(mine.status, 400);
  assert.equal((await call('https://evil.example')).headers['access-control-allow-origin'], undefined);
  assert.equal((await call('https://hao-yuliu.github.io', {}, 'POST')).status, 405);
});
