// 聊天室：每個世界一間。貼圖用發言者自己的 Q 版人物，還能擲骰子、猜拳、抽人和戳一下。
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { askDelete } from './ask.jsx';
import { Avatar } from './art.jsx';
import { WORLD_OPEN } from './features.js';
import { MOODS, Person } from './people.jsx';
import { notify } from './push.js';
import { Icon } from './scenes.jsx';
import { like, say, throwHand, unsay, useChat } from './store.js';
import { dayNumber } from './time.js';
import { Loading, dayText, useAction, useNow } from './ui.jsx';
import { WorldPic } from './World.jsx';

const FACES = { heart: ['❤️', '愛心'], laugh: ['😂', '笑'], good: ['👍', '讚'], wow: ['😮', '驚訝'], sad: ['😢', '難過'] };
const HANDS = { scissors: ['✌️', '剪刀'], rock: ['✊', '石頭'], paper: ['🖐️', '布'] };
const BEATS = { rock: 'scissors', scissors: 'paper', paper: 'rock' };
const PIPS = { 1: [[12, 12]], 2: [[7, 7], [17, 17]], 3: [[6, 6], [12, 12], [18, 18]], 4: [[7, 7], [17, 7], [7, 17], [17, 17]], 5: [[7, 7], [17, 7], [12, 12], [7, 17], [17, 17]], 6: [[7, 6], [17, 6], [7, 12], [17, 12], [7, 18], [17, 18]] };
const HELLOS = ['大家好！', '什麼時候聚？', '今天吃什麼？'];
const PAGE = 60;
const timeText = (ms) => new Intl.DateTimeFormat('zh-TW', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Taipei' }).format(ms);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const pickOne = (list) => list[crypto.getRandomValues(new Uint32Array(1))[0] % list.length];

/* 看到哪一則記在這支手機裡 */
const seenKey = (path) => `kaizhuo-chat-${path}`;
const readSeen = (path) => { try { return Number(localStorage.getItem(seenKey(path))) || 0; } catch { return 0; } };
const markSeen = (path, at) => { try { if (at > readSeen(path)) localStorage.setItem(seenKey(path), at); } catch { /* 無法儲存就算了 */ } };

const nameIn = (people, uid) => (id) => (id === uid ? '你' : people.find((p) => p.id === id)?.name || '朋友');
function brief(m, nameOf) {
  if (m.kind === 'sticker') return `貼圖「${MOODS[m.text]?.name || '貼圖'}」`;
  if (m.kind === 'dice') return `擲出 ${m.text} 點`;
  if (m.kind === 'draw') return `抽中了${nameOf(m.text)}`;
  if (m.kind === 'rps') return '來猜拳！';
  if (m.kind === 'poke') return `戳了${nameOf(m.text)}一下`;
  return m.text;
}
/** 最新一則和未讀數。加入之前的訊息不算未讀。 */
function useUnread(path, people, uid) {
  const list = useChat(path, 20);
  const from = Math.max(readSeen(path), people.find((p) => p.id === uid)?.joinedAt || 0);
  const last = list?.at(-1);
  const count = (list || []).filter((m) => m.by !== uid && m.createdAt > from).length;
  return { last, count, text: last ? `${nameIn(people, uid)(last.by)}：${brief(last, nameIn(people, uid))}` : '' };
}
const Badge = ({ count }) => count > 0 && <em className="unread" aria-label={`${count} 則未讀`}>{count > 19 ? '19+' : count}</em>;

/** 大廳「我的桌子」那一列的未讀數。 */
export function RowUnread(props) { return WORLD_OPEN ? <RowCount {...props} /> : null; }
const RowCount = ({ path, people, uid }) => <Badge count={useUnread(path, people, uid).count} />;

/** 世界大廳裡的入口，直接看得到最新一則。 */
export function ChatDoor(props) { return WORLD_OPEN ? <Door {...props} /> : null; }
function Door({ path, href, people, uid }) {
  const { last, count, text } = useUnread(path, people, uid);
  return (
    <a className="chat-door" href={href}>
      <span className="disc" data-tone="green"><Icon name="chat" /></span>
      <span className="grow"><b>聊天室</b><small>{last ? text : '說聲嗨，或丟個貼圖'}</small></span>
      <Badge count={count} /><i aria-hidden="true">›</i>
    </a>
  );
}

const Sticker = ({ look, mood }) => <svg className="sticker" viewBox="-7 -9 80 75" role="img" aria-label={`貼圖：${MOODS[mood]?.name || ''}`}><Person look={look} mood={mood} /></svg>;

/** 剛送出的會先滾幾下，再停在結果；以前的直接顯示結果。 */
function useRoll(fresh, faces, result) {
  const [shown, setShown] = useState(fresh ? faces[0] : result);
  const [rolling, setRolling] = useState(fresh);
  useEffect(() => {
    if (!fresh) return undefined;
    let n = 0;
    const t = setInterval(() => {
      n += 1;
      if (n > 9) { clearInterval(t); setShown(result); setRolling(false); } else setShown(faces[n % faces.length]);
    }, 100);
    return () => clearInterval(t);
  }, []);
  return [shown, rolling];
}
function Dice({ value, fresh }) {
  const [n, rolling] = useRoll(fresh, [3, 6, 1, 5, 2, 4], Number(value));
  return <span className="dice" data-rolling={rolling}><svg viewBox="0 0 24 24" role="img" aria-label={rolling ? '骰子滾動中' : `${n} 點`}><rect x="1" y="1" width="22" height="22" rx="6" fill="#fff" />{(PIPS[n] || []).map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={n === 1 ? 3.4 : 2.1} fill={n === 1 || n === 4 ? '#e23b2e' : '#23263a'} />)}</svg><b>{rolling ? '…' : `${n} 點`}</b></span>;
}
function Drawn({ id, people, fresh }) {
  const [shown, rolling] = useRoll(fresh, people.filter((p) => !p.gone), people.find((p) => p.id === id));
  return <span className="drawn" data-rolling={rolling}>{shown && <Avatar person={shown} size={64} label={false} />}<b>{rolling ? '抽籤中…' : `就是${shown?.name || '朋友'}！`}</b></span>;
}

/** 自己出了拳，才看得到別人出什麼。 */
function Rps({ m, uid, people, onThrow, busy }) {
  const mine = m.picks[uid];
  const hands = Object.values(m.picks);
  const kinds = [...new Set(hands)];
  const top = kinds.length === 2 ? kinds.find((k) => kinds.includes(BEATS[k])) : '';
  const winners = people.filter((p) => top && m.picks[p.id] === top);
  return (
    <div className="rps">
      <b>猜拳</b>
      {!mine ? (
        <>
          <div className="hands">{Object.entries(HANDS).map(([id, [icon, name]]) => <button key={id} type="button" disabled={busy} onClick={() => onThrow(id)}><i aria-hidden="true">{icon}</i>{name}</button>)}</div>
          <small>{hands.length ? `${hands.length} 個人出了，換你` : '選一個出，出了不能改'}</small>
        </>
      ) : (
        <>
          <ul>{people.filter((p) => m.picks[p.id]).map((p) => <li key={p.id} data-win={m.picks[p.id] === top}><i aria-hidden="true">{HANDS[m.picks[p.id]][0]}</i><span>{p.name}<span className="sr">出{HANDS[m.picks[p.id]][1]}</span></span></li>)}</ul>
          <small>{hands.length < 2 ? '等別人出拳' : winners.length ? `${winners.map((p) => p.name).join('、')}贏了` : '平手'}</small>
        </>
      )}
    </div>
  );
}

const LINK = /(https?:\/\/[^\s，。！？、）」]+)/;
const Words = ({ text }) => text.split(LINK).map((part, i) => (i % 2 ? <a key={i} href={part} target="_blank" rel="noreferrer">{part}</a> : part));

export function Chat({ path, room, title, world, love, people, uid, canClean, back }) {
  const run = useAction();
  const react = useAction();
  const now = useNow();
  const [max, setMax] = useState(PAGE);
  const list = useChat(path, max);
  const [text, setText] = useState('');
  const [panel, setPanel] = useState('');
  const [open, setOpen] = useState('');
  const [below, setBelow] = useState(false);
  const [start] = useState(Date.now);
  const box = useRef();
  const stick = useRef(true);
  const oldHeight = useRef(0);
  const here = people.filter((p) => !p.gone);
  const others = here.filter((p) => p.id !== uid && !p.guest);
  const nameOf = nameIn(people, uid);
  const last = list?.at(-1);

  // 本來就在最下面，或是自己剛送出，才自動捲到最新；往上看舊訊息時不打擾。
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !last) return;
    if (oldHeight.current) { el.scrollTop += el.scrollHeight - oldHeight.current; oldHeight.current = 0; return; }
    if (stick.current || last.by === uid) { el.scrollTop = el.scrollHeight; stick.current = true; setBelow(false); } else setBelow(true);
  }, [last?.id, list?.length, panel]);
  useEffect(() => { if (last && document.visibilityState === 'visible') markSeen(path, last.createdAt); }, [last?.id]);
  const onScroll = () => {
    const el = box.current;
    stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    if (stick.current) setBelow(false);
  };
  const toEnd = () => { box.current.scrollTop = box.current.scrollHeight; };
  const send = (kind, value) => run.once(async () => {
    const id = await say(path, uid, kind, value);
    notify(room, kind === 'poke' ? 'poke' : 'chat', id);
  });
  const submit = async (e) => {
    e.preventDefault();
    const words = text.trim();
    if (!words || run.busy) return;
    if (await send('text', words)) setText((now) => (now.trim() === words ? '' : now));
  };
  const play = (kind, value) => { setPanel(''); send(kind, value); };
  const toggle = (name) => setPanel(panel === name ? '' : name);

  return (
    <main className="chat">
      <header className="chat-head">
        <a href={back} aria-label="返回" className="chat-back" />
        <WorldPic world={world} love={love} size={40} />
        <div className="grow"><h1>{title}</h1><small>{here.length} 人的聊天室</small></div>
      </header>
      <div className="chat-list" ref={box} onScroll={onScroll} role="log" aria-label="訊息">
        {list === undefined && <Loading />}
        {list === null && <p className="error">讀不到聊天室，請重新整理再試。</p>}
        {list?.length === 0 && (
          <div className="chat-empty">
            <div className="row">{here.slice(0, 3).map((p) => <Sticker key={p.id} look={p.look} mood="ha" />)}</div>
            <p>還沒有人說話，先打個招呼吧</p>
            <div className="chips">{HELLOS.map((h) => <button key={h} type="button" disabled={run.busy} onClick={() => send('text', h)}>{h}</button>)}</div>
          </div>
        )}
        {list?.length >= max && <button type="button" className="link center" onClick={() => { oldHeight.current = box.current.scrollHeight; setMax(max + PAGE); }}>看更早的訊息</button>}
        {(list || []).map((m, i) => {
          const prev = list[i - 1];
          const next = list[i + 1];
          const mine = m.by === uid;
          const who = people.find((p) => p.id === m.by);
          const newDay = !prev || dayNumber(prev.createdAt) !== dayNumber(m.createdAt);
          const first = newDay || prev.by !== m.by || prev.kind === 'poke' || m.createdAt - prev.createdAt > 5 * 60000;
          const end = !next || next.by !== m.by || next.kind === 'poke' || next.createdAt - m.createdAt > 60000; // 一段話只在最後標時間
          const fresh = m.createdAt > start && now - m.createdAt < 20000 && !calm();
          const day = newDay && <p className="chat-day">{dayText(m.createdAt)}</p>;
          if (m.kind === 'poke') {
            return <div key={m.id} className="chat-turn">{day}<p className="chat-poke" data-fresh={fresh} data-me={m.text === uid}><span aria-hidden="true">👉</span>{nameOf(m.by)}戳了{nameOf(m.text)}一下
              {m.text === uid && others.some((p) => p.id === m.by) && <button type="button" className="link" disabled={run.busy} onClick={() => send('poke', m.by)}>戳回去</button>}</p></div>;
          }
          const likes = Object.entries(Object.values(m.likes).reduce((all, f) => ({ ...all, [f]: (all[f] || 0) + 1 }), {}));
          return (
            <div key={m.id} className="chat-turn">
              {day}
              <article className="msg" data-mine={mine} data-first={first} data-fresh={fresh}>
                {!mine && <span className="msg-face">{first && who && <Avatar person={who} size={38} label={false} />}</span>}
                <div className="msg-body">
                  {first && !mine && <small className="msg-name">{who?.name || '朋友'}</small>}
                  <div className="msg-line">
                    {m.kind === 'text' && <p className="bubble"><Words text={m.text} /></p>}
                    {m.kind === 'sticker' && <Sticker look={who?.look} mood={m.text} />}
                    {m.kind === 'dice' && <div className="bubble play"><Dice value={m.text} fresh={fresh} /></div>}
                    {m.kind === 'draw' && <div className="bubble play"><Drawn id={m.text} people={people} fresh={fresh} /></div>}
                    {m.kind === 'rps' && <div className="bubble play"><Rps m={m} uid={uid} people={people} busy={react.busy} onThrow={(hand) => react.once(() => throwHand(path, m.id, uid, hand))} /></div>}
                    <span className="msg-side"><button type="button" aria-label={`回應${nameOf(m.by)}的訊息`} aria-expanded={open === m.id} onClick={() => setOpen(open === m.id ? '' : m.id)}><Icon name="smile" /></button>{end && <time>{timeText(m.createdAt)}</time>}</span>
                  </div>
                  {likes.length > 0 && <ul className="likes" aria-label="大家的回應">{likes.map(([f, n]) => <li key={f} data-mine={m.likes[uid] === f}><span role="img" aria-label={FACES[f]?.[1]}>{FACES[f]?.[0]}</span>{n > 1 && n}</li>)}</ul>}
                  {open === m.id && (
                    <div className="react">
                      {Object.entries(FACES).map(([f, [icon, name]]) => <button key={f} type="button" aria-label={name} aria-pressed={m.likes[uid] === f} disabled={react.busy} onClick={() => { setOpen(''); react.once(() => like(path, m.id, uid, m.likes[uid] === f ? '' : f)); }}>{icon}</button>)}
                      {(mine || canClean) && <button type="button" className="link" onClick={async () => { setOpen(''); if (await askDelete(brief(m, nameOf).slice(0, 20))) react(() => unsay(path, m.id), mine ? '收回了' : '已刪除'); }}>{mine ? '收回' : '刪除'}</button>}
                    </div>
                  )}
                </div>
              </article>
            </div>
          );
        })}
      </div>
      <div className="chat-foot">
        {below && <button type="button" className="chat-new" onClick={toEnd}>有新訊息</button>}
        <form onSubmit={submit}>
          <button type="button" className="tool" aria-label="貼圖" aria-pressed={panel === 'sticker'} onClick={() => toggle('sticker')}><Icon name="smile" /></button>
          <button type="button" className="tool" aria-label="玩一下" aria-pressed={panel === 'play'} onClick={() => toggle('play')}><Icon name="dice" /></button>
          <input value={text} maxLength={300} aria-label="輸入訊息" placeholder="說點什麼" enterKeyHint="send" autoComplete="off" onFocus={() => setPanel('')} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) e.preventDefault(); }} />
          <button className="btn primary" disabled={!text.trim() || run.busy}>送出</button>
        </form>
        {panel === 'sticker' && <div className="stickers">{Object.entries(MOODS).map(([id, { name }]) => <button key={id} type="button" disabled={run.busy} onClick={() => play('sticker', id)}><svg viewBox="-7 -9 80 75" aria-hidden="true"><Person look={people.find((p) => p.id === uid)?.look} mood={id} /></svg>{name}</button>)}</div>}
        {panel === 'play' && (
          <div className="plays">
            <div>
              <button type="button" disabled={run.busy} onClick={() => play('dice', String(pickOne([1, 2, 3, 4, 5, 6])))}><span className="disc" data-tone="red"><Icon name="dice" /></span>擲骰子</button>
              <button type="button" disabled={run.busy} onClick={() => play('rps', '猜拳')}><span className="disc" data-tone="orange"><Icon name="hand" /></span>猜拳</button>
              <button type="button" disabled={run.busy} onClick={() => play('draw', pickOne(here).id)}><span className="disc" data-tone="purple"><Icon name="draw" /></span>抽一個人</button>
            </div>
            {others.length > 0 && <><b>戳一下</b><ul>{others.map((p) => <li key={p.id}><button type="button" disabled={run.busy} onClick={() => play('poke', p.id)}><Avatar person={p} size={44} label={false} />{p.name}</button></li>)}</ul></>}
          </div>
        )}
      </div>
    </main>
  );
}
