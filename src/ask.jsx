import { useEffect, useRef, useState } from 'react';

let open = () => {};

/**
 * 站內的確認視窗，取代瀏覽器內建的那種：按鈕直接寫會發生什麼事，預設停在「先不要」。
 * 回傳 true/false；有 input 時回傳輸入的文字（取消是 false）。must 是必須照著打的文字。
 */
export const ask = (options) => new Promise((resolve) => open({ no: '先不要', ...options, resolve }));
/** 只是告知，沒有要選。 */
export const tell = (title, text) => ask({ title, text, yes: '知道了', no: '' });
export const askDelete = (name, text = '刪掉就找不回來了。') => ask({ title: `要刪除「${name}」嗎？`, text, yes: '刪除', danger: true });
/** 改名：回傳新名稱；取消或沒改就回傳空字串。 */
export const askName = async (label, current, max) => {
  const next = await ask({ title: `修改${label}`, input: current, max, yes: '儲存' });
  return next && next !== current ? next : '';
};

export function Asker() {
  const box = useRef();
  const [q, setQ] = useState(null);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    open = (next) => { setQ((old) => { old?.resolve(false); return next; }); setValue(next.input ?? ''); setError(''); };
  }, []);
  useEffect(() => { if (q && !box.current.open) box.current.showModal(); }, [q]);
  // 按上一頁換了畫面，問題就不用再問
  useEffect(() => {
    if (!q) return undefined;
    const leave = () => { box.current.close(); q.resolve(false); setQ(null); };
    addEventListener('hashchange', leave);
    return () => removeEventListener('hashchange', leave);
  }, [q]);
  const finish = (answer) => { box.current.close(); q?.resolve(answer); setQ(null); };
  const typed = q && (q.input !== undefined || q.must);
  const submit = (e) => {
    e.preventDefault();
    if (typed && !value.trim()) return setError(q.must ? `請輸入「${q.must}」` : '不能空白');
    if (q.must && value.trim() !== q.must) return setError('跟上面的名稱不一樣，請再看一次');
    finish(typed ? value.trim() : true);
  };
  return (
    <dialog ref={box} className="ask" data-must={q?.must} aria-labelledby="ask-title" onCancel={(e) => { e.preventDefault(); finish(false); }}>
      {q && (
        <form className="stack" onSubmit={submit} noValidate>
          <h2 id="ask-title">{q.title}</h2>
          {q.text && <p>{q.text}</p>}
          {typed && <label>{q.must ? `輸入「${q.must}」確認` : q.label || '名稱'}<input value={value} maxLength={q.max || 60} onChange={(e) => { setValue(e.target.value); setError(''); }} /></label>}
          {q.copy && <textarea readOnly rows="5" value={q.copy} aria-label="要複製的文字" onFocus={(e) => e.target.select()} />}
          {error && <p className="error" role="alert">{error}</p>}
          <div className="row">
            {q.no && <button type="button" className="btn" onClick={() => finish(false)}>{q.no}</button>}
            <button className={`btn go ${q.danger ? 'danger' : 'primary'}`}>{q.yes}</button>
          </div>
        </form>
      )}
    </dialog>
  );
}

/** 複製；有些 App 內建瀏覽器不給複製，就把文字攤開讓人自己長按。 */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    await ask({ title: '請長按下面的文字複製', copy: text, yes: '好了', no: '' });
    throw Object.assign(new Error('copy'), { userMessage: '這個瀏覽器不能自動複製' });
  }
}
