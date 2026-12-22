import { useState } from 'react';
import { Avatar } from './art.jsx';
import { DECKS, drawCard } from './decks.js';
import { gameRanking } from './logic.js';
import { Say } from './scenes.jsx';
import { Slip, Stars, money, useNow } from './ui.jsx';

export function Icebreaker({ meet, people, uid, act, run }) {
  const card = meet.card;
  const draw = (kind) => run(() => act.drawCard({ kind, text: drawCard(kind, card?.text), by: uid }));
  return (
    <Slip title="破冰題庫" note="全桌看到同一張">
      {card
        ? <div className="play-card" key={card.text}><span>{card.kind}</span><b>{card.text}</b><small>{people.find((p) => p.id === card.by)?.name}抽的</small></div>
        : <Say look="chili">冷場了嗎？抽一張，大家的手機會同時翻開。</Say>}
      <div className="three">{Object.keys(DECKS).map((kind) => <button key={kind} className="btn" onClick={() => draw(kind)}>{kind}</button>)}</div>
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
    if (await run(() => act.addGame(name.trim() || `第 ${games.length + 1} 局`, result), '記好了')) { setName(''); setScores({}); }
  };
  return (
    <Slip title="桌遊計分板" note={games.length ? `${games.length} 局` : ''} tone="yellow">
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
              <input aria-label={`${p.name}的分數`} value={scores[p.id] || ''} onChange={(e) => { setScores({ ...scores, [p.id]: e.target.value.trim() }); setError(''); }} /></label>
          ))}
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn">記下這一局</button>
      </form>
      {games.length > 0 && (
        <details><summary>每局紀錄</summary>
          <ul className="lines">{games.map((g) => (
            <li key={g.id}><span className="grow">{g.name}<small>{Object.entries(g.scores).map(([id, n]) => `${person(id).name} ${n}`).join('、')}</small></span>
              <button className="link" aria-label={`刪除 ${g.name}`} onClick={() => run(() => act.removeGame(g.id))}>刪除</button></li>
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
