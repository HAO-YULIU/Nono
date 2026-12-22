import { useState } from 'react';
import { Avatar } from './art.jsx';
import { BillForm, BillSlip } from './Bill.jsx';
import { groupOrders, lateMinutes, leaders, mapUrl } from './logic.js';
import { meetActions, peopleOf, useDocument, useList } from './store.js';
import { AddLine, Check, askName, Loading, Slip, dateText, useAction } from './ui.jsx';

const TABS = [['plan', '約好'], ['bills', '記帳'], ['day', '當天']];

export default function Meet({ tid, mid, uid }) {
  const table = useDocument(`tables/${tid}`);
  const meet = useDocument(`tables/${tid}/meets/${mid}`);
  const bills = useList(`tables/${tid}/bills`);
  const transfers = useList(`tables/${tid}/transfers`);
  const run = useAction();
  const [tab, setTab] = useState('plan');
  if (table === null || meet === null) {
    return <main className="page"><Slip title="找不到這次聚會"><p>聚會可能已經取消，或你還沒入座。</p><a className="btn" href={`#/t/${tid}`}>回到這一桌</a></Slip></main>;
  }
  if (!table || !meet || !bills || !transfers) return <Loading />;

  const people = peopleOf(table);
  const act = meetActions(tid, mid, uid);
  const canManage = meet.by === uid || table.hostId === uid;
  const mine = bills.filter((b) => b.meetId === mid);
  const props = { table, meet, people, uid, act, run, canManage };
  const rename = () => {
    const name = askName('聚會名稱', meet.name, 40);
    if (name) run(() => act.rename(name), '已改名');
  };
  const cancel = () => {
    if (mine.length) return alert('這次聚會還有帳單，請先刪除帳單。');
    if (confirm(`確定取消「${meet.name}」？`)) run(async () => { await act.remove(); location.hash = `#/t/${tid}`; }, '已取消聚會');
  };
  return (
    <main className="page">
      <nav className="back"><a href={`#/t/${tid}`}>回到{table.name}</a></nav>
      <header className="meet-head">
        <h1>{meet.name}</h1>
        <p>{meet.slotId ? dateText(meet.slots[meet.slotId]) : '時間還沒定'}<span>{meet.places[meet.placeId]?.name || '地點還沒定'}</span></p>
      </header>
      <div className="tabs" role="tablist">
        {TABS.map(([id, name]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{name}</button>)}
      </div>
      {tab === 'plan' && <><Time {...props} /><Places {...props} /></>}
      {tab === 'bills' && <Bills {...props} bills={mine} allBills={bills} transfers={transfers} />}
      {tab === 'day' && <><Arrivals {...props} /><Orders {...props} /><Chores {...props} /></>}
      {canManage && (
        <div className="row links middle">
          <button className="link" onClick={rename}>修改聚會名稱</button>
          <button className="link" onClick={cancel}>取消這次聚會</button>
        </div>
      )}
    </main>
  );
}

const Faces = ({ people }) => (
  <span className="faces">{people.map((p) => <Avatar key={p.id} person={p} size={30} />)}</span>
);

function Time({ meet, people, uid, act, run, canManage }) {
  const slots = Object.entries(meet.slots).map(([id, ms]) => ({ id, ms })).sort((a, b) => a.ms - b.ms);
  const voters = people.filter((p) => !p.guest && !p.gone);
  const free = (id) => voters.filter((p) => meet.free[p.id]?.includes(id));
  const best = leaders(slots, (s) => free(s.id).length);
  return (
    <Slip title="什麼時候有空？" note={meet.slotId ? '已決定' : '勾選你可以的'}>
      {!slots.length && <p className="muted">{canManage ? '先加幾個候選時段讓大家勾。' : '發起人還沒列出時段。'}</p>}
      <ul className="lines">
        {slots.map((s) => (
          <li key={s.id} data-picked={meet.slotId === s.id} className="option">
            <Check checked={!!meet.free[uid]?.includes(s.id)} onChange={(on) => run(() => act.setFree(s.id, on))}>{dateText(s.ms)}</Check>
            <Faces people={free(s.id)} />
            {best.includes(s) && <span className="best">最多人有空 {free(s.id).length}/{voters.length}</span>}
            {meet.slotId === s.id && <span className="picked">就這天</span>}
            {canManage && meet.slotId !== s.id && <button className="link" onClick={() => run(() => act.pickSlot(s.id), '時間定了')}>選這個</button>}
            {canManage && meet.slotId !== s.id && <button className="link" aria-label={`刪除 ${dateText(s.ms)}`} onClick={() => run(() => act.removeSlot(s.id))}>刪除</button>}
          </li>
        ))}
      </ul>
      {canManage && (
        <AddLine label="候選時段" button="加時段" empty="請選日期和時間" type="datetime-local"
          onAdd={(v) => run(() => act.addSlot(new Date(v).getTime()))} />
      )}
    </Slip>
  );
}

function Places({ meet, people, uid, act, run, canManage }) {
  const wishes = useList(`users/${uid}/wishes`) || [];
  const places = Object.entries(meet.places).map(([id, p]) => ({ id, ...p })).sort((a, b) => a.createdAt - b.createdAt);
  const voters = (id) => people.filter((p) => meet.votes[p.id] === id);
  const top = leaders(places, (p) => voters(p.id).length);
  const candidates = top.length ? top : places;
  const diets = people.filter((p) => p.diet && !p.gone);
  return (
    <Slip title="去哪一家？" note={meet.placeId ? '已決定' : '一人一票'}>
      {diets.length > 0 && (
        <aside className="diets"><strong>選店前先看</strong>
          <ul>{diets.map((p) => <li key={p.id}><Avatar person={p} size={28} label={false} />{p.name}：{p.diet}</li>)}</ul>
        </aside>
      )}
      {!places.length && <p className="muted">還沒有人提名，先丟一家出來。</p>}
      <ul className="lines">
        {places.map((p) => (
          <li key={p.id} data-picked={meet.placeId === p.id} className="option">
            <label className="check">
              <input type="radio" name="place" checked={meet.votes[uid] === p.id} onChange={() => run(() => act.vote(p.id))} />
              <span className="box round-box" />{p.name}
            </label>
            <Faces people={voters(p.id)} />
            <span className="best plain">{voters(p.id).length} 票</span>
            {meet.placeId === p.id && <span className="picked">就這家</span>}
            <a className="link" href={mapUrl(p.name)} target="_blank" rel="noreferrer">看地圖</a>
            {canManage && meet.placeId !== p.id && <button className="link" onClick={() => run(() => act.pickPlace(p.id), '地點定了')}>選這家</button>}
            {(canManage || p.by === uid) && meet.placeId !== p.id && <button className="link" aria-label={`刪除 ${p.name}`} onClick={() => run(() => act.removePlace(p.id))}>刪除</button>}
          </li>
        ))}
      </ul>
      <AddLine label="提名店家" button="提名" empty="請輸入店名" maxLength={60} list="wishes" placeholder="可從口袋名單選" onAdd={(v) => run(() => act.addPlace(v))} />
      <datalist id="wishes">{wishes.map((w) => <option key={w.id} value={w.name} />)}</datalist>
      {candidates.length > 1 && canManage && <Wheel options={candidates} onPick={(id) => run(() => act.pickPlace(id), '命運決定了')} />}
      {candidates.length > 1 && !canManage && <p className="muted">目前平手，發起人可以用轉盤決定。</p>}
    </Slip>
  );
}

const WHEEL = ['#C8202F', '#F2B632', '#1F6B45', '#F6C9CF', '#2F5D8C', '#F58F6A'];
const DARK = new Set(['#C8202F', '#1F6B45', '#2F5D8C']);

function Wheel({ options, onPick }) {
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
                <path d={`M100 100L${x1} ${y1}A94 94 0 ${part > 180 ? 1 : 0} 1 ${x2} ${y2}z`} fill={color(i)} stroke="#1F2A44" strokeWidth="2.500" />
                <text x="100" y="42" textAnchor="middle" fontSize="13" fontWeight="700" fill={DARK.has(color(i)) ? '#fff' : '#1F2A44'}
                  transform={`rotate(${(i + 0.5) * part} 100 100)`}>{label}</text>
              </g>
            );
          })}
          <circle cx="100" cy="100" r="15" fill="#FBFCFA" stroke="#1F2A44" strokeWidth="3" />
        </svg>
      </div>
      <button className="btn primary" disabled={spin.busy} onClick={go}>{spin.busy ? '轉轉轉…' : '轉盤決定'}</button>
    </div>
  );
}

function Bills({ table, meet, people, uid, act, run, bills, allBills, transfers }) {
  const [editing, setEditing] = useState(null);
  const form = { tid: table.id, meetId: meet.id, absent: meet.absent, orders: meet.orders, people, bills: allBills, transfers, onClose: () => setEditing(null) };
  const seated = people.filter((p) => !p.gone);
  const came = seated.filter((p) => !meet.absent[p.id]);
  const toggle = (p, on) => {
    if (!on && came.length === 1) return alert('至少要有一個人來。');
    run(() => act.setAbsent(p.id, !on, bills), on ? `${p.name}有來，舊帳單請再幫他勾選` : `已扣掉${p.name}，帳單重新分好了`);
  };
  return (
    <>
      <Slip title="這次誰有來？" note={`${came.length}/${seated.length} 人`} tone="yellow">
        <div className="eaters">
          {seated.map((p) => (
            <Check key={p.id} checked={!meet.absent[p.id]} onChange={(on) => toggle(p, on)}>
              <Avatar person={p} size={32} label={false} />{p.name}
            </Check>
          ))}
        </div>
        <p className="muted">取消勾選沒來的人，他就不用分這次的錢，已記好的帳單也會扣掉。</p>
      </Slip>
      {bills.map((b) => (editing === b.id
        ? <BillForm key={b.id} {...form} bill={b} />
        : <BillSlip key={b.id} tid={table.id} bill={b} absent={meet.absent} people={people} uid={uid} tableName={table.name} onEdit={() => setEditing(b.id)} />))}
      {!bills.length && editing !== 'new' && <p className="muted center">這次聚會還沒有帳單。</p>}
      {editing === 'new'
        ? <BillForm {...form} />
        : <button className="btn primary wide" onClick={() => setEditing('new')}>新增帳單</button>}
      {bills.length > 0 && <a className="link center" href={`#/t/${table.id}`}>帳記完了，回這桌的「結帳」結算</a>}
    </>
  );
}

function Arrivals({ meet, people, uid, act, run }) {
  const time = meet.slots[meet.slotId];
  const arrived = people.filter((p) => meet.arrivals[p.id]).sort((a, b) => meet.arrivals[a.id] - meet.arrivals[b.id]);
  const status = (id) => {
    const late = lateMinutes(time, meet.arrivals[id]);
    return late ? `遲到 ${late} 分鐘` : '準時';
  };
  return (
    <Slip title="到場" note={`${arrived.length}/${people.filter((p) => !p.guest && !p.gone && !meet.absent[p.id]).length} 人到了`}>
      {!meet.slotId && <p className="muted">先決定時間，當天才能打卡。</p>}
      {meet.slotId && !meet.arrivals[uid] && <button className="btn primary wide" onClick={() => run(() => act.arrive(Date.now()), '打卡成功')}>我到了</button>}
      <ul className="lines">
        {meet.slotId && arrived.map((p) => (
          <li key={p.id}><Avatar person={p} size={38} label={false} /><span className="grow">{p.name}</span>
            <b className={lateMinutes(time, meet.arrivals[p.id]) ? 'late' : 'fine'}>{status(p.id)}</b>
            {p.id === uid && <button className="link" onClick={() => run(act.undoArrive)}>取消</button>}</li>
        ))}
      </ul>
    </Slip>
  );
}

function Orders({ meet, people, uid, act, run }) {
  const groups = groupOrders(meet.orders);
  const name = (id) => people.find((p) => p.id === id)?.name;
  const copy = () => navigator.clipboard.writeText(groups.map((g) => `${g.text} ×${g.ids.length}`).join('\n'));
  return (
    <Slip title="要點什麼？" note={groups.length ? `共 ${groups.reduce((n, g) => n + g.ids.length, 0)} 份` : ''} tone="yellow">
      <AddLine key={meet.orders[uid] || ''} label={meet.orders[uid] ? `你點了：${meet.orders[uid]}` : '你的餐點或飲料'} button={meet.orders[uid] ? '改單' : '點餐'}
        empty="請輸入想點的東西" maxLength={40} placeholder="例如：珍珠奶茶 微糖少冰" onAdd={(v) => run(() => act.order(v))} />
      <ul className="lines">
        {groups.map((g) => <li key={g.text}><span className="grow">{g.text}<small>{g.ids.map(name).join('、')}</small></span><b className="num">×{g.ids.length}</b></li>)}
      </ul>
      {groups.length > 0 && <button className="btn" onClick={() => run(copy, '已複製訂單')}>複製整張訂單</button>}
    </Slip>
  );
}

function Chores({ meet, people, act, run }) {
  const [who, setWho] = useState(people.find((p) => !p.gone).id);
  const chores = Object.entries(meet.chores).map(([id, c]) => ({ id, ...c })).sort((a, b) => a.createdAt - b.createdAt);
  return (
    <Slip title="誰負責什麼" note={chores.length ? `完成 ${chores.filter((c) => c.done).length}/${chores.length}` : ''}>
      <ul className="lines">
        {chores.map((c) => (
          <li key={c.id}><Check checked={c.done} onChange={(on) => run(() => act.setChore(c.id, on))}><span className={c.done ? 'done' : ''}>{c.text}</span></Check>
            <span className="grow end">{people.find((p) => p.id === c.who)?.name}</span>
            <button className="link" aria-label={`刪除 ${c.text}`} onClick={() => run(() => act.removeChore(c.id))}>刪除</button></li>
        ))}
      </ul>
      <AddLine label="要做的事" button="分派" empty="請輸入要做的事" maxLength={60} placeholder="例如：訂位" onAdd={(v) => run(() => act.addChore(v, who))}>
        <label>負責人<select value={who} onChange={(e) => setWho(e.target.value)}>{people.filter((p) => !p.gone).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      </AddLine>
    </Slip>
  );
}
