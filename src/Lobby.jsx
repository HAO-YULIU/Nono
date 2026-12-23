import { useEffect, useState } from 'react';
import { RoundTable } from './art.jsx';
import { RowUnread } from './Chat.jsx';
import { WorldPic } from './World.jsx';
import { LoveCard } from './Couple.jsx';
import { COUPLE_OPEN } from './features.js';
import { fixedState, monthKey, monthReport } from './diary.js';
import { toggleHabit, toggleMemo } from './Notes.jsx';
import { MONTHS } from './objects.jsx';
import { Room } from './Room.jsx';
import { soloTasks } from './pet.js';
import { SetupHint } from './Notify.jsx';
import { Disc } from './scenes.jsx';
import { themeOf, useTheme } from './themes.jsx';
import { clockText, dayNumber, taiwan } from './time.js';
import { PLAN_KEEP, countdown, meetTime, voteClosed, waitingFor } from './logic.js';
import { MAX_TABLES, createTable, peopleOf, setFreeUntil, soloBox, useCouple, useList, useMyTables } from './store.js';
import { AddLine, Check, burst, dateText, money, useAction, useNow } from './ui.jsx';

// 常用的直接排在大廳，少用的收在「更多」。
const DAILY = [['spend', '記帳'], ['mymeets', '行程'], ['money', '帳款'], ['memo', '備忘'], ['habit', '打卡'], ['pick', '吃什麼'], ['pocket', '口袋名單']];
const RARE = [['fixed', '固定支出'], ['goals', '存錢目標'], ['todo', '我的待辦']];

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

/** 集章卡：每個月只要聚過一次，就蓋一個章；十二個月的圖案都不一樣。 */
function StampCard({ meets, now }) {
  const { year, month } = taiwan(now);
  const times = meets.map(meetTime).map(taiwan).filter((t) => t.year === year);
  const count = (m) => times.filter((t) => t.month === m).length;
  const got = new Set(times.map((t) => t.month)).size;
  return (
    <section className="stamps">
      <header><h2>{year} 聚會集章</h2><span>{got}/12</span></header>
      <ol>{Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
        <li key={m} data-got={count(m) > 0} data-now={m === month}><svg viewBox="0 0 48 48" aria-hidden="true">{MONTHS[m - 1][1]}</svg><b>{m} 月</b><span className="sr">{count(m) ? `${MONTHS[m - 1][0]}章，聚了 ${count(m)} 次` : '還沒有章'}</span></li>
      ))}</ol>
      <p>{count(month) ? `拿到${MONTHS[month - 1][0]}章了，今年聚了 ${times.length} 次。` : `這個月聚一次，就拿到${MONTHS[month - 1][0]}章。`}</p>
    </section>
  );
}

/** 今天的重點：花了多少、要付可收，還有今天要做的事，直接在這裡打勾。 */
function Today({ uid, spends, notes, chores, owe, due, now, run }) {
  const box = soloBox(uid);
  const limit = notes.filter((n) => n.kind === 'limit').at(-1)?.amount || 0;
  const r = monthReport(spends, monthKey(now), now, limit);
  const day = dayNumber(now);
  const habits = notes.filter((n) => n.kind === 'habit');
  const did = (h) => notes.some((n) => n.kind === 'mark' && n.habit === h.id && n.day === day);
  const memos = notes.filter((n) => n.kind === 'memo' && !n.done && n.due && dayNumber(n.due) <= day);
  const fixed = notes.filter((n) => n.kind === 'fixed').map((n) => ({ n, s: fixedState(n, spends, now) })).filter(({ s }) => !s.paid && s.left <= 0);
  return (
    <section className="slip today">
      <header><h2>今天</h2><a className="btn primary small" href="#/me/spend">記一筆</a></header>
      <a className="figures" href="#/me/spend"><span><small>今天花了</small><b className="num yuan">{money(r.today)}</b></span>
        <span><small>{limit ? (r.left < 0 ? '這個月超過' : '這個月還能花') : '這個月花了'}</small><b className={`num yuan ${r.left < 0 && limit ? 'late' : ''}`}>{money(limit ? Math.abs(r.left) : r.spent)}</b></span></a>
      {(owe > 0 || due > 0) && <a className="figures totals" href="#/me/money"><span data-owe={owe > 0}><small>要付</small><b className="num yuan">{money(owe)}</b></span><span><small>可收</small><b className="num yuan">{money(due)}</b></span></a>}
      {habits.length > 0 && <div className="chips" role="group" aria-label="今天的打卡">{habits.map((h) => <button key={h.id} aria-pressed={did(h)} onClick={(e) => { if (!did(h)) burst(e.currentTarget, 8); run.item(h.id, () => toggleHabit(box, notes, h.id, day)); }}>{did(h) && '✓ '}{h.name}</button>)}</div>}
      {memos.length + fixed.length + chores.length > 0 && <ul className="lines">
        {memos.map((n) => <li key={n.id}><Check checked={false} onChange={() => run.item(n.id, () => toggleMemo(box, n), `「${n.name}」完成了`)}><span>{n.name}<small>{dayNumber(n.due) < day ? '已經過期' : '今天要做'}</small></span></Check></li>)}
        {fixed.map(({ n, s }) => <li key={n.id}><span className="grow">{n.name} {money(n.amount)} 元<small>{s.left ? `過了 ${-s.left} 天還沒付` : '今天要付'}</small></span><a className="link" href="#/me/fixed">去付</a></li>)}
        {chores.length > 0 && <li><span className="grow">朋友分工給你 {chores.length} 件事<small>{chores.map((c) => c.text).join('、')}</small></span><a className="link" href="#/me/todo">去看</a></li>}
      </ul>}
    </section>
  );
}

/** 功能格子：點一下就能用。 */
function Tools({ badge }) {
  const [open, setOpen] = useState(false);
  const tile = ([id, name]) => <a key={id} href={`#/me/${id}`}><Disc name={id} />{name}{badge[id] > 0 && <em>{badge[id]}</em>}</a>;
  return (
    <nav className="quick" aria-label="功能">
      {DAILY.map(tile)}
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}><Disc name="more" />{open ? '收起' : '更多'}</button>
      {open && <>{RARE.map(tile)}<a href="#/help"><Disc name="help" />全部功能</a></>}
    </nav>
  );
}

export default function Lobby({ uid, profile }) {
  const run = useAction();
  const tables = useMyTables(uid);
  const [feeds, setFeeds] = useState({});
  const [opening, setOpening] = useState(false);
  useTheme(profile.theme);
  const now = useNow();
  const couple = useCouple(uid);
  const mine = tables || [];
  const report = (id, value) => setFeeds((old) => ({ ...old, [id]: value }));
  const debts = mine.flatMap((t) => (feeds[t.id]?.transfers || []).filter((x) => !x.paid));
  const total = (side) => debts.filter((t) => t[side] === uid).reduce((sum, t) => sum + t.amount, 0);
  const saved = useList(`users/${uid}/wishes`);
  const notes = saved || [];
  const ious = (dir) => notes.filter((n) => n.kind === 'iou' && !n.done && n.dir === dir).reduce((sum, n) => sum + n.amount, 0);
  const owe = total('from') + ious('out');
  const due = total('to') + ious('in');
  const spends = useList(`users/${uid}/spends`) || [];
  const plan = notes.filter((n) => n.kind === 'plan' && n.at >= now - PLAN_KEEP && n.at < now + 7 * 86400000).sort((a, b) => a.at - b.at)[0];
  const all = mine.flatMap((table) => (feeds[table.id]?.meets || []).filter((m) => !m.absent[uid]).map((meet) => ({ meet, table })));
  const next = all.filter(({ meet }) => meet.slotId && meetTime(meet) > now - 3 * 3600000).sort((a, b) => meetTime(a.meet) - meetTime(b.meet))[0];
  const waiting = all.filter(({ meet }) => !voteClosed(meet, now) && waitingFor(meet, [{ id: uid }]).length > 0);
  const habitsLeft = notes.filter((n) => n.kind === 'habit' && !notes.some((x) => x.kind === 'mark' && x.habit === n.id && x.day === dayNumber(now))).length;
  const chores = all.flatMap(({ meet }) => Object.values(meet.chores).filter((c) => c.who === uid && !c.done));
  const badge = { mymeets: waiting.length, todo: chores.length };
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
      <Room uid={uid} profile={profile} notes={saved} now={now} next={next} spends={spends} habitsLeft={habitsLeft} tasks={soloTasks({ uid, spends, notes, meets: all.map((x) => x.meet), now })} />
      <Tools badge={badge} />
      {tables === null && <p className="slip error">讀不到你的桌子，請重新整理再試。</p>}
      {tables && <Next next={next} tables={mine} now={now} />}
      {plan && <a className="reply mine-plan" href="#/me/mymeets"><span className="grow"><b>{plan.name}</b><small>{dateText(plan.at)}</small></span>{countdown(plan.at, now) || '現在'}</a>}
      {waiting.map(({ meet, table }) => <a key={meet.id} className="reply" href={`#/t/${table.id}/m/${meet.id}`}><span className="grow"><b>「{meet.name}」等你回覆</b><small>{table.name}</small></span>去回覆</a>)}
      <SetupHint uid={uid} />
      <Today uid={uid} spends={spends} notes={notes} chores={chores} owe={owe} due={due} now={now} run={run} />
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
      {mine.length > 0 && <StampCard meets={all.map((x) => x.meet).filter((m) => m.slotId && meetTime(m) < now)} now={now} />}
    </main>
  );
}
