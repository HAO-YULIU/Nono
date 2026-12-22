import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Avatar, RoundTable, Stamp } from './art.jsx';
import { PayoutReveal } from './Payout.jsx';
import { balances, billTotal, meetTime, needsSettling, yearReview } from './logic.js';
import { addGuest, createMeet, deleteTable, joinTable, leaveTable, markPaid, peopleOf, renameTable, settleTable, useDocument, useList } from './store.js';
import { AddLine, Loading, askName, Slip, dateText, money, useAction } from './ui.jsx';

function Join({ tid, uid, profile, onJoined }) {
  const run = useAction();
  const invite = useDocument(`invites/${tid}`);
  if (invite === undefined) return <Loading />;
  if (invite === null) {
    return <main className="page"><Slip title="找不到這一桌"><p>連結可能打錯了，或是桌長已經收桌。</p><a className="btn" href="#/">回大廳</a></Slip></main>;
  }
  return (
    <main className="page">
      <Slip title={invite.name}>
        <p>{invite.hostName}幫你留了位子。</p>
        <RoundTable people={[profile]}><strong>{invite.name}</strong></RoundTable>
        <button className="btn primary wide" onClick={async () => { if (await run(() => joinTable(tid, uid, profile), '入座成功')) onJoined(); }}>入座</button>
      </Slip>
    </main>
  );
}

function Invite({ table }) {
  const run = useAction();
  const [qr, setQr] = useState('');
  const url = `${location.origin}${location.pathname}#/t/${table.id}`;
  const text = `來「${table.name}」這桌，位子幫你留好了：${url}`;
  useEffect(() => { QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: '#1F2A44', light: '#FBFCFA' } }).then(setQr); }, [url]);
  return (
    <Slip title="邀朋友入座" tone="yellow">
      <div className="invite">
        {qr && <img src={qr} alt="邀請 QR Code" width="180" height="180" />}
        <div className="stack">
          <p>點連結、建立角色就能入座。</p>
          <input readOnly value={url} aria-label="邀請連結" onFocus={(e) => e.target.select()} />
          <button className="btn primary" onClick={() => run(() => navigator.clipboard.writeText(text), '已複製邀請')}>複製邀請</button>
          <a className="btn" href={`https://line.me/R/share?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">傳到 LINE</a>
        </div>
      </div>
    </Slip>
  );
}

const TABS = [['meets', '聚會'], ['settle', '結帳'], ['review', '回顧']];

export default function Table({ tid, uid, profile }) {
  const run = useAction();
  const [round, setRound] = useState(0);
  return <Door key={round} tid={tid} uid={uid} profile={profile} run={run} onJoined={() => setRound(round + 1)} />;
}

/** 還沒入座時讀取會被拒、訂閱中止；入座後換 key 重新訂閱。 */
function Door({ tid, uid, profile, run, onJoined }) {
  const table = useDocument(`tables/${tid}`);
  if (table === undefined) return <Loading />;
  if (table === null) return <Join tid={tid} uid={uid} profile={profile} onJoined={onJoined} />;
  return <Seated table={table} uid={uid} run={run} />;
}

function Seated({ table, uid, run }) {
  const tid = table.id;
  const people = peopleOf(table);
  const here = people.filter((p) => !p.gone);
  const meets = useList(`tables/${tid}/meets`);
  const bills = useList(`tables/${tid}/bills`);
  const transfers = useList(`tables/${tid}/transfers`);
  const [tab, setTab] = useState('meets');
  const [inviting, setInviting] = useState(here.length === 1);
  const isHost = table.hostId === uid;
  if (!meets || !bills || !transfers) return <Loading />;
  const props = { table, uid, people, meets, bills, transfers, run };
  const leave = () => {
    const open = transfers.some((t) => !t.paid && (t.from === uid || t.to === uid));
    if (open || balances(bills, transfers, people.map((p) => p.id))[uid] !== 0) return alert('你在這桌還有帳沒結清，先到「結帳」處理完再離開。');
    if (confirm(`確定離開「${table.name}」？之後要用邀請連結才能回來。`)) run(async () => { await leaveTable(table, uid); location.hash = '#/'; }, '已離開');
  };

  return (
    <main className="page">
      <nav className="back"><a href="#/">回大廳</a></nav>
      <header className="table-head">
        <RoundTable people={here}><strong>{table.name}</strong><small>{here.length} 人</small></RoundTable>
        <ul className="people">
          {here.map((p) => <li key={p.id}><Avatar person={p} size={34} label={false} />{p.name}{p.id === table.hostId && <small>桌長</small>}</li>)}
        </ul>
        <button className="btn" aria-expanded={inviting} onClick={() => setInviting(!inviting)}>{inviting ? '收起邀請' : '邀朋友入座'}</button>
      </header>
      {inviting && <Invite table={table} />}
      <div className="tabs" role="tablist">
        {TABS.map(([id, name]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{name}</button>)}
      </div>
      {tab === 'meets' && <Meets {...props} />}
      {tab === 'settle' && <Settle {...props} />}
      {tab === 'review' && <Review {...props} />}
      {isHost && (
        <details className="slip manage">
          <summary>桌長設定</summary>
          <AddLine label="代加沒用網頁的朋友" button="加入" empty="請輸入暱稱" maxLength={20} onAdd={(v) => run(() => addGuest(tid, v), '已加入')} />
          <p className="muted">代加的朋友可以列入分帳，但不能投票。</p>
          <button className="btn" onClick={() => { const name = askName('桌名', table.name, 40); if (name) run(() => renameTable(tid, name), '已改名'); }}>修改桌名</button>
          <button className="btn danger" onClick={() => {
            if (confirm(`確定收桌？「${table.name}」的聚會和帳單會全部刪除，無法復原。`)) {
              run(async () => { await deleteTable(table); location.hash = '#/'; }, '已收桌');
            }
          }}>收桌（刪除這一桌）</button>
        </details>
      )}
      {!isHost && <button className="link center" onClick={leave}>離開這一桌</button>}
    </main>
  );
}

function Meets({ table, uid, meets, bills, run }) {
  const create = (name) => run(async () => { location.hash = `#/t/${table.id}/m/${await createMeet(table.id, uid, name)}`; });
  return (
    <>
      <Slip title="發起聚會">
        <AddLine label="這次要做什麼？" button="發起" empty="請輸入聚會名稱" maxLength={40} placeholder="例如：期末考完熱炒" onAdd={create} />
      </Slip>
      {!meets.length && <p className="muted center">這桌還沒有聚會，發起第一次吧。</p>}
      {[...meets].reverse().map((m) => {
        const spent = bills.filter((b) => b.meetId === m.id).reduce((sum, b) => sum + billTotal(b), 0);
        return (
          <a key={m.id} className="ticket" href={`#/t/${table.id}/m/${m.id}`}>
            <span className="grow"><strong>{m.name}</strong>
              <small>{m.slotId ? dateText(meetTime(m)) : '還在約時間'}　{m.places[m.placeId]?.name || '還沒選店'}</small></span>
            <b className="num">{spent ? `${money(spent)} 元` : '未記帳'}</b>
          </a>
        );
      })}
    </>
  );
}

function Settle({ table, uid, people, bills, transfers, run }) {
  const ids = people.map((p) => p.id);
  const person = (id) => people.find((p) => p.id === id);
  const stale = needsSettling(bills, transfers, ids);
  const unpaid = transfers.filter((t) => !t.paid);
  const left = unpaid.reduce((sum, t) => sum + t.amount, 0);
  const remind = (t) => `「${table.name}」的帳算好了，${person(t.from).name}要付給${person(t.to).name} ${money(t.amount)} 元，有空再轉就好，謝謝！${person(t.to).pay ? `\n可以收：${person(t.to).pay}。到「結帳」按「我要付錢」就看得到帳號：${location.origin}${location.pathname}#/t/${table.id}` : ''}`;
  const cleared = !stale && transfers.length > 0 && left === 0;
  return (
    <Slip title="結帳" note={`未還 ${money(left)} 元`} tone={cleared ? 'cleared' : ''}>
      {!bills.length && !transfers.length && <p className="muted">還沒有帳單。先到聚會裡記一筆，再回來結算。</p>}
      {stale && (
        <div className="stale">
          <p>{transfers.length ? '帳單有變動，請重新結算。已還的錢會保留。' : '把所有聚會的帳合在一起，互相抵銷。'}</p>
          <button className="btn primary wide" onClick={() => run(() => settleTable(table.id, bills, transfers, ids), '算好了')}>{transfers.length ? '重新結算' : '結算'}</button>
        </div>
      )}
      <ul className="debts">
        {transfers.map((t) => (
          <li key={t.id} data-paid={t.paid} data-mine={t.from === uid || t.to === uid}>
            <div className="flow">
              <Avatar person={person(t.from)} size={42} label={false} /><span>{person(t.from).name}<i aria-label="付給"> → </i>{person(t.to).name}</span>
              <Avatar person={person(t.to)} size={42} label={false} /><b className="num">{money(t.amount)}</b>
            </div>
            {!t.paid && person(t.to).pay && <p className="pay">可以收：{person(t.to).pay}</p>}
            {!t.paid && t.from === uid && !person(t.to).guest && <PayoutReveal tid={table.id} transfer={t} me={person(uid)} payee={person(t.to)} />}
            <div className="row links">
              <span className="state">{t.paid ? '已還' : '還沒還'}</span>
              {!t.paid && <button className="link" onClick={() => run(() => navigator.clipboard.writeText(remind(t)), '已複製，可以貼到 LINE')}>複製催款文字</button>}
              <button className="link" onClick={() => run(() => markPaid(table.id, t.id, !t.paid))}>{t.paid ? '改回未還' : '標記已還'}</button>
            </div>
          </li>
        ))}
      </ul>
      {cleared && <Stamp />}
    </Slip>
  );
}

function Review({ people, meets, bills }) {
  const year = new Date().getFullYear();
  const r = yearReview(meets, bills, year);
  const person = (id) => people.find((p) => p.id === id);
  if (!r.count) return <p className="muted center">{year} 年還沒有聚會，聚一次就有回顧。</p>;
  return (
    <section className="review">
      <h2>{year} 這桌回顧</h2>
      <dl>
        <div><dt>聚會</dt><dd>{r.count}<small> 次</small></dd></div>
        <div><dt>總花費</dt><dd>{money(r.spent)}<small> 元</small></dd></div>
        <div className="full"><dt>最常去</dt><dd>{r.places[0] ? <>{r.places[0][0]}<small> {r.places[0][1]} 次</small></> : <small>還沒選過店</small>}</dd></div>
      </dl>
      <h3>遲到排行</h3>
      {!r.late.length && <p>還沒有到場紀錄。聚會當天記得按「我到了」。</p>}
      <ol>
        {r.late.map(([id, minutes], i) => person(id) && (
          <li key={id}><b>{i + 1}</b><Avatar person={person(id)} size={40} label={false} /><span className="grow">{person(id).name}</span>
            <span>{minutes ? `遲到 ${minutes} 分鐘` : '每次準時'}</span></li>
        ))}
      </ol>
    </section>
  );
}
