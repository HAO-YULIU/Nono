// 用老師期末報告的測試資料對答案；預期數字都是另外手算的，不是從程式抄來的。
import test from 'node:test';
import assert from 'node:assert/strict';
import { getRates, parseRates, rateOn, readMoney, showMoney, toTwd } from '../src/rates.js';
import { addMonths, checkLoan, cleanSymbol, foreignCash, holdings, ledgerNet, loanPlan, loanState, overview } from '../src/wealth.js';
import { catName, guessCat, guessInCat, incomeVsSpend, monthKey, monthReport, noonOf } from '../src/diary.js';

const near = (a, b, e = 0.005) => assert.ok(Math.abs(a - b) < e, `${a} 應該是 ${b}`);
const E = (day, name, amount, kind) => ({ id: name, name, amount, createdAt: noonOf(day), ...(kind ? { kind, cat: guessInCat(name) } : { cat: guessCat(name) }) });
const ledger = [
  E('2026-12-01', '薪資', 65600, 'in'), E('2026-12-03', '聚餐', 1350), E('2026-12-05', '交通', 1080), E('2026-12-06', '晚餐', 560),
  E('2026-12-08', '衣服', 680), E('2026-12-10', '卡拉OK', 5000), E('2026-12-12', '聖誕禮物', 2960), E('2026-12-15', '房租', 12000),
];
const lot = (market, symbol, name, shares, price, date, fx) => ({ kind: 'lot', market, symbol, name, shares, price, date, createdAt: 1, ...(fx && { fx }) });
const lots = [
  lot('TW', '2330', '台積電', 10, 2150, '2026-11-26'), lot('TW', '0050', '元大台灣50', 650, 93, '2026-11-06'), lot('TW', '0050', '元大台灣50', 175, 86, '2026-12-15'),
  lot('US', 'MU', '美光', 70, 770, '2026-07-29', 30), lot('US', 'MU', '美光', 50, 660, '2026-11-05', 32),
];
const quotes = { 'TW:2330': { price: 2300 }, 'TW:0050': { price: 90 }, 'US:MU': { price: 700 } };

test('老師的 8 筆收支：收入 65,600、支出 23,630、結餘 41,970，分類也對', () => {
  const r = monthReport(ledger, monthKey(noonOf('2026-12-20')), noonOf('2026-12-20'));
  assert.equal(r.earned, 65600);
  assert.equal(r.spent, 23630);
  assert.equal(ledgerNet(ledger), 41970);
  assert.deepEqual(Object.fromEntries(r.cats.map((c) => [c.name, c.total])), { 生活: 12000, 娛樂: 5000, 購物: 3640, 吃喝: 1910, 交通: 1080 });
  assert.equal(catName(ledger[0].cat), '薪資');
});

test('收入和支出分月比較，跨年也對', () => {
  const months = incomeVsSpend([...ledger, E('2027-01-02', '早餐', 100)], monthKey(noonOf('2027-01-05')), 3);
  assert.deepEqual(months.map((m) => [m.month, m.earned, m.spent]), [[11, 0, 0], [12, 65600, 23630], [1, 0, 100]]);
});

test('同一檔分批買進會合併，算出平均成本和損益', () => {
  const [tsmc, etf, mu] = holdings(lots, quotes, 33);
  assert.deepEqual([tsmc.shares, tsmc.cost, tsmc.gain], [10, 21500, 1500]);
  assert.deepEqual([etf.shares, etf.cost, etf.gain], [825, 75500, -1250]);
  near(etf.avg, 91.515);
  assert.deepEqual([mu.shares, mu.cost, mu.gain], [120, 86900, -2900]);
  near(mu.avg, 724.167);
  near(mu.percent, -3.337);
});

test('美股換成台幣，損益拆成股價和匯率兩塊，相加等於總損益', () => {
  const mu = holdings(lots, quotes, 33)[2];
  // 成本 53,900×30 + 33,000×32 = 2,673,000；市值 84,000×33 = 2,772,000
  assert.equal(mu.costTwd, 2673000);
  assert.equal(mu.valueTwd, 2772000);
  assert.equal(mu.gainTwd, 99000);
  assert.equal(mu.priceGain, -95700);
  assert.equal(mu.fxGain, 194700);
  assert.equal(mu.priceGain + mu.fxGain, mu.gainTwd);
});

test('外幣持有換算台幣：1,850 美元、250,000 日圓、5,000 歐元', () => {
  const list = [{ currency: 'USD', amount: 185000, cost: 32 }, { currency: 'JPY', amount: 250000 }, { currency: 'EUR', amount: 500000 }];
  const [usd, jpy, eur] = foreignCash(list, { USD: 33, JPY: 0.2, EUR: 35 });
  assert.deepEqual([usd.valueTwd, usd.gainTwd, jpy.valueTwd, jpy.gainTwd, eur.valueTwd], [61050, 1850, 50000, null, 175000]);
  assert.equal(foreignCash(list, null)[0].valueTwd, null);
});

test('資產總覽：總資產減負債等於淨資產，各項相加等於總資產', () => {
  const loan = { kind: 'loan', name: '手機', principal: 36000, months: 12, apr: 0, fee: 0, start: '2026-12-05' };
  const assets = [...lots, { kind: 'fx', currency: 'USD', amount: 185000 }, { kind: 'open', amount: 1000, createdAt: 1 }, loan];
  const o = overview({ entries: ledger, assets, quotes, twd: { USD: 33 }, now: noonOf('2026-12-30') });
  assert.deepEqual(o.parts.map((p) => p.amount), [42970, 23000 + 74250, 2772000, 61050]);
  assert.equal(o.total, 42970 + 97250 + 2772000 + 61050);
  assert.equal(o.debt, 33000);
  assert.equal(o.net, o.total - 33000);
  assert.deepEqual(o.missing, []);
  const blind = overview({ entries: ledger, assets, quotes: {}, twd: null, now: noonOf('2026-12-30') });
  assert.equal(blind.parts[1].amount, 97000); // 查不到股價時先用成本
  assert.equal(blind.parts[2].amount, 0); // 查不到匯率就不亂猜
  assert.ok(blind.missing.some((m) => m.includes('2330')) && blind.missing.some((m) => m.includes('匯率')));
});

test('分期：零利率除不盡的放第一期，加起來剛好', () => {
  const p = loanPlan({ principal: 10000, months: 3, apr: 0, fee: 90, start: '2026-12-31' });
  assert.deepEqual(p.rows.map((r) => r.pay), [3334, 3333, 3333]);
  assert.deepEqual(p.rows.map((r) => r.date), ['2026-12-31', '2027-01-31', '2027-02-28']);
  assert.deepEqual([p.total, p.extra, p.rows.at(-1).left], [10090, 90, 0]);
});

test('分期：有利率用本息平均攤還，本金還完剛好歸零', () => {
  // 120,000 元、年利率 6%、12 期：公式算出每月 10,328 元
  const p = loanPlan({ principal: 120000, months: 12, apr: 6, start: '2026-01-15' });
  assert.equal(p.monthly, 10328);
  assert.equal(p.rows[0].interest, 600);
  assert.equal(p.rows.reduce((t, r) => t + r.capital, 0), 120000);
  assert.equal(p.rows.at(-1).left, 0);
  assert.ok(Math.abs(p.last - p.monthly) <= 6);
  const s = loanState({ principal: 120000, months: 12, apr: 6, start: '2026-01-15' }, noonOf('2026-03-15'));
  assert.equal(s.paid, 3);
  assert.equal(s.left, p.rows[2].left);
  assert.equal(s.next.no, 4);
  assert.equal(loanState({ principal: 100, months: 1, start: '2026-01-15' }, noonOf('2026-01-14')).left, 100);
});

test('分期輸入錯誤會擋下來', () => {
  const ok = { principal: 1000, months: 3, apr: 0, fee: 0 };
  assert.equal(checkLoan(ok), '');
  for (const bad of [{ principal: 0 }, { principal: 1.5 }, { months: 0 }, { months: 2.5 }, { apr: -1 }, { apr: NaN }, { fee: -1 }, { principal: 2 }]) assert.ok(checkLoan({ ...ok, ...bad }), JSON.stringify(bad));
  assert.equal(addMonths('2027-12-31', 2), '2028-02-29');
});

test('股票代號整理', () => {
  assert.deepEqual([cleanSymbol('TW', ' ２３３０ '), cleanSymbol('TW', '0050.TW'), cleanSymbol('TW', '00679b'), cleanSymbol('US', 'mu'), cleanSymbol('US', 'BRK.B')], ['2330', '0050', '00679B', 'MU', 'BRK.B']);
  assert.deepEqual([cleanSymbol('TW', 'MU'), cleanSymbol('US', '2330'), cleanSymbol('US', 'a/b')], ['', '', '']);
});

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
