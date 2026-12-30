// 記帳、固定支出、存錢目標。一人桌和情侶世界共用；people 有給時就是兩個人一起記。
import { useRef, useState } from 'react';
import { ask, askDelete } from './ask.jsx';
import { Avatar } from './art.jsx';
import { MonthBars } from './Chart.jsx';
import { CATS, IN_CATS, SPLITS, balanceOf, catName, dateInput, fixedState, frequent, guessCat, guessInCat, isSpend, monthKey, monthParts, monthReport, noonOf, partOf } from './diary.js';
import { toCsv } from './logic.js';
import { drop, put, swap } from './store.js';
import { Say } from './scenes.jsx';
import { Slip, clear, dayText, money, saveCsv, tidy, useAction, useNow } from './ui.jsx';

const BLANK = { kind: 'out', name: '', amount: '', cat: '', date: '', payer: '', mode: 'half', own: '' };
export const wrongAmount = (text) => (!/^\d{1,8}$/.test(text) || +text <= 0) && '請輸入大於 0 的整數金額';
/** 金額很大時多問一次，防止多打一個 0。 */
export const sure = (amount, most = 50000) => amount < most || ask({ title: `${money(amount)} 元，對嗎？`, text: '金額有點大，確認一下有沒有多打一個 0。', yes: '沒有錯', no: '我再看看' });

export const Meter = ({ value, max, label }) => (
  <div className="meter" data-over={value > max} role="img" aria-label={label}><i style={{ width: `${Math.min(100, Math.max(0, (value / max) * 100))}%` }} /></div>
);
export const Choice = ({ label, options, value, onPick }) => (
  <div className="choice" role="group" aria-label={label}>{options.map(([id, name]) => <button key={id} type="button" aria-pressed={value === id} onClick={() => onPick(id)}>{name}</button>)}</div>
);

/** 以前記的收入沒有分類，算「其他收入」。 */
const inName = (cat) => catName(IN_CATS.some(([c]) => c === cat) ? cat : 'income');
/** 匯出記帳；nameOf 有給時（情侶世界）多幾欄誰付的。 */
export const exportLedger = (entries, people = []) => saveCsv(people.length ? '共同記帳' : '收支紀錄', toCsv([
  ['日期', '項目', '分類', '支出', '收入', ...(people.length ? ['誰付的', '對方分擔', '還清'] : [])],
  ...entries.map((e) => [dateInput(e.createdAt), e.name, e.kind === 'back' ? '' : e.kind === 'in' ? inName(e.cat) : catName(e.cat), isSpend(e) ? e.amount : '', e.kind === 'in' ? e.amount : '', ...(people.length ? [people.find((p) => p.id === e.payer)?.name || '', isSpend(e) ? e.owe : '', e.kind === 'back' ? e.amount : ''] : [])]),
]));

/** readOnly：只能看。shared：看的是別人分享的資料，不顯示他私人的每月上限。 */
export function Ledger({ id, box, entries, notes, me, people = [], onAdded, readOnly, shared }) {
  const run = useAction();
  const now = useNow();
  const top = useRef();
  const [f, setF] = useState(BLANK);
  const [editing, setEditing] = useState(null);
  const [back, setBack] = useState(0);
  const [error, setError] = useState('');
  const pair = people.length > 0;
  const both = people.filter((p) => !p.gone).length === 2;
  const nameOf = (who) => (who === me ? '我' : people.find((p) => p.id === who)?.name || '');
  const set = (more) => { setF((old) => ({ ...old, ...more })); setError(''); };
  const payer = f.payer || me;
  const other = people.find((p) => p.id !== payer);
  const cats = f.kind === 'in' ? IN_CATS : CATS.filter(([c]) => !pair || c !== 'meet');
  const cat = f.cat || (f.kind === 'in' ? guessInCat : guessCat)(f.name);
  const today = dateInput(now);

  const key = monthKey(now) - back;
  const { year, month } = monthParts(key);
  const limits = notes.filter((n) => n.kind === 'limit');
  const limit = limits.at(-1)?.amount || 0;
  const r = monthReport(entries, key, now, limit);
  const net = pair ? balanceOf(entries, me) : 0;
  const often = frequent(entries, now);

  const save = async (e) => {
    e.preventDefault();
    if (run.busy) return;
    if (!f.name.trim()) return setError('請輸入項目');
    const wrong = wrongAmount(f.amount);
    if (wrong) return setError(wrong);
    const amount = +f.amount;
    const date = f.date || today;
    const noon = noonOf(date);
    if (Number.isNaN(noon)) return setError('請選日期');
    if (date > today) return setError('這個日期還沒到，請選今天或以前');
    if (both && f.mode === 'own' && (!/^\d{1,8}$/.test(f.own) || +f.own > amount)) return setError(`${nameOf(other.id)}分擔的錢要在 0 到 ${money(amount)} 之間`);
    if (!await sure(amount, f.kind === 'in' ? 300000 : 50000)) return; // 薪水超過 5 萬很正常，不用每次都問
    const sameDay = editing && dateInput(editing.createdAt) === date;
    const data = {
      name: f.name.trim(), amount, cat, createdAt: sameDay ? editing.createdAt : date === today ? Date.now() : noon,
      ...(f.kind === 'in' && { kind: 'in' }), ...(editing?.fixed && { fixed: editing.fixed }),
      ...(pair && { payer, mode: both ? f.mode : 'none', owe: both ? partOf(f.mode, amount, +f.own) : 0 }),
    };
    let saved;
    if (await run.once(async () => { saved = editing ? await swap(box, 'spends', editing.id, data) : await put(box, 'spends', data); }, editing ? '改好了' : pair ? '記好了，對方也看得到' : '記好了')) {
      if (!editing) onAdded?.(saved);
      setF(clear(f, BLANK));
      setEditing((now) => (now === editing ? null : now));
      setBack(monthKey(now) - monthKey(data.createdAt));
    }
  };
  const edit = (e) => {
    setEditing(e);
    setF({ kind: e.kind || 'out', name: e.name, amount: String(e.amount), cat: e.kind === 'in' && !IN_CATS.some(([c]) => c === e.cat) ? 'income' : e.cat || 'other', date: dateInput(e.createdAt), payer: e.payer || '', mode: e.mode || 'half', own: String(e.owe ?? '') });
    setError('');
    top.current?.scrollIntoView({ block: 'start' });
  };
  const setLimit = async () => {
    const text = await ask({ title: '每月上限', text: '這個月最多想花多少元？填 0 就是不設上限。', label: '上限（元）', input: String(limit || ''), max: 9, yes: '儲存' });
    if (!text) return;
    if (!/^\d{1,8}$/.test(tidy(text))) return setError('上限請輸入整數');
    run.once(() => swap(box, 'notes', limits.map((n) => n.id), { kind: 'limit', name: '每月上限', amount: +tidy(text) }), +tidy(text) ? '上限設好了' : '已取消上限');
  };
  const payBack = async () => {
    const debtor = net > 0 ? people.find((p) => p.id !== me).id : me;
    const creditor = people.find((p) => p.id !== debtor).id;
    const amount = Math.abs(net);
    if (await ask({ title: `${nameOf(debtor)}已經給${nameOf(creditor)} ${money(amount)} 元了？`, text: '按下去後，兩個人之間的帳會歸零。', yes: '給了' })) {
      run.once(() => put(box, 'spends', { kind: 'back', name: '還清', amount, payer: debtor, mode: 'all', owe: amount }), '兩清了');
    }
  };

  return (
    <>
      {both && (
        <section className="slip even" data-zero={net === 0}>
          <div className="flow">{people.map((p) => <Avatar key={p.id} person={p} size={40} />)}<span className="grow">{net === 0 ? '目前兩清，誰都不欠誰' : `${nameOf(net > 0 ? people.find((p) => p.id !== me).id : me)}要給${nameOf(net > 0 ? me : people.find((p) => p.id !== me).id)}`}</span>{net !== 0 && <b className="num">{money(Math.abs(net))}<small> 元</small></b>}</div>
          {net !== 0 && <button className="btn" disabled={run.busy} onClick={payBack}>已經給了</button>}
        </section>
      )}
      {!readOnly && <Slip id={id} title={pair ? '共同記帳' : '記帳'} note={`本月 ${money(monthReport(entries, monthKey(now), now).spent)} 元`}>
        <form className="stack" ref={top} onSubmit={save} noValidate>
          {editing && <p className="hint">正在修改「{editing.name}」</p>}
          {!pair && <Choice label="種類" options={[['out', '支出'], ['in', '收入']]} value={f.kind} onPick={(kind) => set({ kind, cat: '' })} />}
          {!editing && f.kind === 'out' && often.length > 0 && <div className="chips" role="group" aria-label="常記的">{often.map((x) => <button key={x.name} type="button" onClick={() => set({ name: x.name, amount: String(x.amount), cat: x.cat, quick: true })}>{x.name} {money(x.amount)}</button>)}</div>}
          <div className="dish-line money-line">
            <label>項目<input value={f.name} maxLength={40} placeholder={f.kind === 'in' ? '例如：打工薪水' : '例如：早餐'} onChange={(e) => set({ name: e.target.value, ...(f.quick && { cat: '', quick: false }) })} /></label>
            <label>金額<input value={f.amount} inputMode="numeric" placeholder="0" onChange={(e) => set({ amount: tidy(e.target.value) })} /></label>
          </div>
          {<div className="chips cats" role="group" aria-label="分類">{cats.map(([c, name]) => <button key={c} type="button" aria-pressed={!!(f.cat || f.name.trim()) && cat === c} onClick={() => set({ cat: c })}>{name}</button>)}</div>}
          {both && (
            <>
              <div><span className="field-name">誰付的</span><Choice label="誰付的" options={people.map((p) => [p.id, nameOf(p.id)])} value={payer} onPick={(p) => set({ payer: p })} /></div>
              <div><span className="field-name">怎麼分</span><Choice label="怎麼分" options={SPLITS.map(([m, name]) => [m, m === 'all' ? <>全算<wbr />{nameOf(other.id)}的</> : name])} value={f.mode} onPick={(mode) => set({ mode })} /></div>
              {f.mode === 'own' && <label>{nameOf(other.id)}分擔多少元<input value={f.own} inputMode="numeric" onChange={(e) => set({ own: tidy(e.target.value) })} /></label>}
            </>
          )}
          <label className="inline">日期<input type="date" max={today} value={f.date || today} onChange={(e) => set({ date: e.target.value })} /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="row"><button className="btn primary grow" disabled={run.busy}>{editing ? '存好修改' : '記下來'}</button>
            {editing && <button type="button" className="btn" onClick={() => { setEditing(null); setF(BLANK); setError(''); }}>取消</button>}</div>
        </form>
      </Slip>}

      <section className="slip">
        <header className="month-nav">
          <button className="round-btn" aria-label="上個月" onClick={() => setBack(back + 1)}>‹</button>
          <h2>{year === monthParts(monthKey(now)).year ? '' : `${year} 年 `}{month} 月</h2>
          <button className="round-btn" aria-label="下個月" disabled={back === 0} onClick={() => setBack(back - 1)}>›</button>
        </header>
        <dl className="figures">
          <div><dt>花了</dt><dd className="num yuan">{money(r.spent)}</dd></div>
          {r.earned > 0 && <><div><dt>收入</dt><dd className="num fine yuan">{money(r.earned)}</dd></div><div><dt>剩下</dt><dd className={`num yuan ${r.earned < r.spent ? 'late' : ''}`}>{money(r.earned - r.spent)}</dd></div></>}
          {both && people.map((p) => <div key={p.id}><dt>{nameOf(p.id)}先付</dt><dd className="num yuan">{money(r.days.flatMap((d) => d.items).filter((e) => isSpend(e) && e.payer === p.id).reduce((t, e) => t + e.amount, 0))}</dd></div>)}
        </dl>
        {back === 0 && !shared && (limit > 0
          ? <div className="limit"><Meter value={r.spent} max={limit} label={`上限 ${money(limit)} 元，已花 ${money(r.spent)} 元`} />
            <p>{r.left < 0 ? <b className="late">超過上限 {money(-r.left)} 元</b> : <><b>還能花 {money(r.left)} 元</b>，平均每天 {money(r.perDay)} 元</>}<button className="link" onClick={setLimit}>改上限</button></p></div>
          : <button className="link" onClick={setLimit}>設定每月上限</button>)}
        {r.last > 0 && r.spent > 0 && <p className="muted">比上個月{back === 0 ? '同一天' : ''}{r.spent === r.last ? '一樣多' : `${r.spent > r.last ? '多' : '少'}花 ${money(Math.abs(r.spent - r.last))} 元`}。</p>}
        {r.cats.length > 1 && <details className="fold"><summary>錢花在哪裡 <span>最多是{r.cats[0].name}</span></summary><ul className="cat-bars" aria-label="各分類花費">{r.cats.map((c) => <li key={c.id}><span>{c.name}</span><i><i style={{ width: `${(c.total / r.cats[0].total) * 100}%` }} /></i><b className="num">{money(c.total)}</b></li>)}</ul></details>}
        {!r.days.length && <Say look="beer">{back ? '這個月沒有紀錄。' : pair ? '還沒有紀錄。誰付了錢就記一筆，兩個人都看得到。' : '還沒有紀錄。這裡只記你自己的花費，跟朋友的帳在各桌裡。'}</Say>}
        {r.days.map((d) => (
          <div key={d.day}>
            <h3 className="sub day"><span>{dayText(d.at)}</span>{d.total > 0 && <b className="num">{money(d.total)}</b>}</h3>
            <ul className="lines">{d.items.map((e) => (
              <li key={e.id}><span className="grow">{e.name}<small>{e.kind === 'in' ? inName(e.cat) : e.kind === 'back' ? `${nameOf(e.payer)}給的` : [catName(e.cat), pair && `${nameOf(e.payer)}付`, pair && e.owe > 0 && `${nameOf(people.find((p) => p.id !== e.payer)?.id)}分擔 ${money(e.owe)}`].filter(Boolean).join('，')}</small></span>
                <b className={`num ${e.kind === 'in' ? 'fine' : ''}`}>{e.kind === 'in' && '+'}{money(e.amount)}</b>
                {!readOnly && <span className="acts">{e.kind !== 'back' && <button className="link" aria-label={`修改 ${e.name}`} onClick={() => edit(e)}>修改</button>}
                  <button className="link" aria-label={`刪除 ${e.name}`} onClick={async () => { if (await askDelete(e.name, pair ? '兩個人都會看不到這筆，誰要給誰多少也會重算。' : undefined)) { await run(() => drop(box, 'spends', e.id), '已刪除'); if (editing?.id === e.id) { setEditing(null); setF(BLANK); } } }}>刪除</button></span>}</li>
            ))}</ul>
          </div>
        ))}
      </section>
      {entries.some(isSpend) && <Slip><MonthBars title="最近 6 個月花費（元）" entries={entries.filter(isSpend).map((s) => ({ at: s.createdAt, amount: s.amount }))} />
        <button className="link" onClick={() => exportLedger(entries, people)}>匯出全部紀錄（Excel 可開）</button></Slip>}
    </>
  );
}

/** 每月固定要付的錢；按下去就記進帳裡，同一個月只會記一次。 */
export function Fixed({ box, entries, notes, me, people = [], onAdded }) {
  const run = useAction();
  const now = useNow();
  const [f, setF] = useState({ name: '', amount: '', day: '1' });
  const [error, setError] = useState('');
  const list = notes.filter((n) => n.kind === 'fixed').map((fix) => ({ fix, s: fixedState(fix, entries, now) })).sort((a, b) => a.s.paid - b.s.paid || a.fix.day - b.fix.day);
  const both = people.filter((p) => !p.gone).length === 2;
  const add = async (e) => {
    e.preventDefault();
    if (!f.name.trim()) return setError('請輸入項目');
    const wrong = wrongAmount(f.amount);
    if (wrong) return setError(wrong);
    setError('');
    if (!await sure(+f.amount)) return;
    if (await run.once(() => put(box, 'notes', { kind: 'fixed', name: f.name.trim(), amount: +f.amount, day: +f.day, cat: guessCat(f.name) }), '加好了')) setF(clear(f, { name: '', amount: '', day: '1' }));
  };
  const pay = ({ fix, s }) => run.once(async () => {
    const id = `fx-${fix.id}-${monthKey(now)}`;
    await put(box, 'spends', { name: fix.name, amount: fix.amount, cat: fix.cat, fixed: fix.id, createdAt: s.at, ...(people.length > 0 && { payer: me, mode: both ? 'half' : 'none', owe: both ? partOf('half', fix.amount) : 0 }) }, id);
    onAdded?.(id);
  }, '已記進帳裡');
  const total = list.reduce((t, x) => t + x.fix.amount, 0);
  return (
    <>
    <Slip id="fixed" title="固定支出" note={total ? `每月 ${money(total)} 元` : ''}>
      {!list.length && <Say look="shrimp">還沒有項目。像房租、手機費、影音訂閱，加進來就不會忘記。</Say>}
      <ul className="lines">{list.map((x) => (
        <li key={x.fix.id}><span className="grow"><b>{x.fix.name}</b><small>每月 {x.fix.day} 號，<span className={!x.s.paid && x.s.left <= 0 ? 'late' : ''}>{x.s.paid ? '這個月付了' : x.s.left < 0 ? `過了 ${-x.s.left} 天` : x.s.left === 0 ? '今天要付' : `還有 ${x.s.left} 天`}</span></small></span><b className="num yuan">{money(x.fix.amount)}</b>
          <span className="acts">{!x.s.paid && <button className="pill" disabled={run.busy} onClick={() => pay(x)}>這個月付了</button>}
            <button className="link" aria-label={`刪除 ${x.fix.name}`} onClick={async () => { if (await askDelete(x.fix.name, '以後不會再提醒，已經記進帳裡的不受影響。')) run(() => drop(box, 'notes', x.fix.id), '已刪除'); }}>刪除</button></span></li>
      ))}</ul>
      {both && list.length > 0 && <p className="muted">誰按「這個月付了」，就算誰先付，兩個人各分一半。要改的話，到共同記帳修改那一筆。</p>}
    </Slip>
    <Slip title="加一項固定支出">
      <form className="stack" onSubmit={add} noValidate>
        <div className="dish-line">
          <label>項目<input value={f.name} maxLength={40} placeholder="例如：手機費" onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <label>金額<input value={f.amount} inputMode="numeric" onChange={(e) => setF({ ...f, amount: tidy(e.target.value) })} /></label>
        </div>
        <label>每月幾號付<select value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })}>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1} 號</option>)}</select></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn primary" disabled={run.busy}>加入</button>
      </form>
    </Slip>
    </>
  );
}

const MAX_GOALS = 6;
function Goal({ goal, saves, box, people, me }) {
  const run = useAction();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const mine = saves.filter((s) => s.goal === goal.id);
  const saved = mine.reduce((t, s) => t + s.amount, 0);
  const left = goal.amount - saved;
  const nameOf = (who) => (who === me ? '我' : people.find((p) => p.id === who)?.name || '');
  const move = async (sign) => {
    const wrong = wrongAmount(text);
    if (wrong) return setError(wrong);
    if (sign < 0 && +text > saved) return setError(`裡面只有 ${money(saved)} 元`);
    if (!await sure(+text)) return;
    if (await run.once(() => put(box, 'notes', { kind: 'save', name: sign > 0 ? '存進去' : '拿出來', goal: goal.id, amount: sign * +text }), sign > 0 ? (+text >= left && left > 0 ? '存到了，恭喜！' : '記好了') : '記好了')) { setText(clear(text)); setError(''); }
  };
  return (
    <Slip title={goal.name} note={`目標 ${money(goal.amount)} 元`}>
      <p className="sum"><span>{left > 0 ? `還差 ${money(left)} 元` : '存到了！'}</span><b>{money(saved)} 元</b></p>
      <Meter value={Math.min(saved, goal.amount)} max={goal.amount} label={`已存 ${Math.min(100, Math.floor((saved / goal.amount) * 100))}%`} />
      <form className="save-line" onSubmit={(e) => { e.preventDefault(); move(1); }} noValidate>
        <label>這次多少元<input value={text} inputMode="numeric" onChange={(e) => { setText(tidy(e.target.value)); setError(''); }} /></label>
        <button className="btn primary" disabled={run.busy}>存進去</button>
        <button type="button" className="btn" disabled={run.busy || saved <= 0} onClick={() => move(-1)}>拿出來</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      {mine.length > 0 && <details className="fold"><summary>存錢紀錄 <span>{mine.length} 筆</span></summary><ul className="lines">{[...mine].reverse().map((s) => (
        <li key={s.id}><span className="grow">{s.name}<small>{dayText(s.createdAt)}{s.by && `，${nameOf(s.by)}`}</small></span><b className="num">{s.amount > 0 && '+'}{money(s.amount)}</b>
          <button className="link" aria-label={`刪除 ${s.name} ${s.amount}`} onClick={async () => { if (await askDelete(`${s.name} ${money(Math.abs(s.amount))} 元`)) run(() => drop(box, 'notes', s.id), '已刪除'); }}>刪除</button></li>))}</ul></details>}
      <button className="link" aria-label={`刪除 ${goal.name}`} onClick={async () => { if (await askDelete(goal.name, `這個目標和 ${mine.length} 筆存錢紀錄都會刪掉。`)) run(() => drop(box, 'notes', [goal.id, ...mine.map((s) => s.id)]), '已刪除'); }}>刪除這個目標</button>
    </Slip>
  );
}

export function Goals({ box, notes, me, people = [] }) {
  const run = useAction();
  const [f, setF] = useState({ name: '', amount: '' });
  const [error, setError] = useState('');
  const goals = notes.filter((n) => n.kind === 'goal');
  const saves = notes.filter((n) => n.kind === 'save');
  const add = async (e) => {
    e.preventDefault();
    if (!f.name.trim()) return setError('請輸入想存錢做什麼');
    const wrong = wrongAmount(f.amount);
    if (wrong) return setError(wrong);
    setError('');
    if (await run.once(() => put(box, 'notes', { kind: 'goal', name: f.name.trim(), amount: +f.amount }), '目標設好了')) setF(clear(f, { name: '', amount: '' }));
  };
  return (
    <>
      <Slip id="goals" title={people.length ? '一起存錢' : '存錢目標'} note={goals.length ? `${goals.length}/${MAX_GOALS} 個` : ''}>
        {goals.length < MAX_GOALS ? (
          <form className="stack" onSubmit={add} noValidate>
            <div className="dish-line">
              <label>想存錢做什麼<input value={f.name} maxLength={40} placeholder="例如：耳機、旅行" onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
              <label>目標金額<input value={f.amount} inputMode="numeric" onChange={(e) => setF({ ...f, amount: tidy(e.target.value) })} /></label>
            </div>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="btn primary" disabled={run.busy}>設定目標</button>
          </form>
        ) : <p className="muted">最多 {MAX_GOALS} 個目標，先完成或刪掉一個再加。</p>}
      </Slip>
      {[...goals].reverse().map((g) => <Goal key={g.id} goal={g} saves={saves} box={box} people={people} me={me} />)}
    </>
  );
}
