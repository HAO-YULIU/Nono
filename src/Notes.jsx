// 備忘清單和每日打卡。清單在情侶世界也用得到。
import { useState } from 'react';
import { askDelete } from './ask.jsx';
import { dueText, habitStats, noonOf } from './diary.js';
import { drop, put, swap } from './store.js';
import { Say } from './scenes.jsx';
import { dayNumber } from './time.js';
import { AddLine, Check, Slip, clear, dayText, useAction, useNow, burst } from './ui.jsx';

/** 打勾。完成的那筆用固定編號，兩個人同時勾也只會有一筆。 */
export const toggleMemo = (box, n) => {
  const { id, done, doneAt, by, ...rest } = n;
  const base = id.replace(/-done$/, '');
  return done ? swap(box, 'notes', id, rest, base) : swap(box, 'notes', id, { ...rest, done: true, doneAt: Date.now() }, `${base}-done`);
};

export function Memo({ hint = '例如：買衛生紙', id, kind, title, box, notes, label, empty, nameOf, children }) {
  const run = useAction();
  const now = useNow();
  const [date, setDate] = useState('');
  const all = notes.filter((n) => n.kind === kind);
  const open = all.filter((n) => !n.done).sort((a, b) => (a.due || Infinity) - (b.due || Infinity) || a.createdAt - b.createdAt);
  const done = all.filter((n) => n.done).reverse();
  const row = (n) => (
    <li key={n.id}><Check checked={!!n.done} onChange={() => run.item(n.id, () => toggleMemo(box, n), n.done ? '' : `「${n.name}」完成了`)}>
      <span className={n.done ? 'done' : ''}>{n.name}{(n.due || nameOf) && <small>{[n.due && `${dayText(n.due)}，${dueText(n.due, now)}`, nameOf && !n.done && `${nameOf(n.by)}加的`].filter(Boolean).join('，')}</small>}</span></Check>
      <button className="link end-link" aria-label={`刪除 ${n.name}`} onClick={async () => { if (await askDelete(n.name)) run(() => drop(box, 'notes', n.id), '已刪除'); }}>刪除</button></li>
  );
  return (
    <>
      <Slip id={id} title={title} note={open.length ? `${open.length} 件` : ''}>
        <AddLine label={label} button="加入" empty="請先寫內容" maxLength={60} placeholder={hint} onAdd={async (name) => {
          if (open.some((n) => n.name === name)) return '清單裡已經有這一項了';
          const ok = await run(() => put(box, 'notes', { kind, name, ...(date && { due: noonOf(date) }) }));
          if (ok) setDate(clear(date));
          return ok;
        }}><label>日期（選填）<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label></AddLine>
        {!open.length && <Say look="crab">{empty}</Say>}
        <ul className="lines">{open.map(row)}</ul>
        {done.length > 0 && <details className="fold"><summary>完成的 <span>{done.length} 件</span></summary><ul className="lines">{done.map(row)}</ul>
          <button className="link" onClick={async () => { if (await askDelete(`${done.length} 件完成的`)) run(() => drop(box, 'notes', done.map((n) => n.id)), '清空了'); }}>清空完成的</button></details>}
      </Slip>
      {children?.(open)}
    </>
  );
}

const MAX_HABITS = 5;
const KEEP = 100; // 打卡紀錄只留最近 100 天，讀取才不會越來越慢
const markId = (habit, day) => `hb-${habit}-${day}`;
export const toggleHabit = (box, notes, habit, day) => {
  const id = markId(habit, day);
  if (notes.some((n) => n.id === id)) return drop(box, 'notes', id);
  const old = notes.filter((n) => n.kind === 'mark' && n.day < dayNumber(Date.now()) - KEEP).map((n) => n.id).slice(0, 100);
  return swap(box, 'notes', old, { kind: 'mark', name: '打卡', habit, day }, id);
};

export function Habits({ box, notes }) {
  const run = useAction();
  const now = useNow();
  const habits = notes.filter((n) => n.kind === 'habit');
  const marks = notes.filter((n) => n.kind === 'mark');
  const today = dayNumber(now);
  const week = Array.from({ length: 7 }, (_, i) => today - 6 + i);
  return (
    <Slip id="habit" title="每日打卡" note={habits.length ? `${habits.length}/${MAX_HABITS} 個` : ''}>
      {habits.length < MAX_HABITS
        ? <AddLine label="想養成什麼習慣" button="加入" empty="請先寫習慣" maxLength={20} placeholder="例如：喝水、運動"
          onAdd={(name) => (habits.some((h) => h.name === name) ? '已經有這個習慣了' : run(() => put(box, 'notes', { kind: 'habit', name })))} />
        : <p className="muted">最多 {MAX_HABITS} 個，少一點比較做得到。</p>}
      {!habits.length && <Say look="chili">先從一個小習慣開始，例如「喝 8 杯水」。</Say>}
      {habits.map((h) => {
        const s = habitStats(marks, h.id, now);
        return (
          <section key={h.id} className="habit">
            <header><h3>{h.name}</h3><button className="link" aria-label={`刪除 ${h.name}`} onClick={async () => { if (await askDelete(h.name, '這個習慣的打卡紀錄也會刪掉。')) run(() => drop(box, 'notes', [h.id, ...marks.filter((m) => m.habit === h.id).map((m) => m.id)]), '已刪除'); }}>刪除</button></header>
            <div className="week">{week.map((d) => {
              const at = d * 86400000; // 台灣那天的早上 8 點
              return <button key={d} aria-pressed={s.days.has(d)} data-today={d === today} aria-label={`${h.name} ${dayText(at)}`} onClick={(e) => { if (!s.days.has(d)) burst(e.currentTarget, 8); run.item(h.id + d, () => toggleHabit(box, notes, h.id, d)); }}><span>{d === today ? '今天' : '日一二三四五六'[new Date(at).getUTCDay()]}</span><i>{s.days.has(d) ? '✓' : ''}</i></button>;
            })}</div>
            <p className="muted">{s.streak > 0 ? <b>連續 {s.streak >= KEEP ? `${KEEP} 天以上` : `${s.streak} 天`}</b> : '今天開始也可以'}，這個月 {s.month} 次</p>
          </section>
        );
      })}
    </Slip>
  );
}
