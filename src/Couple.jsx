// 情侶世界：每人最多一個，只有兩個人看得到。
import { useEffect, useState } from 'react';
import { ask, askDelete, copyText } from './ask.jsx';
import { Avatar } from './art.jsx';
import { comingDays, dateInput, dayTogether, fixedState, noonOf, questionOf } from './diary.js';
import { LOVE_GROUPS, WORLD_OPEN } from './features.js';
import { Fixed, Goals, Ledger } from './Ledger.jsx';
import { mapUrl } from './logic.js';
import { Wheel } from './Meet.jsx';
import { Chat, ChatDoor, RowUnread } from './Chat.jsx';
import { WorldPhoto, WorldPic } from './World.jsx';
import { Menu } from './Menu.jsx';
import { Memo } from './Notes.jsx';
import { PetAvatar, PetCard, PetRoom } from './Pet.jsx';
import { loveTasks } from './pet.js';
import { notify } from './push.js';
import { Say } from './scenes.jsx';
import { coupleBox, createCouple, drop, joinCouple, leaveCouple, loversOf, put, setSince, useCouple, useDocument, useList } from './store.js';
import { dayNumber, phaseOf } from './time.js';
import { AddLine, Check, Loading, Slip, clear, dayText, useAction, useNow } from './ui.jsx';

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
          : <><p>進去後，兩個人可以一起記帳、記紀念日和想去的地方。只有你們兩個看得到。</p><button className="btn primary wide" disabled={run.busy} onClick={() => run.once(() => joinCouple(couple.id, uid, profile).then(() => { notify(`c:${couple.id}`, 'joined', uid); }), '歡迎進來')}>加入</button></>}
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
  const days = comingDays({ since: couple.since, people: people.filter((p) => !p.gone), days: notes.filter((n) => n.kind === 'day') }, now);
  const today = dayNumber(now);
  const answered = (who) => notes.some((n) => n.id === `q-${today}-${who}`);
  const nth = dayTogether(couple.since, now);
  const letter = notes.filter((n) => n.kind === 'letter' && n.by !== uid).at(-1);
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
            {days[0] ? <a href={`${home}/days`}>{days[0].left === 0 ? `今天是${days[0].name}` : `${days[0].name}，還有 ${days[0].left} 天`}</a> : <a href={`${home}/${nth ? 'days' : 'set'}`}>{nth ? '加一個紀念日' : '設定在一起的日期'}</a>}
          </section>
          {couple.closed && <p className="hint">對方已經離開。紀錄都還在，你可以繼續看；要開新的情侶世界，先到「設定」刪掉這個。</p>}
          {!partner && !couple.closed && <Invite cid={couple.id} />}
          <ChatDoor path={`couples/${couple.id}`} href={`${home}/chat`} people={people} uid={uid} />
          {letter && <a className="letter" href={`${home}/note`}><small>{partner.name}留的紙條，{dayText(letter.createdAt)}</small><span>{letter.text}</span></a>}
          <a className="reply" href={`${home}/ask`}><span className="grow"><small>今天的問題</small><b>{questionOf(today)}</b></span>{!answered(uid) ? '去回答' : partner && !answered(partner.id) ? '等對方' : '看答案'}</a>
          {own && <PetCard notes={own} pool="love" tasks={energy} href={`${home}/pet`} />}
          <Menu tiles groups={LOVE_GROUPS} link={(f) => `${home}/${f.id}`} badge={(f) => ({ fixed: due, memo: todo })[f.id]} />
        </>
      )}
      {part === 'pet' && own && <PetRoom uid={uid} notes={own} pool="love" now={now} profile={profile} tables={[]} couple={couple} tasks={energy} />}
      {part === 'ask' && <Ask {...props} partner={partner} today={today} onAdded={tell('ask')} />}
      {part === 'days' && <Days {...props} days={days} nth={nth} home={home} />}
      {part === 'dates' && <Memo id="dates" kind="date" title="約會清單" label="想一起做什麼" hint="例如：去看海" empty="還沒有想去的地方。看到不錯的店或展覽就丟進來。" box={box} notes={notes} nameOf={nameOf}>{(open) => <PickDate key={open.length} list={open} />}</Memo>}
      {part === 'note' && <Letters {...props} partner={partner} nameOf={nameOf} onAdded={tell('note')} />}
      {part === 'card' && <Cards {...props} />}
      {part === 'ledger' && <Ledger id="ledger" {...money} />}
      {part === 'fixed' && <Fixed {...money} />}
      {part === 'goals' && <Goals {...props} />}
      {part === 'memo' && <Memo id="memo" kind="memo" title="共同清單" label="要買或要做什麼" empty="清單是空的。想到要買什麼就加進來。" box={box} notes={notes} nameOf={nameOf} />}
      {part === 'set' && <Settings couple={couple} uid={uid} partner={partner} />}
    </main>
  );
}

function Ask({ box, notes, me, partner, people, today, run, onAdded }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const answers = notes.filter((n) => n.kind === 'answer');
  const of = (day, who) => answers.find((a) => a.day === day && a.by === who);
  const mine = of(today, me);
  const theirs = partner && of(today, partner.id);
  const past = [...new Set(answers.map((a) => a.day))].filter((d) => d !== today && people.length === 2 && people.every((p) => of(d, p.id))).sort((a, b) => b - a);
  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return setError('先寫下你的答案');
    const id = `q-${today}-${me}`;
    if (await run.once(() => put(box, 'notes', { kind: 'answer', name: questionOf(today), text: text.trim(), day: today }, id), '送出了')) { setText(clear(text)); onAdded(id); }
  };
  const both = (day) => <ul className="answers">{people.map((p) => <li key={p.id}><Avatar person={p} size={38} label={false} /><p><small>{p.name}</small>{of(day, p.id).text}</p></li>)}</ul>;
  return (
    <>
      <Slip id="ask" title="每日一問">
        <div className="play-card"><b>{questionOf(today)}</b></div>
        {!mine && (
          <form className="stack" onSubmit={send} noValidate>
            {theirs && <p className="hint">{partner.name}已經回答了，寫下你的就看得到。</p>}
            <label>你的答案<textarea rows="3" maxLength={200} value={text} onChange={(e) => { setText(e.target.value); setError(''); }} /></label>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="btn primary" disabled={run.busy}>送出（不能改）</button>
          </form>
        )}
        {mine && !theirs && <><p className="muted">你的答案：{mine.text}</p><p>{partner ? `等${partner.name}也回答，兩個答案就會一起出現。` : '等對方加入並回答後，就會一起出現。'}</p></>}
        {mine && theirs && both(today)}
      </Slip>
      {past.length > 0 && <Slip title="以前的回答" note={`${past.length} 題`}>{past.slice(0, 60).map((d) => <details key={d} className="fold"><summary>{of(d, me).name}</summary>{both(d)}</details>)}</Slip>}
    </>
  );
}

function Days({ box, days, nth, home, run }) {
  const [date, setDate] = useState('');
  const [yearly, setYearly] = useState(true);
  return (
    <Slip id="days" title="紀念日" note={nth ? `第 ${nth} 天` : ''}>
      {!nth && <p className="hint">還沒設定在一起的日期。<a className="link" href={`${home}/set`}>去設定</a></p>}
      <ul className="lines">{days.map((d) => (
        <li key={d.id}><span className="grow"><b>{d.name}</b><small>{new Intl.DateTimeFormat('zh-TW', { dateStyle: 'medium', timeZone: 'Asia/Taipei' }).format(d.at)}</small></span><b className={d.left ? 'num' : 'fine'}>{d.left ? `還有 ${d.left} 天` : '就是今天'}</b>
          {d.own && <button className="link" aria-label={`刪除 ${d.name}`} onClick={async () => { if (await askDelete(d.name)) run(() => drop(box, 'notes', d.id), '已刪除'); }}>刪除</button>}</li>
      ))}</ul>
      <AddLine label="什麼日子" button="加入" empty="請寫是什麼日子" maxLength={40} placeholder="例如：第一次旅行" onAdd={async (name) => {
        if (Number.isNaN(noonOf(date))) return '請選日期';
        if (!yearly && date < dateInput(Date.now())) return '這個日期過了。要每年提醒的話，請勾「每年都算」';
        const ok = await run(() => put(box, 'notes', { kind: 'day', name, date, yearly }), '加好了');
        if (ok) setDate(clear(date));
        return ok;
      }}><label>日期<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label></AddLine>
      <Check checked={yearly} onChange={setYearly}>每年都算</Check>
    </Slip>
  );
}

function PickDate({ list }) {
  const [result, setResult] = useState('');
  const options = [...list].sort(() => Math.random() - 0.5).slice(0, 8).map((n) => ({ id: n.id, name: n.name }));
  const [fixed] = useState(options); // 轉的時候順序不能變
  if (fixed.length < 2) return null;
  return <Slip title="不知道去哪？"><Wheel options={fixed} onPick={(id) => setResult(fixed.find((o) => o.id === id).name)} />
    {result && <p className="answer" role="status">就去<b>{result}</b><a className="link" href={mapUrl(result)} target="_blank" rel="noreferrer">看地圖</a></p>}</Slip>;
}

function Letters({ box, notes, me, partner, nameOf, run, onAdded }) {
  const list = notes.filter((n) => n.kind === 'letter').reverse();
  return (
    <Slip id="note" title="小紙條" note={list.length ? `${list.length} 張` : ''}>
      <AddLine label={partner ? `寫給${partner.name}` : '寫一句話'} button="留紙條" empty="先寫一句話" maxLength={200} placeholder="例如：今天辛苦了"
        onAdd={async (text) => { let id; const ok = await run(async () => { id = await put(box, 'notes', { kind: 'letter', name: '紙條', text }); }, '留好了'); if (ok) onAdded(id); return ok; }} />
      {!list.length && <Say look="clam">還沒有紙條。留一句話，對方打開就看得到。</Say>}
      <ul className="lines">{list.map((n) => <li key={n.id}><span className="grow">{n.text}<small>{nameOf(n.by)}，{dayText(n.createdAt)}</small></span>
        {n.by === me && <button className="link" aria-label={`刪除 ${n.text}`} onClick={async () => { if (await askDelete(n.text.slice(0, 20))) run(() => drop(box, 'notes', n.id), '已刪除'); }}>刪除</button>}</li>)}</ul>
    </Slip>
  );
}

const IDEAS = ['衣服尺寸', '鞋子尺寸', '戒圍', '喜歡的飲料', '喜歡的顏色', '想要的禮物', '不能吃的'];
function Cards({ box, notes, me, people, run }) {
  const [who, setWho] = useState(people.at(-1).id);
  const [text, setText] = useState('');
  const likes = notes.filter((n) => n.kind === 'like');
  return (
    <>
      <Slip id="card" title="對方小卡">
        {people.length > 1 && <div className="modes" role="group" aria-label="誰的">{people.map((p) => <button key={p.id} aria-pressed={who === p.id} onClick={() => setWho(p.id)}>{p.id === me ? '我的' : `${p.name}的`}</button>)}</div>}
        <AddLine label="是什麼" button="記下來" empty="請寫是什麼，例如鞋子尺寸" maxLength={20} list="ideas" placeholder="例如：鞋子尺寸" onAdd={async (name) => {
          if (!text.trim()) return '請寫內容';
          const old = likes.filter((n) => n.who === who && n.name === name).map((n) => n.id);
          const ok = await run(async () => { await put(box, 'notes', { kind: 'like', name, who, text: text.trim() }); if (old.length) await drop(box, 'notes', old); }, old.length ? '更新了' : '記好了');
          if (ok) setText(clear(text));
          return ok;
        }}><label>內容<input value={text} maxLength={60} placeholder="例如：24.5" onChange={(e) => setText(e.target.value)} /></label></AddLine>
        <datalist id="ideas">{IDEAS.map((x) => <option key={x} value={x} />)}</datalist>
      </Slip>
      {people.filter((p) => p.id === who).map((p) => {
        const list = likes.filter((n) => n.who === p.id);
        return (
          <Slip key={p.id} title={p.name}>
            <ul className="lines">
              {p.birthday && <li><span className="grow"><small>生日</small>{p.birthday.replace('-', ' 月 ').replace(/\b0/g, '')} 日</span></li>}
              {p.diet && <li><span className="grow"><small>忌口</small>{p.diet}</span></li>}
              {list.map((n) => <li key={n.id}><span className="grow"><small>{n.name}</small>{n.text}</span><button className="link" aria-label={`刪除 ${n.name}`} onClick={async () => { if (await askDelete(n.name)) run(() => drop(box, 'notes', n.id), '已刪除'); }}>刪除</button></li>)}
            </ul>
            {!list.length && !p.birthday && !p.diet && <Say look="cabbage">還沒有記錄。生日和忌口填在「我的角色」，會自動出現。</Say>}
          </Slip>
        );
      })}
    </>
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
      ? { title: '要刪掉這個情侶世界嗎？', text: '記帳、紀念日、清單和回答都會刪掉，找不回來。', yes: '全部刪掉', must: '刪掉', danger: true }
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
