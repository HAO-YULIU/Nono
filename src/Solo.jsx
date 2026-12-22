import { useEffect, useState } from 'react';
import { Avatar } from './art.jsx';
import { logout } from './auth.js';
import { BindEmail, CharacterForm } from './Character.jsx';
import { PayoutEditor } from './Payout.jsx';
import { MonthBars } from './Chart.jsx';
import { Counter, Say } from './scenes.jsx';
import { taiwan, taiwanMidnight } from './time.js';
import { mapUrl } from './logic.js';
import { addSpend, addWish, removeOwn, saveProfile, useList, useMyTables } from './store.js';
import { AddLine, Slip, dateText, money, useAction, useNow } from './ui.jsx';

const PARTS = [['', '花費'], ['pocket', '口袋名單'], ['pay', '收款'], ['account', '帳號']];

export default function Solo({ user, uid, profile, part }) {
  const run = useAction();
  const tables = useMyTables(uid);
  const spends = useList(`users/${uid}/spends`) || [];
  const wishes = useList(`users/${uid}/wishes`) || [];
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  // 個人空間用自己的深夜配色
  useEffect(() => { document.body.classList.add('night'); return () => document.body.classList.remove('night'); }, []);
  const today = taiwan(useNow());
  const monthStart = taiwanMidnight(today.year, today.month, 1);
  const month = spends.filter((s) => s.createdAt >= monthStart).reduce((sum, s) => sum + s.amount, 0);

  const add = async (e) => {
    e.preventDefault();
    if (!name.trim()) return setError('請輸入項目');
    if (!/^\d{1,8}$/.test(amount) || +amount <= 0) return setError('請輸入大於 0 的整數金額');
    setError('');
    if (await run(() => addSpend(uid, name.trim(), +amount))) { setName(''); setAmount(''); }
  };

  return (
    <main className="page solo-space">
      <nav className="back"><a href="#/">回大廳</a></nav>
      <Counter />
      <header className="who">
        <Avatar person={profile} size={64} label={false} />
        <div><h1>{profile.name}的一人桌</h1><p>{profile.diet || '沒有忌口'}</p></div>
        <button className="btn" aria-expanded={editing} onClick={() => setEditing(!editing)}>{editing ? '收起' : '編輯角色'}</button>
      </header>
      {editing && tables && (
        <Slip title="我的角色">
          <CharacterForm initial={profile} button="儲存角色"
            onSave={async (next) => { if (await run(() => saveProfile(uid, next, tables.map((t) => t.id)), '角色已更新')) setEditing(false); }} />
        </Slip>
      )}
      <div className="tabs text" role="tablist">{PARTS.map(([id, name]) => <button key={id} role="tab" aria-selected={part === id} onClick={() => { location.hash = `#/me${id && `/${id}`}`; }}>{name}</button>)}</div>
      {part === '' && <Slip title="我的花費" note={`本月 ${money(month)} 元`}>
        <form className="add two" onSubmit={add} noValidate>
          <label>項目<input value={name} maxLength={40} placeholder="例如：早餐" onChange={(e) => setName(e.target.value)} /></label>
          <label>金額<input value={amount} inputMode="numeric" onChange={(e) => setAmount(e.target.value.trim())} /></label>
          <button className="btn">記下來</button>
          {error && <p className="error" role="alert">{error}</p>}
        </form>
        <MonthBars title="最近 6 個月（元）" entries={spends.map((s) => ({ at: s.createdAt, amount: s.amount }))} />
        {!spends.length && <Say look="beer">還沒有紀錄。這裡只記你自己的花費，跟朋友的帳在各桌裡。</Say>}
        <ul className="lines">
          {[...spends].reverse().map((s) => (
            <li key={s.id}><span className="grow">{s.name}<small>{dateText(s.createdAt)}</small></span><b className="num">{money(s.amount)}</b>
              <button className="link" aria-label={`刪除 ${s.name}`} onClick={() => run(() => removeOwn(uid, 'spends', s.id))}>刪除</button></li>
          ))}
        </ul>
      </Slip>}
      {part === 'pocket' && <Slip title="口袋名單" note={wishes.length ? `${wishes.length} 家` : ''}>
        <AddLine label="想吃的店" button="放進口袋" empty="請輸入店名" maxLength={60} onAdd={(v) => run(() => addWish(uid, v))} />
        {!wishes.length && <Say look="clam">先存起來，之後在任何一桌都能直接提名。</Say>}
        <ul className="lines">
          {wishes.map((w) => (
            <li key={w.id}><span className="grow">{w.name}</span><a className="link" href={mapUrl(w.name)} target="_blank" rel="noreferrer">看地圖</a>
              <button className="link" aria-label={`刪除 ${w.name}`} onClick={() => run(() => removeOwn(uid, 'wishes', w.id))}>刪除</button></li>
          ))}
        </ul>
      </Slip>}
      {part === 'pay' && tables && <PayoutEditor uid={uid} tableIds={tables.map((t) => t.id)} />}
      {part === 'account' && <Slip title="帳號">
        {user.email
          ? <><p>已綁定 {user.email}</p><button className="btn" onClick={() => { location.hash = '#/'; logout(); }}>登出</button></>
          : <BindEmail />}
      </Slip>}
    </main>
  );
}
