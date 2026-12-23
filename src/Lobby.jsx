import { useEffect, useState } from 'react';
import { Avatar, RoundTable } from './art.jsx';
import { LoveCard } from './Couple.jsx';
import { COUPLE_OPEN } from './features.js';
import { NotifyHint } from './Notify.jsx';
import { Disc, Icon } from './scenes.jsx';
import { ThemePicker, themeOf, useTheme } from './themes.jsx';
import { clockText, phaseOf, taiwan } from './time.js';
import { PLAN_KEEP, countdown, meetTime, voteClosed, waitingFor } from './logic.js';
import { MAX_TABLES, createTable, peopleOf, saveTheme, setFreeUntil, useCouple, useList, useMyTables } from './store.js';
import { AddLine, dateText, money, useAction, useNow } from './ui.jsx';

// 每天最常用的四件事，一打開就能按。
const QUICK = [['spend', '記一筆'], ['memo', '備忘'], ['habit', '打卡'], ['pick', '吃什麼']];
const HELLO = { morning: '早安', day: '午安', dusk: '傍晚好', night: '晚安' };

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
      <span className="faces">{people.slice(0, 3).map((p) => <Avatar key={p.id} person={p} size={40} label={false} />)}</span>
      <span className="grow"><b>{table.name}</b><small>{people.length} 人，{around.length > 0 ? `${around.map((p) => p.name).join('、')}有空`
        : next ? `${countdown(meetTime(next), now)}聚會` : meets?.length ? '最近沒有聚會' : '還沒聚過'}</small></span>
      {owe > 0 ? <span className="tag owe">要付 {money(owe)} 元</span> : due > 0 && <span className="tag due">可收 {money(due)} 元</span>}
      <i aria-hidden="true">›</i>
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

/** 集章卡：每個月只要聚過一次，就蓋一個章。 */
function StampCard({ meets, now }) {
  const { year, month } = taiwan(now);
  const times = meets.map(meetTime).map(taiwan).filter((t) => t.year === year);
  const count = (m) => times.filter((t) => t.month === m).length;
  return (
    <section className="stamps">
      <header><h2>{year} 聚會集章</h2><span>今年聚了 {times.length} 次</span></header>
      <ol>{Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
        <li key={m} data-got={count(m) > 0} data-now={m === month}><b>{m}</b><span>{count(m) ? `${count(m)} 次` : '月'}</span></li>
      ))}</ol>
      <p>{count(month) ? '這個月的章拿到了。' : '這個月還沒聚，聚一次就蓋章。'}</p>
    </section>
  );
}

export default function Lobby({ uid, profile }) {
  const run = useAction();
  const tables = useMyTables(uid);
  const [feeds, setFeeds] = useState({});
  const [opening, setOpening] = useState(false);
  const [decorating, setDecorating] = useState(false);
  useTheme(profile.theme);
  const now = useNow();
  const couple = useCouple(uid);
  const mine = tables || [];
  const report = (id, value) => setFeeds((old) => ({ ...old, [id]: value }));
  const debts = mine.flatMap((t) => (feeds[t.id]?.transfers || []).filter((x) => !x.paid));
  const total = (side) => debts.filter((t) => t[side] === uid).reduce((sum, t) => sum + t.amount, 0);
  const notes = useList(`users/${uid}/wishes`) || [];
  const ious = (dir) => notes.filter((n) => n.kind === 'iou' && !n.done && n.dir === dir).reduce((sum, n) => sum + n.amount, 0);
  const owe = total('from') + ious('out');
  const due = total('to') + ious('in');
  const plan = notes.filter((n) => n.kind === 'plan' && n.at >= now - PLAN_KEEP && n.at < now + 7 * 86400000).sort((a, b) => a.at - b.at)[0];
  const all = mine.flatMap((table) => (feeds[table.id]?.meets || []).filter((m) => !m.absent[uid]).map((meet) => ({ meet, table })));
  const next = all.filter(({ meet }) => meet.slotId && meetTime(meet) > now - 3 * 3600000).sort((a, b) => meetTime(a.meet) - meetTime(b.meet))[0];
  const waiting = all.filter(({ meet }) => !voteClosed(meet, now) && waitingFor(meet, [{ id: uid }]).length > 0);
  const freeUntil = Math.max(0, ...mine.map((t) => t.people[uid].freeUntil || 0));
  const amFree = freeUntil > now;
  const toggleFree = () => run(() => setFreeUntil(uid, amFree ? 0 : Date.now() + 3 * 3600000, mine.map((t) => t.id)), amFree ? '已關掉' : '朋友看得到你有空了，3 小時後自動關掉');
  const free = tables ? Math.max(0, MAX_TABLES - mine.length) : 0;
  const create = (name) => run(async () => { location.hash = `#/t/${await createTable(uid, profile, name)}`; });
  const open = () => { setOpening(true); setTimeout(() => { const box = document.querySelector('.open-form input'); box?.focus(); box?.scrollIntoView({ block: 'center' }); }); };

  return (
    <main className="page home">
      <header className="shop" data-theme={themeOf(profile.theme).id}>
        <a className="me" href="#/me" aria-label={`${profile.name}，我的`}><Avatar person={profile} size={48} label={false} /></a>
        <div className="grow"><h1>{HELLO[phaseOf(now)]}，{profile.name}</h1><p>{dateText(now)}</p></div>
        <a className="round-btn" href="#/help" aria-label="怎麼用"><Icon name="help" /></a>
        <button className="round-btn" aria-label={decorating ? '收起' : '換風格'} aria-expanded={decorating} onClick={() => setDecorating(!decorating)}><Icon name="color" /></button>
      </header>
      {decorating && (
        <section className="slip">
          <h2>換風格</h2>
          <ThemePicker value={profile.theme} onPick={(theme) => run(() => saveTheme(uid, theme), '風格換好了')} />
          <p className="muted">只有你自己看得到。朋友群組的風格，由桌長在那一桌布置。</p>
        </section>
      )}
      {tables === null && <p className="slip error">讀不到你的桌子，請重新整理再試。</p>}
      {tables && <Next next={next} tables={mine} now={now} />}
      {plan && <a className="reply mine-plan" href="#/me/mymeets"><span className="grow"><b>{plan.name}</b><small>{dateText(plan.at)}</small></span>{countdown(plan.at, now) || '現在'}</a>}
      {waiting.map(({ meet, table }) => <a key={meet.id} className="reply" href={`#/t/${table.id}/m/${meet.id}`}><span className="grow"><b>「{meet.name}」等你回覆</b><small>{table.name}</small></span>去回覆</a>)}
      {(owe > 0 || due > 0) && (
        <div className="totals"><a href="#/me/money" data-owe={owe > 0}>總共要付<b className="num">{money(owe)}</b></a><a href="#/me/money">總共可收<b className="num">{money(due)}</b></a></div>
      )}
      <NotifyHint uid={uid} />
      <nav className="quick" aria-label="快速開始">{QUICK.map(([id, name]) => <a key={id} href={`#/me/${id}`}><Disc name={id} />{name}</a>)}</nav>
      <section className="mine">
        <header><h2>我的桌子</h2>
          {tables && free > 0 && <button className="btn primary small" aria-expanded={opening} onClick={() => (opening ? setOpening(false) : open())}>{opening ? '收起' : <><span aria-hidden="true">＋ </span>開新桌</>}</button>}</header>
        {opening && free > 0 && (
          <div className="slip open-form">
            <h3>要跟誰用？</h3>
            <div className="modes">
              <a href="#/me">自己</a>
              {COUPLE_OPEN && <a href={couple ? `#/c/${couple.id}` : '#/c/new'}>另一半</a>}
              <button type="button" aria-pressed="true">一群朋友</button>
            </div>
            <AddLine label="這一桌叫什麼？" button="開桌" empty="請輸入桌名" maxLength={40} placeholder="例如：大學室友" onAdd={create} />
          </div>
        )}
        <div className="places">
          <a className="place-row" href="#/me"><span className="faces"><Avatar person={profile} size={40} label={false} /></span>
            <span className="grow"><b>一人桌</b><small>自己用：記帳、行程、備忘、打卡</small></span><i aria-hidden="true">›</i></a>
          {COUPLE_OPEN && tables && <LoveCard couple={couple} uid={uid} now={now} />}
          {mine.map((t) => <TableRow key={t.id} table={t} uid={uid} onData={report} />)}
        </div>
        {tables && !mine.length && !opening && <p className="muted">想揪朋友？按「開新桌」，把連結傳到 LINE，就能一起約時間、選餐廳、分帳。</p>}
        {mine.length > 0 && <button className="free-switch" aria-pressed={amFree} onClick={toggleFree}><i />{amFree ? `有空到 ${clockText(freeUntil)}` : '我現在有空'}</button>}
        <a className="link center" href="#/help">看全部功能</a>
        {tables && <p className="count">你的世界 {mine.length + 1}/{MAX_TABLES + 1}{!free && '，離開或收掉一桌才能再開'}</p>}
      </section>
      {mine.length > 0 && <StampCard meets={all.map((x) => x.meet).filter((m) => m.slotId && meetTime(m) < now)} now={now} />}
    </main>
  );
}
