import { useEffect, useState } from 'react';
import { RoundTable } from './art.jsx';
import { RowUnread } from './Chat.jsx';
import { WorldPic } from './World.jsx';
import { LoveCard } from './Couple.jsx';
import { COUPLE_OPEN } from './features.js';
import { dateInput } from './diary.js';
import { Room } from './Room.jsx';
import { soloTasks } from './pet.js';
import { SetupHint } from './Notify.jsx';
import { Disc } from './scenes.jsx';
import { themeOf, useTheme } from './themes.jsx';
import { clockText } from './time.js';
import { BlankPass, NextTrip } from './Pass.jsx';
import { PLAN_KEEP, countdown, meetTime, voteClosed, waitingFor } from './logic.js';
import { MAX_TABLES, createTable, peopleOf, setFreeUntil, useCouple, useList, useMyTables, useTrips } from './store.js';
import { AddLine, dateText, money, useAction, useNow } from './ui.jsx';

/** 一桌一行；同時把這一桌的聚會和欠款回報給首頁整理。 */
function TableRow({ table, uid, onData }) {
  const transfers = useList(`tables/${table.id}/transfers`);
  const meets = useList(`tables/${table.id}/meets`);
  const now = useNow();
  useEffect(() => { onData(table.id, { transfers: transfers || [], meets: meets || [] }); }, [table.id, transfers, meets]);
  const people = peopleOf(table).filter((p) => !p.gone);
  const around = people.filter((p) => p.id !== uid && p.freeUntil > now);
  const next = (meets || []).filter((m) => m.slotId && meetTime(m) > now).sort((a, b) => meetTime(a) - meetTime(b))[0];
  const mine = (transfers || []).filter((t) => !t.paid);
  const sum = (side) => mine.filter((t) => t[side] === uid).reduce((total, t) => total + t.amount, 0);
  const owe = sum('from');
  const due = sum('to');
  return (
    <a className="place-row" data-theme={themeOf(table.theme).id} href={`#/t/${table.id}`}>
      <WorldPic world={table} size={52} />
      <span className="grow"><b>{table.name}</b><small>{people.length} 人，{around.length > 0 ? `${around.map((p) => p.name).join('、')}有空`
        : next ? `${countdown(meetTime(next), now)}聚會` : meets?.length ? '最近沒有聚會' : '還沒聚過'}</small></span>
      {owe > 0 ? <span className="tag owe">要付 {money(owe)} 元</span> : due > 0 && <span className="tag due">可收 {money(due)} 元</span>}
      <RowUnread path={`tables/${table.id}`} people={people} uid={uid} /><i aria-hidden="true">›</i>
    </a>
  );
}

/** 首頁最上面：下一場聚會。 */
function Next({ next, tables, now }) {
  if (!next) {
    return tables.length > 0 && <div className="pay-hint"><span className="grow"><b>接下來沒有聚會</b><small>花一分鐘揪大家</small></span><a className="btn primary" href={`#/t/${tables[0].id}/meets`}>揪一次聚會</a></div>;
  }
  const { meet, table } = next;
  const coming = peopleOf(table).filter((p) => !p.gone && !meet.absent[p.id]);
  return (
    <a className="next-up" data-theme={themeOf(table.theme).id} href={`#/t/${table.id}/m/${meet.id}`}>
      <span className="grow"><small>{table.name}</small><b>{countdown(meetTime(meet), now) || '現在'}</b><strong>{meet.name}</strong>
        <span>{dateText(meetTime(meet))}{meet.places[meet.placeId] && <><br />{meet.places[meet.placeId].name}</>}</span></span>
      <RoundTable people={coming} seats={Math.min(8, Math.max(4, coming.length))}><b>{coming.length} 人</b></RoundTable>
    </a>
  );
}

/** 現在或接下來的那一趟；都結束了就放最近的一趟。 */
const tripNow = (trips, now) => { const day = dateInput(now); return trips?.find((t) => t.start <= day && day <= t.end) || trips?.filter((t) => t.start > day).at(-1) || trips?.[0]; };

/** 跟朋友之間還沒算清的錢。 */
const Owed = ({ owe, due }) => (
  <a className="slip figures totals owed" href="#/me/money"><span data-owe={owe > 0}><small>要付</small><b className="num yuan">{money(owe)}</b></span><span><small>可收</small><b className="num yuan">{money(due)}</b></span></a>
);

const TOOLS = [['trips', '旅程', '#/trips'], ['mymeets', '行程', '#/me/mymeets'], ['money', '帳款', '#/me/money'], ['help', '全部功能', '#/help']];
/** 功能格子：點一下就能用。 */
const Tools = ({ badge }) => <nav className="quick" aria-label="功能">{TOOLS.map(([id, name, to]) => <a key={id} href={to}><Disc name={id} />{name}{badge[id] > 0 && <em>{badge[id]}</em>}</a>)}</nav>;

export default function Lobby({ user, uid, profile }) {
  const run = useAction();
  const tables = useMyTables(uid);
  const [feeds, setFeeds] = useState({});
  const [opening, setOpening] = useState(false);
  useTheme(profile.theme);
  const now = useNow();
  const couple = useCouple(uid);
  const trips = useTrips(user);
  const trip = tripNow(trips, now);
  const mine = tables || [];
  const report = (id, value) => setFeeds((old) => ({ ...old, [id]: value }));
  const debts = mine.flatMap((t) => (feeds[t.id]?.transfers || []).filter((x) => !x.paid));
  const total = (side) => debts.filter((t) => t[side] === uid).reduce((sum, t) => sum + t.amount, 0);
  const saved = useList(`users/${uid}/wishes`);
  const notes = saved || [];
  const ious = (dir) => notes.filter((n) => n.kind === 'iou' && !n.done && n.dir === dir).reduce((sum, n) => sum + n.amount, 0);
  const owe = total('from') + ious('out');
  const due = total('to') + ious('in');
  const plan = notes.filter((n) => n.kind === 'plan' && n.at >= now - PLAN_KEEP && n.at < now + 7 * 86400000).sort((a, b) => a.at - b.at)[0];
  const all = mine.flatMap((table) => (feeds[table.id]?.meets || []).filter((m) => !m.absent[uid]).map((meet) => ({ meet, table })));
  const next = all.filter(({ meet }) => meet.slotId && meetTime(meet) > now - 3 * 3600000).sort((a, b) => meetTime(a.meet) - meetTime(b.meet))[0];
  const waiting = all.filter(({ meet }) => !voteClosed(meet, now) && waitingFor(meet, [{ id: uid }]).length > 0);
  const badge = { mymeets: waiting.length };
  const freeUntil = Math.max(0, ...mine.map((t) => t.people[uid].freeUntil || 0));
  const amFree = freeUntil > now;
  const toggleFree = () => run(() => setFreeUntil(uid, amFree ? 0 : Date.now() + 3 * 3600000, mine.map((t) => t.id)), amFree ? '已關掉' : '朋友看得到你有空了，3 小時後自動關掉');
  const free = tables ? Math.max(0, MAX_TABLES - mine.length) : 0;
  // 桌子滿了還是能開情侶世界，它不佔桌數。
  const canOpen = free > 0 || (COUPLE_OPEN && couple === null);
  const create = (name) => run(async () => { location.hash = `#/t/${await createTable(uid, profile, name)}`; });
  const open = () => { setOpening(true); setTimeout(() => { const box = document.querySelector('.open-form input'); box?.focus(); box?.scrollIntoView({ block: 'center' }); }); };

  return (
    <main className="page home">
      <Room uid={uid} profile={profile} notes={saved} now={now} next={next} tasks={soloTasks({ uid, notes, meets: all.map((x) => x.meet), now })} />
      {trip ? <NextTrip key={trip.id} trip={trip} user={user} now={now} /> : trips && <BlankPass now={now} />}
      <Tools badge={badge} />
      {tables === null && <p className="slip error">讀不到你的桌子，請重新整理再試。</p>}
      {tables && <Next next={next} tables={mine} now={now} />}
      {plan && <a className="reply mine-plan" href="#/me/mymeets"><span className="grow"><b>{plan.name}</b><small>{dateText(plan.at)}</small></span>{countdown(plan.at, now) || '現在'}</a>}
      {waiting.map(({ meet, table }) => <a key={meet.id} className="reply" href={`#/t/${table.id}/m/${meet.id}`}><span className="grow"><b>「{meet.name}」等你回覆</b><small>{table.name}</small></span>去回覆</a>)}
      <SetupHint uid={uid} />
      {(owe > 0 || due > 0) && <Owed owe={owe} due={due} />}
      <section className="mine">
        <header><h2>我的桌子</h2>
          {tables && canOpen && <button className="btn primary small" aria-expanded={opening} onClick={() => (opening ? setOpening(false) : open())}>{opening ? '收起' : <><span aria-hidden="true">＋ </span>開新桌</>}</button>}</header>
        {opening && canOpen && (
          <div className="slip open-form">
            <h3>要跟誰用？</h3>
            <div className="modes">
              {COUPLE_OPEN && <a href={couple ? `#/c/${couple.id}` : '#/c/new'}>另一半</a>}
              {free > 0 && <button type="button" aria-pressed="true">一群朋友</button>}
            </div>
            {free > 0 && <AddLine label="這一桌叫什麼？" button="開桌" empty="請輸入桌名" maxLength={40} placeholder="例如：大學室友" onAdd={create} />}
          </div>
        )}
        {(mine.length > 0 || couple) && <div className="places">
          {couple && tables && <LoveCard couple={couple} uid={uid} now={now} />}
          {mine.map((t) => <TableRow key={t.id} table={t} uid={uid} onData={report} />)}
        </div>}
        {couple === undefined && !mine.length && <p className="slip muted">讀取中…</p>}
        {tables && !mine.length && couple === null && !opening && <p className="slip muted">跟朋友約吃飯、分帳，或跟另一半一起記帳：按「開新桌」，再把連結傳到 LINE。</p>}
        {mine.length > 0 && <button className="free-switch" aria-pressed={amFree} onClick={toggleFree}><i />{amFree ? `有空到 ${clockText(freeUntil)}` : '我現在有空'}</button>}
        {tables && <p className="count">朋友的桌子 {mine.length}/{MAX_TABLES}{!free && '，離開或收掉一桌才能再開'}</p>}
      </section>
    </main>
  );
}
