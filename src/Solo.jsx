import { useState } from 'react';
import { ask, askDelete } from './ask.jsx';
import { Avatar } from './art.jsx';
import { logout } from './auth.js';
import { BindEmail, CharacterForm } from './Character.jsx';
import { NotifySettings } from './Notify.jsx';
import { PayoutEditor } from './Payout.jsx';
import { ThemePicker, useTheme } from './themes.jsx';
import { Fixed, Goals, Ledger } from './Ledger.jsx';
import { Habits, Memo } from './Notes.jsx';
import { pushRooms } from './push.js';
import { Say } from './scenes.jsx';
import { MY_GROUPS, SETTINGS, isSetting } from './features.js';
import { Menu } from './Menu.jsx';
import { PetRoom, Wear, allForms } from './Pet.jsx';
import { follows, soloTasks } from './pet.js';
import { MyMeets, MyMoney, MyTodo, PickMeal, TableFeed } from './Mine.jsx';
import { mapUrl, meetTime, sameName, voteClosed, waitingFor } from './logic.js';
import { addWish, removeOwn, saveProfile, saveTheme, soloBox, useCouple, useList, useMyTables } from './store.js';
import { AddLine, Slip, useAction, useNow } from './ui.jsx';

const PARTS = MY_GROUPS.flatMap((g) => g.items.map((f) => f.id));

export default function Solo({ user, uid, profile, part: asked }) {
  const part = PARTS.includes(asked) ? asked : ''; // 打錯網址就回選單，不要空白
  const run = useAction();
  const tables = useMyTables(uid);
  const spends = useList(`users/${uid}/spends`) || [];
  const saved = useList(`users/${uid}/wishes`);
  const notes = saved || [];
  const wishes = notes.filter((n) => !n.kind); // 沒有 kind 的是口袋名單
  const couple = useCouple(uid);
  const [feeds, setFeeds] = useState({});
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
  const box = soloBox(uid);
  const props = { box, notes, entries: spends, me: uid };

  return (
    <main className="page solo-space">
      {tables?.map((t) => <TableFeed key={t.id} table={t} onData={(id, data) => setFeeds((old) => ({ ...old, [id]: data }))} />)}
      {part && <nav className="back"><a href={isSetting(part) ? '#/me' : '#/'}>{isSetting(part) ? '回我的' : '回大廳'}</a></nav>}
      {!part && (
        <>
          <header className="who">
            <a href="#/me/look" aria-label="改名字和頭像"><Avatar person={profile} size={92} label={false} /></a>
            <h1>{profile.name}</h1><p>{user.email || '還沒申請帳號'}</p>
            {!user.email && <a className="btn primary" href="#/me/account">申請帳號</a>}
          </header>
          <Menu groups={SETTINGS} link={(f) => `#/me/${f.id}`} />
        </>
      )}
      {part === 'theme' && <Slip id="theme" title="換風格"><ThemePicker value={profile.theme} onPick={(theme) => run(() => saveTheme(uid, theme), '風格換好了')} /></Slip>}
      {part === 'mymeets' && <MyMeets meets={meets} now={now} box={box} notes={notes} rooms={all} uid={uid} />}
      {part === 'todo' && <MyTodo todo={todo} uid={uid} run={run} />}
      {part === 'money' && <MyMoney debts={debts} uid={uid} box={box} notes={notes} rooms={all} now={now} />}
      {part === 'pick' && <PickMeal key={wishes.length > 1} wishes={wishes} />}
      {part === 'look' && saved && tables && couple !== undefined && (
        <Slip title="名字和頭像">
          <CharacterForm initial={profile} button="儲存" mine={allForms(notes)}
            onSave={async (next) => { if (await run(() => saveProfile(uid, next, tables.map((t) => t.id), couple?.id, [...tables, couple].filter((w) => w && !follows(profile, w.people[uid])).map((w) => w.id)), '改好了')) location.hash = '#/me'; }} />
        </Slip>
      )}
      {part === 'pet' && saved && tables && couple !== undefined && <PetRoom uid={uid} notes={notes} pool="solo" now={now} profile={profile} tables={tables} couple={couple}
        tasks={soloTasks({ uid, spends, notes, meets: meets.map((x) => x.meet), now })} />}
      {part === 'wear' && saved && tables && couple !== undefined && <Wear uid={uid} profile={profile} notes={notes} tables={tables} couple={couple} />}
      {part === 'spend' && <Ledger id="spend" {...props} />}
      {part === 'fixed' && <Fixed {...props} />}
      {part === 'goals' && <Goals {...props} />}
      {part === 'memo' && <Memo id="memo" kind="memo" title="備忘清單" label="要買或要做什麼" empty="清單是空的。想到什麼就先記下來。" box={box} notes={notes} />}
      {part === 'habit' && <Habits box={box} notes={notes} />}
      {part === 'pocket' && <Slip id="pocket" title="口袋名單" note={wishes.length ? `${wishes.length} 家` : ''}>
        <AddLine label="想吃的店" button="放進口袋" empty="請輸入店名" maxLength={60} placeholder="例如：阿明熱炒" onAdd={(v) => (wishes.some((w) => sameName(w.name, v)) ? '這家已經在口袋裡了' : run(() => addWish(uid, v)))} />
        {!wishes.length && <Say look="clam">先存起來，之後在任何一桌都能直接提名。</Say>}
        <ul className="lines">
          {wishes.map((w) => (
            <li key={w.id}><span className="grow">{w.name}</span><a className="link" href={mapUrl(w.name)} target="_blank" rel="noreferrer">看地圖</a>
              <button className="link" aria-label={`刪除 ${w.name}`} onClick={async () => { if (await askDelete(w.name)) run(() => removeOwn(uid, 'wishes', w.id)); }}>刪除</button></li>
          ))}
        </ul>
      </Slip>}
      {part === 'pay' && tables && <PayoutEditor uid={uid} tableIds={tables.map((t) => t.id)} />}
      {part === 'notify' && tables && couple !== undefined && <NotifySettings uid={uid} email={user.email} tables={pushRooms(tables, couple)} />}
      {part === 'account' && <Slip title="我的帳號">
        {user.email
          ? <><p>目前登入：{user.email}</p><button className="btn" onClick={async () => { if (await ask({ title: '要登出嗎？', text: `之後用 ${user.email} 登入，資料都還在。`, yes: '登出' })) { location.hash = '#/'; logout(); } }}>登出</button></>
          : <BindEmail />}
        <p className="muted">要加銀行帳號或 LINE Pay？<a className="link" href="#/me/pay">去收款帳號</a></p>
      </Slip>}
    </main>
  );
}
