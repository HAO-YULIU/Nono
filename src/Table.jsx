import { useContext, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { ask, askName, copyText, tell } from './ask.jsx';
import { TABLE_TABS, isOn } from './features.js';
import { Hall } from './Hall.jsx';
import { useTheme } from './themes.jsx';
import { taiwan } from './time.js';
import { Avatar, RoundTable, Stamp } from './art.jsx';
import { Icon, Say } from './scenes.jsx';
import { PayoutReveal } from './Payout.jsx';
import { MonthBars } from './Chart.jsx';
import { badges, balances, billsCsv, birthdayIn, billTotal, poolStatus, meetTime, needsSettling, sameName, yearReview } from './logic.js';
import { TEMPLATES } from './decks.js';
import { Food, Pool } from './Pool.jsx';
import { addGuest, createMeet, deleteTable, joinTable, leaveTable, markPaid, peopleOf, renameTable, settleTable, useDocument, useList } from './store.js';
import { notify, usePushKey } from './push.js';
import { AddLine, Loading, Slip, Toast, dateText, money, useAction, useNow } from './ui.jsx';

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
        <button className="btn primary wide" disabled={run.busy} onClick={async () => { if (await run.once(() => joinTable(tid, uid, profile), '入座成功')) onJoined(); }}>{run.busy ? '入座中…' : '入座'}</button>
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
          <button className="btn primary" onClick={() => run(() => copyText(text), '已複製邀請')}>複製邀請</button>
          <a className="btn" href={`https://line.me/R/share?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">傳到 LINE</a>
        </div>
      </div>
    </Slip>
  );
}

export default function Table({ tid, uid, profile, view }) {
  const run = useAction();
  const [round, setRound] = useState(0);
  return <Door key={round} tid={tid} uid={uid} profile={profile} run={run} view={view} onJoined={() => setRound(round + 1)} />;
}

/** 還沒入座時讀取會被拒、訂閱中止；入座後換 key 重新訂閱。 */
function Door({ tid, uid, profile, run, view, onJoined }) {
  const table = useDocument(`tables/${tid}`);
  if (table === undefined) return <Loading />;
  if (table === null) return <Join tid={tid} uid={uid} profile={profile} onJoined={onJoined} />;
  return <Seated table={table} uid={uid} run={run} view={view} />;
}

function Seated({ table, uid, run, view }) {
  const tid = table.id;
  const people = peopleOf(table);
  const here = people.filter((p) => !p.gone);
  const meets = useList(`tables/${tid}/meets`);
  const bills = useList(`tables/${tid}/bills`);
  const transfers = useList(`tables/${tid}/transfers`);
  const pool = useList(`tables/${tid}/pool`);
  const now = useNow();
  const [decorating, setDecorating] = useState(false);
  useTheme(table.theme);
  const [inviting, setInviting] = useState(here.length === 1);
  const isHost = table.hostId === uid;
  if (!meets || !bills || !transfers || !pool) return <Loading />;
  const props = { table, uid, people, meets, bills, transfers, pool, run };
  const birthdays = here.map((p) => ({ p, days: birthdayIn(p.birthday, now) })).filter((x) => x.days !== null && x.days <= 14).sort((a, b) => a.days - b.days);
  const celebrate = (p) => run.once(async () => { location.hash = `#/t/${tid}/m/${await createMeet(tid, uid, `幫${p.name}慶生`, ['訂蛋糕', '訂位', '準備禮物', '帶蠟燭和打火機'])}`; });
  const around = here.filter((p) => p.freeUntil > now);
  const quick = () => run.once(async () => { location.hash = `#/t/${tid}/m/${await createMeet(tid, uid, '臨時揪一下').then((mid) => { notify(tid, 'meet', mid); return mid; })}`; });
  const leave = async () => {
    const open = transfers.some((t) => !t.paid && (t.from === uid || t.to === uid));
    if (poolStatus(pool, bills, people.map((p) => p.id)).left[uid] !== 0) return tell('還不能離開', '你在公費還有餘額或欠款，先到「公費」退錢或補齊。');
    if (open || balances(bills, transfers, people.map((p) => p.id))[uid] !== 0) return tell('還不能離開', '你在這桌還有帳沒結清，先到「結帳」處理完。');
    if (await ask({ title: `要離開「${table.name}」嗎？`, text: '之後要用邀請連結才能回來。', yes: '離開', danger: true })) run.once(async () => { await leaveTable(table, uid); location.hash = '#/'; }, '已離開');
  };

  const tabs = TABLE_TABS.filter((f) => isOn(table, f.id));
  if (tabs.some((f) => f.id === view)) {
    return (
      <main className="page">
        <nav className="back"><a href={`#/t/${tid}`}>回到{table.name}大廳</a></nav>
        <div className="tabs" role="tablist">
          {tabs.map((f) => <button key={f.id} role="tab" aria-selected={view === f.id} onClick={() => { location.hash = `#/t/${tid}/${f.id}`; }}><Icon name={f.id} />{f.name}</button>)}
        </div>
        {view === 'meets' && <Meets {...props} />}
        {view === 'pool' && <Pool {...props} />}
        {view === 'food' && <Food {...props} />}
        {view === 'settle' && <Settle {...props} />}
        {view === 'review' && <Review {...props} />}
        {view === 'badges' && <Badges {...props} />}
      </main>
    );
  }
  const notices = (
    <>
      {around.length > 0 && <section className="around"><p><b>現在有空</b>{around.map((p) => p.name).join('、')}</p><button className="btn" onClick={quick}>臨時揪一下</button></section>}
      {birthdays.map(({ p, days }) => (
        <section key={p.id} className="around party"><p><b>{days ? `${days} 天後` : '今天'}</b>{p.name}生日（{p.birthday.split('-').map(Number).join('/')}）</p>
          {p.id !== uid && <button className="btn" onClick={() => celebrate(p)}>揪大家慶生</button>}</section>
      ))}
      {inviting && <Invite table={table} />}
    </>
  );
  return (
    <main className="page">
      <nav className="back"><a href="#/">回我的大廳</a></nav>
      <Hall {...props} notices={notices} inviting={inviting} onInvite={() => setInviting(!inviting)} decorating={decorating} onDecorate={() => setDecorating(!decorating)} />
      {isHost && (
        <details className="slip manage">
          <summary>桌長設定</summary>
          <AddLine label="代加沒用網頁的朋友" button="加入" empty="請輸入暱稱" maxLength={20} onAdd={(v) => (here.some((p) => sameName(p.name, v)) ? '這桌已經有同名的人，請換一個好分辨的名字' : run(() => addGuest(tid, v), '已加入'))} />
          <p className="muted">代加的朋友可以列入分帳，但不能投票。</p>
          <button className="btn" onClick={async () => { const name = await askName('桌名', table.name, 40); if (name) run(() => renameTable(tid, name), '已改名'); }}>修改桌名</button>
          <button className="btn danger" onClick={async () => {
            const owed = transfers.filter((t) => !t.paid).reduce((sum, t) => sum + t.amount, 0);
            const text = `${here.length} 個人、${meets.length} 場聚會和 ${bills.length} 張帳單會全部刪除，無法復原。${owed ? `還有 ${money(owed)} 元沒還，刪掉後就查不到了。` : ''}`;
            if (await ask({ title: '要收掉這一桌嗎？', text, must: table.name, yes: '全部刪除', danger: true })) {
              run.once(async () => { await deleteTable(table); location.hash = '#/'; }, '已收桌');
            }
          }}>收桌（刪除這一桌）</button>
        </details>
      )}
      {!isHost && <button className="link center" onClick={leave}>離開這一桌</button>}
    </main>
  );
}

function Meets({ table, uid, meets, bills, run }) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState(null);
  const [error, setError] = useState('');
  const open = async (creating) => { const mid = await creating; notify(table.id, 'meet', mid); return mid; };
  const pick = (t) => {
    const same = kind?.id === t.id;
    // 只有名稱還沒自己改過時，才跟著範本換
    if (!name || name === kind?.title) setName(same ? '' : t.title);
    setKind(same ? null : t);
    setError('');
  };
  const create = (e) => {
    e.preventDefault();
    if (!name.trim()) return setError('請輸入聚會名稱');
    run.once(async () => { location.hash = `#/t/${table.id}/m/${await open(createMeet(table.id, uid, name.trim(), isOn(table, 'chores') ? kind?.chores : []))}`; });
  };
  return (
    <>
      <Slip title="發起聚會">
        <form className="stack" onSubmit={create} noValidate>
          <div className="templates" role="group" aria-label="聚會範本">
            {TEMPLATES.map((t) => <button key={t.id} type="button" aria-pressed={kind?.id === t.id} onClick={() => pick(t)}><Icon name={t.id} />{t.name}</button>)}
          </div>
          {kind && isOn(table, 'chores') && <p className="muted">會先列好分工：{kind.chores.join('、')}</p>}
          <div className="add">
            <label>這次要做什麼？<input value={name} maxLength={40} placeholder="例如：期末考完熱炒" onChange={(e) => { setName(e.target.value); setError(''); }} /></label>
            <button className="btn primary" disabled={run.busy}>發起</button>
          </div>
          {error && <p className="error" role="alert">{error}</p>}
        </form>
      </Slip>
      {!meets.length && <Say look="shrimp">這桌還沒有聚會，發起第一次吧。</Say>}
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

function Settle({ table, uid, people, meets, bills, transfers, run }) {
  const toast = useContext(Toast);
  const ids = people.map((p) => p.id);
  const person = (id) => people.find((p) => p.id === id);
  const stale = needsSettling(bills, transfers, ids);
  const unpaid = transfers.filter((t) => !t.paid);
  const left = unpaid.reduce((sum, t) => sum + t.amount, 0);
  const remind = (t) => `「${table.name}」的帳算好了，${person(t.from).name}要付給${person(t.to).name} ${money(t.amount)} 元，有空再轉就好，謝謝！${person(t.to).pay ? `\n可以收：${person(t.to).pay}。到「結帳」按「我要付錢」就看得到帳號：${location.origin}${location.pathname}#/t/${table.id}/settle` : ''}`;
  const mark = async (t) => {
    const line = `${person(t.from).name}付給${person(t.to).name} ${money(t.amount)} 元`;
    const yes = t.paid
      ? await ask({ title: '改回還沒還？', text: `${line}，會重新算成欠款。`, yes: '改回未還' })
      : await ask({ title: '錢已經付了嗎？', text: `${line}。${t.from === uid || t.to === uid ? '' : '這不是你的帳，確認過再按。'}`, yes: '已經付了' });
    if (yes && await run(() => markPaid(table.id, t.id, !t.paid), t.paid ? '改回未還了' : '記好了') && !t.paid) notify(table.id, 'paid', t.id);
  };
  const canPush = usePushKey();
  const nudge = async (t) => { const sent = await notify(table.id, 'owe', t.id); toast(sent ? `已通知${person(t.from).name}` : `通知沒有送到，${person(t.from).name}可能還沒開通知，改用複製催款文字吧`); };
  const exportCsv = () => {
    // 開頭加 BOM，Excel 才會用 UTF-8 顯示中文
    const url = URL.createObjectURL(new Blob(['\ufeff', billsCsv(bills, meets, people)], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${table.name.replace(/[\\/:*?"<>|]/g, '_')}_帳目.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const cleared = !stale && transfers.length > 0 && left === 0;
  return (
    <Slip id="settle" title="結帳" note={`未還 ${money(left)} 元`} tone={cleared ? 'cleared' : ''}>
      {!bills.length && !transfers.length && <Say look="crab">還沒有帳單。先到聚會裡記一筆，再回來結算。</Say>}
      {stale && (
        <div className="stale">
          <p>{transfers.length ? '帳單有變動，請重新結算。已還的錢會保留。' : '把所有聚會的帳合在一起，互相抵銷。'}</p>
          <button className="btn primary wide" disabled={run.busy} onClick={() => run.once(() => settleTable(table.id, bills, transfers, ids), '算好了').then((ok) => ok && notify(table.id, 'settle'))}>{transfers.length ? '重新結算' : '結算'}</button>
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
              {!t.paid && canPush && t.from !== uid && !person(t.from).guest && <button className="link" onClick={() => nudge(t)}>傳通知提醒</button>}
              {!t.paid && <button className="link" onClick={() => run(() => copyText(remind(t)), '已複製，可以貼到 LINE')}>複製催款文字</button>}
              <button className="link" onClick={() => mark(t)}>{t.paid ? '改回未還' : '標記已還'}</button>
            </div>
          </li>
        ))}
      </ul>
      {cleared && <Stamp />}
      {bills.length > 0 && <button className="link" onClick={exportCsv}>匯出全部帳目（Excel 可開）</button>}
    </Slip>
  );
}

function Badges({ people, uid, ...data }) {
  const here = people.filter((p) => !p.gone);
  const list = badges(data, here.map((p) => p.id), useNow());
  return (
    <Slip id="badges" title="徽章" note={`你有 ${list.filter((b) => b.who.includes(uid)).length} 個`}>
      <ul className="badges">
        {list.map((b) => (
          <li key={b.id} data-won={b.who.length > 0} data-mine={b.who.includes(uid)}>
            <span className="medal" aria-hidden="true">{b.name[0]}</span>
            <span className="grow"><b>{b.name}</b><small>{b.how}</small><span>{b.who.length ? b.who.map((id) => here.find((p) => p.id === id).name).join('、') : '還沒有人拿到'}</span></span>
          </li>
        ))}
      </ul>
    </Slip>
  );
}

function Review({ table, people, meets, bills, uid }) {
  const { year } = taiwan(useNow());
  const r = yearReview(meets, bills, year, { uid, ids: people.map((p) => p.id) });
  const best = r.together.filter(([, n]) => n === r.together[0][1]).map(([id]) => people.find((p) => p.id === id));
  const payer = r.advanced[0] && people.find((p) => p.id === r.advanced[0][0]);
  const person = (id) => people.find((p) => p.id === id);
  if (!r.count) return <Say look="cabbage">{year} 年還沒有聚會，聚一次就有回顧。</Say>;
  return (
    <section className="review">
      <h2>{year} 這桌回顧</h2>
      <dl>
        <div><dt>聚會</dt><dd>{r.count}<small> 次</small></dd></div>
        <div><dt>總花費</dt><dd>{money(r.spent)}<small> 元</small></dd></div>
        <div className="full"><dt>最常去</dt><dd>{r.places[0] ? <>{r.places[0][0]}<small> {r.places[0][1]} 次</small></> : <small>還沒選過店</small>}</dd></div>
        <div className="full"><dt>你最常跟誰出門</dt><dd>{best.length ? <span className="best-friends">{best.slice(0, 4).map((p) => <Avatar key={p.id} person={p} size={46} label={false} />)}<span>{best.slice(0, 4).map((p) => p.name).join('、')}<small> 一起 {r.together[0][1]} 次</small></span></span> : <small>聚會結束後就會出現</small>}</dd></div>
        {payer && <div className="full"><dt>墊錢王</dt><dd>{payer.name}<small> 先付了 {money(r.advanced[0][1])} 元</small></dd></div>}
      </dl>
      <MonthBars title="最近 6 個月花費（元）" entries={bills.map((b) => { const m = meets.find((x) => x.id === b.meetId); return { at: m ? meetTime(m) : b.createdAt, amount: billTotal(b) }; })} />
      {isOn(table, 'arrivals') && <><h3>遲到排行</h3>
      {!r.late.length && <p>還沒有到場紀錄。聚會當天記得按「我到了」。</p>}
      <ol>
        {r.late.map(([id, minutes], i) => person(id) && (
          <li key={id}><b>{i + 1}</b><Avatar person={person(id)} size={40} label={false} /><span className="grow">{person(id).name}</span>
            <span>{minutes ? `遲到 ${minutes} 分鐘` : '每次準時'}</span></li>
        ))}
      </ol></>}
    </section>
  );
}
