import { useState } from 'react';
import { ask, askDelete } from './ask.jsx';
import { Avatar } from './art.jsx';
import { logout } from './auth.js';
import { BindEmail, CharacterForm } from './Character.jsx';
import { NotifySettings } from './Notify.jsx';
import { PayoutEditor } from './Payout.jsx';
import { useTheme } from './themes.jsx';
import { fixedState, monthKey, monthReport } from './diary.js';
import { Fixed, Goals, Ledger } from './Ledger.jsx';
import { Habits, Memo, toggleHabit, toggleMemo } from './Notes.jsx';
import { pushRooms } from './push.js';
import { Say } from './scenes.jsx';
import { clockText, dayNumber } from './time.js';
import { MY_GROUPS } from './features.js';
import { Menu } from './Menu.jsx';
import { PayHint } from './Payout.jsx';
import { MyMeets, MyMoney, MyTodo, PickMeal, TableFeed } from './Mine.jsx';
import { PLAN_KEEP, mapUrl, meetTime, sameName, voteClosed, waitingFor } from './logic.js';
import { addWish, removeOwn, saveProfile, soloBox, useCouple, useList, useMyTables } from './store.js';
import { AddLine, Check, Slip, money, useAction, useNow } from './ui.jsx';

const PARTS = MY_GROUPS.flatMap((g) => g.items.map((f) => f.id));

export default function Solo({ user, uid, profile, part: asked }) {
  const part = PARTS.includes(asked) ? asked : ''; // 打錯網址就回選單，不要空白
  const run = useAction();
  const tables = useMyTables(uid);
  const spends = useList(`users/${uid}/spends`) || [];
  const notes = useList(`users/${uid}/wishes`) || [];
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
  const count = { mymeets: meets.length + notes.filter((n) => n.kind === 'plan' && n.at >= now - PLAN_KEEP).length, todo: todo.length, money: debts.length + notes.filter((n) => n.kind === 'iou' && !n.done).length };
  const box = soloBox(uid);
  const props = { box, notes, entries: spends, me: uid };
  count.fixed = notes.filter((n) => n.kind === 'fixed').filter((f) => { const x = fixedState(f, spends, now); return !x.paid && x.left <= 0; }).length;
  count.memo = notes.filter((n) => n.kind === 'memo' && !n.done && n.due && dayNumber(n.due) <= dayNumber(now)).length;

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
          <Today box={box} spends={spends} notes={notes} now={now} run={run} />
          <PayHint uid={uid} />
          {!user.email && <div className="pay-hint"><span className="grow"><b>換手機也不怕不見</b><small>綁一個 Email，之後能登入回來</small></span><a className="btn" href="#/me/account">綁定</a></div>}
          <Menu groups={MY_GROUPS} link={(f) => `#/me/${f.id}`} badge={(f) => (f.id === 'account' ? !user.email && '還沒綁' : count[f.id])} />
        </>
      )}
      {part === 'mymeets' && <MyMeets meets={meets} now={now} box={box} notes={notes} rooms={all} uid={uid} />}
      {part === 'todo' && <MyTodo todo={todo} uid={uid} run={run} />}
      {part === 'money' && <MyMoney debts={debts} uid={uid} box={box} notes={notes} rooms={all} now={now} />}
      {part === 'pick' && <PickMeal key={wishes.length > 1} wishes={wishes} />}
      {part === 'look' && tables && couple !== undefined && (
        <Slip title="我的角色">
          <CharacterForm initial={profile} button="儲存角色"
            onSave={async (next) => { if (await run(() => saveProfile(uid, next, tables.map((t) => t.id), couple?.id), '角色已更新')) location.hash = '#/me'; }} />
        </Slip>
      )}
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
      {part === 'notify' && tables && couple !== undefined && <NotifySettings uid={uid} tables={pushRooms(tables, couple)} />}
      {part === 'account' && <Slip title="登入 Email">
        {user.email
          ? <><p>已綁定 {user.email}</p><button className="btn" onClick={async () => { if (await ask({ title: '要登出嗎？', text: `之後用 ${user.email} 登入，資料都還在。`, yes: '登出' })) { location.hash = '#/'; logout(); } }}>登出</button></>
          : <BindEmail />}
        <p className="muted">要加銀行帳號或 LINE Pay？<a className="link" href="#/me/pay">去收款帳號</a></p>
      </Slip>}
    </main>
  );
}

/** 一人桌最上面：今天花多少、今天要做的事，直接在這裡打勾。 */
function Today({ box, spends, notes, now, run }) {
  const limit = notes.filter((n) => n.kind === 'limit').at(-1)?.amount || 0;
  const r = monthReport(spends, monthKey(now), now, limit);
  const day = dayNumber(now);
  const habits = notes.filter((n) => n.kind === 'habit');
  const did = (h) => notes.some((n) => n.kind === 'mark' && n.habit === h.id && n.day === day);
  const memos = notes.filter((n) => n.kind === 'memo' && !n.done && n.due && dayNumber(n.due) <= day);
  const plans = notes.filter((n) => n.kind === 'plan' && dayNumber(n.at) === day && n.at >= now - PLAN_KEEP).sort((a, b) => a.at - b.at);
  return (
    <section className="slip today">
      <a className="today-money" href="#/me/spend"><span className="grow"><small>今天花了</small><b className="num">{money(r.today)} 元</b></span>
        <span className="grow"><small>{limit ? (r.left < 0 ? '這個月超過' : '這個月還能花') : '這個月花了'}</small><b className={`num ${r.left < 0 && limit ? 'late' : ''}`}>{money(limit ? Math.abs(r.left) : r.spent)} 元</b></span></a>
      <a className="btn primary" href="#/me/spend">記一筆</a>
      {plans.map((n) => <a key={n.id} className="plan-today" href="#/me/mymeets"><b className="num">{clockText(n.at)}</b><span className="grow">{n.name}</span></a>)}
      {habits.length > 0 && <div className="chips" role="group" aria-label="今天的打卡">{habits.map((h) => <button key={h.id} aria-pressed={did(h)} disabled={run.busy} onClick={() => run.once(() => toggleHabit(box, notes, h.id, day))}>{did(h) && '✓ '}{h.name}</button>)}</div>}
      {memos.length > 0 && <ul className="lines">{memos.map((n) => <li key={n.id}><Check checked={false} disabled={run.busy} onChange={() => run.once(() => toggleMemo(box, n), `「${n.name}」完成了`)}><span>{n.name}<small>{dayNumber(n.due) < day ? '已經過期' : '今天要做'}</small></span></Check></li>)}</ul>}
    </section>
  );
}
