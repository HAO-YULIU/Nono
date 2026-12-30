// 個人金融與資產管理：總覽、記帳、報表、股票、外幣、分期、固定支出和共用權限。
// owner 是這份資料的主人；看別人分享的資料時，用的是同一組畫面，只是依權限收起不能按的東西。
import { useEffect, useState } from 'react';
import { ask, askDelete, copyText } from './ask.jsx';
import { Bars, Spark, Split, TwoBars } from './Chart.jsx';
import { dateInput, incomeVsSpend, monthKey, monthParts, monthReport, noonOf } from './diary.js';
import { Choice, Fixed, Ledger, exportLedger, sure } from './Ledger.jsx';
import { useQuotes, useRates, getQuotes } from './quotes.js';
import { CURRENCIES, currencyName, digitsOf, rateOn, rateText, readMoney, showMoney } from './rates.js';
import { Say } from './scenes.jsx';
import { drop, put, saveBook, soloBox, useDocument, useList, useSharedBooks } from './store.js';
import { useTheme } from './themes.jsx';
import { dayNumber } from './time.js';
import { cleanEmail, goodEmail } from './trip.js';
import { Loading, RateSource, Slip, dateText, dayText, money, tidy, useAction, useNow } from './ui.jsx';
import { MARKETS, checkLoan, cleanSymbol, loanPlan, overview, quoteId, showPrice, showShares } from './wealth.js';

const TABS = [['home', '總覽'], ['spend', '記帳'], ['report', '報表'], ['stock', '股票'], ['fx', '外幣'], ['loan', '分期'], ['fixed', '固定支出'], ['share', '共用']];
const OWN_ONLY = ['fixed', 'share'];
const twd = (n) => money(Math.round(n));
const two = (n) => n.toLocaleString('zh-TW', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signed = (n) => `${n > 0 ? '+' : n < 0 ? '-' : ''}${twd(Math.abs(n))}`;
/** 台灣的習慣：紅色是漲，綠色是跌；同時寫上正負號，不只靠顏色。 */
const tone = (n) => (n > 0 ? 'rise' : n < 0 ? 'fall' : '');
const CHECKED = 'kaizhuo-w-day';
/** 今天看過資產總覽了嗎？養角色領能量用。 */
export const checkedToday = (now) => { try { return localStorage.getItem(CHECKED) === String(dayNumber(now)); } catch { return false; } };

export default function Wealth({ user, uid, owner = uid, tab: asked }) {
  useTheme('camp');
  const own = owner === uid;
  const book = useDocument(own ? '' : `books/${owner}`);
  if (!own && book === undefined) return <Loading />;
  if (!own && !book) {
    return <main className="page"><nav className="back"><a href="#/w">回我的資產</a></nav><Slip title="看不到這份資料"><p>{user.verified ? `你現在用 ${user.email} 登入，對方還沒有把這個 Email 加進共用名單。` : '請先用 Google 登入，再請對方把你的 Gmail 加進共用名單。'}</p>
      {!user.verified && <a className="btn primary" href="#/me/account">用 Google 登入</a>}</Slip></main>;
  }
  return <Inside user={user} uid={uid} owner={owner} own={own} book={book} asked={asked} />;
}

function Inside({ user, uid, owner, own, book, asked }) {
  const run = useAction();
  const now = useNow();
  const box = soloBox(owner);
  const entries = useList(box.spends);
  const assets = useList(box.assets);
  const notes = useList(`users/${uid}/wishes`); // 每月上限和固定支出是私人的，看別人的資料時不會用到
  const lots = (assets || []).filter((a) => a.kind === 'lot');
  const ids = [...new Set(lots.map(quoteId))];
  const market = useQuotes(ids, (assets || []).filter((a) => a.kind === 'price'));
  const { rates, retry } = useRates();
  const canWrite = own || book.writers.includes(user.email.toLowerCase());
  const tabs = TABS.filter(([id]) => own || !OWN_ONLY.includes(id));
  const tab = tabs.some(([id]) => id === asked) ? asked : 'home';
  const base = own ? '#/w' : `#/b/${owner}`;
  if (entries === undefined || assets === undefined || (own && notes === undefined)) return <Loading />;
  if (!entries || !assets) return <main className="page"><nav className="back"><a href="#/">回大廳</a></nav><p className="slip error">讀不到這份資料。權限可能剛被改過，請重新整理再試。</p></main>;
  const sum = overview({ entries, assets, quotes: market.quotes, twd: rates?.twd, now });
  const props = { box, entries, assets, sum, market, rates, retry, run, now, canWrite, base, own, uid, user };
  return (
    <main className="page">
      <nav className="back"><a href="#/">回大廳</a></nav>
      {!own && <p className="hint">這是{book.name}分享給你的資料，你{canWrite ? '可以看，也可以新增和修改' : '只能看，不能修改'}。</p>}
      <div className="tabs wealth-tabs" role="tablist">{tabs.map(([id, name]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => { location.hash = `${base}/${id}`; }}>{name}</button>)}</div>
      {tab === 'home' && <Home {...props} />}
      {tab === 'spend' && <Ledger id="spend" box={box} entries={entries} notes={own ? notes || [] : []} me={owner} readOnly={!canWrite} shared={!own} />}
      {tab === 'report' && <Report {...props} />}
      {tab === 'stock' && <Stocks {...props} />}
      {tab === 'fx' && <Foreign {...props} />}
      {tab === 'loan' && <Loans {...props} />}
      {tab === 'fixed' && <Fixed box={box} entries={entries} notes={notes || []} me={uid} />}
      {tab === 'share' && <Share {...props} />}
    </main>
  );
}

const RateLine = ({ rates, retry, code = 'USD' }) => (
  <small>{rates === undefined ? '正在查匯率…' : rates ? <>1 {currencyName(code)} ≈ {rateText(rates.twd[code])} 台幣，{rates.date} 的匯率（<RateSource rates={rates} />）{rates.stale && '，現在連不上，先用上次的'}</> : <>現在查不到匯率。<button className="link" onClick={retry}>再試一次</button></>}</small>
);

function Home({ box, sum, market, rates, retry, run, canWrite, base, own, user, now }) {
  useEffect(() => { if (own) try { localStorage.setItem(CHECKED, String(dayNumber(now))); } catch { /* 無法儲存就算了 */ } }, []);
  const opening = async () => {
    const text = await ask({ title: '記帳以前就有的現金', text: '例如銀行存款。現金 ＝ 這個數字 ＋ 記帳的收入 － 支出。', label: '金額（元）', input: String(sum.opening), max: 12, yes: '儲存' });
    if (text === false) return;
    if (!/^-?\d{1,11}$/.test(tidy(text))) return run(async () => { throw Object.assign(new Error('bad'), { userMessage: '請輸入整數金額' }); });
    run.once(() => put(box, 'assets', { kind: 'open', amount: +tidy(text) }, 'open'), '現金改好了');
  };
  const href = { cash: `${base}/spend`, tw: `${base}/stock`, us: `${base}/stock`, fx: `${base}/fx` };
  return (
    <>
      <section className="net-card">
        <small>淨資產</small><h1 className="num" data-testid="net">{twd(sum.net)}<small> 元</small></h1>
        <dl><div><dt>總資產</dt><dd className="num" data-testid="total">{twd(sum.total)}</dd></div><div><dt>負債</dt><dd className="num" data-testid="debt">{twd(sum.debt)}</dd></div>
          {sum.stocks.length > 0 && <div><dt>股票損益</dt><dd className="num">{signed(sum.gain)}</dd></div>}</dl>
      </section>
      {sum.missing.length > 0 && !market.busy && rates !== undefined && <p className="hint">查不到{sum.missing.join('、')}。股票先用買進的成本算，外幣先不算進來。<button className="link" onClick={() => { market.refresh(); retry(); }}>再查一次</button></p>}
      <Slip title="錢放在哪裡"><Split label="資產分配" rows={sum.parts.map((p) => ({ id: p.id, name: p.name, value: p.amount, href: href[p.id] }))} />
        {sum.cash < 0 && <p className="hint">現金是負的，因為只記了支出。填上記帳以前就有的存款，數字才會對。</p>}
        {canWrite && <button className="link" onClick={opening}>{sum.opening ? `起始現金 ${twd(sum.opening)} 元，修改` : '填起始現金（例如銀行存款）'}</button>}</Slip>
      <Slip title="還沒還完的分期" note={sum.debt ? `還欠 ${twd(sum.debt)} 元` : ''}>
        {!sum.loans.length && <p className="muted">沒有分期。<a className="link" href={`${base}/loan`}>去試算</a></p>}
        <ul className="lines">{sum.loans.map(({ loan, paid, left, next }) => <li key={loan.id}><span className="grow">{loan.name}<small>付了 {paid}/{loan.months} 期{next && `，下一期 ${dayText(noonOf(next.date))} 要付 ${twd(next.pay)} 元`}</small></span><b className="num">{twd(left)}</b></li>)}</ul>
      </Slip>
      <p className="muted sources"><RateLine rates={rates} retry={retry} /></p>
      {own && <SharedWithMe user={user} />}
    </>
  );
}

/** 別人把理財資料分享給我時，在這裡打開。 */
export function SharedWithMe({ user }) {
  const books = useSharedBooks(user);
  if (!books?.length) return null;
  return <Slip title="別人分享給你的"><ul className="lines rows">{books.map((b) => <li key={b.id}><a href={`#/b/${b.id}`}><span className="grow"><b>{b.name}的資產</b><small>{b.writers.includes(user.email.toLowerCase()) ? '可以看和修改' : '只能看'}</small></span><span className="state">打開</span></a></li>)}</ul></Slip>;
}

function Report({ entries, now }) {
  const [back, setBack] = useState(0);
  const key = monthKey(now) - back;
  const { year, month } = monthParts(key);
  const r = monthReport(entries, key, now);
  const left = r.earned - r.spent;
  return (
    <>
      <Slip id="report" title="收支報表">
        <header className="month-nav"><button className="round-btn" aria-label="上個月" onClick={() => setBack(back + 1)}>‹</button><h2>{year} 年 {month} 月</h2><button className="round-btn" aria-label="下個月" disabled={back === 0} onClick={() => setBack(back - 1)}>›</button></header>
        <dl className="figures"><div><dt>收入</dt><dd className="num fine">{twd(r.earned)}</dd></div><div><dt>支出</dt><dd className="num">{twd(r.spent)}</dd></div><div><dt>結餘</dt><dd className={`num ${left < 0 ? 'late' : ''}`}>{twd(left)}</dd></div></dl>
        {r.earned > 0 && <p className="muted">{left >= 0 ? `這個月存下收入的 ${Math.round((left / r.earned) * 100)}%。` : `這個月花得比收入多 ${twd(-left)} 元。`}</p>}
      </Slip>
      <Slip title="支出分類" note={r.spent ? `共 ${twd(r.spent)} 元` : ''}>{r.cats.length ? <Bars rows={r.cats.map((c) => ({ id: c.id, name: c.name, value: c.total }))} total={r.spent} /> : <Say look="beer">這個月還沒有支出。</Say>}</Slip>
      <Slip title="最近 6 個月（元）"><TwoBars months={incomeVsSpend(entries, key)} /></Slip>
      {entries.length > 0 && <button className="btn" onClick={() => exportLedger(entries)}>匯出全部紀錄（Excel 可開）</button>}
    </>
  );
}

function Stocks({ box, assets, sum, market, rates, retry, run, canWrite }) {
  const blank = { market: 'TW', symbol: '', shares: '', price: '', date: dateInput(Date.now()) };
  const [f, setF] = useState(blank);
  const [open, setOpen] = useState(canWrite && !sum.stocks.length);
  const [error, setError] = useState('');
  const set = (more) => { setF((old) => ({ ...old, ...more })); setError(''); };
  const number = (text) => (/^\d{1,9}(\.\d{1,6})?$/.test(text) && +text > 0 ? +text : NaN);
  const add = async (e) => {
    e.preventDefault();
    if (run.busy) return;
    const symbol = cleanSymbol(f.market, f.symbol);
    const [shares, price] = [number(f.shares), number(f.price)];
    if (!symbol) return setError(f.market === 'TW' ? '台股代號是 4 到 6 碼數字，例如 2330' : '美股代號是英文，例如 MU');
    if (Number.isNaN(shares)) return setError('請輸入大於 0 的股數');
    if (Number.isNaN(price)) return setError('請輸入大於 0 的買進價格');
    if (Number.isNaN(noonOf(f.date))) return setError('請選買進日期');
    if (f.date > dateInput(Date.now())) return setError('買進日期不能是未來');
    const id = `${f.market}:${symbol}`;
    await run.once(async () => {
      const known = sum.stocks.find((h) => h.id === id);
      const quote = market.quotes[id] || (await getQuotes([id])).quotes[id];
      if (!known && !quote && !await ask({ title: `查不到 ${symbol} 的股價`, text: '可能是代號打錯，或現在連不上報價。還是要先記下來嗎？', yes: '先記下來', no: '我再看看' })) throw Object.assign(new Error('stop'), { userMessage: '還沒加入，請檢查代號' });
      const fx = f.market === 'US' ? await rateOn(f.date, 'USD') : null;
      await put(box, 'assets', { kind: 'lot', market: f.market, symbol, name: (quote?.name || known?.name || symbol).slice(0, 40), shares, price, date: f.date, ...(fx && { fx: fx.rate }) });
      setF({ ...blank, market: f.market });
      setOpen(false);
    }, '買進紀錄加好了');
  };
  const typePrice = async (h) => {
    const text = await ask({ title: `${h.name}現在的股價`, text: `查不到報價時才會用你填的價格（${h.currency === 'USD' ? '美元' : '台幣'}）。`, label: '每股價格', input: h.price ? String(h.price) : '', max: 12, yes: '儲存' });
    if (!text) return;
    const price = number(tidy(text));
    if (Number.isNaN(price)) return setError('股價請輸入大於 0 的數字');
    run.once(() => put(box, 'assets', { kind: 'price', market: h.market, symbol: h.symbol, price }, `px-${h.market}-${h.symbol}`), '股價填好了');
  };
  const show = (n, currency) => `${currency === 'USD' ? 'US$' : ''}${n.toLocaleString('zh-TW', { maximumFractionDigits: currency === 'USD' ? 2 : 0 })}`;
  const percent = sum.costPriced ? (sum.gain / sum.costPriced) * 100 : 0;
  return (
    <>
      <Slip id="stock" title="股票" note={sum.stocks.length ? `${sum.stocks.length} 檔` : ''}>
        {sum.stocks.length > 0 && <><dl className="figures"><div><dt>市值（台幣）</dt><dd className="num">{twd(sum.parts[1].amount + sum.parts[2].amount)}</dd></div><div><dt>還沒賣的損益</dt><dd className={`num ${tone(sum.gain)}`}>{signed(sum.gain)}<small> {percent > 0 && '+'}{percent.toFixed(2)}%</small></dd></div></dl>
          <div className="row links"><small>{market.busy ? '正在查最新股價…' : market.failed.length ? `查不到 ${market.failed.map((id) => id.split(':')[1]).join('、')} 的最新股價` : '股價已更新'}</small><button className="link" disabled={market.busy} onClick={() => { market.refresh(); retry(); }}>更新股價</button></div></>}
        {!sum.stocks.length && !canWrite && <p className="muted">沒有股票。</p>}
        {canWrite && !open && <button className="btn primary wide" onClick={() => setOpen(true)}><span aria-hidden="true">＋ </span>加一筆買進</button>}
        {canWrite && open && (
          <form className="stack panel" onSubmit={add} noValidate>
            <Choice label="市場" options={MARKETS.map(([id, name]) => [id, name])} value={f.market} onPick={(m) => set({ market: m, symbol: '' })} />
            <div className="dish-line even"><label>股票代號<input value={f.symbol} maxLength={10} autoCapitalize="characters" placeholder={f.market === 'TW' ? '例如：2330' : '例如：MU'} onChange={(e) => set({ symbol: e.target.value })} /></label>
              <label>買進日期<input type="date" max={dateInput(Date.now())} value={f.date} onChange={(e) => set({ date: e.target.value })} /></label></div>
            <div className="dish-line even"><label>股數<input value={f.shares} inputMode="decimal" placeholder="例如：10" onChange={(e) => set({ shares: tidy(e.target.value) })} /></label>
              <label>每股買進價（{f.market === 'US' ? '美元' : '元'}）<input value={f.price} inputMode="decimal" placeholder="0" onChange={(e) => set({ price: tidy(e.target.value) })} /></label></div>
            <p className="muted">同一檔分批買就分開記，會自動算平均成本。台股一張是 1,000 股。</p>
            {error && <p className="error" role="alert">{error}</p>}
            <div className="row"><button className="btn primary grow" disabled={run.busy}>{run.busy ? '查詢中…' : '記下來'}</button>{sum.stocks.length > 0 && <button type="button" className="btn" onClick={() => { setOpen(false); setError(''); }}>取消</button>}</div>
          </form>
        )}
      </Slip>
      {sum.stocks.map((h) => (
        <section key={h.id} className="slip holding" data-id={h.id}>
          <header><h2>{h.name}<small>{h.symbol}，{h.market === 'US' ? '美股' : '台股'}</small></h2><Spark closes={h.quote?.closes} />
            <b className="num">{h.price === null ? '查不到' : showPrice(h.price, h.currency)}{h.quote?.before > 0 && <small className={tone(h.price - h.quote.before)}>{h.price > h.quote.before ? '▲' : h.price < h.quote.before ? '▼' : ''}{Math.abs((h.price / h.quote.before - 1) * 100).toFixed(2)}%</small>}</b></header>
          <dl className="facts">
            <div><dt>股數</dt><dd className="num">{showShares(h.shares)}</dd></div><div><dt>平均成本</dt><dd className="num">{two(h.avg)}</dd></div>
            <div><dt>投入成本</dt><dd className="num">{show(h.cost, h.currency)}</dd></div><div><dt>現在市值</dt><dd className="num">{h.value === null ? '—' : show(h.value, h.currency)}</dd></div>
            <div><dt>損益</dt><dd className={`num ${tone(h.gain)}`}>{h.gain === null ? '—' : <>{h.gain > 0 ? '+' : h.gain < 0 ? '-' : ''}{show(Math.abs(h.gain), h.currency)}<small>{h.percent > 0 && '+'}{h.percent.toFixed(2)}%</small></>}</dd></div>
            {h.market === 'US' && <div><dt>市值（台幣）</dt><dd className="num">{h.valueTwd === null ? '—' : twd(h.valueTwd)}</dd></div>}
          </dl>
          {h.market === 'US' && h.gainTwd !== null && <p className="fx-split">換成台幣<b className={tone(h.gainTwd)}>{signed(h.gainTwd)} 元</b>：股價 <span className={tone(h.priceGain)}>{signed(h.priceGain)}</span>，匯率 <span className={tone(h.fxGain)}>{signed(h.fxGain)}</span></p>}
          <small>{h.quote ? `${h.quote.source}，${dateText(h.quote.at)}${h.quote.stale ? '，現在連不上，先用上次的' : ''}` : market.busy ? '正在查股價…' : '現在查不到股價'}{canWrite && (!h.quote || h.quote.manual || h.quote.stale) && !market.busy && <button className="link" onClick={() => typePrice(h)}>自己填股價</button>}</small>
          <details className="fold"><summary>買進紀錄 <span>{h.lots.length} 筆</span></summary><ul className="lines">{h.lots.map((l) => <li key={l.id}><span className="grow">{l.date.replaceAll('-', '/')}<small>{showShares(l.shares)} 股 × {showPrice(l.price, h.currency)}{l.fx && `，當天匯率 ${rateText(l.fx)}`}</small></span><b className="num">{show(l.shares * l.price, h.currency)}</b>
            {canWrite && <button className="link" aria-label={`刪除 ${l.date} 買進的 ${h.name}`} onClick={async () => { if (await askDelete(`${l.date.replaceAll('-', '/')} 的 ${showShares(l.shares)} 股`)) run(() => drop(box, 'assets', [l.id, ...(h.lots.length === 1 ? assets.filter((a) => a.kind === 'price' && quoteId(a) === h.id).map((a) => a.id) : [])]), '已刪除'); }}>刪除</button>}</li>)}</ul></details>
        </section>
      ))}
      {sum.stocks.some((h) => h.market === 'US') && <p className="muted sources"><RateLine rates={rates} retry={retry} /></p>}
      {sum.stocks.length > 0 && <p className="muted sources"><small>紅色是漲，綠色是跌。損益沒有扣手續費和稅。</small></p>}
    </>
  );
}

const MONEY = CURRENCIES.filter(([code]) => code !== 'TWD');
function Foreign({ box, sum, rates, retry, run, canWrite }) {
  const [f, setF] = useState({ currency: 'USD', amount: '', cost: '' });
  const [open, setOpen] = useState(canWrite && !sum.foreign.length);
  const [error, setError] = useState('');
  const [c, setC] = useState({ text: '100', from: 'USD', to: 'TWD' });
  const set = (more) => { setF((old) => ({ ...old, ...more })); setError(''); };
  const add = async (e) => {
    e.preventDefault();
    const amount = readMoney(f.amount, f.currency);
    if (Number.isNaN(amount)) return setError(digitsOf(f.currency) ? '請輸入大於 0 的金額，小數最多兩位' : '這個幣別沒有小數，請輸入大於 0 的整數');
    if (f.cost && !(/^\d{1,6}(\.\d{1,6})?$/.test(f.cost) && +f.cost > 0)) return setError('買進匯率請輸入大於 0 的數字，或留空');
    if (await run.once(() => put(box, 'assets', { kind: 'fx', currency: f.currency, amount, ...(f.cost && { cost: +f.cost }) }), '外幣加好了')) { setF({ currency: f.currency, amount: '', cost: '' }); setOpen(false); }
  };
  const from = rates?.twd[c.from];
  const to = rates?.twd[c.to];
  const typed = /^\d{1,12}(\.\d{1,4})?$/.test(c.text) ? +c.text : NaN;
  const result = from && to && !Number.isNaN(typed) ? (typed * from) / to : null;
  const pick = (key) => <select aria-label={key === 'from' ? '從哪個幣別' : '換成哪個幣別'} value={c[key]} onChange={(e) => setC({ ...c, [key]: e.target.value })}>{CURRENCIES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select>;
  return (
    <>
      <Slip id="fx" title="外幣" note={sum.foreign.length ? `約 ${twd(sum.parts[3].amount)} 元` : ''}>
        {!sum.foreign.length && !canWrite && <p className="muted">沒有外幣。</p>}
        <ul className="lines">{sum.foreign.map((x) => (
          <li key={x.currency} className="fx-row"><span className="grow"><b>{showMoney(x.amount, x.currency)}</b><small>{currencyName(x.currency)}{x.rate ? `，1 元換 ${rateText(x.rate)} 台幣` : ''}</small></span>
            <span className="end"><b className="num">{x.valueTwd === null ? '查不到匯率' : `${twd(x.valueTwd)} 元`}</b>{x.gainTwd !== null && <small className={tone(Math.round(x.gainTwd))}>匯差 {signed(x.gainTwd)}</small>}</span>
            {canWrite && x.items.map((item) => <button key={item.id} className="link" aria-label={`刪除 ${showMoney(item.amount, x.currency)}`} onClick={async () => { if (await askDelete(showMoney(item.amount, x.currency))) run(() => drop(box, 'assets', item.id), '已刪除'); }}>刪除{x.items.length > 1 && ` ${showMoney(item.amount, x.currency)}`}</button>)}</li>))}</ul>
        {canWrite && !open && <button className="btn primary wide" onClick={() => setOpen(true)}><span aria-hidden="true">＋ </span>加外幣</button>}
        {canWrite && open && (
          <form className="stack panel" onSubmit={add} noValidate>
            <div className="dish-line even"><label>幣別<select value={f.currency} onChange={(e) => set({ currency: e.target.value })}>{MONEY.map(([code, name]) => <option key={code} value={code}>{name}（{code}）</option>)}</select></label>
              <label>持有多少<input value={f.amount} inputMode="decimal" placeholder="例如：1850" onChange={(e) => set({ amount: tidy(e.target.value) })} /></label></div>
            <label>買進時的匯率（選填，填了會算匯差）<input value={f.cost} inputMode="decimal" placeholder={rates ? `現在是 ${rateText(rates.twd[f.currency])}` : ''} onChange={(e) => set({ cost: tidy(e.target.value) })} /></label>
            {error && <p className="error" role="alert">{error}</p>}
            <div className="row"><button className="btn primary grow" disabled={run.busy}>記下來</button>{sum.foreign.length > 0 && <button type="button" className="btn" onClick={() => setOpen(false)}>取消</button>}</div>
          </form>
        )}
        <RateLine rates={rates} retry={retry} />
      </Slip>
      <Slip title="匯率換算">
        <div className="converter"><input aria-label="金額" value={c.text} inputMode="decimal" onChange={(e) => setC({ ...c, text: tidy(e.target.value) })} />{pick('from')}<button type="button" className="round-btn" aria-label="對調" onClick={() => setC({ ...c, from: c.to, to: c.from })}>⇄</button>{pick('to')}</div>
        <p className="sum"><span>約等於</span><b data-testid="converted">{result === null ? '—' : `${result.toLocaleString('zh-TW', { maximumFractionDigits: digitsOf(c.to) || 0 })} ${currencyName(c.to)}`}</b></p>
      </Slip>
    </>
  );
}

function Loans({ box, sum, run, canWrite }) {
  const [f, setF] = useState({ name: '', principal: '', months: '12', apr: '0', fee: '0', start: dateInput(Date.now()) });
  const [error, setError] = useState('');
  const set = (more) => { setF((old) => ({ ...old, ...more })); setError(''); };
  const whole = (text) => (/^\d{1,10}$/.test(text) ? +text : NaN);
  const loan = { principal: whole(f.principal), months: whole(f.months), apr: /^\d{1,2}(\.\d{1,3})?$/.test(f.apr || '0') ? +(f.apr || 0) : NaN, fee: whole(f.fee || '0'), start: f.start };
  const wrong = f.principal ? checkLoan(loan) || (Number.isNaN(noonOf(f.start)) ? '請選第一期付款日' : '') : '';
  const plan = f.principal && !wrong ? loanPlan(loan) : null;
  const add = async (e) => {
    e.preventDefault();
    if (!f.principal) return setError('請輸入分期的金額');
    if (wrong) return setError(wrong);
    if (!f.name.trim()) return setError('請輸入這筆是什麼，例如手機');
    if (!await sure(loan.principal)) return;
    if (await run.once(() => put(box, 'assets', { kind: 'loan', name: f.name.trim(), ...loan }), '加進負債了')) set({ name: '', principal: '' });
  };
  return (
    <>
      <Slip id="loan" title="分期試算">
        <form className="stack" onSubmit={add} noValidate>
          <div className="dish-line even"><label>總金額（元）<input value={f.principal} inputMode="numeric" placeholder="例如：36000" onChange={(e) => set({ principal: tidy(e.target.value) })} /></label>
            <label>分幾期（月）<input value={f.months} inputMode="numeric" onChange={(e) => set({ months: tidy(e.target.value) })} /></label></div>
          <div className="chips" role="group" aria-label="常用期數">{['3', '6', '12', '24', '36'].map((n) => <button key={n} type="button" aria-pressed={f.months === n} onClick={() => set({ months: n })}>{n} 期</button>)}</div>
          <div className="dish-line even"><label>年利率 %（零利率填 0）<input value={f.apr} inputMode="decimal" onChange={(e) => set({ apr: tidy(e.target.value) })} /></label>
            <label>一次性手續費（元）<input value={f.fee} inputMode="numeric" onChange={(e) => set({ fee: tidy(e.target.value) })} /></label></div>
          {wrong && <p className="error" role="alert">{wrong}</p>}
          {plan && <section className="plan" aria-live="polite"><p>每個月付<b className="num" data-testid="monthly">{twd(plan.monthly)}<small> 元</small></b></p>
            <dl className="facts"><div><dt>總利息</dt><dd className="num">{twd(plan.interest)}</dd></div><div><dt>利息加手續費</dt><dd className="num">{twd(plan.extra)}</dd></div><div><dt>總共要付</dt><dd className="num">{twd(plan.total)}</dd></div></dl>
            {(plan.first !== plan.monthly || plan.last !== plan.monthly) && <small>除不盡的零頭：{[plan.first !== plan.monthly && `第一期 ${twd(plan.first)} 元`, plan.last !== plan.monthly && `最後一期 ${twd(plan.last)} 元`].filter(Boolean).join('，')}</small>}
            <details className="fold"><summary>每一期的明細</summary><div className="scroll"><table className="matrix wide-table"><thead><tr><th>期</th><th>付款日</th><th>要付</th><th>本金</th><th>利息</th><th>還欠</th></tr></thead><tbody>{plan.rows.map((x) => <tr key={x.no}><th scope="row">{x.no}</th><td>{x.date.slice(2).replaceAll('-', '/')}</td><td>{twd(x.pay)}</td><td>{twd(x.capital)}</td><td>{twd(x.interest)}</td><td>{twd(x.left)}</td></tr>)}</tbody></table></div></details></section>}
          {canWrite && <><div className="dish-line even"><label>這筆是什麼<input value={f.name} maxLength={40} placeholder="例如：手機" onChange={(e) => set({ name: e.target.value })} /></label><label>第一期付款日<input type="date" value={f.start} onChange={(e) => set({ start: e.target.value })} /></label></div>
            {error && error !== wrong && <p className="error" role="alert">{error}</p>}
            <button className="btn primary" disabled={run.busy}>加進我的負債</button></>}
        </form>
      </Slip>
      {sum.loans.length > 0 && <Slip title="我的分期" note={`還欠 ${twd(sum.debt)} 元`}>{sum.loans.map(({ loan: x, paid, left, next }) => (
        <article key={x.id} className="card-box"><header><h3>{x.name}<small>{twd(x.principal)} 元，{x.months} 期，年利率 {x.apr}%</small></h3><b className="num">{twd(left)}<small>還欠</small></b></header>
          <div className="meter" role="img" aria-label={`付了 ${paid} 期，共 ${x.months} 期`}><i style={{ width: `${(paid / x.months) * 100}%` }} /></div>
          <p className="muted">付了 {paid}/{x.months} 期{next ? `，下一期 ${dayText(noonOf(next.date))} 要付 ${twd(next.pay)} 元` : '，已經付完了'}</p>
          {canWrite && <button className="link" aria-label={`刪除 ${x.name}`} onClick={async () => { if (await askDelete(x.name, '會從負債裡拿掉。')) run(() => drop(box, 'assets', x.id), '已刪除'); }}>刪除</button>}</article>))}</Slip>}
    </>
  );
}

const ROLES = [['read', '可讀'], ['write', '可寫']];
/** 共用權限：可讀只能看，可寫還能新增、修改和刪除。由資料庫的安全規則把關，不是只把按鈕藏起來。 */
function Share({ uid, user, run }) {
  const saved = useDocument(`books/${uid}`);
  const profile = useDocument(`users/${uid}`);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('read');
  const [error, setError] = useState('');
  if (saved === undefined || !profile) return <Loading />;
  const book = { emails: saved?.emails || [], writers: saved?.writers || [] };
  const url = `${location.origin}${location.pathname}#/b/${uid}`;
  const save = (emails, writers, done) => run.once(() => saveBook(uid, { name: profile.name, emails, writers: writers.filter((w) => emails.includes(w)) }), done);
  const add = async (e) => {
    e.preventDefault();
    const mail = cleanEmail(email);
    if (!goodEmail(mail)) return setError('請輸入正確的 Email');
    if (mail === user.email.toLowerCase()) return setError('這是你自己的 Email');
    if (book.emails.includes(mail)) return setError('已經在名單裡了，直接改權限就好');
    if (book.emails.length >= 20) return setError('最多 20 個人');
    if (await save([...book.emails, mail], role === 'write' ? [...book.writers, mail] : book.writers, '加好了')) { setEmail(''); setError(''); }
  };
  return (
    <Slip id="share" title="共用權限" note={book.emails.length ? `${book.emails.length} 人` : '只有你看得到'}>
      <form className="stack panel" onSubmit={add} noValidate>
        <label>對方的 Gmail<input type="email" inputMode="email" autoCapitalize="none" value={email} maxLength={100} placeholder="例如：friend@gmail.com" onChange={(e) => { setEmail(e.target.value); setError(''); }} /></label>
        <Choice label="權限" options={ROLES} value={role} onPick={setRole} />
        <p className="muted">{role === 'read' ? '可讀：只能看，不能改。' : '可寫：可以看，也能新增、修改和刪除你的紀錄。'}</p>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn primary" disabled={run.busy}>加入名單</button>
      </form>
      <ul className="lines">{book.emails.map((mail) => {
        const writes = book.writers.includes(mail);
        return <li key={mail} className="share-row"><span className="grow">{mail}</span><Choice label={`${mail} 的權限`} options={ROLES} value={writes ? 'write' : 'read'} onPick={(next) => { if ((next === 'write') !== writes) save(book.emails, next === 'write' ? [...book.writers, mail] : book.writers.filter((w) => w !== mail), next === 'write' ? '改成可寫' : '改成可讀'); }} />
          <button className="link" aria-label={`移除 ${mail}`} onClick={async () => { if (await ask({ title: `不再分享給 ${mail}？`, text: '他馬上就看不到你的資料。', yes: '移除' })) save(book.emails.filter((m) => m !== mail), book.writers, '已移除'); }}>移除</button></li>;
      })}</ul>
      {book.emails.length > 0 && <button className="btn" onClick={() => run(() => copyText(url), '已複製連結')}>複製連結給對方</button>}
      <p className="muted">對方要用那個 Google 帳號登入。看得到的有記帳、報表、股票、外幣和分期；每月上限和固定支出不會分享。</p>
    </Slip>
  );
}
