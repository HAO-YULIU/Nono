import { useState } from 'react';
import { ask, askDelete } from './ask.jsx';
import { Avatar } from './art.jsx';
import { logout } from './auth.js';
import { BindEmail, CharacterForm } from './Character.jsx';
import { NotifySettings } from './Notify.jsx';
import { PayoutEditor } from './Payout.jsx';
import { useTheme } from './themes.jsx';
import { MonthBars } from './Chart.jsx';
import { Say } from './scenes.jsx';
import { taiwan, taiwanMidnight } from './time.js';
import { MY_GROUPS } from './features.js';
import { Menu } from './Menu.jsx';
import { MyMeets, MyMoney, MyTodo, PickMeal, TableFeed } from './Mine.jsx';
import { mapUrl, meetTime, sameName, voteClosed, waitingFor } from './logic.js';
import { addSpend, addWish, removeOwn, saveProfile, useList, useMyTables } from './store.js';
import { AddLine, Slip, dateText, money, tidy, useAction, useNow } from './ui.jsx';

const PARTS = MY_GROUPS.flatMap((g) => g.items.map((f) => f.id));

export default function Solo({ user, uid, profile, part: asked }) {
  const part = PARTS.includes(asked) ? asked : ''; // 打錯網址就回選單，不要空白
  const run = useAction();
  const tables = useMyTables(uid);
  const spends = useList(`users/${uid}/spends`) || [];
  const wishes = useList(`users/${uid}/wishes`) || [];
  const [feeds, setFeeds] = useState({});
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  useTheme(profile.theme);
  const now = useNow();
  // 把每一桌的聚會、分工和欠款整理成自己的清單
  const all = (tables || []).filter((t) => feeds[t.id]).map((table) => ({ table, ...feeds[table.id] }));
  const meets = all.flatMap(({ table, meets: list }) => list.filter((m) => !m.absent[uid] && (!m.slotId || meetTime(m) > now - 3 * 3600000))
    .map((meet) => ({ meet, table, waiting: !voteClosed(meet, now) && waitingFor(meet, [{ id: uid }]).length > 0 })))
    .sort((a, b) => (a.meet.slotId ? meetTime(a.meet) : Infinity) - (b.meet.slotId ? meetTime(b.meet) : Infinity) || 0);
  const todo = all.flatMap(({ table, meets: list }) => list.flatMap((meet) => Object.entries(meet.chores)
    .filter(([, c]) => c.who === uid && !c.done).map(([id, c]) => ({ id, text: c.text, meet, table }))));
  const debts = all.flatMap(({ table, transfers }) => transfers.filter((t) => !t.paid && (t.from === uid || t.to === uid)).map((t) => ({ t, table })));
  const count = { mymeets: meets.length, todo: todo.length, money: debts.length };
  const today = taiwan(now);
  const monthStart = taiwanMidnight(today.year, today.month, 1);
  const month = spends.filter((s) => s.createdAt >= monthStart).reduce((sum, s) => sum + s.amount, 0);

  const add = async (e) => {
    e.preventDefault();
    if (!name.trim()) return setError('請輸入項目');
    if (!/^\d{1,8}$/.test(amount) || +amount <= 0) return setError('請輸入大於 0 的整數金額');
    setError('');
    if (+amount >= 50000 && !await ask({ title: `${money(+amount)} 元，對嗎？`, text: '金額有點大，確認一下有沒有多打一個 0。', yes: '沒有錯', no: '我再看看' })) return;
    if (await run.once(() => addSpend(uid, name.trim(), +amount))) { setName(''); setAmount(''); }
  };

  return (
    <main className="page solo-space">
      {tables?.map((t) => <TableFeed key={t.id} table={t} onData={(id, data) => setFeeds((old) => ({ ...old, [id]: data }))} />)}
      <nav className="back"><a href={part ? '#/me' : '#/'}>{part ? '回一人桌' : '回大廳'}</a></nav>
      {!part && (
        <>
          <header className="who">
            <Avatar person={profile} size={64} label={false} />
            <div><h1>{profile.name}的一人桌</h1><p>這裡的內容只有你看得到。</p></div>
          </header>
          <Menu groups={MY_GROUPS} link={(f) => `#/me/${f.id}`} badge={(f) => (f.id === 'account' ? !user.email && '還沒綁' : count[f.id])} />
        </>
      )}
      {part === 'mymeets' && <MyMeets meets={meets} now={now} />}
      {part === 'todo' && <MyTodo todo={todo} uid={uid} run={run} />}
      {part === 'money' && <MyMoney debts={debts} uid={uid} />}
      {part === 'pick' && <PickMeal key={wishes.length > 1} wishes={wishes} />}
      {part === 'look' && tables && (
        <Slip title="我的角色">
          <CharacterForm initial={profile} button="儲存角色"
            onSave={async (next) => { if (await run(() => saveProfile(uid, next, tables.map((t) => t.id)), '角色已更新')) location.hash = '#/me'; }} />
        </Slip>
      )}
      {part === 'spend' && <Slip id="spend" title="我的花費" note={`本月 ${money(month)} 元`}>
        <form className="add two" onSubmit={add} noValidate>
          <label>項目<input value={name} maxLength={40} placeholder="例如：早餐" onChange={(e) => setName(e.target.value)} /></label>
          <label>金額<input value={amount} inputMode="numeric" onChange={(e) => setAmount(tidy(e.target.value))} /></label>
          <button className="btn" disabled={run.busy}>記下來</button>
          {error && <p className="error" role="alert">{error}</p>}
        </form>
        <MonthBars title="最近 6 個月（元）" entries={spends.map((s) => ({ at: s.createdAt, amount: s.amount }))} />
        {!spends.length && <Say look="beer">還沒有紀錄。這裡只記你自己的花費，跟朋友的帳在各桌裡。</Say>}
        <ul className="lines">
          {[...spends].reverse().map((s) => (
            <li key={s.id}><span className="grow">{s.name}<small>{dateText(s.createdAt)}</small></span><b className="num">{money(s.amount)}</b>
              <button className="link" aria-label={`刪除 ${s.name}`} onClick={async () => { if (await askDelete(s.name)) run(() => removeOwn(uid, 'spends', s.id)); }}>刪除</button></li>
          ))}
        </ul>
      </Slip>}
      {part === 'pocket' && <Slip id="pocket" title="口袋名單" note={wishes.length ? `${wishes.length} 家` : ''}>
        <AddLine label="想吃的店" button="放進口袋" empty="請輸入店名" maxLength={60} onAdd={(v) => (wishes.some((w) => sameName(w.name, v)) ? '這家已經在口袋裡了' : run(() => addWish(uid, v)))} />
        {!wishes.length && <Say look="clam">先存起來，之後在任何一桌都能直接提名。</Say>}
        <ul className="lines">
          {wishes.map((w) => (
            <li key={w.id}><span className="grow">{w.name}</span><a className="link" href={mapUrl(w.name)} target="_blank" rel="noreferrer">看地圖</a>
              <button className="link" aria-label={`刪除 ${w.name}`} onClick={async () => { if (await askDelete(w.name)) run(() => removeOwn(uid, 'wishes', w.id)); }}>刪除</button></li>
          ))}
        </ul>
      </Slip>}
      {part === 'pay' && tables && <PayoutEditor uid={uid} tableIds={tables.map((t) => t.id)} />}
      {part === 'notify' && tables && <NotifySettings uid={uid} tables={tables} />}
      {part === 'account' && <Slip title="帳號">
        {user.email
          ? <><p>已綁定 {user.email}</p><button className="btn" onClick={async () => { if (await ask({ title: '要登出嗎？', text: `之後用 ${user.email} 登入，資料都還在。`, yes: '登出' })) { location.hash = '#/'; logout(); } }}>登出</button></>
          : <BindEmail />}
      </Slip>}
    </main>
  );
}
