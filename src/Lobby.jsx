import { useEffect, useState } from 'react';
import { Avatar, RoundTable } from './art.jsx';
import { Scene, ThemePicker, useTheme } from './themes.jsx';
import { clockText } from './time.js';
import { countdown } from './logic.js';
import { MAX_TABLES, createTable, peopleOf, saveTheme, setFreeUntil, useList, useMyTables } from './store.js';
import { AddLine, dateText, money, useAction, useNow } from './ui.jsx';

/** 讀這一桌還沒還的轉帳，算出我的淨額，並回報給大廳加總。 */
function TableCard({ table, uid, index, onOwe }) {
  const transfers = useList(`tables/${table.id}/transfers`);
  const meets = useList(`tables/${table.id}/meets`);
  const now = useNow();
  const next = (meets || []).filter((m) => m.slotId && m.slots[m.slotId] > now).sort((a, b) => a.slots[a.slotId] - b.slots[b.slotId])[0];
  const around = peopleOf(table).filter((p) => !p.gone && p.id !== uid && p.freeUntil > now);
  const mine = (transfers || []).filter((t) => !t.paid);
  const owe = mine.filter((t) => t.from === uid).reduce((sum, t) => sum + t.amount, 0);
  const due = mine.filter((t) => t.to === uid).reduce((sum, t) => sum + t.amount, 0);
  useEffect(() => { onOwe(table.id, { owe, due }); }, [table.id, owe, due]);
  const people = peopleOf(table).filter((p) => !p.gone);
  return (
    <a className="table-card" href={`#/t/${table.id}`} style={{ '--n': index }}>
      <RoundTable people={people}><strong>{table.name}</strong><small>{people.length} 人</small></RoundTable>
      {next && <span className="tag next"><b>{countdown(next.slots[next.slotId], now)}</b>{next.name}<small>{dateText(next.slots[next.slotId])}</small></span>}
      {around.length > 0 && <span className="tag free">{around.map((p) => p.name).join('、')}有空</span>}
      {owe > 0 && <span className="tag owe">要付 {money(owe)} 元</span>}
      {!owe && due > 0 && <span className="tag due">可收 {money(due)} 元</span>}
    </a>
  );
}

export default function Lobby({ uid, profile }) {
  const run = useAction();
  const tables = useMyTables(uid);
  const [sums, setSums] = useState({});
  const [opening, setOpening] = useState(false);
  const [decorating, setDecorating] = useState(false);
  useTheme(profile.theme);
  const report = (id, value) => setSums((old) => ({ ...old, [id]: value }));
  const total = (key) => (tables || []).reduce((sum, t) => sum + (sums[t.id]?.[key] || 0), 0);
  const now = useNow();
  const freeUntil = Math.max(0, ...(tables || []).map((t) => t.people[uid].freeUntil || 0));
  const amFree = freeUntil > now;
  const toggleFree = () => run(() => setFreeUntil(uid, amFree ? 0 : Date.now() + 3 * 3600000, tables.map((t) => t.id)), amFree ? '已關掉' : '朋友看得到你有空了，3 小時後自動關掉');
  const free = tables ? Math.max(0, MAX_TABLES - tables.length) : 0;
  const create = (name) => run(async () => { location.hash = `#/t/${await createTable(uid, profile, name)}`; });

  const open = () => { setOpening(true); setTimeout(() => document.querySelector('.open-form input')?.focus()); };

  return (
    <main className="lobby">
      <header className="shop">
        <div className="awning" aria-hidden="true" />
        <Scene theme={profile.theme} sign="開桌">
          <a className="me" href="#/me"><Avatar person={profile} size={44} label={false} /><span>{profile.name}</span></a>
        </Scene>
      </header>
      <div className="floor">
        <div className="tools">
          {tables?.length > 0 && <button className="free-switch" aria-pressed={amFree} onClick={toggleFree}><i />{amFree ? `有空到 ${clockText(freeUntil)}` : '我現在有空'}</button>}
          <span className="row links"><a className="link" href="#/help">怎麼用</a>
            <button className="link" aria-expanded={decorating} onClick={() => setDecorating(!decorating)}>{decorating ? '收起' : '換風格'}</button></span>
        </div>
        {decorating && (
          <section className="slip open-form">
            <h2>換大廳風格</h2>
            <ThemePicker value={profile.theme} onPick={(theme) => run(() => saveTheme(uid, theme), '大廳換好了')} />
            <p className="muted">只有你自己看得到。朋友群組的大廳，由桌長在那一桌布置。</p>
          </section>
        )}
        {(total('owe') > 0 || total('due') > 0) && (
          <p className="totals">{total('owe') > 0 && <span>總共要付<b>{money(total('owe'))}</b></span>}{total('due') > 0 && <span>總共可收<b>{money(total('due'))}</b></span>}</p>
        )}
        {tables === null && <p className="slip error">讀不到你的桌子，請重新整理再試。</p>}
        {opening && free > 0 && (
          <section className="slip open-form">
            <AddLine label="這一桌叫什麼？" button="開桌" empty="請輸入桌名" maxLength={40} placeholder="例如：大學室友" onAdd={create} />
          </section>
        )}
        <p className="lead">一人桌是自己用的，圓桌是跟朋友一起用的。</p>
        <div className="tables">
          <a className="table-card solo" href="#/me" style={{ '--n': 0 }}>
            <RoundTable people={[profile]} seats={1}><strong>一人桌</strong><small>私人空間</small></RoundTable>
            <span className="tag">自己用的功能</span>
          </a>
          {tables?.map((t, i) => <TableCard key={t.id} table={t} uid={uid} index={i + 1} onOwe={report} />)}
          {free > 0 && (
            <div className="table-card empty" style={{ '--n': tables.length + 1 }}>
              <button onClick={open}><RoundTable people={[]} seats={4}><b aria-hidden="true">＋</b><strong>開新桌</strong></RoundTable></button>
              <span className="tag">{tables.length ? `還能開 ${free} 桌` : '揪朋友從這裡開始'}</span>
            </div>
          )}
        </div>
        {tables && <p className="count">你的世界 {tables.length + 1}/{MAX_TABLES + 1}{!free && '，離開或收掉一桌才能再開'}</p>}
      </div>
    </main>
  );
}
