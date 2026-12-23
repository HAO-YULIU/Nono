import { useEffect, useMemo, useState } from 'react';
import { Avatar } from './art.jsx';
import { ask, askDelete } from './ask.jsx';
import { Choice, sure, wrongAmount } from './Ledger.jsx';
import { Wheel } from './Meet.jsx';
import { PLAN_KEEP, checkSlot, countdown, currentMeet, mapUrl, meetTime } from './logic.js';
import { PayHint } from './Payout.jsx';
import { notify } from './push.js';
import { Say } from './scenes.jsx';
import { createMeet, drop, meetActions, peopleOf, put, swap, useList } from './store.js';
import { fromInput, taiwan } from './time.js';
import { Check, Slip, clear, dateText, money, tidy, useAction } from './ui.jsx';

const IOU = { who: '', meet: '', dir: 'in', name: '', amount: '', text: '' };

/** 在背景讀一桌的聚會和轉帳，回報給一人桌整理。 */
export function TableFeed({ table, onData }) {
  const meets = useList(`tables/${table.id}/meets`);
  const transfers = useList(`tables/${table.id}/transfers`);
  useEffect(() => { if (meets !== undefined && transfers !== undefined) onData(table.id, { meets: meets || [], transfers: transfers || [] }); }, [table.id, meets, transfers]);
  return null;
}

/** 幾號已經在日曆方塊上，這裡只寫星期和時間。 */
const weekTime = (at) => dateText(at).replace(/^.*?（(.+?)）\s*/, '$1 ');
const byTime = (a, b) => (a.at || Infinity) - (b.at || Infinity);
/** 跟誰：自己，或其中一桌。沒有桌子時就不用選。 */
const Who = ({ rooms, value, onPick }) => rooms.length > 0 && (
  <div className="field"><span>跟誰</span><div className="chips" role="group" aria-label="跟誰">
    <button type="button" aria-pressed={!value} onClick={() => onPick('')}>自己</button>
    {rooms.map(({ table }) => <button key={table.id} type="button" aria-pressed={value === table.id} onClick={() => onPick(table.id)}>{table.name}</button>)}
  </div></div>
);

/** 行程：自己的事直接加；選了朋友的桌子，就在那一桌揪一場聚會。 */
export function MyMeets({ meets, now, box, notes, rooms, uid }) {
  const run = useAction();
  const [opened, setOpened] = useState(null);
  const [f, setF] = useState({ name: '', at: '', who: '' });
  const [error, setError] = useState('');
  const mine = notes.filter((n) => n.kind === 'plan');
  const past = mine.filter((n) => n.at < now - PLAN_KEEP).sort((a, b) => b.at - a.at);
  const list = [...mine.filter((n) => n.at >= now - PLAN_KEEP).map((plan) => ({ plan, at: plan.at })), ...meets.map((m) => ({ ...m, at: m.meet.slotId ? meetTime(m.meet) : 0 }))].sort(byTime);
  const open = opened ?? !list.length;
  const table = rooms.find((r) => r.table.id === f.who)?.table;
  const set = (more) => { setF((old) => ({ ...old, ...more })); setError(''); };
  const save = async (e) => {
    e.preventDefault();
    if (run.busy) return;
    const name = f.name.trim();
    if (!name) return setError('請輸入要做什麼');
    if (!table && !f.at) return setError('請選日期和時間');
    const at = f.at ? fromInput(f.at) : 0;
    if (f.at) {
      const { error: wrong, warn } = checkSlot(at, [], now);
      if (wrong) return setError(wrong);
      if (!table && at < now) return setError('這個時間已經過去了，請重新選');
      if (warn && !await ask({ title: `要加在 ${dateText(at)} 嗎？`, text: warn, yes: '還是要加' })) return;
    }
    if (!table) {
      if (await run.once(() => put(box, 'notes', { kind: 'plan', name, at }), '行程加好了')) { setF(clear(f, { name: '', at: '', who: '' })); setOpened(false); }
      return;
    }
    run.once(async () => {
      const mid = await createMeet(table.id, uid, name);
      notify(table.id, 'meet', mid);
      if (at) await meetActions(table.id, mid, uid).addSlot(at);
      location.hash = `#/t/${table.id}/m/${mid}`;
    }, '聚會開好了，請大家選時間');
  };
  const row = ({ plan, meet, table: t, waiting, at }) => (plan
    ? <li key={plan.id}><DateChip at={at} /><span className="grow"><b>{plan.name}</b><small>自己，{weekTime(at)}</small></span><span className="state">{at < now ? '' : countdown(at, now)}</span>
      <button className="link" aria-label={`刪除 ${plan.name}`} onClick={async () => { if (await askDelete(plan.name)) run(() => drop(box, 'notes', plan.id), '已刪除'); }}>刪除</button></li>
    : <li key={meet.id}><a href={`#/t/${t.id}/m/${meet.id}`}><DateChip at={at} />
      <span className="grow"><b>{meet.name}</b><small>{t.name}，{at ? weekTime(at) : '還在約時間'}{meet.places[meet.placeId] && `，${meet.places[meet.placeId].name}`}</small></span>
      <span className={waiting ? 'state late' : 'state'}>{waiting ? '等你回覆' : at ? countdown(at, now) || '進行中' : ''}</span></a></li>);
  return (
    <Slip id="mymeets" title="我的行程" note={list.length ? `${list.length} 個` : ''}>
      {!open && <button className="btn primary wide" onClick={() => setOpened(true)}><span aria-hidden="true">＋ </span>加行程</button>}
      {open && (
        <form className="stack panel" onSubmit={save} noValidate>
          <Who rooms={rooms} value={f.who} onPick={(who) => set({ who })} />
          <label>要做什麼<input value={f.name} maxLength={40} placeholder={table ? '例如：期末考完熱炒' : '例如：看牙醫、交報告'} onChange={(e) => set({ name: e.target.value })} /></label>
          <label>{table ? '你想約的時間（可以之後再加）' : '什麼時候'}<input type="datetime-local" value={f.at} onChange={(e) => set({ at: e.target.value })} /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="row"><button className="btn primary grow" disabled={run.busy}>{table ? '揪大家' : '加入行程'}</button>{list.length > 0 && <button type="button" className="btn" onClick={() => { setOpened(false); setError(''); }}>取消</button>}</div>
        </form>
      )}
      <ul className="lines rows">{list.map(row)}</ul>
      {past.length > 0 && <details className="fold"><summary>過去的行程 <span>{past.length} 個</span></summary><ul className="lines rows">{past.slice(0, 50).map((plan) => row({ plan, at: plan.at }))}</ul></details>}
    </Slip>
  );
}
/** 日曆小方塊，一眼看到是幾號。 */
const DateChip = ({ at }) => { const d = at ? taiwan(at) : null; return <span className="date-chip" aria-hidden="true"><small>{d ? `${d.month}月` : '日期'}</small><b>{d ? d.day : '？'}</b></span>; };

export const MyTodo = ({ todo, uid, run }) => (
  <Slip id="todo" title="我的待辦" note={todo.length ? `${todo.length} 件` : ''}>
    {!todo.length && <Say look="crab">沒有待辦。朋友在聚會裡分工給你時，會出現在這裡。</Say>}
    <ul className="lines">
      {todo.map(({ id, text, meet, table }) => (
        <li key={id}><Check checked={false} onChange={() => run(() => meetActions(table.id, meet.id, uid).setChore(id, true), `「${text}」完成了`)}><span><b>{text}</b><small>{table.name}，{meet.name}</small></span></Check></li>
      ))}
    </ul>
  </Slip>
);

const DIRS = [['in', '對方欠我'], ['out', '我欠對方']];
/** 帳款：自己記誰欠誰，加上每一桌結算後的錢。 */
export function MyMoney({ debts, uid, box, notes, rooms, now }) {
  const run = useAction();
  const [opened, setOpened] = useState(null);
  const [f, setF] = useState(IOU);
  const [error, setError] = useState('');
  const ious = notes.filter((n) => n.kind === 'iou');
  const open = ious.filter((n) => !n.done);
  const done = ious.filter((n) => n.done).reverse();
  const show = opened ?? !(debts.length || open.length);
  const room = rooms.find((r) => r.table.id === f.who);
  const list = room ? [...room.meets].sort((a, b) => b.createdAt - a.createdAt) : [];
  const meet = f.meet || currentMeet(list, now)?.id || 'new';
  const set = (more) => { setF((old) => ({ ...old, ...more })); setError(''); };
  const save = async (e) => {
    e.preventDefault();
    if (run.busy) return;
    if (room) {
      if (meet === 'new' && !f.name.trim()) return setError('請輸入這次是什麼聚會');
      return run.once(async () => {
        const mid = meet === 'new' ? await createMeet(room.table.id, uid, f.name.trim()) : meet;
        location.hash = `#/t/${room.table.id}/m/${mid}/bills/new`;
      });
    }
    if (!f.name.trim()) return setError('請輸入對方是誰');
    const wrong = wrongAmount(f.amount);
    if (wrong) return setError(wrong);
    if (!await sure(+f.amount)) return;
    if (await run.once(() => put(box, 'notes', { kind: 'iou', name: f.name.trim(), amount: +f.amount, dir: f.dir, text: f.text.trim() }), '記好了')) { setF(clear(f, IOU)); setOpened(false); }
  };
  const settle = async (n) => {
    const { id, createdAt, ...rest } = n;
    const line = n.dir === 'in' ? `${n.name}已經給你 ${money(n.amount)} 元了？` : `你已經給${n.name} ${money(n.amount)} 元了？`;
    if (await ask({ title: line, text: '會移到「已經還清」。', yes: '還清了' })) run.once(() => swap(box, 'notes', id, { ...rest, createdAt, done: true }, `${id}-done`), '還清了');
  };
  const remove = async (n) => { if (await askDelete(`${n.name}的 ${money(n.amount)} 元`)) run(() => drop(box, 'notes', n.id), '已刪除'); };
  const part = (title, tables, own, other, tone) => tables.length + own.length > 0 && (
    <section className="owed" data-tone={tone}>
      <h3 className="sub">{title}<b className="num">{money(tables.reduce((sum, d) => sum + d.t.amount, 0) + own.reduce((sum, n) => sum + n.amount, 0))} 元</b></h3>
      <ul className="lines rows">
        {tables.map(({ t, table }) => {
          const p = peopleOf(table).find((x) => x.id === t[other]);
          return <li key={t.id}><a href={`#/t/${table.id}/settle`}>{p && <Avatar person={p} size={38} label={false} />}<span className="grow"><b>{p?.name}</b><small>{table.name}</small></span><b className="num">{money(t.amount)}</b></a></li>;
        })}
        {own.map((n) => <li key={n.id}><span className="initial" aria-hidden="true">{[...n.name][0]}</span><span className="grow"><b>{n.name}</b><small>{n.text || '自己記的'}，{taiwan(n.createdAt).month}/{taiwan(n.createdAt).day}</small></span><b className="num">{money(n.amount)}</b>
          <span className="acts"><button className="link" disabled={run.busy} onClick={() => settle(n)}>還清了</button><button className="link" aria-label={`刪除 ${n.name}`} onClick={() => remove(n)}>刪除</button></span></li>)}
      </ul>
    </section>
  );
  return (
    <>
      <Slip id="money" title="要付可收">
        {!show && <button className="btn primary wide" onClick={() => setOpened(true)}><span aria-hidden="true">＋ </span>記一筆</button>}
        {show && (
          <form className="stack panel" onSubmit={save} noValidate>
            <Who rooms={rooms} value={f.who} onPick={(who) => set({ who, meet: '' })} />
            {room ? (
              <>
                {list.length > 0 && <label>哪一次聚會<select value={meet} onChange={(e) => set({ meet: e.target.value })}>{list.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}<option value="new">新的一次</option></select></label>}
                {meet === 'new' && <label>這次是什麼<input value={f.name} maxLength={40} placeholder="例如：週五晚餐" onChange={(e) => set({ name: e.target.value })} /></label>}
              </>
            ) : (
              <>
                <Choice label="誰欠誰" options={DIRS} value={f.dir} onPick={(dir) => set({ dir })} />
                <div className="dish-line money-line">
                  <label>對方是誰<input value={f.name} maxLength={20} placeholder="例如：小華" onChange={(e) => set({ name: e.target.value })} /></label>
                  <label>金額<input value={f.amount} inputMode="numeric" placeholder="0" onChange={(e) => set({ amount: tidy(e.target.value) })} /></label>
                </div>
                <label>為了什麼（選填）<input value={f.text} maxLength={40} placeholder="例如：幫忙買票" onChange={(e) => set({ text: e.target.value })} /></label>
              </>
            )}
            {error && <p className="error" role="alert">{error}</p>}
            <div className="row"><button className="btn primary grow" disabled={run.busy}>{room ? '去填帳單' : '記下來'}</button>{(debts.length > 0 || open.length > 0) && <button type="button" className="btn" onClick={() => { setOpened(false); setError(''); }}>取消</button>}</div>
          </form>
        )}
        {!debts.length && !open.length && <Say look="clam">目前沒有欠款。朋友那桌按過「結算」，也會自動出現在這裡。</Say>}
        {part('我要付', debts.filter((d) => d.t.from === uid), open.filter((n) => n.dir === 'out'), 'to', 'red')}
        {part('我可以收', debts.filter((d) => d.t.to === uid), open.filter((n) => n.dir === 'in'), 'from', 'green')}
        {done.length > 0 && <details className="fold"><summary>已經還清 <span>{done.length} 筆</span></summary><ul className="lines rows">{done.slice(0, 50).map((n) => <li key={n.id}><span className="grow">{n.name}<small>{n.dir === 'in' ? '還給我' : '我還的'}{n.text && `，${n.text}`}</small></span><b className="num">{money(n.amount)}</b><button className="link" aria-label={`刪除 ${n.name}`} onClick={() => remove(n)}>刪除</button></li>)}</ul></details>}
      </Slip>
      <PayHint uid={uid} always />
    </>
  );
}

const ANY = ['火鍋', '拉麵', '便當', '水餃', '咖哩飯', '滷肉飯', '炒麵', '早午餐'];
/** 一個人不知道吃什麼時用的轉盤。 */
export function PickMeal({ wishes }) {
  const [mode, setMode] = useState(wishes.length > 1 ? 'pocket' : 'any');
  const [result, setResult] = useState('');
  const pocket = useMemo(() => wishes.map((w) => w.name).sort(() => Math.random() - 0.5).slice(0, 8), [wishes.length]);
  const options = (mode === 'pocket' ? pocket : ANY).map((name, i) => ({ id: String(i), name }));
  const change = (next) => { setMode(next); setResult(''); };
  return (
    <Slip id="pick" title="今天吃什麼？">
      <div className="modes"><button aria-pressed={mode === 'any'} onClick={() => change('any')}>隨便吃</button><button aria-pressed={mode === 'pocket'} onClick={() => change('pocket')}>從口袋名單</button></div>
      {options.length < 2
        ? <><Say look="chili">口袋名單要有兩家以上才能轉。</Say><a className="btn" href="#/me/pocket">去加想吃的店</a></>
        : <Wheel key={mode} options={options} onPick={(id) => setResult(options[id].name)} />}
      {result && <p className="answer" role="status">就吃<b>{result}</b><a className="link" href={mapUrl(result)} target="_blank" rel="noreferrer">看附近哪裡有</a></p>}
    </Slip>
  );
}
