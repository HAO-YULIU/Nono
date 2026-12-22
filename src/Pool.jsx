import { useState } from 'react';
import { ask, askDelete } from './ask.jsx';
import { Avatar } from './art.jsx';
import { POOL, billTotal, foodMap, mapUrl, poolStatus } from './logic.js';
import { Say } from './scenes.jsx';
import { addPool, addWish, removePool, useList } from './store.js';
import { Slip, Stars, dateText, money, tidy, useAction } from './ui.jsx';

const Jar = ({ full }) => (
  <svg viewBox="0 0 100 110" aria-hidden="true" stroke="#1f2a44" strokeWidth="3" strokeLinejoin="round">
    <path d="M22 26h56q12 8 12 24v42q0 12-12 12H22q-12 0-12-12V50q0-16 12-24z" fill="#e6f3f7" />
    {full && <g fill="#f2b632" strokeWidth="2">{[[24, 92], [44, 94], [64, 93], [80, 90], [32, 80], [54, 81], [74, 79], [44, 69], [64, 68]].map(([x, y]) => <ellipse key={`${x}${y}`} cx={x} cy={y} rx="11" ry="6" />)}</g>}
    <rect x="18" y="12" width="64" height="15" rx="4" fill="#c8202f" /><path d="M41 19h18" stroke="#1f2a44" strokeWidth="4" />
    <path d="M20 52q1-9 7-14" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
  </svg>
);

export function Pool({ table, people, bills, pool, uid, run }) {
  const { left, total } = poolStatus(pool, bills, people.map((p) => p.id));
  const here = people.filter((p) => !p.gone);
  const [amount, setAmount] = useState('');
  const [who, setWho] = useState('all');
  const [kind, setKind] = useState('in');
  const [error, setError] = useState('');
  const host = people.find((p) => p.id === table.hostId);
  const submit = async (e) => {
    e.preventDefault();
    if (!/^\d{1,7}$/.test(amount) || +amount <= 0) return setError('請輸入大於 0 的整數金額');
    const targets = who === 'all' ? here.map((p) => p.id) : [who];
    if (kind === 'out' && targets.some((id) => left[id] < +amount)) return setError('退的錢不能超過他剩下的公費');
    setError('');
    if (targets.length > 1 && !await ask({ title: `${kind === 'in' ? '每人交' : '每人退'} ${money(+amount)} 元？`, text: `會幫 ${targets.length} 個人各記一筆，共 ${money(targets.length * amount)} 元。`, yes: '記下來' })) return;
    const signed = kind === 'in' ? +amount : -amount;
    if (await run.once(() => Promise.all(targets.map((id) => addPool(table.id, uid, id, signed))), '公費記好了')) setAmount('');
  };
  const log = [
    ...pool.map((e) => ({ ...e, text: `${people.find((p) => p.id === e.who).name}${e.amount > 0 ? '交公費' : '拿回公費'}`, own: e.by === uid || table.hostId === uid })),
    ...bills.filter((b) => b.payerId === POOL).map((b) => ({ id: b.id, createdAt: b.createdAt, amount: -billTotal(b), text: b.name })),
  ].sort((a, b) => b.createdAt - a.createdAt);
  return (
    <>
      <Slip id="pool" title="公費錢包" note={`由${host.name}保管`} tone="yellow">
        <div className="jar"><Jar full={total > 0} /><p>目前剩下<b className="num">{money(total)} 元</b></p></div>
        <p className="muted">記帳時「誰先付」選公費，就會從這裡扣，不用再互相轉帳。</p>
        {pool.length > 0 && (
          <ul className="lines">
            {people.filter((p) => !p.gone || left[p.id]).map((p) => (
              <li key={p.id}><Avatar person={p} size={36} label={false} /><span className="grow">{p.name}</span>
                <span className={`num ${left[p.id] < 0 ? 'minus' : ''}`}>{left[p.id] < 0 ? `要補 ${money(-left[p.id])} 元` : `剩 ${money(left[p.id])} 元`}</span></li>
            ))}
          </ul>
        )}
      </Slip>
      <Slip title="交錢或退錢">
        <form className="stack" onSubmit={submit} noValidate>
          <div className="modes" role="group" aria-label="交錢或退錢">
            <button type="button" aria-pressed={kind === 'in'} onClick={() => { setKind('in'); setError(''); }}>交公費</button>
            <button type="button" aria-pressed={kind === 'out'} onClick={() => { setKind('out'); setError(''); }}>退公費</button>
          </div>
          <div className="dish-line">
            <label>誰<select value={who} onChange={(e) => { setWho(e.target.value); setError(''); }}><option value="all">每個人</option>{here.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
            <label>每人金額<input value={amount} inputMode="numeric" onChange={(e) => { setAmount(tidy(e.target.value)); setError(''); }} /></label>
          </div>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn primary" disabled={run.busy}>記下來</button>
        </form>
        {log.length > 0 && (
          <ul className="lines">
            {log.map((e) => (
              <li key={e.id}><span className="grow">{e.text}<small>{dateText(e.createdAt)}</small></span><b className="num">{e.amount > 0 ? '+' : ''}{money(e.amount)}</b>
                {e.own && <button className="link" aria-label={`刪除 ${e.text}`} onClick={async () => { if (await askDelete(e.text, `這筆 ${money(Math.abs(e.amount))} 元會從公費紀錄拿掉。`)) run(() => removePool(table.id, e.id)); }}>刪除</button>}</li>
            ))}
          </ul>
        )}
      </Slip>
    </>
  );
}

export function Food({ meets, uid }) {
  const run = useAction();
  const wishes = useList(`users/${uid}/wishes`) || [];
  const shops = foodMap(meets);
  return (
    <Slip id="food" title="美食清單" note={shops.length ? `去過 ${shops.length} 家` : ''}>
      {!shops.length && <Say look="shrimp">聚會選好店、時間到了之後，去過的店會自動出現在這裡。</Say>}
      {shops.map((s) => (
        <article key={s.name} className="shop-card">
          <h3>{s.name}</h3>
          <p>{s.stars ? <><Stars value={s.stars} /> {s.stars.toFixed(1)}</> : '還沒有人評分'}　去過 {s.visits} 次</p>
          <small>最近一次 {dateText(s.last)}</small>
          {s.reviews.filter((r) => r.text).slice(-3).map((r, i) => <q key={i}>{r.text}</q>)}
          <div className="row links">
            <a className="link" href={mapUrl(s.name)} target="_blank" rel="noreferrer">看地圖</a>
            {wishes.some((w) => w.name === s.name) ? <span className="muted">已在口袋名單</span>
              : <button className="link" onClick={() => run(() => addWish(uid, s.name), '已放進口袋名單')}>放進口袋名單</button>}
          </div>
        </article>
      ))}
    </Slip>
  );
}
