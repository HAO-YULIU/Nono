import { monthlyTotals } from './logic.js';
import { money, useNow } from './ui.jsx';

/** 最近 6 個月的花費。只有一組資料，所以只用一個顏色；每根都標數字，不用猜。 */
export function MonthBars({ entries, title }) {
  const months = monthlyTotals(entries, useNow());
  const max = Math.max(...months.map((m) => m.total));
  if (!max) return null;
  return (
    <figure className="bars">
      <figcaption>{title}</figcaption>
      <ol>{months.map((m) => (
        <li key={m.key} title={`${m.month} 月：${money(m.total)} 元`}>
          <b className="num">{m.total ? money(m.total) : ''}</b><i style={{ height: `${(m.total / max) * 100}px` }} /><span>{m.month} 月</span>
        </li>
      ))}</ol>
    </figure>
  );
}

/** 橫條比大小：一種顏色，數字直接寫在旁邊。有 total 時加上百分比。 */
export function Bars({ rows, total, show = money }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="hbars">{rows.map((r) => (
      <li key={r.id} title={`${r.name}：${show(r.value)}`}>
        <span>{r.name}</span><i><i style={{ width: `${(Math.max(0, r.value) / max) * 100}%` }} /></i>
        <b className="num">{show(r.value)}{total > 0 && <small>{Math.round((r.value / total) * 100)}%</small>}</b>
      </li>))}</ul>
  );
}
