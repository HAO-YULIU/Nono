import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { errorText } from './auth.js';
import { Disc } from './scenes.jsx';
import { HOW } from './features.js';

export const Toast = createContext(() => {});

/** 做完一件事的小慶祝：從那個位置噴出幾顆星星。設定成減少動態的人不會看到。 */
export function burst(el, count = 10) {
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = el.getBoundingClientRect();
  const wrap = document.createElement('div');
  wrap.className = 'sparks';
  wrap.setAttribute('aria-hidden', 'true');
  wrap.style.cssText = `left:${box.left + box.width / 2}px;top:${box.top + box.height / 2}px`;
  for (let i = 0; i < count; i += 1) {
    const dot = document.createElement('i');
    const far = 34 + Math.min(box.width, 160) * 0.5 + (i % 3) * 12;
    const turn = (i / count) * Math.PI * 2 - Math.PI / 2;
    dot.style.cssText = `--x:${Math.cos(turn) * far}px;--y:${Math.sin(turn) * far}px`;
    wrap.append(dot);
  }
  document.body.append(wrap);
  setTimeout(() => wrap.remove(), 900);
}

/**
 * 執行寫入；失敗時顯示原因。回傳是否成功。
 * run.once 給「新增一筆」用：上一次還沒送完就不再送，連點也不會記兩筆；run.busy 表示正在送。
 */
export function useAction() {
  const toast = useContext(Toast);
  const lock = useRef(false);
  const items = useRef(new Set());
  const [busy, setBusy] = useState(false);
  const run = async (work, done) => {
    try {
      await work();
      if (done) toast(done);
      return true;
    } catch (error) {
      console.error(error);
      toast(errorText(error));
      return false;
    }
  };
  run.once = async (work, done) => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    try { return await run(work, done); } finally { lock.current = false; setBusy(false); }
  };
  /** 清單用：每一項各自儲存，連續勾好幾項都有反應；同一項還在存時不重複送。 */
  run.item = async (key, work, done) => {
    if (items.current.has(key)) return false;
    items.current.add(key);
    try { return await run(work, done); } finally { items.current.delete(key); }
  };
  run.busy = busy;
  return run;
}

/** 每 20 秒更新一次的現在時間，倒數和截止才會自動變化。 */
export function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 20000); return () => clearInterval(t); }, []);
  return now;
}

export const Tick = () => <svg className="tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13l6 7L21 4" pathLength="1" /></svg>;

export const Slip = ({ id, title, note, tone = '', children }) => (
  <section id={id} className={`slip ${tone}`}>
    {title && <header className="slip-head">{HOW[id] && <Disc name={id} />}<h2>{title}</h2>{note && <span>{note}</span>}</header>}
    {HOW[id] && <p className="how">{HOW[id]}</p>}
    {children}
  </section>
);

/** 可以打勾的格子 */
export const Check = ({ checked, onChange, children, disabled }) => (
  <label className="check">
    <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => { if (e.target.checked) burst(e.target.parentElement.querySelector('.box'), 8); onChange(e.target.checked); }} />
    <span className="box">{checked && <Tick />}</span>{children}
  </label>
);

/** 一欄輸入加一顆按鈕；空白時顯示提示。onAdd 回傳文字代表有問題，直接顯示出來。 */
export function AddLine({ label, button, empty, type = 'text', maxLength, placeholder, list, onAdd, children }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!value.trim()) return setError(empty);
    setError('');
    setBusy(true);
    const result = await onAdd(value.trim());
    setBusy(false);
    if (typeof result === 'string') setError(result);
    else if (result) setValue(clear(value));
  };
  return (
    <form className={`add ${children ? 'full' : ''}`} onSubmit={submit} noValidate>
      <label>{label}
        <input type={type} value={value} maxLength={maxLength} placeholder={placeholder} list={list} onChange={(e) => { setValue(e.target.value); setError(''); }} />
      </label>
      {children}
      <button className="btn primary" disabled={busy}>{button}</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}

/** 等太久就說明可能的原因，不讓人一直空等。 */
export function Loading() {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 12000); return () => clearTimeout(t); }, []);
  return <div className="loading"><p>上菜中…</p>{slow && <><p>比平常久，請確認網路有連上。</p><button className="btn" onClick={() => location.reload()}>重新整理</button></>}</div>;
}
export const money = (n) => n.toLocaleString('zh-TW');
export const dateText = (ms) => new Intl.DateTimeFormat('zh-TW', {
  month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Taipei',
}).format(ms);
/** 金額欄位：全形數字、逗號、空格、「元」都自動整理掉，小數點留著才能提醒。 */
export const tidy = (text) => text.normalize('NFKC').replace(/[\s,$元]/g, '');
/** 單字代稱：中文取最後一字，其他取前兩個字。 */
export const shortName = (name) => (/\p{Script=Han}$/u.test(name) ? [...name].at(-1) : [...name].slice(0, 2).join(''));

/** 下載 CSV。開頭加 BOM，Excel 才會用 UTF-8 顯示中文。 */
export function saveCsv(name, text) {
  const url = URL.createObjectURL(new Blob(['\ufeff', text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${name.replace(/[\\/:*?"<>|]/g, '_')}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
/** 存好後清空欄位；存檔期間又打了新的內容，就留著。 */
export const clear = (sent, blank = '') => (now) => (now === sent ? blank : now);
export const dayText = (ms) => new Intl.DateTimeFormat('zh-TW', { month: 'numeric', day: 'numeric', weekday: 'short', timeZone: 'Asia/Taipei' }).format(ms);

/** 匯率的來源。ExchangeRate-API 免費使用的條件是附上連結。 */
export const RateSource = ({ rates }) => (rates.source === 'ExchangeRate-API' ? <a className="plain-link" href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">Rates By Exchange Rate API</a> : <span className="nowrap">{rates.source}</span>);
