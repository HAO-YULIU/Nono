// 情侶世界：每人最多一個，只有兩個人看得到。
import { useEffect, useState } from 'react';
import { ask, copyText } from './ask.jsx';
import { dateInput, dayTogether, fixedState, noonOf } from './diary.js';
import { LOVE_GROUPS, WORLD_OPEN } from './features.js';
import { Fixed, Goals, Ledger } from './Ledger.jsx';
import { Chat, ChatDoor, RowUnread } from './Chat.jsx';
import { WorldPhoto, WorldPic } from './World.jsx';
import { Menu } from './Menu.jsx';
import { Memo } from './Notes.jsx';
import { PetAvatar, PetCard, PetRoom } from './Pet.jsx';
import { loveTasks } from './pet.js';
import { notify } from './push.js';
import { coupleBox, createCouple, joinCouple, leaveCouple, loversOf, setSince, useCouple, useDocument, useList } from './store.js';
import { phaseOf } from './time.js';
import { Loading, Slip, useAction, useNow } from './ui.jsx';

const PARTS = LOVE_GROUPS.flatMap((g) => g.items.map((f) => f.id));
/** 這個畫面用情侶世界自己的顏色。 */
const useLove = () => useEffect(() => { document.body.dataset.theme = 'love'; return () => { delete document.body.dataset.theme; }; }, []);

const Faces = ({ people, size = 72 }) => (
  <div className="lovers">{people.map((p) => <span key={p.id}><PetAvatar person={p} size={size} />{p.name}</span>)}{people.length < 2 && <span><i className="empty-seat" style={{ width: size, height: size }}>？</i>等對方</span>}</div>
);
/** 兩個人站的山丘，天色跟著台灣時間。 */
const LoveSky = ({ phase }) => (
  <svg className="love-sky" viewBox="0 0 390 250" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    {phase === 'night' || phase === 'dusk'
      ? <>{[[30, 30], [82, 58], [140, 22], [246, 34], [300, 70], [362, 28], [18, 96]].map(([x, y], i) => <circle key={x} className="star" style={{ '--i': i }} cx={x} cy={y} r={i % 2 ? 1.6 : 2.4} fill="#fff" />)}</>
      : <g fill="#fff" opacity=".22"><path d="M22 60q2-16 18-14 9-15 24-4 16-3 16 18z" /><path d="M296 44q2-14 16-12 8-13 22-3 14-2 14 15z" /></g>}
    <g fill="#fff" opacity=".28">{[[52, 118, 0.9], [340, 112, 1.1], [196, 20, 0.7]].map(([x, y, k], i) => <path key={x} className="float" style={{ '--i': i }} d="M0 7Q-9 1-9-4A4.500 4.500 0 0 1 0-6 4.500 4.500 0 0 1 9-4Q9 1 0 7z" transform={`translate(${x} ${y}) scale(${k})`} />)}</g>
    <path d="M0 168q90-56 200-22t190-14v118H0z" fill="#000" opacity=".1" /><path d="M0 206q120-44 220-14t170-16v74H0z" fill="#000" opacity=".12" />
  </svg>
);
const SinceField = ({ value, onChange, first }) => <label>在一起的日期{first && '（選填，之後可以改）'}<input type="date" max={dateInput(Date.now())} value={value} onChange={(e) => onChange(e.target.value)} /></label>;
const badSince = (value) => value && (Number.isNaN(noonOf(value)) || value > dateInput(Date.now())) && '請選今天或以前的日期';

function Create({ uid, profile }) {
  const run = useAction();
  const mine = useCouple(uid);
  const [since, setDate] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { if (mine && !run.busy) location.replace(`#/c/${mine.id}`); }, [mine?.id]);
  if (mine === undefined) return <Loading />;
  const open = () => {
    const wrong = badSince(since);
    if (wrong) return setError(wrong);
    run.once(async () => { location.hash = `#/c/${await createCouple(uid, profile, since)}`; }, '開好了，把連結傳給對方');
  };
  return (
    <main className="page">
      <nav className="back"><a href="#/">回大廳</a></nav>
      <Slip title="開一個情侶世界">
        <Faces people={[{ id: uid, ...profile }]} />
        <p>只有你和另一半看得到。每人最多一個，不佔朋友群組的名額。</p>
        <SinceField first value={since} onChange={(v) => { setDate(v); setError(''); }} />
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn primary wide" disabled={run.busy} onClick={open}>開情侶世界</button>
      </Slip>
    </main>
  );
}

function Join({ couple, uid, profile }) {
  const run = useAction();
  const mine = useCouple(uid);
  const host = loversOf(couple)[0];
  if (mine === undefined) return <Loading />;
  return (
    <main className="page">
      <Slip title={`${host.name}邀你進情侶世界`}>
        <Faces people={[host, { id: uid, ...profile }]} />
        {mine
          ? <><p className="hint">你已經有一個情侶世界了，每人最多一個。要先離開原本的，才能加入這個。</p><a className="btn" href={`#/c/${mine.id}`}>看我的情侶世界</a></>
          : <><p>進去後，兩個人可以一起記帳、存錢和列清單。只有你們兩個看得到。</p><button className="btn primary wide" disabled={run.busy} onClick={() => run.once(() => joinCouple(couple.id, uid, profile).then(() => { notify(`c:${couple.id}`, 'joined', uid); }), '歡迎進來')}>加入</button></>}
        <a className="link center" href="#/">先不要</a>
      </Slip>
    </main>
  );
}

function Invite({ cid }) {
  const run = useAction();
  const url = `${location.origin}${location.pathname}#/c/${cid}`;
  const text = `來我們的情侶世界：${url}`;
  return (
    <Slip title="邀另一半進來">
      <p>把連結傳給對方就好。第一個點進來按「加入」的人會坐進這個位子，所以不要貼在群組裡。</p>
      <input readOnly value={url} aria-label="邀請連結" onFocus={(e) => e.target.select()} />
      <div className="row"><button className="btn primary" onClick={() => run(() => copyText(text), '已複製邀請')}>複製邀請</button>
        <a className="btn" href={`https://line.me/R/share?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">傳到 LINE</a></div>
    </Slip>
  );
}

/** 換 key 重新讀，是為了從「被邀請」變成「在裡面」之後能讀到內容。 */
export default function Couple({ cid, part, uid, profile }) {
  useLove();
  const couple = useDocument(cid === 'new' ? '' : `couples/${cid}`);
  if (cid === 'new') return <Create uid={uid} profile={profile} />;
  if (couple === undefined) return <Loading />;
  if (!couple) return <main className="page"><Slip title="進不去這個情侶世界"><p>連結可能打錯了，或是裡面已經有兩個人。</p><a className="btn" href="#/">回大廳</a></Slip></main>;
  if (!couple.memberIds.includes(uid)) return <Join couple={couple} uid={uid} profile={profile} />;
  return <Inside couple={couple} uid={uid} profile={profile} asked={part} />;
}

function Inside({ couple, uid, profile, asked }) {
  const run = useAction();
  const now = useNow();
  const box = coupleBox(couple.id, uid);
  const spends = useList(box.spends);
  const notes = useList(box.notes);
  const own = useList(`users/${uid}/wishes`); // 養的角色存在自己這邊
  if (spends === undefined || notes === undefined) return <Loading />;
  if (!spends || !notes) return <main className="page"><p className="slip error">讀不到資料，請重新整理再試。</p></main>;

  const people = loversOf(couple).sort((a, b) => (b.id === uid) - (a.id === uid));
  const partner = people.find((p) => p.id !== uid);
  const part = PARTS.includes(asked) ? asked : '';
  const home = `#/c/${couple.id}`;
  const tell = (kind) => (id) => notify(`c:${couple.id}`, kind, id);
  const props = { box, notes, me: uid, people, run, now };
  const money = { ...props, entries: spends, onAdded: tell('spend') };
  const nth = dayTogether(couple.since, now);
  const due = notes.filter((n) => n.kind === 'fixed').filter((f) => { const s = fixedState(f, spends, now); return !s.paid && s.left <= 0; }).length;
  const todo = notes.filter((n) => n.kind === 'memo' && !n.done).length;
  const nameOf = (who) => (who === uid ? '我' : partner?.name || '');

  const energy = own && loveTasks({ uid, cid: couple.id, spends, shared: notes, notes: own, now });

  if (asked === 'chat' && WORLD_OPEN) return <Chat path={`couples/${couple.id}`} room={`c:${couple.id}`} title={partner ? `和${partner.name}` : '我們的聊天室'} world={couple} love people={people} uid={uid} back={home} />;
  return (
    <main className="page">
      <nav className="back"><a href={part ? home : '#/'}>{part ? '回情侶世界' : '回大廳'}</a></nav>
      {!part && (
        <>
          <section className="love-top" data-phase={phaseOf(now)}>
            <LoveSky phase={phaseOf(now)} />
            <div className="love-pair"><Faces people={people} /><WorldPhoto path={`couples/${couple.id}`} world={couple} love size={72} can /></div>
            {nth > 0 ? <h1>在一起第 <b className="num">{nth.toLocaleString('zh-TW')}</b> 天</h1> : <h1>我們的世界</h1>}
            {!nth && <a href={`${home}/set`}>設定在一起的日期</a>}
          </section>
          {couple.closed && <p className="hint">對方已經離開。紀錄都還在，你可以繼續看；要開新的情侶世界，先到「設定」刪掉這個。</p>}
          {!partner && !couple.closed && <Invite cid={couple.id} />}
          <ChatDoor path={`couples/${couple.id}`} href={`${home}/chat`} people={people} uid={uid} />
          {own && <PetCard notes={own} pool="love" tasks={energy} href={`${home}/pet`} />}
          <Menu tiles groups={LOVE_GROUPS} link={(f) => `${home}/${f.id}`} badge={(f) => ({ fixed: due, memo: todo })[f.id]} />
        </>
      )}
      {part === 'pet' && own && <PetRoom uid={uid} notes={own} pool="love" now={now} profile={profile} tables={[]} couple={couple} tasks={energy} />}
      {part === 'ledger' && <Ledger id="ledger" {...money} />}
      {part === 'fixed' && <Fixed {...money} />}
      {part === 'goals' && <Goals {...props} />}
      {part === 'memo' && <Memo id="memo" kind="memo" title="共同清單" label="要買或要做什麼" empty="清單是空的。想到要買什麼就加進來。" box={box} notes={notes} nameOf={nameOf} />}
      {part === 'set' && <Settings couple={couple} uid={uid} partner={partner} />}
    </main>
  );
}

function Settings({ couple, uid, partner }) {
  const run = useAction();
  const [since, setDate] = useState(couple.since);
  const [error, setError] = useState('');
  const alone = couple.memberIds.length === 1;
  const save = () => { const wrong = badSince(since); if (wrong) return setError(wrong); setError(''); run.once(() => setSince(couple.id, since), '存好了'); };
  const leave = async () => {
    const ok = await ask(alone
      ? { title: '要刪掉這個情侶世界嗎？', text: '記帳、存錢和清單都會刪掉，找不回來。', yes: '全部刪掉', must: '刪掉', danger: true }
      : { title: '要離開情侶世界嗎？', text: `離開後你就看不到裡面的內容，也不能再加入。${partner.name}還看得到原本的紀錄。`, yes: '離開', must: '離開', danger: true });
    if (ok) run.once(async () => { await leaveCouple(couple, uid); location.hash = '#/'; }, alone ? '已刪掉' : '已離開');
  };
  return (
    <>
      <Slip title="情侶世界設定"><SinceField value={since} onChange={setDate} />{error && <p className="error" role="alert">{error}</p>}<button className="btn primary" disabled={run.busy || since === couple.since} onClick={save}>儲存日期</button></Slip>
      <Slip title={alone ? '刪掉' : '離開'}><p className="muted">{alone ? '裡面只剩你，刪掉後才能再開一個新的。' : '離開後就可以開新的情侶世界，紀錄會留給對方。'}</p><button className="btn danger" disabled={run.busy} onClick={leave}>{alone ? '刪掉情侶世界' : '離開情侶世界'}</button></Slip>
    </>
  );
}

/** 大廳「我的桌子」裡的那一列，開好後才會出現。 */
export function LoveCard({ couple, uid, now }) {
  const people = loversOf(couple).sort((a, b) => (b.id === uid) - (a.id === uid));
  const nth = dayTogether(couple.since, now);
  return (
    <a className="place-row love-card" data-theme="love" href={`#/c/${couple.id}`}>
      <WorldPic world={couple} love size={52} />
      <span className="grow"><b>{nth ? `在一起第 ${nth.toLocaleString('zh-TW')} 天` : '情侶世界'}</b><small>{people.length < 2 ? '還在等對方加入' : `和${people[1].name}的世界`}</small></span>
      <RowUnread path={`couples/${couple.id}`} people={people} uid={uid} /><i aria-hidden="true">›</i>
    </a>
  );
}
