// 匯率：每天更新的公開資料。先問 currency-api（有歷史匯率），連不上再問 ExchangeRate-API（只有最新）。
// 一律換算成「1 單位外幣等於多少台幣」。取不到時回傳 null，由畫面說明，不自己猜數字。
import { dateInput } from './diary.js';

// 代號、名稱、符號、小數位數。金額都存成最小單位的整數（美元存「分」），加減才不會有誤差。
export const CURRENCIES = [
  ['JPY', '日圓', '¥', 0], ['USD', '美元', 'US$', 2], ['EUR', '歐元', '€', 2], ['KRW', '韓元', '₩', 0], ['CNY', '人民幣', 'CN¥', 2],
  ['HKD', '港幣', 'HK$', 2], ['THB', '泰銖', '฿', 2], ['SGD', '新加坡幣', 'S$', 2], ['GBP', '英鎊', '£', 2], ['AUD', '澳幣', 'A$', 2],
  ['VND', '越南盾', '₫', 0], ['MYR', '馬來西亞令吉', 'RM', 2], ['TWD', '新台幣', 'NT$', 0],
];
const find = (code) => CURRENCIES.find(([c]) => c === code) || [code, code, `${code} `, 2];
export const currencyName = (code) => find(code)[1];
export const symbolOf = (code) => find(code)[2];
export const digitsOf = (code) => find(code)[3];
export const toMinor = (value, code) => Math.round(value * 10 ** digitsOf(code));
export const fromMinor = (amount, code) => amount / 10 ** digitsOf(code);

/** 最小單位的整數寫成「¥15,700」「US$12.50」。 */
export const showMoney = (amount, code) => {
  const digits = digitsOf(code);
  return `${amount < 0 ? '-' : ''}${symbolOf(code)}${(Math.abs(amount) / 10 ** digits).toLocaleString('zh-TW', { minimumFractionDigits: amount % 10 ** digits ? digits : 0, maximumFractionDigits: digits })}`;
};
/** 使用者打的金額換成最小單位；格式不對或不是正數就回傳 NaN。 */
export function readMoney(text, code) {
  const digits = digitsOf(code);
  const ok = digits ? new RegExp(`^\\d{1,9}(\\.\\d{1,${digits}})?$`) : /^\d{1,10}$/;
  return ok.test(text) && +text > 0 ? toMinor(+text, code) : NaN;
}
/** 換成台幣整數；rate 是 1 單位外幣等於多少台幣。 */
export const toTwd = (amount, code, rate) => Math.round(fromMinor(amount, code) * rate);
export const rateText = (rate) => (rate >= 1 ? rate.toFixed(3) : rate.toFixed(4));

/** 兩種來源的回應整理成同一個樣子。格式不對就丟出錯誤，不收半套資料。 */
export function parseRates(json) {
  const usd = json?.usd || (json?.result === 'success' && json.base_code === 'USD' && Object.fromEntries(Object.entries(json.rates).map(([k, v]) => [k.toLowerCase(), v])));
  if (!usd || !(usd.twd > 0)) throw new Error('匯率資料格式不對');
  const twd = { TWD: 1 };
  for (const [code] of CURRENCIES) if (code !== 'TWD' && (code === 'USD' || usd[code.toLowerCase()] > 0)) twd[code] = usd.twd / (code === 'USD' ? 1 : usd[code.toLowerCase()]);
  const date = json.date || new Date(json.time_last_update_unix * 1000).toISOString().slice(0, 10);
  return { date, twd };
}

const SOURCES = [
  { name: 'currency-api', history: true, url: (day) => `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${day}/v1/currencies/usd.min.json` },
  { name: 'currency-api', history: true, url: (day) => `https://${day}.currency-api.pages.dev/v1/currencies/usd.min.json` },
  { name: 'ExchangeRate-API', history: false, url: () => 'https://open.er-api.com/v6/latest/USD' },
];
const KEY = 'kaizhuo-rates';
const HOUR = 3600000;
const readCache = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const writeCache = (day, value) => {
  try {
    const old = Object.entries(readCache()).sort((a, b) => b[1].got - a[1].got).slice(0, 40);
    localStorage.setItem(KEY, JSON.stringify({ ...Object.fromEntries(old), [day]: value }));
  } catch { /* 無法儲存就算了 */ }
};

/** 某一天的匯率；day 是 latest 或 2026-12-26。都連不上時，最新匯率用上次存的（標 stale），沒有就回傳 null。 */
export async function getRates(day = 'latest', { fetcher = fetch, now = Date.now() } = {}) {
  const saved = readCache()[day];
  if (saved && (day !== 'latest' || now - saved.got < 3 * HOUR)) return saved;
  for (const source of SOURCES.filter((s) => day === 'latest' || s.history)) {
    try {
      const res = await fetcher(source.url(day), { signal: AbortSignal.timeout(8000) });
      if (!res.ok) continue;
      const value = { ...parseRates(await res.json()), source: source.name, got: now };
      writeCache(day, value);
      return value;
    } catch (error) { console.warn('匯率讀取失敗', source.name, error.message); }
  }
  return saved ? { ...saved, stale: true } : null;
}

/** 某一天某個幣別的匯率。未來的日子還沒有匯率，先用最新的；date 說明實際用的是哪一天。 */
export async function rateOn(day, code, options = {}) {
  if (code === 'TWD') return { rate: 1, date: day, source: '' };
  const past = day && day < dateInput(options.now ?? Date.now()) ? await getRates(day, options) : null;
  const r = past || await getRates('latest', options);
  return r?.twd[code] ? { rate: r.twd[code], date: r.date, source: r.source } : null;
}
