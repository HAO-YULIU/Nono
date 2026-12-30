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

// 分類用的顏色，順序固定（相鄰的顏色色弱的人也分得出來）；每一塊旁邊都有名稱和數字，不只靠顏色。
const HUES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac'];
/** 一條分成幾塊，看各佔多少。負的或 0 的不畫，但還是會列在下面。 */
export function Split({ rows, label }) {
  const total = rows.reduce((t, r) => t + Math.max(0, r.value), 0);
  return (
    <figure className="split" aria-label={label}>
      {total > 0 && <div className="split-bar" aria-hidden="true">{rows.map((r, i) => r.value > 0 && <i key={r.id} title={`${r.name}：${money(r.value)} 元`} style={{ flexGrow: r.value / total, background: HUES[i] }} />)}</div>}
      <ul>{rows.map((r, i) => { const body = <><i style={{ background: HUES[i] }} aria-hidden="true" /><span className="grow">{r.name}</span><small className="num">{total > 0 && r.value > 0 ? `${((r.value / total) * 100).toFixed(1)}%` : ''}</small><b className={`num ${r.value < 0 ? 'late' : ''}`}>{money(r.value)}</b></>;
        return <li key={r.id}>{r.href ? <a href={r.href}>{body}</a> : body}</li>; })}</ul>
    </figure>
  );
}

/** 每個月的收入和支出並排。 */
export function TwoBars({ months }) {
  const max = Math.max(...months.flatMap((m) => [m.earned, m.spent]));
  if (!max) return null;
  return (
    <figure className="two-bars">
      <figcaption><span><i data-in />收入</span><span><i />支出</span></figcaption>
      <ol>{months.map((m) => (
        <li key={m.key} title={`${m.month} 月：收入 ${money(m.earned)}，支出 ${money(m.spent)}`}><div><i data-in style={{ height: `${(m.earned / max) * 120}px` }} /><i style={{ height: `${(m.spent / max) * 120}px` }} /></div><span>{m.month} 月</span></li>))}</ol>
      <details className="fold"><summary>看數字</summary><table className="matrix wide-table"><thead><tr><th>月份</th><th>收入</th><th>支出</th><th>結餘</th></tr></thead><tbody>{months.map((m) => <tr key={m.key}><th scope="row">{m.month} 月</th><td>{money(m.earned)}</td><td>{money(m.spent)}</td><td>{money(m.earned - m.spent)}</td></tr>)}</tbody></table></details>
    </figure>
  );
}

/** 近一個月收盤價的小折線。closes：[[時間, 價格]] */
export function Spark({ closes }) {
  if (!closes || closes.length < 2) return null;
  const prices = closes.map(([, p]) => p);
  const [low, high] = [Math.min(...prices), Math.max(...prices)];
  const at = (p, i) => `${(i / (prices.length - 1)) * 116 + 2},${34 - ((p - low) / (high - low || 1)) * 30}`;
  return <svg className="spark" viewBox="0 0 120 38" role="img" aria-label={`近一個月最低 ${low.toFixed(2)}，最高 ${high.toFixed(2)}`}><polyline points={prices.map(at).join(' ')} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" /><circle cx={at(prices.at(-1), prices.length - 1).split(',')[0]} cy={at(prices.at(-1), prices.length - 1).split(',')[1]} r="3" fill="currentColor" /></svg>;
}
