// 情侶世界的共同清單。
import { useState } from 'react';
import { askDelete } from './ask.jsx';
import { dueText, noonOf } from './diary.js';
import { drop, put, swap } from './store.js';
import { Say } from './scenes.jsx';
import { AddLine, Check, Slip, clear, dayText, useAction, useNow } from './ui.jsx';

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
