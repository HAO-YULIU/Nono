import { createContext, useContext, useEffect, useState } from 'react';
import { errorText } from './auth.js';
import { HOW } from './features.js';

export const Toast = createContext(() => {});

/** 執行寫入；失敗時顯示原因。回傳是否成功。 */
export function useAction() {
  const toast = useContext(Toast);
  return async (work, done) => {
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
}

/** 每 20 秒更新一次的現在時間，倒數和截止才會自動變化。 */
export function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 20000); return () => clearInterval(t); }, []);
  return now;
}

export const Stars = ({ value }) => <span className="stars" role="img" aria-label={`${value.toFixed(1)} 顆星`}>{'★'.repeat(Math.round(value))}<i>{'★'.repeat(5 - Math.round(value))}</i></span>;

export const Tick = () => <svg className="tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13l6 7L21 4" pathLength="1" /></svg>;

export const Slip = ({ id, title, note, tone = '', children }) => (
  <section id={id} className={`slip ${tone}`}>
    {title && <header className="slip-head"><h2>{title}</h2>{note && <span>{note}</span>}</header>}
    {HOW[id] && <p className="how">{HOW[id]}</p>}
    {children}
  </section>
);

/** 可以打勾的格子 */
export const Check = ({ checked, onChange, children, disabled }) => (
  <label className="check">
    <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    <span className="box">{checked && <Tick />}</span>{children}
  </label>
);

/** 一欄輸入加一顆按鈕；空白時顯示提示。 */
export function AddLine({ label, button, empty, type = 'text', maxLength, placeholder, list, onAdd, children }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (!value.trim()) return setError(empty);
    setError('');
    if (await onAdd(value.trim())) setValue('');
  };
  return (
    <form className="add" onSubmit={submit} noValidate>
      <label>{label}
        <input type={type} value={value} maxLength={maxLength} placeholder={placeholder} list={list} onChange={(e) => setValue(e.target.value)} />
      </label>
      {children}
      <button className="btn">{button}</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}

export const Loading = () => <p className="loading">上菜中…</p>;
export const money = (n) => n.toLocaleString('zh-TW');
export const dateText = (ms) => new Intl.DateTimeFormat('zh-TW', {
  month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Taipei',
}).format(ms);
/** 改名：用瀏覽器內建的輸入框，空白或取消就不改。 */
export const askName = (label, current, max) => {
  const next = prompt(label, current)?.trim().slice(0, max);
  return next && next !== current ? next : '';
};
/** 單字代稱：中文取最後一字，其他取前兩個字。 */
export const shortName = (name) => (/\p{Script=Han}$/u.test(name) ? [...name].at(-1) : [...name].slice(0, 2).join(''));
