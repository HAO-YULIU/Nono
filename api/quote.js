// 查股價。瀏覽器不能直接問證券網站，所以由這支小程式代問，GitHub Pages 的網頁也用它。
// 先問 Yahoo 股市；問不到時，台股改用證交所和櫃買中心的收盤價，美股改用 Stooq。不需要登入，也不會收到任何個人資料。
const SITES = ['https://hao-yuliu.github.io', 'https://kaizhuo-tau.vercel.app', 'http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:4173'];
const VALID = { TW: /^\d{4,6}[A-Z]?$/, US: /^[A-Z]{1,5}([.-][A-Z]{1,2})?$/ };
const MAX = 20;

const ask = async (fetcher, url, type = 'json', ms = 7000) => {
  const res = await fetcher(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; kaizhuo-quote/1.0)', accept: '*/*' }, signal: AbortSignal.timeout(ms) });
  if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
  return res[type]();
};

async function yahoo(fetcher, code) {
  const json = await ask(fetcher, `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(code)}?range=1mo&interval=1d`);
  const r = json.chart?.result?.[0];
  if (!(r?.meta?.regularMarketPrice > 0)) throw new Error('沒有價格');
  const closes = (r.indicators?.quote?.[0]?.close || []).map((price, i) => [r.timestamp?.[i] * 1000, price]).filter(([at, price]) => at > 0 && price > 0);
  const at = r.meta.regularMarketTime * 1000;
  // 前一個交易日的收盤：最後一筆如果是今天的，就取前一筆。
  const day = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: r.meta.exchangeTimezoneName || 'UTC' }).format(ms);
  const before = closes.filter(([t]) => day(t) < day(at)).at(-1)?.[1] ?? null;
  return { price: r.meta.regularMarketPrice, before, at, currency: r.meta.currency, name: r.meta.shortName || r.meta.longName || '', closes, source: 'Yahoo 股市' };
}

/** 民國 1151229 換成那天台灣下午 1:30。 */
const rocDate = (text) => { const m = /^(\d{3})(\d{2})(\d{2})$/.exec(text || ''); return m ? Date.parse(`${+m[1] + 1911}-${m[2]}-${m[3]}T13:30:00+08:00`) : NaN; };
const lists = new Map();
/** 證交所、櫃買中心整份收盤價；一小時內不重複下載。 */
async function officialList(fetcher, now) {
  const saved = lists.get('tw');
  if (saved && now - saved.got < 3600000) return saved.rows;
  const [twse, tpex] = await Promise.allSettled([
    ask(fetcher, 'https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL'),
    ask(fetcher, 'https://www.tpex.org.tw/openapi/v1/tpex_mainboard_daily_close_quotes'),
  ]);
  const rows = new Map();
  const add = (code, name, close, date, source) => { const price = Number(String(close).replace(/,/g, '')); if (code) rows.set(code, { name, price: price > 0 ? price : null, at: rocDate(date), source }); };
  if (tpex.status === 'fulfilled') for (const x of tpex.value) add(x.SecuritiesCompanyCode, x.CompanyName, x.Close, x.Date, '櫃買中心');
  if (twse.status === 'fulfilled') for (const x of twse.value) add(x.Code, x.Name, x.ClosingPrice, x.Date, '證交所');
  if (rows.size) lists.set('tw', { got: now, rows });
  return rows;
}

async function stooq(fetcher, symbol) {
  const text = await ask(fetcher, `https://stooq.com/q/l/?s=${encodeURIComponent(symbol.toLowerCase().replace('.', '-'))}.us&f=sd2t2ohlcvn&h&e=csv`, 'text');
  const [, date, , , , , close, , name] = (text.trim().split(/\r?\n/)[1] || '').split(',');
  if (!(Number(close) > 0)) throw new Error('沒有價格');
  return { price: Number(close), before: null, at: Date.parse(`${date}T21:00:00Z`), currency: 'USD', name: name || '', closes: [], source: 'Stooq' };
}

/** 回傳 { quotes: { 'TW:2330': {...} }, failed: ['US:XXX'] } */
export async function quotesFor(ids, { fetcher = fetch, now = Date.now() } = {}) {
  const wanted = [...new Set(ids)].filter((id) => { const [market, symbol] = id.split(':'); return VALID[market]?.test(symbol); }).slice(0, MAX);
  const official = wanted.some((id) => id.startsWith('TW:')) ? officialList(fetcher, now).catch(() => new Map()) : null;
  const one = async (id) => {
    const [market, symbol] = id.split(':');
    const row = market === 'TW' ? (await official).get(symbol) : null;
    const tries = market === 'US' ? [() => yahoo(fetcher, symbol.replace('.', '-')), () => stooq(fetcher, symbol)] : [
      () => yahoo(fetcher, `${symbol}.TW`), () => yahoo(fetcher, `${symbol}.TWO`),
      () => { if (!(row?.price > 0)) throw new Error('沒有價格'); return { ...row, before: null, currency: 'TWD', closes: [] }; },
    ];
    for (const attempt of tries) {
      try {
        const q = await attempt();
        if (q.currency !== (market === 'US' ? 'USD' : 'TWD')) throw new Error(`幣別不對：${q.currency}`);
        return [id, { ...q, name: row?.name || q.name }];
      } catch (error) { console.warn('查不到股價', id, error.message); }
    }
    return [id, null];
  };
  const done = await Promise.all(wanted.map(one));
  return { quotes: Object.fromEntries(done.filter(([, q]) => q)), failed: done.filter(([, q]) => !q).map(([id]) => id) };
}

export default async function handler(req, res) {
  const { origin } = req.headers;
  if (SITES.includes(origin)) res.setHeader('access-control-allow-origin', origin);
  res.setHeader('vary', 'origin');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ quotes: {}, failed: [] });
  const ids = String(req.query.s || '').split(',').filter(Boolean);
  if (!ids.length) return res.status(400).json({ quotes: {}, failed: [] });
  const result = await quotesFor(ids);
  // 全部成功才讓中間的快取留著，不然會一直拿到失敗的結果。
  res.setHeader('cache-control', result.failed.length ? 'no-store' : 'public, s-maxage=60, stale-while-revalidate=300');
  return res.status(200).json(result);
}
export const clearLists = () => lists.clear();
