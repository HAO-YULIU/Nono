// 大廳最上面：角色住的房間。天色跟著台灣時間，家具跟著等級變多。
import { useEffect, useRef, useState } from 'react';
import { Avatar } from './art.jsx';
import { c, e, f, r, s, star } from './draw.jsx';
import { Egg, HEROES, Hero, linesOf } from './heroes.jsx';
import { Bar, cracksOf, nameOf, nextWord, poolState } from './Pet.jsx';
import { DECOR, EGG_DAYS, levelOf, roomOf } from './pet.js';
import { countdown, meetTime } from './logic.js';
import { Icon } from './scenes.jsx';
import { claimEnergy } from './store.js';
import { themeOf } from './themes.jsx';
import { dayNumber, phaseOf, taiwan } from './time.js';
import { burst, dateText, useAction } from './ui.jsx';

const HELLO = { morning: '早安', day: '午安', dusk: '傍晚好', night: '晚安' };
const SKY = { morning: ['#ffd9b8', '#bfe3f5'], day: ['#8fd0f2', '#d9f1fb'], dusk: ['#8b6fc0', '#ffab7a'], night: ['#1c2550', '#43528f'] };

/** 房間的畫，390×270。have 是已經有的家具。 */
function Scene({ phase, have }) {
  const night = phase === 'night';
  const [top, low] = SKY[phase];
  const has = (id) => have.includes(id);
  return (
    <svg className="room-art" viewBox="0 0 390 270" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <defs><linearGradient id="room-sky" x2="0" y2="1"><stop stopColor={top} /><stop offset="1" stopColor={low} /></linearGradient><radialGradient id="room-glow"><stop stopColor="#ffe9a0" stopOpacity=".75" /><stop offset="1" stopColor="#ffe9a0" stopOpacity="0" /></radialGradient></defs>
      <path d="M-300-120h990v334h-990z" className="wall" /><g className="stripe">{Array.from({ length: 19 }, (_, i) => <path key={i} d={`M${i * 52 - 292}-120h18v334h-18z`} />)}</g>
      <path d="M-300 206h990v64h-990z" className="floor-board" /><path d="M-300 206h990v7h-990z" className="skirt" />
      <g>{r(26, 82, 84, 88, 12, '#fff')}{r(32, 88, 72, 76, 7, 'url(#room-sky)')}
        {night ? <>{f('M84 98a12 12 0 1 0 10 20 15 15 0 0 1-10-20z', '#ffe9a8')}{star(46, 104, 0.8, '#fff')}{star(58, 128, 0.6, '#fff')}{star(44, 142, 0.5, '#fff')}</> : c(phase === 'morning' ? 50 : 84, phase === 'day' ? 106 : 132, 10, phase === 'dusk' ? '#ff7f50' : '#ffd84d')}
        {!night && f('M42 122q1-8 9-6 5-7 12-1 8-1 8 7z', '#fff', { opacity: 0.9 })}{f('M32 156q14-14 30-4 14-14 42 0v5q0 7-7 7H39q-7 0-7-7z', night ? '#2c4a55' : '#7cc48a')}
        {s('M68 88v76M32 126h72', '#fff', 4)}{r(20, 167, 96, 8, 4, '#fff')}</g>
      {has('lights') && <g>{s('M-260 72q65 28 130 2t130-2 130 2 130 0 130-2 130 2 130 0', night ? '#d8dcf5' : '#a98a6a', 1.800)}{[[22, 80], [64, 87], [106, 81], [150, 69], [196, 68], [240, 71], [286, 83], [330, 86], [370, 77]].map(([x, y], i) => <g key={x}>{night && c(x, y + 5, 11, '#ffe9a0', { opacity: 0.25 })}{c(x, y + 5, 4.500, ['#ff7f6b', '#ffd04a', '#6cc58f', '#7aa7f5'][i % 4])}</g>)}</g>}
      {has('picture') && <g>{r(292, 92, 56, 44, 4, '#b87a48')}{r(297, 97, 46, 34, 2, '#ffe9c9')}{f('M297 131l14-18 10 11 7-7 15 14z', '#ff8f6b')}{c(332, 106, 4.500, '#ffc53d')}</g>}
      {has('shelf') && <g>{r(280, 158, 84, 7, 3, '#b87a48')}{r(286, 140, 7, 18, 1.500, '#ff7f6b')}{r(294, 136, 8, 22, 1.500, '#5b8def')}{r(303, 142, 6, 16, 1.500, '#ffc53d')}{r(311, 138, 7, 20, 1.500, '#4cba83', { transform: 'rotate(9 314 158)' })}</g>}
      {has('fish') && <g>{c(338, 146, 12.500, '#bfe8f7')}{f('M326 146h25q0 12.500-12.500 12.500T326 146z', '#7fcbe8')}{f('M333 149q4-4 8 0l4-3v6l-4-3q-4 4-8 0z', '#ff7f50')}{r(330, 132, 16, 3.500, 1.700, '#fff')}</g>}
      {has('disco') && <g>{s('M282-120v144', '#8a93b0', 2)}{c(282, 40, 17, '#c9cfe8')}{s('M267 34h30M265 41h34M268 49h28M282 23v34M274 25q-5 15 0 30M290 25q5 15 0 30', '#fff', 1.300)}{star(262, 26, 1.300, '#fff')}{star(303, 52, 1.100, '#fff')}{<g className="disco"><circle cx="130" cy="110" r="5" fill="#ff8fae" /><circle cx="256" cy="126" r="5" fill="#7fd3e8" /><circle cx="180" cy="86" r="4" fill="#ffd04a" /></g>}</g>}
      {has('rug') && <g>{e(195, 238, 112, 22, '#ff8f7a')}{e(195, 237, 94, 17, '#ffc3a8')}{e(195, 236, 70, 12, '#ff8f7a')}</g>}
      {has('plant') && <g>{f('M56 214q-20-12-19-38 17 6 21 30-2-26 12-42 13 18-2 44 8-20 24-22 0 22-21 30z', '#4fa86a')}{f('M44 206h36l-5 36H49z', '#e8804f')}{r(41, 203, 42, 9, 4, '#f59a68')}</g>}
      {has('lamp') && <g>{night && <circle cx="340" cy="186" r="64" fill="url(#room-glow)" />}{s('M340 186v56', '#8a6a52', 4.500)}{e(340, 243, 17, 4.500, '#8a6a52')}{f('M326 172h28l9 24h-46z', night ? '#ffe28a' : '#ffd38a')}</g>}
      {has('trophy') && <g>{f('M112 214h26v5q0 14-13 14t-13-14z', '#ffc53d')}{s('M112 217q-8 0-6 7t9 5M138 217q8 0 6 7t-9 5', '#e8a31c', 2.600)}{r(121, 232, 8, 8, 1, '#e8a31c')}{r(113, 239, 24, 7, 2, '#8a5638')}</g>}
    </svg>
  );
}

/** 牠現在想說的話：看得出牠有在注意你今天的事。 */
function wordFor({ p, ready, next, now, spends, habitsLeft }) {
  const { hour } = taiwan(now);
  if (!p) return '裡面有誰？選一顆來養';
  if (!p.stage) return p.ready ? '（蛋晃得好厲害！）' : '（咚咚）';
  if (p.ready) return '我覺得怪怪的……要變了！';
  if (ready > 0) return '你剛剛做的事，我都看到了';
  if (next && meetTime(next.meet) - now < 86400000) return `「${next.meet.name}」${countdown(meetTime(next.meet), now) || '開始了'}！`;
  if (hour >= 23 || hour < 5) return '很晚了，我先睡，你也早點睡';
  if (hour >= 12 && !spends.some((x) => dayNumber(x.createdAt) === dayNumber(now))) return '今天花了什麼？跟我說';
  if (habitsLeft > 0) return `今天還有 ${habitsLeft} 個打卡，一起`;
  return linesOf(p.hero)[dayNumber(now) % 3];
}

export function Room({ uid, profile, notes, tasks, now, next, spends, habitsLeft }) {
  const run = useAction();
  const phase = phaseOf(now);
  const [react, setReact] = useState(null);
  const count = useRef(0);
  const pet = useRef();
  useEffect(() => { if (!react) return undefined; const t = setTimeout(() => setReact(null), 2600); return () => clearTimeout(t); }, [react]);
  const st = notes && poolState(notes, 'solo');
  const p = st?.buddy;
  const room = roomOf(st?.pets || []);
  const mine = p ? tasks.filter((t) => t.done && !t.taken) : [];
  const ready = mine.reduce((sum, t) => sum + t.amount, 0);
  const asleep = p?.stage > 0 && !react && (taiwan(now).hour >= 23 || taiwan(now).hour < 5);
  const take = (list) => run.once(async () => {
    for (const t of list) await claimEnergy(uid, t, p.hero);
    burst(pet.current);
  }, (() => {
    const sum = list.reduce((n, t) => n + t.amount, 0);
    const up = levelOf(p.xp + sum) - p.level;
    const got = p.stage && DECOR.find(([, at]) => at > room.level && at <= room.level + up);
    return `能量 +${sum}${p.stage && up > 0 ? `，升到 Lv.${p.level + up}！` : ''}${got ? `房間多了${got[2]}` : ''}`;
  })());
  const poke = () => {
    count.current += 1;
    setReact({ n: count.current, say: p.stage ? linesOf(p.hero)[count.current % 3] : '（咚咚咚）' });
    const pat = mine.find((t) => t.id === 'pat');
    if (pat) take([pat]); else burst(pet.current, 5);
  };
  const say = react?.say || wordFor({ p, ready, next, now, spends, habitsLeft });
  const body = p && (p.stage ? <Hero id={p.hero} stage={p.stage} mood={react ? 'ha' : asleep ? 'sleep' : undefined} /> : <Egg id={p.hero} cracks={cracksOf(p)} />);
  const fed = st ? st.days % EGG_DAYS : 0;

  return (
    <header className="shop den" data-theme={themeOf(profile.theme).id} data-phase={phase}>
      <Scene phase={phase} have={room.have} />
      <div className="den-top">
        <a className="me" href="#/me" aria-label={`${profile.name}，我的`}><Avatar person={profile} size={44} label={false} /></a>
        <div className="grow"><h1>{HELLO[phase]}，{profile.name}</h1><p>{dateText(now)}</p></div>
        <a className="round-btn" href="#/help" aria-label="怎麼用"><Icon name="help" /></a>
      </div>
      <div className="den-pet" ref={pet}>
        {st && <p className="den-say" key={say}>{say}</p>}
        {st && (p
          ? <button type="button" aria-label={`跟${nameOf(p)}玩`} onClick={poke} data-round={p.stage === 3}><svg key={react?.n || 0} viewBox="0 0 64 64" className={react ? 'jump' : p.ready ? 'wobble' : 'breathe'} aria-hidden="true">{body}</svg></button>
          : <a href="#/me/pet" aria-label="去選蛋" className="den-eggs">{[2, 0, 4].map((i) => <svg key={i} viewBox="0 0 64 64" className="wobble" aria-hidden="true"><Egg id={HEROES[i]} /></svg>)}</a>)}
      </div>
      {st && (
        <div className="den-info">
          {p ? (
            <a className="pet-card" href="#/me/pet"><span className="grow"><b>{nameOf(p)}{p.stage > 0 && <i>Lv.{p.level}</i>}</b><Bar p={p} /><small>{nextWord(p)}</small></span></a>
          ) : <a className="pet-card" href="#/me/pet"><span className="grow"><b>你有一顆蛋</b><small>選一顆來養，孵出你的角色</small></span><em>去選</em></a>}
          {p && (p.ready ? <a className="btn primary glow" href="#/me/pet">{p.stage ? '進化' : '孵化'}</a>
            : ready > 0 ? <button className="btn primary" disabled={run.busy} onClick={() => take(mine)}>領 +{ready}</button>
              : <a className="btn" href="#/me/pet">{st.eggs > 0 ? '有新的蛋' : '陪牠玩'}</a>)}
          {p && <div className="den-goals">
            {st.left.length > 0 && <p><span className="trail" aria-hidden="true">{Array.from({ length: EGG_DAYS }, (_, i) => <i key={i} data-on={i < fed} />)}</span>再 {st.nextEggIn} 天有新蛋</p>}
            {room.next && <p>升 {room.next.left} 級多{room.next.name}</p>}
          </div>}
        </div>
      )}
    </header>
  );
}
