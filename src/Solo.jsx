import { useState } from 'react';
import { ask } from './ask.jsx';
import { Avatar } from './art.jsx';
import { logout } from './auth.js';
import { BindEmail, CharacterForm, GoogleButton } from './Character.jsx';
import { NotifySettings } from './Notify.jsx';
import { PayoutEditor } from './Payout.jsx';
import { ThemePicker, useTheme } from './themes.jsx';
import { pushRooms } from './push.js';
import { MY_GROUPS, SETTINGS, isSetting } from './features.js';
import { Menu } from './Menu.jsx';
import { PetRoom, Wear, allForms } from './Pet.jsx';
import { follows, soloTasks } from './pet.js';
import { MyMeets, MyMoney, TableFeed } from './Mine.jsx';
import { meetTime, voteClosed, waitingFor } from './logic.js';
import { saveProfile, saveTheme, soloBox, useCouple, useList, useMyTables } from './store.js';
import { Disc } from './scenes.jsx';
import { ASSETS } from './site.js';
import { Slip, useAction, useNow } from './ui.jsx';

const PARTS = MY_GROUPS.flatMap((g) => g.items.filter((f) => !f.to).map((f) => f.id));

export default function Solo({ user, uid, profile, part: asked }) {
  const part = PARTS.includes(asked) ? asked : ''; // 打錯網址就回選單，不要空白
  const run = useAction();
  const tables = useMyTables(uid);
  const saved = useList(`users/${uid}/wishes`);
  const notes = saved || [];
  const couple = useCouple(uid);
  const [feeds, setFeeds] = useState({});
  useTheme(profile.theme);
  const now = useNow();
  // 把每一桌的聚會和欠款整理成自己的清單
  const all = (tables || []).filter((t) => feeds[t.id]).map((table) => ({ table, ...feeds[table.id] }));
  const meets = all.flatMap(({ table, meets: list }) => list.filter((m) => !m.absent[uid] && (!m.slotId || meetTime(m) > now - 3 * 3600000))
    .map((meet) => ({ meet, table, waiting: !voteClosed(meet, now) && waitingFor(meet, [{ id: uid }]).length > 0 })))
    .sort((a, b) => (a.meet.slotId ? meetTime(a.meet) : Infinity) - (b.meet.slotId ? meetTime(b.meet) : Infinity) || 0);
  const debts = all.flatMap(({ table, transfers }) => transfers.filter((t) => !t.paid && (t.from === uid || t.to === uid)).map((t) => ({ t, table })));
  const box = soloBox(uid);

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
          <a className="slip sister" href={ASSETS} target="_blank" rel="noreferrer"><Disc name="assets" /><span className="grow"><b>個人資產</b><small>記帳、股票、外幣和分期搬到這個網站了，用同一個帳號登入，資料都在。</small></span></a>
        </>
      )}
      {part === 'theme' && <Slip id="theme" title="換風格"><ThemePicker value={profile.theme} onPick={(theme) => run(() => saveTheme(uid, theme), '風格換好了')} /></Slip>}
      {part === 'mymeets' && <MyMeets meets={meets} now={now} box={box} notes={notes} rooms={all} uid={uid} />}
      {part === 'money' && <MyMoney debts={debts} uid={uid} box={box} notes={notes} rooms={all} now={now} />}
      {part === 'look' && saved && tables && couple !== undefined && (
        <Slip title="名字和頭像">
          <CharacterForm initial={profile} button="儲存" mine={allForms(notes)}
            onSave={async (next) => { if (await run(() => saveProfile(uid, next, tables.map((t) => t.id), couple?.id, [...tables, couple].filter((w) => w && !follows(profile, w.people[uid])).map((w) => w.id)), '改好了')) location.hash = '#/me'; }} />
        </Slip>
      )}
      {part === 'pet' && saved && tables && couple !== undefined && <PetRoom uid={uid} notes={notes} pool="solo" now={now} profile={profile} tables={tables} couple={couple}
        tasks={soloTasks({ uid, notes, meets: meets.map((x) => x.meet), now })} />}
      {part === 'wear' && saved && tables && couple !== undefined && <Wear uid={uid} profile={profile} notes={notes} tables={tables} couple={couple} />}
      {part === 'pay' && tables && <PayoutEditor uid={uid} tableIds={tables.map((t) => t.id)} />}
      {part === 'notify' && tables && couple !== undefined && <NotifySettings uid={uid} email={user.email} tables={pushRooms(tables, couple)} />}
      {part === 'account' && <Account user={user} />}
    </main>
  );
}

/** 帳號：用 Google 或 Email。別人用 Gmail 把你加進旅程時，要用 Google 登入才看得到。 */
function Account({ user }) {
  const out = async () => { if (await ask({ title: '要登出嗎？', text: `之後用 ${user.email} 登入，資料都還在。`, yes: '登出' })) { location.hash = '#/'; logout(); } };
  return (
    <Slip title="我的帳號">
      {user.email ? <p>目前登入：{user.email}{user.google && <small>用 Google 登入</small>}</p>
        : <p>現在的資料只存在這台裝置。綁定帳號後，換手機登入就找得回來。</p>}
      {!user.google && <>
        <GoogleButton label={user.email ? '綁定 Google 帳號' : '用 Google 登入'} />
        <p className="muted">朋友用你的 Gmail 分享旅程給你時，用 Google 登入才看得到。</p>
      </>}
      {!user.email && <details className="fold"><summary>不用 Google，改用 Email 和密碼</summary><BindEmail /></details>}
      {user.email && <button className="btn" onClick={out}>登出</button>}
      <p className="muted">要加銀行帳號或 LINE Pay？<a className="link" href="#/me/pay">去收款帳號</a></p>
    </Slip>
  );
}
