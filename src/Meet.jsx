import { useContext, useEffect, useState } from 'react';
import { ask, askDelete, askName, copyText, tell } from './ask.jsx';
import { Avatar } from './art.jsx';
import { Icon, Say } from './scenes.jsx';
import { BillForm, BillSlip, readDraft } from './Bill.jsx';
import { checkSlot, countdown, nextStep, sameName, voteClosed, waitingFor, leaders, mapUrl } from './logic.js';
import { meetActions, peopleOf, repeatMeet, useDocument, useList } from './store.js';
import { notify, usePushKey } from './push.js';
import { fromInput, taiwan } from './time.js';
import { useTheme } from './themes.jsx';
import { AddLine, Check, Loading, Slip, Toast, dateText, useAction, useNow } from './ui.jsx';

const TABS = [['plan', '約好'], ['bills', '記帳']];

export default function Meet({ tid, mid, uid, startTab, spot }) {
  const table = useDocument(`tables/${tid}`);
  const meet = useDocument(`tables/${tid}/meets/${mid}`);
  const bills = useList(`tables/${tid}/bills`);
  const transfers = useList(`tables/${tid}/transfers`);
  const pool = useList(`tables/${tid}/pool`);
  const run = useAction();
  const now = useNow();
  const [picked, setTab] = useState(startTab || 'plan');
  const [aim, setAim] = useState(spot);
  useTheme(table?.theme);
  const ready = !!(table && meet && bills && transfers && pool);
  // 從大廳點某個功能進來時，直接捲到那一塊
  useEffect(() => {
    const target = ready && aim && document.getElementById(aim);
    if (!target) return;
    for (let el = target; el; el = el.parentElement) if (el.tagName === 'DETAILS') el.open = true;
    target.scrollIntoView({ block: 'start' });
    setAim(''); // 同一個地方可以再點第二次
  }, [ready, aim]);
  if (table === null || meet === null) {
    return <main className="page"><Slip title="找不到這次聚會"><p>聚會可能已經取消，或你還沒入座。</p><a className="btn" href={`#/t/${tid}`}>回到這一桌</a></Slip></main>;
  }
  if (!table || !meet || !bills || !transfers || !pool) return <Loading />;

  const people = peopleOf(table);
  const act = meetActions(tid, mid, uid);
  const canManage = meet.by === uid || table.hostId === uid;
  const mine = bills.filter((b) => b.meetId === mid);
  const closed = voteClosed(meet, now);
  const tab = TABS.some(([id]) => id === picked) ? picked : 'plan';
  const props = { table, meet, people, uid, act, run, canManage, closed };
  const step = nextStep(meet, { uid, canManage, bills: mine, now, voters: people.filter((p) => !p.guest && !p.gone) });
  const rename = async () => {
    const name = await askName('聚會名稱', meet.name, 40);
    if (name) run(() => act.rename(name), '已改名');
  };
  const again = async () => {
    if (await ask({ title: `再約一次「${meet.name}」？`, text: '會用同樣的店家開一場新的，這一場的紀錄還在。', yes: '再約一次' })) run.once(async () => { location.hash = `#/t/${tid}/m/${await repeatMeet(tid, uid, meet).then((id) => { notify(tid, 'meet', id); return id; })}`; }, '新的聚會開好了，來約時間吧');
  };
  const cancel = async () => {
    if (mine.length) return tell('還不能取消', `這次聚會有 ${mine.length} 張帳單，先到「記帳」刪掉，錢才不會算錯。`);
    if (await ask({ title: `要取消「${meet.name}」嗎？`, text: '時間和投票都會刪掉，無法復原。', yes: '取消聚會', no: '保留', danger: true })) run.once(async () => { await act.remove(); location.hash = `#/t/${tid}`; }, '已取消聚會');
  };
  return (
    <main className="page">
      <nav className="back"><a href={`#/t/${tid}`}>回到{table.name}大廳</a></nav>
      <header className="meet-head">
        <DateBlock ms={meet.slots[meet.slotId]} />
        <div className="grow">
          <small>{table.name}　訂位單{meet.slotId && countdown(meet.slots[meet.slotId], now) && <b className="soon">{countdown(meet.slots[meet.slotId], now)}</b>}</small>
          <h1>{meet.name}</h1>
          <p>{meet.slotId ? dateText(meet.slots[meet.slotId]) : '時間還沒定'}<span>{meet.places[meet.placeId]?.name || '地點還沒定'}</span></p>
        </div>
      </header>
      <section className="info" data-calm={!step.tab && !step.settle && !meet.note}>
        {meet.note && <p className="note">{meet.note}</p>}
        <div className="next"><p><small>{step.tab || step.settle ? '現在要做' : '目前'}</small><b>{step.text}</b></p>
          {step.tab && <button className="btn primary" onClick={() => { setTab(step.tab); setAim(step.spot || ''); }}>去做</button>}
          {step.settle && <a className="btn primary" href={`#/t/${tid}/settle`}>去結帳</a>}</div>
        <Waiting {...props} />
      </section>
      <div className="tabs" role="tablist">
        {TABS.map(([id, name]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}><Icon name={id} />{name}</button>)}
      </div>
      {tab === 'plan' && <><Time {...props} /><Places {...props} /><Deadline {...props} /></>}
      {tab === 'bills' && <Bills {...props} bills={mine} allBills={bills} transfers={transfers} pool={pool} fresh={spot === 'new'} />}
      <More {...props}>
        <button className="link" onClick={again}>再揪一次</button>
        {canManage && <button className="link" onClick={rename}>修改聚會名稱</button>}
        {canManage && <button className="link" onClick={cancel}>取消這次聚會</button>}
      </More>
    </main>
  );
}

const DateBlock = ({ ms }) => {
  const d = ms && taiwan(ms);
  return <div className="date-block" aria-hidden="true"><span>{d ? `${d.month}月` : '日期'}</span><b>{d ? d.day : '？'}</b></div>;
};

function Waiting({ table, meet, people, uid, run, closed }) {
  const toast = useContext(Toast);
  const canPush = usePushKey();
  const waiting = closed ? [] : waitingFor(meet, people.filter((p) => !p.guest && !p.gone));
  if (!waiting.length) return null;
  const names = waiting.map((p) => p.name).join('、');
  return (
    <p>還沒回覆：<b>{names}</b>
      {canPush && waiting.some((p) => p.id !== uid) && <button className="link" onClick={async () => { const n = await notify(table.id, 'vote', meet.id); toast(n ? '已傳通知提醒' : '通知沒有送到，他們可能還沒開通知，改用複製提醒吧'); }}>傳通知提醒</button>}
      <button className="link" onClick={() => run(() => copyText(`${names}，「${meet.name}」就等你們回覆了：${location.href}`), '已複製提醒，貼到 LINE 吧')}>複製提醒</button></p>
  );
}

/** 少用的選項收在最下面。 */
function More({ meet, act, run, canManage, children }) {
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState('');
  const share = [
    `【${meet.name}】`,
    `時間：${meet.slotId ? dateText(meet.slots[meet.slotId]) : '還在約'}`,
    `地點：${meet.places[meet.placeId]?.name || '還在選'}`,
    meet.placeId && `地圖：${mapUrl(meet.places[meet.placeId].name)}`,
    meet.note && `備註：${meet.note}`,
    location.href,
  ].filter(Boolean).join('\n');
  const save = async (e) => {
    e.preventDefault();
    if (await run.once(() => act.setNote(note.trim()), '備註存好了')) setEditing(false);
  };
  return (
    <details className="slip fold more"><summary>更多選項<span>分享、備註、{canManage ? '改名、取消' : '再揪一次'}</span></summary>
      {editing ? (
        <form className="stack" onSubmit={save}>
          <label>備註<textarea rows="3" maxLength={200} value={note} placeholder="例如：捷運 2 號出口集合，記得帶健保卡" onChange={(e) => setNote(e.target.value)} /></label>
          <div className="row"><button className="btn primary">儲存備註</button><button type="button" className="btn" onClick={() => setEditing(false)}>取消</button></div>
        </form>
      ) : (
        <div className="row links">
          <button className="link" onClick={() => run(() => copyText(share), '已複製聚會資訊')}>複製聚會資訊</button>
          {canManage && <button className="link" onClick={() => { setNote(meet.note); setEditing(true); }}>{meet.note ? '修改備註' : '加備註'}</button>}
          {children}
        </div>
      )}
    </details>
  );
}

/** 已經決定的事收成一行，要看或要改再打開。 */
const Settled = ({ id, title, value, onReset, children }) => (
  <details id={id} className="slip fold settled"><summary>{title}<span>{value}</span></summary>
    {children}
    {onReset && <button className="link" onClick={onReset}>還沒確定，重新選</button>}
  </details>
);

const Faces = ({ people }) => (
  <span className="faces">{people.map((p) => <Avatar key={p.id} person={p} size={30} />)}</span>
);

function Deadline({ meet, act, run, canManage, closed }) {
  if (!canManage && !meet.deadline) return null;
  return (
    <section className="deadline" data-closed={closed}>
      {(closed || meet.deadline > 0) && <strong>{closed ? '投票已截止' : `投票到 ${dateText(meet.deadline)} 截止`}</strong>}
      {canManage && (
        <details key={meet.deadline} className="fold"><summary>{meet.deadline ? '更改' : '設定截止時間'}</summary>
          <AddLine label="截止時間" button="設定" empty="請選日期和時間" type="datetime-local"
            onAdd={(v) => (!(fromInput(v) > Date.now()) ? '截止時間要選現在以後的' : run(() => act.setDeadline(fromInput(v)), '截止時間設好了'))} />
          {meet.deadline > 0 && <button className="link" onClick={() => run(() => act.setDeadline(0), '已取消截止')}>取消截止，繼續投票</button>}
        </details>
      )}
    </section>
  );
}

function Time({ table: { id: tid }, meet, people, uid, act, run, canManage, closed }) {
  const slots = Object.entries(meet.slots).map(([id, ms]) => ({ id, ms })).sort((a, b) => a.ms - b.ms);
  const voters = people.filter((p) => !p.guest && !p.gone);
  const free = (id) => voters.filter((p) => meet.free[p.id]?.includes(id));
  const best = leaders(slots, (s) => free(s.id).length);
  const pick = async (s) => {
    const no = voters.filter((p) => !meet.free[p.id]?.includes(s.id)).map((p) => p.name);
    if (no.length && !await ask({ title: `就定 ${dateText(s.ms)}？`, text: `${no.join('、')}沒有勾這個時段。`, yes: '就這天' })) return;
    if (await run(() => act.pickSlot(s.id), '時間定了')) notify(tid, 'time', meet.id);
  };
  const remove = async (s) => {
    const n = free(s.id).length;
    if (!n || await askDelete(dateText(s.ms), `已經有 ${n} 個人勾了這個時段。`)) run(() => act.removeSlot(s.id));
  };
  const add = async (v) => {
    const ms = fromInput(v);
    const { error, warn } = checkSlot(ms, Object.values(meet.slots));
    if (error) return error;
    if (warn && !await ask({ title: `要加 ${taiwan(ms).year} 年 ${dateText(ms)} 嗎？`, text: warn, yes: '還是要加' })) return false;
    return run(() => act.addSlot(ms));
  };
  const reset = async () => { if (await ask({ title: '要重新選時間嗎？', text: '大家勾過的時段都會留著。', yes: '重新選' })) run(() => act.pickSlot('')); };
  const body = (
    <>
      {!slots.length && <Say look="beer">{canManage ? '先加幾個候選時段讓大家勾。' : '發起人還沒列出時段。'}</Say>}
      <ul className="lines">
        {slots.map((s) => (
          <li key={s.id} data-picked={meet.slotId === s.id} className="option">
            <Check disabled={closed} checked={!!meet.free[uid]?.includes(s.id)} onChange={(on) => run(() => act.setFree(s.id, on))}>{dateText(s.ms)}</Check>
            <Faces people={free(s.id)} />
            {best.includes(s) && <span className="best">最多人有空 {free(s.id).length}/{voters.length}</span>}
            {meet.slotId === s.id && <span className="picked">就這天</span>}
            <span className="acts">
            {canManage && meet.slotId !== s.id && <button className="pill" onClick={() => pick(s)}>選這個</button>}
            {canManage && meet.slotId !== s.id && <button className="link" aria-label={`刪除 ${dateText(s.ms)}`} onClick={() => remove(s)}>刪除</button>}
            </span>
          </li>
        ))}
      </ul>
      {canManage && (
        <AddLine label="候選時段" button="加時段" empty="請選日期和時間" type="datetime-local"
          onAdd={add} />
      )}
    </>
  );
  return meet.slotId
    ? <Settled id="time" title="時間" value={dateText(meet.slots[meet.slotId])} onReset={canManage && reset}>{body}</Settled>
    : <Slip id="time" title="什麼時候有空？" note="勾選你可以的">{body}</Slip>;
}

function Places({ table: { id: tid }, meet, people, uid, act, run, canManage, closed }) {
  const places = Object.entries(meet.places).map(([id, p]) => ({ id, ...p })).sort((a, b) => a.createdAt - b.createdAt);
  const voters = (id) => people.filter((p) => meet.votes[p.id] === id);
  const top = leaders(places, (p) => voters(p.id).length);
  const candidates = top.length ? top : places;
  const diets = people.filter((p) => p.diet && !p.gone);
  const pick = async (p) => {
    const lead = top.length > 0 && !top.includes(p) && top.map((x) => x.name).join('、');
    if (lead && !await ask({ title: `就選「${p.name}」？`, text: `目前票數最多的是${lead}。`, yes: '就這家' })) return;
    if (await run(() => act.pickPlace(p.id), '地點定了')) notify(tid, 'place', meet.id);
  };
  const remove = async (p) => {
    const n = voters(p.id).length;
    if (!n || await askDelete(p.name, `已經有 ${n} 個人投這一家。`)) run(() => act.removePlace(p.id));
  };
  const add = (v) => (places.some((p) => sameName(p.name, v)) ? '這家已經有人提名了，直接投票就好' : run(() => act.addPlace(v)));
  const reset = async () => { if (await ask({ title: '要重新選店嗎？', text: '大家投過的票都會留著。', yes: '重新選' })) run(() => act.pickPlace('')); };
  const body = (
    <>
      {diets.length > 0 && (
        <aside className="diets"><strong>選店前先看</strong>
          <ul>{diets.map((p) => <li key={p.id}><Avatar person={p} size={28} label={false} />{p.name}：{p.diet}</li>)}</ul>
        </aside>
      )}
      {!places.length && <Say look="chili">還沒有人提名，先丟一家出來。</Say>}
      <ul className="lines">
        {places.map((p) => (
          <li key={p.id} data-picked={meet.placeId === p.id} className="option">
            <label className="check">
              <input type="radio" name="place" disabled={closed} checked={meet.votes[uid] === p.id} onChange={() => run(() => act.vote(p.id))} />
              <span className="box round-box" />{p.name}
            </label>
            <Faces people={voters(p.id)} />
            <span className="best plain">{voters(p.id).length} 票</span>
            {meet.placeId === p.id && <span className="picked">就這家</span>}
            <span className="acts">
            <a className="link" href={mapUrl(p.name)} target="_blank" rel="noreferrer">看地圖</a>
            {canManage && meet.placeId !== p.id && <button className="pill" onClick={() => pick(p)}>選這家</button>}
            {(canManage || p.by === uid) && !closed && meet.placeId !== p.id && <button className="link" aria-label={`刪除 ${p.name}`} onClick={() => remove(p)}>刪除</button>}
            </span>
          </li>
        ))}
      </ul>
      {!closed && <AddLine label="提名店家" button="提名" empty="請輸入店名" maxLength={60} placeholder="例如：阿明熱炒" onAdd={add} />}
      <details id="wheel" className="fold"><summary>選不出來？用命運轉盤</summary>
        {meet.placeId ? <p className="muted">店家已經決定了。</p>
          : candidates.length < 2 ? <p className="muted">{places.length > 1 ? '已經有一家領先，直接選它就好。票數一樣時才需要轉盤。' : '先提名至少兩家店，才能轉。'}</p>
            : canManage ? <Wheel options={candidates} onPick={async (id) => { if (await run(() => act.pickPlace(id), '命運決定了')) notify(tid, 'place', meet.id); }} />
              : <p className="muted">目前平手，由發起人來轉，結果大家都看得到。</p>}
      </details>
    </>
  );
  return meet.placeId
    ? <Settled id="place" title="地點" value={meet.places[meet.placeId]?.name} onReset={canManage && reset}>{body}</Settled>
    : <Slip id="place" title="去哪一家？" note="一人一票">{body}</Slip>;
}

const WHEEL = ['#FFC9C0', '#FFE0A3', '#BFE8D0', '#F9C6D6', '#C5DAFB', '#DDD0F8'];

export function Wheel({ options, onPick }) {
  const [spin, setSpin] = useState({ turn: 0, busy: false });
  const part = 360 / options.length;
  const point = (deg, r) => [100 + r * Math.sin((deg * Math.PI) / 180), 100 - r * Math.cos((deg * Math.PI) / 180)];
  // 相鄰兩格不能同色：最後一格若跟第一格同色就換一個。
  const color = (i) => (i === options.length - 1 && i % WHEEL.length === 0 ? WHEEL[2] : WHEEL[i % WHEEL.length]);
  const go = () => {
    const index = Math.floor(Math.random() * options.length);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const turn = spin.turn - (spin.turn % 360) + 360 * 5 + (360 - (index + 0.5) * part);
    setSpin({ turn, busy: true });
    setTimeout(() => { setSpin({ turn, busy: false }); onPick(options[index].id); }, still ? 0 : 3300);
  };
  return (
    <div className="wheel">
      <div className="wheel-face">
        <svg viewBox="0 0 200 200" aria-hidden="true" style={{ transform: `rotate(${spin.turn}deg)` }}>
          {options.map((o, i) => {
            const [x1, y1] = point(i * part, 94);
            const [x2, y2] = point((i + 1) * part, 94);
            const label = [...o.name].length > 6 ? `${[...o.name].slice(0, 5).join('')}…` : o.name;
            return (
              <g key={o.id}>
                <path d={`M100 100L${x1} ${y1}A94 94 0 ${part > 180 ? 1 : 0} 1 ${x2} ${y2}z`} fill={color(i)} stroke="#fff" strokeWidth="3" />
                <text x="100" y="42" textAnchor="middle" fontSize="13" fontWeight="700" fill="#23263A"
                  transform={`rotate(${(i + 0.5) * part} 100 100)`}>{label}</text>
              </g>
            );
          })}
          <circle cx="100" cy="100" r="14" fill="#fff" />
        </svg>
      </div>
      <button className="btn primary" disabled={spin.busy} onClick={go}>{spin.busy ? '轉轉轉…' : '轉盤決定'}</button>
    </div>
  );
}

function Bills({ table, meet, people, uid, act, run, bills, allBills, transfers, pool, fresh }) {
  const [editing, setEditing] = useState(fresh ? 'new' : null);
  const form = { tid: table.id, meetId: meet.id, absent: meet.absent, people, bills: allBills, transfers, pool, onClose: () => setEditing(null) };
  const seated = people.filter((p) => !p.gone);
  const came = seated.filter((p) => !meet.absent[p.id]);
  const draft = readDraft(meet.id);
  const toggle = async (p, on) => {
    if (!on && came.length === 1) return tell('至少要有一個人來', '如果聚會沒辦成，可以在「更多選項」取消這次聚會。');
    if (!on && bills.length && !await ask({ title: `${p.name}這次沒來？`, text: `已記好的 ${bills.length} 張帳單會扣掉${p.name}，重新分給其他人。`, yes: '沒來，重新分' })) return;
    run(() => act.setAbsent(p.id, !on, bills), on ? `${p.name}有來，舊帳單請再幫他勾選` : `已扣掉${p.name}，帳單重新分好了`);
  };
  return (
    <>
      <details className="slip fold came"><summary>這次誰有來？<span>{came.length}/{seated.length} 人</span></summary>
        <div className="eaters">
          {seated.map((p) => (
            <Check key={p.id} checked={!meet.absent[p.id]} onChange={(on) => toggle(p, on)}>
              <Avatar person={p} size={32} label={false} />{p.name}
            </Check>
          ))}
        </div>
        <p className="muted">取消勾選沒來的人，他就不用分這次的錢，已記好的帳單也會扣掉。</p>
      </details>
      {bills.map((b) => (editing === b.id
        ? <BillForm key={b.id} {...form} siblings={bills} bill={b} />
        : <BillSlip key={b.id} tid={table.id} bill={b} absent={meet.absent} people={people} uid={uid} tableName={table.name} onEdit={() => setEditing(b.id)} />))}
      {!bills.length && editing !== 'new' && <Say look="crab">這次聚會還沒有帳單。</Say>}
      {editing === 'new'
        ? <BillForm {...form} siblings={bills} />
        : <button className="btn primary wide" onClick={() => setEditing('new')}>{draft ? '繼續填上次的帳單' : '新增帳單'}</button>}
      {bills.length > 0 && <a className="link center" href={`#/t/${table.id}/settle`}>帳記完了，回這桌的「結帳」結算</a>}
    </>
  );
}
