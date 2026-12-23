import { useState } from 'react';
import { askDelete, tell } from './ask.jsx';
import { Avatar } from './art.jsx';
import { DECKS, drawCard } from './decks.js';
import { gameRanking, splitTeams } from './logic.js';
import { Say } from './scenes.jsx';
import { Check, Slip, Stars, money, tidy, useNow } from './ui.jsx';

export function Icebreaker({ meet, people, uid, act, run }) {
  const card = meet.card?.kind in DECKS ? meet.card : null;
  const draw = (kind) => run(() => act.drawCard({ kind, text: drawCard(kind, card?.text), by: uid }));
  return (
    <Slip id="ice" title="破冰題庫" note="全桌看到同一張">
      {card
        ? <div className="play-card" key={card.text}><span>{card.kind}</span><b>{card.text}</b><small>{people.find((p) => p.id === card.by)?.name}抽的</small></div>
        : <Say look="chili">冷場了嗎？抽一張，大家的手機會同時翻開。</Say>}
      <div className="three">{Object.keys(DECKS).map((kind) => <button key={kind} className="btn" onClick={() => draw(kind)}>{kind}</button>)}</div>
    </Slip>
  );
}

const DRAW = '抽籤';
/** 抽一個人或隨機分組，結果全桌同步。 */
export function Draw({ meet, people, uid, act, run }) {
  const all = people.filter((p) => !p.gone && !meet.absent[p.id]);
  const [out, setOut] = useState({});
  const [mode, setMode] = useState('one');
  const [task, setTask] = useState('');
  const [count, setCount] = useState(2);
  const names = all.filter((p) => !out[p.id]).map((p) => p.name);
  const card = meet.card?.kind === DRAW ? meet.card : null;
  const most = Math.max(2, Math.min(6, Math.floor(names.length / 2) || 2));
  const teams = Math.min(count, most);
  const draw = () => {
    if (names.length < 2) return tell('至少要兩個人才能抽', '打開「誰參加」，多勾一個人。');
    const text = mode === 'one'
      ? `${names[Math.floor(Math.random() * names.length)]}${task.trim() ? `：${task.trim()}` : ''}`
      : splitTeams(names, teams).map((t, i) => `第 ${i + 1} 組：${t.join('、')}`).join('\n');
    run(() => act.drawCard({ kind: DRAW, text, by: uid, at: Date.now() }));
  };
  return (
    <Slip id="draw" title="抽籤分組" note="全桌看到同一個結果">
      {card && <div className="play-card" key={card.at}><span>抽到了</span><b>{card.text}</b><small>{people.find((p) => p.id === card.by)?.name}抽的</small></div>}
      <div className="modes"><button aria-pressed={mode === 'one'} onClick={() => setMode('one')}>抽一個人</button><button aria-pressed={mode === 'teams'} onClick={() => setMode('teams')}>分組</button></div>
      {mode === 'one'
        ? <label>抽誰來做什麼（可留空）<input value={task} maxLength={30} placeholder="例如：去拿飲料" onChange={(e) => setTask(e.target.value)} /></label>
        : <label>分成幾組<select value={teams} onChange={(e) => setCount(+e.target.value)}>{Array.from({ length: most - 1 }, (_, i) => <option key={i} value={i + 2}>{i + 2} 組</option>)}</select></label>}
      <details className="fold"><summary>誰參加：{names.length} 人</summary>
        <div className="eaters">{all.map((p) => <Check key={p.id} checked={!out[p.id]} onChange={(on) => setOut({ ...out, [p.id]: !on })}>{p.name}</Check>)}</div></details>
      <button className="btn primary" onClick={draw}>{mode === 'one' ? '抽！' : '開始分組'}</button>
    </Slip>
  );
}

export function Games({ meet, people, act, run }) {
  const players = people.filter((p) => !p.gone && !meet.absent[p.id]);
  const [name, setName] = useState('');
  const [scores, setScores] = useState({});
  const [error, setError] = useState('');
  const games = Object.entries(meet.games).map(([id, g]) => ({ id, ...g })).sort((a, b) => a.createdAt - b.createdAt);
  const person = (id) => people.find((p) => p.id === id);
  const submit = async (e) => {
    e.preventDefault();
    const filled = players.filter((p) => scores[p.id]);
    if (!filled.length) return setError('至少填一個人的分數，沒玩的人留空');
    if (filled.some((p) => !/^-?\d{1,6}$/.test(scores[p.id]))) return setError('分數請填整數');
    setError('');
    const result = Object.fromEntries(filled.map((p) => [p.id, Number(scores[p.id])]));
    if (await run.once(() => act.addGame(name.trim() || `第 ${games.length + 1} 局`, result), '記好了')) { setName(''); setScores({}); }
  };
  return (
    <Slip id="games" title="桌遊計分板" note={games.length ? `${games.length} 局` : ''} tone="yellow">
      {games.length > 0 && (
        <ol className="lines">
          {gameRanking(meet.games).map((r) => (
            <li key={r.id}><span className="rank" data-n={r.rank}>{r.rank}</span><Avatar person={person(r.id)} size={38} label={false} /><span className="grow">{person(r.id).name}</span><b className="num">{money(r.score)} 分</b></li>
          ))}
        </ol>
      )}
      <form className="stack" onSubmit={submit} noValidate>
        <label>這一局玩什麼（可留空）<input value={name} maxLength={30} placeholder={`第 ${games.length + 1} 局`} onChange={(e) => setName(e.target.value)} /></label>
        <div className="scores">
          {players.map((p) => (
            <label key={p.id}><Avatar person={p} size={34} label={false} />{p.name}
              <input aria-label={`${p.name}的分數`} value={scores[p.id] || ''} onChange={(e) => { setScores({ ...scores, [p.id]: tidy(e.target.value) }); setError(''); }} /></label>
          ))}
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn" disabled={run.busy}>記下這一局</button>
      </form>
      {games.length > 0 && (
        <details className="fold"><summary>每局紀錄</summary>
          <ul className="lines">{games.map((g) => (
            <li key={g.id}><span className="grow">{g.name}<small>{Object.entries(g.scores).map(([id, n]) => `${person(id).name} ${n}`).join('、')}</small></span>
              <button className="link" aria-label={`刪除 ${g.name}`} onClick={async () => { if (await askDelete(g.name, '這一局的分數會從排名扣掉。')) run(() => act.removeGame(g.id)); }}>刪除</button></li>
          ))}</ul>
        </details>
      )}
    </Slip>
  );
}

export function Rating({ meet, people, uid, act, run }) {
  const now = useNow();
  const mine = meet.ratings[uid];
  const [stars, setStars] = useState(mine?.stars || 0);
  const [text, setText] = useState(mine?.text || '');
  const [error, setError] = useState('');
  const start = meet.slots[meet.slotId];
  const list = Object.entries(meet.ratings);
  if (!start || start > now) return <Slip title="聚會評分"><p className="muted">聚會開始後就能評分，會整理到「美食」清單。</p></Slip>;
  const submit = (e) => {
    e.preventDefault();
    if (!stars) return setError('請先選幾顆星');
    setError('');
    run(() => act.rate(stars, text.trim()), '謝謝評分');
  };
  return (
    <Slip title="聚會評分" note={list.length ? `${list.length} 人評分` : ''}>
      <form className="stack" onSubmit={submit} noValidate>
        <div className="star-pick" role="radiogroup" aria-label="幾顆星">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} data-on={n <= stars}><input type="radio" name="stars" aria-label={`${n} 顆星`} checked={stars === n} onChange={() => { setStars(n); setError(''); }} />★</label>
          ))}
        </div>
        <label>留言（可留空）<input value={text} maxLength={100} placeholder="例如：三杯雞必點" onChange={(e) => setText(e.target.value)} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn">{mine ? '更新評分' : '送出評分'}</button>
      </form>
      <ul className="lines">
        {list.map(([id, r]) => { const p = people.find((x) => x.id === id); return p && <li key={id}><Avatar person={p} size={34} label={false} /><span className="grow">{p.name}{r.text && <small>{r.text}</small>}</span><Stars value={r.stars} /></li>; })}
      </ul>
    </Slip>
  );
}
