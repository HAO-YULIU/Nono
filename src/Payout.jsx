import { useState } from 'react';
import { ask, askDelete, copyText } from './ask.jsx';
import { BANKS, MAX_METHODS, WALLETS, makeMethod, mask } from './pay.js';
import { addPayout, removePayout, revealPayout, useDocument, useList } from './store.js';
import { Slip, dateText, useAction } from './ui.jsx';

/** 一人桌裡管理自己的收款方式。 */
export function PayoutEditor({ uid, tableIds }) {
  const run = useAction();
  const saved = useDocument(`payouts/${uid}`);
  const peeks = useList(`payouts/${uid}/peeks`) || [];
  const [form, setForm] = useState({ kind: 'bank', bank: '', account: '' });
  const [error, setError] = useState('');
  const [shown, setShown] = useState(false);
  const [latest, setLatest] = useState(null); // 剛存好的清單，比監聽到的更可靠
  const methods = latest || saved?.methods || [];
  const set = (patch) => { setForm({ ...form, ...patch }); setError(''); };
  const add = async (e) => {
    e.preventDefault();
    const { method, error: problem } = makeMethod(form);
    if (problem) return setError(problem);
    if (methods.some((m) => m.label === method.label && m.account === method.account)) return setError('這個收款方式已經加過了');
    if (method.account && !await ask({ title: '帳號對嗎？', text: `${method.label}　${form.kind === 'bank' ? method.account.replace(/(.{4})(?=.)/g, '$1 ') : method.account}。朋友會照這個付錢給你，請再核對一次。`, yes: '對，加入', no: '我再看看' })) return;
    if (await run.once(async () => setLatest(await addPayout(uid, method, tableIds)), '已加入收款方式')) setForm((f) => (f === form ? { ...f, account: '' } : f)); // 存檔期間又改了就不清
  };
  return (
    <Slip title="我的收款帳號" note={methods.length ? `${methods.length} 種` : ''}>
      <p className="muted">同桌的人只看得到你可以收哪幾種。帳號只有要付你錢的人，按下付款時才看得到。</p>
      <ul className="lines">
        {methods.map((m, i) => (
          <li key={i}><span className="grow">{m.label}{m.account && <small className="num">{shown ? m.account : mask(m.account)}</small>}</span>
            <button className="link" aria-label={`刪除 ${m.label}`} onClick={async () => { if (await askDelete(m.label, '朋友要付錢給你時，就看不到這個帳號了。')) run(async () => setLatest(await removePayout(uid, m, tableIds)), '已刪除'); }}>刪除</button></li>
        ))}
      </ul>
      {methods.some((m) => m.account) && <button className="link" onClick={() => setShown(!shown)}>{shown ? '隱藏帳號' : '顯示帳號'}</button>}
      {saved !== undefined && methods.length < MAX_METHODS && (
        <form className="stack" onSubmit={add} noValidate>
          <div className="field"><span>{methods.length ? '再加一種' : '選一種加入'}</span>
            <div className="chips" role="group" aria-label="收款種類">
              {[['bank', '銀行轉帳'], ...WALLETS.map((w) => [w, w])].map(([id, name]) => <button key={id} type="button" aria-pressed={form.kind === id} onClick={() => set({ kind: id, account: '' })}>{name}</button>)}
            </div></div>
          {form.kind === 'bank' && (
            <label>哪一家銀行
              <select value={form.bank} onChange={(e) => set({ bank: e.target.value })}>
                <option value="">請選擇</option>
                {BANKS.map(([code, name]) => <option key={code} value={code}>{code} {name}</option>)}
              </select>
            </label>
          )}
          <label>{form.kind === 'bank' ? '銀行帳號' : form.kind === '現金' ? '備註（可留空）' : '帳號、ID 或手機號碼'}
            <input value={form.account} maxLength={100} autoComplete="off" inputMode={form.kind === 'bank' ? 'numeric' : 'text'} onChange={(e) => set({ account: e.target.value })} />
          </label>
          <p className="muted">不要填密碼、信用卡號或驗證碼。</p>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn primary wide" disabled={run.busy}><span aria-hidden="true">＋ </span>加入收款方式</button>
        </form>
      )}
      {peeks.length > 0 && (
        <details className="fold"><summary>看過帳號的人（{peeks.length}）</summary>
          <ul className="lines">{[...peeks].reverse().map((p) => <li key={p.id}><span className="grow">{p.name}</span><small>{dateText(p.createdAt)}</small></li>)}</ul>
        </details>
      )}
    </Slip>
  );
}

/** 別的頁面也能直接去加收款帳號。always：加過了也顯示，方便修改。 */
export function PayHint({ uid, always }) {
  const saved = useDocument(`payouts/${uid}`);
  if (saved === undefined) return null;
  const methods = saved?.methods || [];
  if (methods.length && !always) return null;
  return (
    <div className="pay-hint">
      <span className="grow"><b>{methods.length ? '你的收款帳號' : '朋友怎麼付錢給你？'}</b><small>{methods.length ? [...new Set(methods.map((m) => m.label))].join('、') : '還沒加收款帳號'}</small></span>
      <a className={methods.length ? 'btn' : 'btn primary'} href="#/me/pay">{methods.length ? '新增或修改' : '加帳號'}</a>
    </div>
  );
}

/** 結帳時，付款的人按下後才讀取對方帳號。 */
export function PayoutReveal({ tid, transfer, me, payee }) {
  const run = useAction();
  const [methods, setMethods] = useState(null);
  if (!methods) {
    return <button className="btn primary" onClick={() => run(async () => setMethods(await revealPayout(tid, transfer, me)))}>我要付錢</button>;
  }
  if (!methods.length) return <p className="payout">{payee.name}還沒填收款方式，直接問他怎麼收吧。</p>;
  return (
    <ul className="payout">
      {methods.map((m, i) => (
        <li key={i}><span className="grow"><b>{m.label}</b>{m.account && <span className="account">{m.account}</span>}</span>
          {m.account && <button className="btn" onClick={() => run(() => copyText(m.account), '已複製帳號')}>複製</button>}</li>
      ))}
    </ul>
  );
}
