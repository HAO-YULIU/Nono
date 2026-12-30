// 旅遊分帳：建立旅程和成員、記支出、結算、信用卡海外回饋、統計。
import { useEffect, useRef, useState } from 'react';
import { ask, askDelete, copyText } from './ask.jsx';
import { Avatar, COLORS, LOOKS, Stamp } from './art.jsx';
import { Bars } from './Chart.jsx';
import { dateInput, noonOf } from './diary.js';
import { Choice } from './Ledger.jsx';
import { billShares, billTotal, sameName } from './logic.js';
import { useRates } from './useRates.js';
import { agree, agreed, askAI, hasAI, photoPart } from './ai.js';
import { RECEIPT_ASK, receiptDraft, receiptSchema } from './receipt.js';
import { Pass, tripState } from './Pass.jsx';
import { placeOf } from './places.js';
import { postcard } from './postcard.js';
import { parseSay } from './say.js';
import { Scenery } from './scenery.jsx';
import { Weather } from './Weather.jsx';
import { CURRENCIES, currencyName, digitsOf, fromMinor, rateOn, rateText, readMoney, showMoney, toTwd } from './rates.js';
import { Icon, Say } from './scenes.jsx';
import { changeTrip, createTrip, deleteTrip, newId, payTrip, removeCard, removeTripBill, saveCard, saveTripBill, unpayTrip, useDocument, useList, useTrips } from './store.js';
import { useTheme } from './themes.jsx';
import { TRIP_CATS, bestCard, cardReport, checkTrip, cleanEmail, eatersOf, goodEmail, guessTripCat, memberTotals, settleTrip, splitItems, tripCat, tripCsv, tripDays, tripPeople, tripStats, whoAmI } from './trip.js';
import { Check, Loading, RateSource, Slip, dayText, money, saveCsv, tidy, useAction, useNow } from './ui.jsx';

const TABS = [['bills', '支出'], ['settle', '結算'], ['cards', '信用卡'], ['stats', '統計'], ['people', '成員']];
const dayOf = (day) => dayText(noonOf(day));
const spanText = (t) => `${t.start.replaceAll('-', '/')} 到 ${t.end.replaceAll('-', '/')}`;
const face = (p) => ({ photo: '', ...p });
const lookAt = (i) => ({ look: LOOKS[i % LOOKS.length][0], color: COLORS[i % COLORS.length][0] });

/** 加成員的一行：名稱，和選填的 Gmail。 */
function AddMember({ taken, emails, onAdd }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const add = async () => {
    const mail = cleanEmail(email);
    if (!name.trim()) return setError('請輸入成員名稱');
    if (taken.some((n) => sameName(n, name))) return setError('已經有同名的成員，請換一個好分辨的名字');
    if (mail && !goodEmail(mail)) return setError('Email 格式不正確');
    if (mail && emails.includes(mail)) return setError('這個 Email 已經綁定別的成員了');
    if (await onAdd({ name: name.trim(), email: mail }) !== false) { setName(''); setEmail(''); setError(''); }
  };
  const enter = (e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); add(); } };
  return (
    <div className="stack panel">
      <div className="dish-line even">
        <label>成員名稱<input value={name} maxLength={20} placeholder="例如：吉伊" onKeyDown={enter} onChange={(e) => { setName(e.target.value); setError(''); }} /></label>
        <label>Gmail（選填）<input type="email" inputMode="email" autoCapitalize="none" value={email} maxLength={100} placeholder="綁定後他也能記帳" onKeyDown={enter} onChange={(e) => { setEmail(e.target.value); setError(''); }} /></label>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <button type="button" className="btn" onClick={add}>加這個人</button>
    </div>
  );
}

function TripFields({ f, set }) {
  return (
    <>
      <label>旅程名稱<input value={f.name} maxLength={40} placeholder="例如：日本東京跨年" onChange={(e) => set({ name: e.target.value })} /></label>
      <div className="dish-line even">
        <label>開始日期<input type="date" value={f.start} onChange={(e) => set({ start: e.target.value, ...(!f.end || f.end < e.target.value ? { end: e.target.value } : {}) })} /></label>
        <label>結束日期<input type="date" value={f.end} min={f.start} onChange={(e) => set({ end: e.target.value })} /></label>
      </div>
    </>
  );
}

/** 旅程清單和建立新旅程。 */
export function Trips({ user, uid, profile }) {
  useTheme('beach');
  const run = useAction();
  const now = useNow();
  const trips = useTrips(user);
  const [open, setOpen] = useState(null);
  const [f, setF] = useState({ name: '', start: '', end: '', currency: 'JPY' });
  const [members, setMembers] = useState([]);
  const [error, setError] = useState('');
  const set = (more) => { setF((old) => ({ ...old, ...more })); setError(''); };
  if (trips === undefined) return <Loading />;
  const show = open ?? !trips?.length;
  const create = async (e) => {
    e.preventDefault();
    const wrong = checkTrip(f);
    if (wrong) return setError(wrong);
    const all = [{ id: uid, name: profile.name, email: user.verified ? cleanEmail(user.email) : '', look: profile.look, color: profile.color }, ...members.map((m, i) => ({ ...m, ...lookAt(i) }))];
    run.once(async () => { location.hash = `#/trip/${await createTrip(uid, { ...f, name: f.name.trim() }, all)}`; }, '旅程建好了');
  };
  return (
    <main className="page">
      <nav className="back"><a href="#/">回大廳</a></nav>
      <Slip id="trips" title="旅遊分帳" note={trips?.length ? `${trips.length} 趟` : ''}>
        {trips === null && <p className="error">讀不到旅程，請重新整理再試。</p>}
        {trips?.map((t) => (
          <a key={t.id} className="ticket trip-ticket" href={`#/trip/${t.id}`}>
            <span className="view"><Scenery thumb scene={placeOf(t).scene} phase="day" />{t.end < dateInput(now) && <i className="visa" aria-hidden="true">{t.end.slice(2, 7).replace('-', '/')}<b>到此一遊</b></i>}</span><span className="grow"><strong>{t.name}</strong><small>{spanText(t)}</small><small>{tripState(t, now)}，{Object.keys(t.people).length} 人{t.owner !== uid && '，別人分享給你的'}</small></span><b className="code">{t.currency}</b>
          </a>
        ))}
        {!show && <button className="btn primary wide" onClick={() => setOpen(true)}><span aria-hidden="true">＋ </span>建立新旅程</button>}
      </Slip>
      {show && (
        <Slip title="建立新旅程">
          <form className="stack" onSubmit={create} noValidate>
            <TripFields f={f} set={set} />
            <label>花費的幣別<select value={f.currency} onChange={(e) => set({ currency: e.target.value })}>{CURRENCIES.map(([code, name]) => <option key={code} value={code}>{name}（{code}）</option>)}</select></label>
            <div className="field"><span className="field-name">成員（{members.length + 1} 人）</span>
              <ul className="lines">
                <li><Avatar person={profile} size={38} label={false} /><span className="grow">{profile.name}<small>你自己</small></span></li>
                {members.map((m, i) => <li key={m.name}><Avatar person={face({ ...m, ...lookAt(i) })} size={38} label={false} /><span className="grow">{m.name}{m.email && <small>綁定 {m.email}</small>}</span>
                  <button type="button" className="link" aria-label={`移除 ${m.name}`} onClick={() => setMembers(members.filter((x) => x !== m))}>移除</button></li>)}
              </ul>
            </div>
            <AddMember taken={[profile.name, ...members.map((m) => m.name)]} emails={[cleanEmail(user.email), ...members.map((m) => m.email)].filter(Boolean)} onAdd={(m) => setMembers([...members, m])} />
            {error && <p className="error" role="alert">{error}</p>}
            <div className="row"><button className="btn primary grow" disabled={run.busy}>建立旅程</button>{trips?.length > 0 && <button type="button" className="btn" onClick={() => setOpen(false)}>取消</button>}</div>
          </form>
        </Slip>
      )}
    </main>
  );
}

export default function Trip({ user, uid, tid, view }) {
  useTheme('beach');
  const trip = useDocument(`trips/${tid}`);
  if (trip === undefined) return <Loading />;
  if (!trip) {
    return <main className="page"><nav className="back"><a href="#/trips">回旅遊分帳</a></nav><Slip title="打不開這趟旅程"><p>連結可能打錯了，或是你還不是這趟旅程的成員。</p>
      <p className="muted">{user.verified ? `你現在用 ${user.email} 登入。請建立旅程的人把這個 Email 綁到你的名字上。` : '請先用 Google 登入，再請建立旅程的人把你的 Gmail 綁到你的名字上。'}</p>
      {!user.verified && <a className="btn primary" href="#/me/account">用 Google 登入</a>}</Slip></main>;
  }
  return <Aboard trip={trip} user={user} uid={uid} view={view} />;
}

function Aboard({ trip, user, uid, view }) {
  const run = useAction();
  const now = useNow();
  const path = `trips/${trip.id}`;
  const bills = useList(`${path}/bills`);
  const paid = useList(`${path}/paid`);
  const cards = useList(`${path}/cards`);
  const { rates, retry } = useRates();
  if (bills === undefined || paid === undefined || cards === undefined) return <Loading />;
  if (!bills || !paid || !cards) return <main className="page"><p className="slip error">讀不到這趟旅程的帳，請重新整理再試。</p></main>;
  const tab = TABS.some(([id]) => id === view) ? view : 'bills';
  const people = tripPeople(trip).map(face);
  const latest = trip.currency === 'TWD' ? 1 : rates?.twd[trip.currency] || 0;
  const rateOf = (b) => b.rate || latest;
  const me = whoAmI(trip, user);
  const props = { trip, user, uid, me, people, bills, paid, cards, latest, rateOf, run, code: trip.currency, isOwner: trip.owner === uid };
  const total = bills.reduce((t, b) => t + billTotal(b), 0);
  const totalTwd = bills.reduce((t, b) => t + toTwd(billTotal(b), trip.currency, rateOf(b)), 0);
  return (
    <main className="page">
      <nav className="back"><a href="#/trips">回旅遊分帳</a></nav>
      <header className="pass"><Pass as="h1" trip={trip} now={now}><small>總花費</small><b className="num" data-testid="total">{showMoney(total, trip.currency)}</b>{trip.currency !== 'TWD' && totalTwd > 0 && <small>約合台幣 {money(totalTwd)} 元</small>}</Pass></header>
      {trip.currency !== 'TWD' && <p className="pass-rate"><small>{rates === undefined ? '正在查匯率…' : latest ? <>1 {currencyName(trip.currency)} ≈ {rateText(latest)} 台幣，{rates.date} 的匯率（<RateSource rates={rates} />）{rates.stale && '，現在連不上，先用上次的'}</> : <>現在查不到匯率，台幣金額先不顯示。<button className="link" onClick={retry}>再試一次</button></>}</small></p>}
      <div className="tabs" role="tablist">{TABS.map(([id, name]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => { location.hash = `#/trip/${trip.id}/${id}`; }}>{name}</button>)}</div>
      {tab === 'bills' && <Bills {...props} weather={<Weather trip={trip} now={now} />} />}
      {tab === 'settle' && <Settle {...props} />}
      {tab === 'cards' && <Cards {...props} />}
      {tab === 'stats' && <Stats {...props} total={total} totalTwd={totalTwd} />}
      {tab === 'people' && <People {...props} />}
    </main>
  );
}

function Bills(props) {
  const { trip, people, bills, code, cards, rateOf, run } = props;
  const [editing, setEditing] = useState(null);
  const nameOf = (id) => people.find((p) => p.id === id)?.name || '';
  const days = [...new Set(bills.map((b) => b.date))].sort().reverse();
  const ids = people.map((p) => p.id);
  return (
    <>
      {editing === 'new' || editing?.draft ? <BillForm key={editing.draft ? 'draft' : 'new'} {...props} draft={editing.draft} note={editing.note} onClose={() => setEditing(null)} />
        : <><button className="btn primary wide" onClick={() => setEditing('new')}><span aria-hidden="true">＋ </span>記一筆支出</button><Quick {...props} onDraft={(draft) => setEditing({ draft })} />{hasAI && <Snap {...props} onDraft={(draft, note) => setEditing({ draft, note })} />}</>}
      {!editing && props.weather}
      {!bills.length && !editing && <Say look="shrimp">還沒有支出。誰先付了錢，就記一筆。</Say>}
      {days.map((day) => {
        const list = bills.filter((b) => b.date === day).sort((a, b) => b.createdAt - a.createdAt);
        return (
          <section key={day} className="slip">
            <h2 className="sub"><span>{dayOf(day)}</span><b className="num">{showMoney(list.reduce((t, b) => t + billTotal(b), 0), code)}</b></h2>
            {list.map((b) => {
              if (editing === b.id) return <BillForm key={b.id} {...props} bill={b} onClose={() => setEditing(null)} />;
              const eaters = eatersOf(b);
              const shares = billShares(b, ids);
              const each = [...new Set(eaters.map((id) => shares[id]))];
              return (
                <article key={b.id} className="trip-bill">
                  <header><span className="cat"><Icon name={`trip-${tripCat(b.cat) === '其他' ? 'etc' : b.cat}`} /></span><h3>{b.name}<small>{tripCat(b.cat)}，{nameOf(b.payerId)}先付{b.cardId && cards.some((c) => c.id === b.cardId) && `，刷${cards.find((c) => c.id === b.cardId).name}`}</small></h3>
                    <b className="num">{showMoney(billTotal(b), code)}{code !== 'TWD' && rateOf(b) > 0 && <small>約 {money(toTwd(billTotal(b), code, rateOf(b)))} 元</small>}</b></header>
                  <p>{eaters.length === people.length ? `全部 ${people.length} 人` : eaters.map(nameOf).join('、')}{each.length === 1 ? `，每人 ${showMoney(each[0], code)}` : <small>{eaters.map((id) => `${nameOf(id)} ${showMoney(shares[id], code)}`).join('、')}</small>}</p>
                  <div className="tools"><button className="tool" aria-label={`修改 ${b.name}`} onClick={() => setEditing(b.id)}><Icon name="edit" /></button>
                    <button className="tool" aria-label={`刪除 ${b.name}`} onClick={async () => { if (await askDelete(b.name, '大家要付的錢會重新計算。')) run(() => removeTripBill(trip.id, b.id), '已刪除'); }}><Icon name="trash" /></button></div>
                </article>
              );
            })}
          </section>
        );
      })}
    </>
  );
}

const Speech = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
/** 打一句話或用說的，拆成一筆支出；填好後還是要自己看過再存。 */
function Quick({ trip, me, people, onDraft }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [hearing, setHearing] = useState(false);
  const mic = useRef();
  useEffect(() => () => mic.current?.abort(), []);
  const use = (words) => {
    const draft = parseSay(words, { people, me, trip });
    if (!draft.amount && !draft.name) return setError('看不懂這一句，請寫項目和金額，例如：拉麵 980');
    onDraft(draft);
  };
  const listen = () => {
    if (hearing) return mic.current.stop();
    const ear = new Speech();
    Object.assign(ear, { lang: 'zh-TW', interimResults: true });
    let heard = '';
    ear.onresult = (e) => { heard = [...e.results].map((r) => r[0].transcript).join(''); setText(heard); };
    ear.onerror = (e) => { if (e.error !== 'aborted') setError(e.error === 'not-allowed' ? '麥克風沒有開放，請到瀏覽器設定允許，或直接打字' : '沒聽清楚，再說一次或直接打字'); };
    ear.onend = () => { setHearing(false); if (heard.trim()) use(heard); };
    mic.current = ear;
    setError('');
    setHearing(true);
    ear.start();
  };
  return (
    <form className="quick-say" onSubmit={(e) => { e.preventDefault(); use(text); }}>
      <label><span className="sr">用一句話記帳</span><input value={text} maxLength={120} enterKeyHint="done" placeholder={hearing ? '正在聽…' : '例如：兔兔付燒肉 35500 大家分'} onChange={(e) => { setText(e.target.value); setError(''); }} /></label>
      {text.trim() && !hearing ? <button className="round" aria-label="幫我填好"><Icon name="next" /></button> : Speech ? <button type="button" className="round" data-on={hearing || undefined} aria-label={hearing ? '說完了' : '用說的記帳'} onClick={listen}><Icon name="mic" /></button> : null}
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}

/** 拍收據：照片先縮小，讓 Google 的 AI 讀，再填進表單給人核對。 */
function Snap({ trip, run, onDraft }) {
  const [error, setError] = useState('');
  const input = useRef();
  const start = async () => {
    setError('');
    if (!agreed()) {
      if (!await ask({ title: '用 AI 讀收據', text: '照片會傳給 Google 的 AI 讀取，免費方案的內容可能會被 Google 用來改進服務。不要拍到信用卡號或個人資料。', yes: '我知道了', no: '先不要' })) return;
      agree();
    }
    input.current.click();
  };
  const read = async (e) => {
    const [file] = e.target.files;
    e.target.value = '';
    if (!file) return;
    await run.once(async () => {
      const photo = await photoPart(file).catch(() => { throw Object.assign(new Error('photo'), { userMessage: '這張照片打不開，請換一張' }); });
      const { draft, note, error: wrong } = receiptDraft(await askAI(receiptSchema, [RECEIPT_ASK(trip.currency), photo]), trip);
      if (wrong) setError(wrong); else onDraft(draft, note);
    });
  };
  return (
    <div className="snap"><button className="btn wide" disabled={run.busy} onClick={start}><Icon name="camera" />{run.busy ? 'AI 正在讀…' : '拍收據，讓 AI 填好'}</button>
      <input ref={input} type="file" accept="image/*" hidden aria-label="收據照片" onChange={read} />
      {error && <p className="error" role="alert">{error}</p>}</div>
  );
}

const clamp = (day, trip) => (day < trip.start ? trip.start : day > trip.end ? trip.end : day);

function BillForm({ trip, me, people, bills, cards, code, latest, rateOf, run, bill, draft, note, onClose }) {
  const everyone = people.map((p) => p.id);
  const text = (n) => (n ? String(fromMinor(n, code)) : '');
  const [f, setF] = useState(() => (bill
    ? { name: bill.name, amount: text(billTotal(bill)), date: bill.date, payerId: bill.payerId, cat: bill.cat, cardId: bill.cardId, eaters: eatersOf(bill), custom: !!bill.custom, own: Object.fromEntries(Object.entries(billShares(bill, everyone)).map(([id, n]) => [id, text(n)])) }
    : { name: '', amount: '', date: clamp(dateInput(Date.now()), trip), payerId: me || everyone[0], cat: '', cardId: '', eaters: everyone, custom: false, own: {}, ...draft }));
  const [error, setError] = useState('');
  const [fx, setFx] = useState({ day: '', r: null });
  const top = useRef();
  const set = (more) => { setF((old) => ({ ...old, ...more })); setError(''); };
  useEffect(() => { top.current?.scrollIntoView({ block: 'center' }); }, []);
  // 選好日期就先查那一天的匯率，按儲存時不用等
  useEffect(() => {
    if (Number.isNaN(noonOf(f.date))) return undefined;
    let live = true;
    rateOn(f.date, code).then((r) => live && setFx({ day: f.date, r }));
    return () => { live = false; };
  }, [f.date, code]);
  const amount = f.custom ? f.eaters.reduce((t, id) => t + (readMoney(tidy(f.own[id] || ''), code) || 0), 0) : readMoney(f.amount, code);
  const cat = f.cat || guessTripCat(f.name);
  const mine = cards.filter((c) => c.owner === f.payerId);
  const rate = fx.day === f.date && fx.r ? fx.r.rate : latest;
  const reports = cardReport(mine, bills.filter((b) => b.id !== bill?.id), code, rateOf);
  const best = mine.length > 1 && amount > 0 && rate > 0 ? bestCard(reports, toTwd(amount, code, rate))[0] : null;
  const save = async (e) => {
    e.preventDefault();
    if (run.busy) return;
    if (!f.name.trim()) return setError('請輸入項目');
    if (Number.isNaN(noonOf(f.date))) return setError('請選日期');
    if (!f.eaters.length) return setError('請勾選誰要分');
    if (f.custom && f.eaters.some((id) => f.own[id] && Number.isNaN(readMoney(tidy(f.own[id]), code)) && tidy(f.own[id]) !== '0')) return setError('每個人的金額請輸入數字');
    if (!(amount > 0)) return setError(digitsOf(code) ? '請輸入大於 0 的金額，小數最多兩位' : '請輸入大於 0 的整數金額');
    const outside = f.date < trip.start || f.date > trip.end;
    if (outside && f.date !== bill?.date && !await ask({ title: `日期是 ${f.date.replaceAll('-', '/')}，對嗎？`, text: `這趟旅程是 ${spanText(trip)}。如果是先買的機票或訂金，可以繼續。`, yes: '沒有錯', no: '我再看看' })) return;
    if (!bill && bills.some((b) => sameName(b.name, f.name) && b.date === f.date && billTotal(b) === amount) && !await ask({ title: '是不是重複記了？', text: `${f.date.replaceAll('-', '/')} 已經有一筆名稱和金額都一樣的「${f.name.trim()}」。`, yes: '再記一筆', no: '我再看看' })) return;
    const own = Object.fromEntries(f.eaters.map((id) => [id, readMoney(tidy(f.own[id] || ''), code) || 0]));
    if (await run.once(async () => {
      const r = fx.day === f.date && fx.r ? fx.r : await rateOn(f.date, code);
      await saveTripBill(trip.id, {
        name: f.name.trim(), date: f.date, payerId: f.payerId, items: splitItems(f.name.trim(), amount, f.eaters, f.custom ? own : undefined), custom: f.custom, service: 0, discount: 0,
        cat, cardId: mine.some((c) => c.id === f.cardId) ? f.cardId : '', rate: r?.rate || 0, rateDate: r?.date || '',
      }, bill);
    }, bill ? '改好了' : '記好了')) onClose();
  };
  return (
    <form className={bill ? 'stack panel' : 'slip stack'} ref={top} onSubmit={save} noValidate>
      <h2>{bill ? '修改支出' : '記一筆支出'}</h2>
      {draft && <p className="hint">{note ? `${note}。` : '幫你填好了，'}看過沒問題再按「記下來」。</p>}
      <div className="dish-line money-line">
        <label>項目<input value={f.name} maxLength={40} placeholder="例如：成田特快車票" onChange={(e) => set({ name: e.target.value })} /></label>
        <label>金額（{currencyName(code)}）<input value={f.custom ? text(amount) : f.amount} readOnly={f.custom} inputMode={digitsOf(code) ? 'decimal' : 'numeric'} placeholder="0" onChange={(e) => set({ amount: tidy(e.target.value) })} /></label>
      </div>
      {code !== 'TWD' && amount > 0 && rate > 0 && <p className="muted">約 {money(toTwd(amount, code, rate))} 台幣，用 {fx.day === f.date && fx.r ? fx.r.date : '最新'} 的匯率 {rateText(rate)}</p>}
      <div className="dish-line even">
        <label>日期<input type="date" value={f.date} onChange={(e) => set({ date: e.target.value })} /></label>
        <label>付款人<select value={f.payerId} onChange={(e) => set({ payerId: e.target.value, cardId: '' })}>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      </div>
      <div className="chips cats" role="group" aria-label="分類">{TRIP_CATS.map(([c, name]) => <button key={c} type="button" aria-pressed={!!(f.cat || f.name.trim()) && cat === c} onClick={() => set({ cat: c })}><Icon name={`trip-${c}`} />{name}</button>)}</div>
      <Choice label="怎麼分" options={[[false, '平均分'], [true, '每個人不一樣']]} value={f.custom} onPick={(custom) => set({ custom })} />
      <fieldset><legend>分攤對象<button type="button" className="link" onClick={() => set({ eaters: f.eaters.length === people.length ? [] : everyone })}>{f.eaters.length === people.length ? '全部取消' : '全部選取'}</button></legend>
        <div className={f.custom ? 'own-amounts' : 'eaters'}>{people.map((p) => (
          <span key={p.id}><Check checked={f.eaters.includes(p.id)} onChange={(on) => set({ eaters: on ? everyone.filter((id) => id === p.id || f.eaters.includes(id)) : f.eaters.filter((x) => x !== p.id) })}>{p.name}</Check>
            {f.custom && f.eaters.includes(p.id) && <input aria-label={`${p.name}的金額`} value={f.own[p.id] || ''} inputMode={digitsOf(code) ? 'decimal' : 'numeric'} placeholder="0" onChange={(e) => set({ own: { ...f.own, [p.id]: tidy(e.target.value) } })} />}</span>))}</div>
      </fieldset>
      {mine.length > 0 && <label>刷哪張卡<select value={f.cardId} onChange={(e) => set({ cardId: e.target.value })}><option value="">付現或其他</option>{mine.map((c) => <option key={c.id} value={c.id}>{c.name}（回饋 {c.rate}%）</option>)}</select></label>}
      {best && <p className="hint">這筆刷{best.card.name}最划算，回饋扣掉手續費後{best.net >= 0 ? `賺 ${money(best.net)}` : `多付 ${money(-best.net)}`} 元。{f.cardId !== best.card.id && <button type="button" className="link" onClick={() => set({ cardId: best.card.id })}>用這張</button>}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row"><button className="btn primary grow" disabled={run.busy}>{run.busy ? '儲存中…' : bill ? '存好修改' : '記下來'}</button><button type="button" className="btn" onClick={onClose}>取消</button></div>
    </form>
  );
}

function Settle({ trip, people, bills, paid, code, latest, run }) {
  const ids = people.map((p) => p.id);
  const person = (id) => people.find((p) => p.id === id);
  const { net, transfers } = settleTrip(bills, paid, ids);
  const totals = memberTotals(bills, ids);
  const twd = (n) => (code !== 'TWD' && latest ? `約 ${money(toTwd(n, code, latest))} 元` : '');
  const pay = async (t) => {
    if (await ask({ title: '錢已經付了嗎？', text: `${person(t.from).name}付給${person(t.to).name} ${showMoney(t.amount, code)}${twd(t.amount) && `（${twd(t.amount)}）`}。`, yes: '已經付了' })) run.once(() => payTrip(trip.id, t, paid.filter((p) => p.from === t.from && p.to === t.to).length), '記好了');
  };
  const copy = () => copyText([`【${trip.name}】結算`, ...transfers.map((t) => `${person(t.from).name} → ${person(t.to).name}：${showMoney(t.amount, code)}${twd(t.amount) && `（${twd(t.amount)}）`}`)].join('\n'));
  const cleared = bills.length > 0 && !transfers.length;
  return (
    <>
      <Slip id="trip-settle" title="誰要付給誰" note={transfers.length ? `${transfers.length} 筆轉帳` : ''} tone={cleared ? 'cleared' : ''}>
        {!bills.length && <Say look="crab">還沒有支出，先去記一筆。</Say>}
        <ul className="debts">{transfers.map((t) => (
          <li key={`${t.from}${t.to}`}>
            <div className="flow"><Avatar person={person(t.from)} size={42} label={false} /><span>{person(t.from).name}<i aria-label="付給"> → </i>{person(t.to).name}</span><Avatar person={person(t.to)} size={42} label={false} /><b className="num">{showMoney(t.amount, code)}</b></div>
            <div className="row links"><span className="state">{twd(t.amount)}</span><button className="link" onClick={() => pay(t)}>標記已還</button></div>
          </li>))}</ul>
        {cleared && <Stamp />}
        {transfers.length > 0 && <button className="btn" onClick={() => run(copy, '已複製，可以貼到 LINE')}>複製結算結果</button>}
      </Slip>
      {bills.length > 0 && <Slip title="每個人的帳">
        <div className="scroll"><table className="matrix wide-table"><thead><tr><th>成員</th><th>先付了</th><th>該付</th><th>還要收付</th></tr></thead>
          <tbody>{people.map((p) => <tr key={p.id}><th scope="row">{p.name}</th><td className="num">{showMoney(totals[p.id].paid, code)}</td><td className="num">{showMoney(totals[p.id].share, code)}</td>
            <td className={`num ${net[p.id] < 0 ? 'minus' : net[p.id] > 0 ? 'fine' : ''}`}>{net[p.id] === 0 ? '結清' : `${net[p.id] > 0 ? '收 ' : '付 '}${showMoney(Math.abs(net[p.id]), code)}`}</td></tr>)}</tbody></table></div>
      </Slip>}
      {paid.length > 0 && <Slip title="已經還的"><ul className="lines">{[...paid].reverse().map((t) => <li key={t.id}><span className="grow">{person(t.from)?.name} → {person(t.to)?.name}</span><b className="num">{showMoney(t.amount, code)}</b>
        <button className="link" aria-label={`改回未還 ${person(t.from)?.name}`} onClick={async () => { if (await ask({ title: '改回還沒還？', text: '這筆會重新算成欠款。', yes: '改回未還' })) run(() => unpayTrip(trip.id, t.id), '改回未還了'); }}>改回未還</button></li>)}</ul></Slip>}
    </>
  );
}

const NEW_CARD = { name: '', rate: '', fee: '1.5', cap: '' };
function Cards({ trip, me, people, bills, cards, code, rateOf, latest, run }) {
  const [f, setF] = useState({ ...NEW_CARD, owner: me || people[0].id });
  const [open, setOpen] = useState(!cards.length);
  const [error, setError] = useState('');
  const [trial, setTrial] = useState('');
  const set = (more) => { setF((old) => ({ ...old, ...more })); setError(''); };
  const nameOf = (id) => people.find((p) => p.id === id)?.name || '';
  const reports = cardReport(cards, bills, code, rateOf);
  const sum = (k) => reports.reduce((t, r) => t + r[k], 0);
  const waiting = bills.some((b) => b.cardId && !rateOf(b));
  const percent = (text) => (/^\d{1,2}(\.\d{1,2})?$/.test(text) ? +text : NaN);
  const add = async (e) => {
    e.preventDefault();
    const rate = percent(f.rate);
    const fee = percent(f.fee || '0');
    if (!f.name.trim()) return setError('請輸入卡片名稱');
    if (!(rate > 0 && rate <= 50)) return setError('海外回饋請輸入 0 到 50 之間的數字，例如 3');
    if (!(fee >= 0 && fee <= 10)) return setError('海外手續費請輸入 0 到 10 之間的數字，常見是 1.5');
    if (f.cap && !/^\d{1,7}$/.test(f.cap)) return setError('回饋上限請輸入整數，沒有上限就留空');
    if (cards.some((c) => c.owner === f.owner && sameName(c.name, f.name))) return setError('這張卡已經加過了');
    if (await run.once(() => saveCard(trip.id, { owner: f.owner, name: f.name.trim(), rate, fee, cap: +f.cap || 0 }), '卡片加好了')) { setF({ ...NEW_CARD, owner: f.owner }); setOpen(false); }
  };
  const tryAmount = readMoney(trial, code);
  const ranking = tryAmount > 0 && latest ? bestCard(reports, toTwd(tryAmount, code, latest)) : [];
  return (
    <>
      <Slip id="trip-cards" title="信用卡海外回饋" note={cards.length ? `${cards.length} 張卡` : ''}>
        {reports.some((r) => r.rows.length) && <dl className="figures"><div><dt>刷了（台幣）</dt><dd className="num">{money(sum('twd'))}</dd></div><div><dt>回饋</dt><dd className="num fine">{money(sum('back'))}</dd></div><div><dt>海外手續費</dt><dd className="num late">{money(sum('fee'))}</dd></div><div><dt>{sum('net') >= 0 ? '實際賺' : '實際多付'}</dt><dd className="num">{money(Math.abs(sum('net')))}</dd></div></dl>}
        {waiting && <p className="hint">有幾筆還查不到匯率，查到後會自動補算。</p>}
        {!cards.length && <Say look="clam">先加你出國會刷的卡，記支出時就能選刷哪張，回饋會自動算好。</Say>}
        {reports.map(({ card, rows, twd, back, fee, net, left }) => (
          <article key={card.id} className="card-box">
            <header><h3>{card.name}<small>{nameOf(card.owner)}的卡，回饋 {card.rate}%，手續費 {card.fee}%{card.cap ? `，最多回饋 ${money(card.cap)} 元` : '，回饋沒有上限'}</small></h3>
              <button className="link" aria-label={`刪除 ${card.name}`} onClick={async () => { if (await askDelete(card.name, rows.length ? `有 ${rows.length} 筆支出刷這張卡，刪掉後就不算回饋了，支出還在。` : undefined)) run(() => removeCard(trip.id, card.id), '已刪除'); }}>刪除</button></header>
            {rows.length > 0 ? <>
              <ul className="lines">{rows.map((r) => <li key={r.bill.id}><span className="grow">{r.bill.name}<small>{showMoney(billTotal(r.bill), code)} × {rateText(rateOf(r.bill))} = {money(r.twd)} 元，手續費 {money(r.fee)} 元</small></span><b className="num fine">+{money(r.back)}{r.capped && <small>到上限了</small>}</b></li>)}</ul>
              <p className="sum"><span>刷 {money(twd)} 元<small>回饋 {money(back)}，扣手續費 {money(fee)}{card.cap > 0 && `，還能回饋 ${money(left)}`}</small></span><b className={net < 0 ? 'late' : 'fine'}>{net >= 0 ? '+' : '-'}{money(Math.abs(net))} 元</b></p>
            </> : <p className="muted">還沒有刷這張卡的支出。記支出時，付款人選{nameOf(card.owner)}，就能選這張卡。</p>}
          </article>
        ))}
        {!open && <button className="btn primary" onClick={() => setOpen(true)}><span aria-hidden="true">＋ </span>加一張卡</button>}
        {open && (
          <form className="stack panel" onSubmit={add} noValidate>
            <div className="dish-line even"><label>卡片名稱<input value={f.name} maxLength={30} placeholder="例如：我的旅遊卡" onChange={(e) => set({ name: e.target.value })} /></label>
              <label>誰的卡<select value={f.owner} onChange={(e) => set({ owner: e.target.value })}>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label></div>
            <div className="three-fields"><label>海外回饋 %<input value={f.rate} inputMode="decimal" placeholder="3" onChange={(e) => set({ rate: tidy(e.target.value) })} /></label>
              <label>海外手續費 %<input value={f.fee} inputMode="decimal" onChange={(e) => set({ fee: tidy(e.target.value) })} /></label>
              <label>回饋上限（元）<input value={f.cap} inputMode="numeric" placeholder="沒有就留空" onChange={(e) => set({ cap: tidy(e.target.value) })} /></label></div>
            <p className="muted">照你的卡現在的活動填。手續費大多是 1.5%。</p>
            {error && <p className="error" role="alert">{error}</p>}
            <div className="row"><button className="btn primary grow" disabled={run.busy}>加這張卡</button>{cards.length > 0 && <button type="button" className="btn" onClick={() => setOpen(false)}>取消</button>}</div>
          </form>
        )}
        <p className="muted">回饋和手續費以刷卡日的市場匯率估算，實際金額看銀行帳單。</p>
      </Slip>
      {cards.length > 0 && <Slip title="刷哪張最划算？">
        <label>這筆要刷多少（{currencyName(code)}）<input value={trial} inputMode={digitsOf(code) ? 'decimal' : 'numeric'} placeholder="例如：10000" onChange={(e) => setTrial(tidy(e.target.value))} /></label>
        {trial && !(tryAmount > 0) && <p className="error">請輸入正確的金額</p>}
        {tryAmount > 0 && !latest && <p className="hint">現在查不到匯率，等一下再試。</p>}
        <ol className="lines">{ranking.map((r, i) => <li key={r.card.id}><span className="grow"><b>{i + 1}. {r.card.name}</b><small>回饋 {money(r.back)}，手續費 {money(r.fee)}{r.capped && '，會碰到上限'}</small></span><b className="num">{money(r.pay)} 元</b></li>)}</ol>
      </Slip>}
    </>
  );
}

function Stats({ trip, people, bills, cards, code, rateOf, run, total, totalTwd }) {
  const s = tripStats(bills);
  const totals = memberTotals(bills, people.map((p) => p.id));
  if (!bills.length) return <Say look="cabbage">記了支出，這裡就會有圖表。</Say>;
  const show = (n) => showMoney(n, code);
  return (
    <>
      <Slip title="旅行紀念圖"><p className="muted">把風景、花費和同行的人畫成一張圖，可以傳到 LINE 或貼到 IG。</p>
        <button className="btn primary" disabled={run.busy} onClick={() => run.once(() => postcard({ trip, people, bills, totalTwd, svg: document.querySelector('.pass .scenery') }))}>{run.busy ? '正在畫…' : '存成圖片'}</button></Slip>
      <Slip title="花在哪裡" note={`共 ${show(total)}`}><Bars rows={s.cats.map((c) => ({ id: c.id, name: c.name, value: c.total }))} total={total} show={show} /></Slip>
      <Slip title="每天花多少"><Bars rows={s.days.map((d) => ({ id: d.day, name: dayOf(d.day).replace(/（.*/, ''), value: d.total }))} show={show} /></Slip>
      <Slip title="每個人該付多少"><Bars rows={people.map((p) => ({ id: p.id, name: p.name, value: totals[p.id].share }))} show={show} />
        <button className="link" onClick={() => saveCsv(`${trip.name}_支出`, tripCsv(trip, bills, cards, rateOf))}>匯出全部支出（Excel 可開）</button></Slip>
    </>
  );
}

function People({ trip, uid, me, people, bills, paid, cards, run, isOwner }) {
  const [f, setF] = useState({ name: trip.name, start: trip.start, end: trip.end });
  const [error, setError] = useState('');
  const url = `${location.origin}${location.pathname}#/trip/${trip.id}`;
  const used = (id) => bills.some((b) => b.payerId === id || eatersOf(b).includes(id)) || paid.some((p) => p.from === id || p.to === id) || cards.some((c) => c.owner === id);
  const bind = async (p) => {
    const mail = await ask({ title: `${p.name}的 Gmail`, text: '他用這個 Google 帳號登入後，就能看到這趟旅程並一起記帳。', label: 'Gmail', input: p.email, max: 100, yes: '綁定' });
    if (!mail) return;
    const clean = cleanEmail(mail);
    if (!goodEmail(clean)) return setError('Email 格式不正確');
    if (people.some((x) => x.id !== p.id && x.email === clean)) return setError('這個 Email 已經綁定別的成員了');
    setError('');
    run.once(() => changeTrip(trip.id, (t) => ({ people: { ...t.people, [p.id]: { ...t.people[p.id], email: clean } } })), '綁定好了');
  };
  const unbind = async (p) => { if (await ask({ title: `解除${p.name}的綁定？`, text: `${p.email} 就看不到這趟旅程了，他的帳都還在。`, yes: '解除' })) run.once(() => changeTrip(trip.id, (t) => ({ people: { ...t.people, [p.id]: { ...t.people[p.id], email: '' } } })), '已解除'); };
  const remove = async (p) => {
    if (used(p.id)) return setError(`${p.name}已經有帳或卡片，不能移除。要先把跟他有關的紀錄改掉。`);
    if (await askDelete(p.name, '他會從這趟旅程移除。')) run.once(() => changeTrip(trip.id, (t) => { const { [p.id]: gone, ...rest } = t.people; return { people: rest }; }), '已移除');
  };
  const add = (m) => run.once(() => changeTrip(trip.id, (t) => ({ people: { ...t.people, [newId()]: { ...m, ...lookAt(people.length), joinedAt: Date.now() } } })), '加好了');
  const save = (e) => { e.preventDefault(); const wrong = checkTrip({ ...f, currency: trip.currency }); if (wrong) return setError(wrong); setError(''); run.once(() => changeTrip(trip.id, () => ({ name: f.name.trim(), start: f.start, end: f.end })), '改好了'); };
  return (
    <>
      <Slip id="trip-people" title="成員" note={`${people.length} 人`}>
        <ul className="lines people-list">{people.map((p) => (
          <li key={p.id}><Avatar person={p} size={42} label={false} /><span className="grow"><b>{p.name}</b><small>{[p.id === trip.owner && '建立旅程的人', p.id === me && '你', p.email ? `綁定 ${p.email}` : p.id !== trip.owner && '還沒綁定 Gmail'].filter(Boolean).join('，')}</small></span>
            {isOwner && p.id !== uid && <span className="acts"><button className="link" aria-label={`${p.email ? '修改' : '綁定'} ${p.name} 的 Gmail`} onClick={() => bind(p)}>{p.email ? '改 Gmail' : '綁定 Gmail'}</button>{p.email && <button className="link" aria-label={`解除 ${p.name} 的綁定`} onClick={() => unbind(p)}>解除</button>}<button className="link" aria-label={`移除 ${p.name}`} onClick={() => remove(p)}>移除</button></span>}</li>))}</ul>
        {error && <p className="error" role="alert">{error}</p>}
        {isOwner && <AddMember key={people.length} taken={people.map((p) => p.name)} emails={people.map((p) => p.email).filter(Boolean)} onAdd={add} />}
        <button className="btn" onClick={() => run(() => copyText(`來看「${trip.name}」的分帳：${url}`), '已複製連結')}>複製旅程連結</button>
        <p className="muted">只有綁定的 Google 帳號打得開，別人拿到連結也看不到。</p>
      </Slip>
      {isOwner && <Slip title="旅程設定"><form className="stack" onSubmit={save} noValidate><TripFields f={f} set={(more) => setF({ ...f, ...more })} /><button className="btn primary" disabled={run.busy}>儲存</button></form>
        <button className="btn danger" onClick={async () => { if (await ask({ title: '要刪除這趟旅程嗎？', text: `${bills.length} 筆支出和所有紀錄都會刪掉，找不回來。`, must: trip.name, yes: '全部刪除', danger: true })) run.once(async () => { await deleteTrip(trip.id); location.hash = '#/trips'; }, '已刪除'); }}>刪除這趟旅程</button></Slip>}
    </>
  );
}
