import { useState } from 'react';
import { Disc } from './scenes.jsx';

/** 功能選單：每一格寫清楚這個功能在做什麼；tiles 是只放圖示和名稱的小格子。給 start 時一次只看一類，badge(f) 可回傳右上角的提示。 */
export function Menu({ groups, link, onPick, start, tiles, badge = () => '' }) {
  const filled = groups.filter((g) => g.items.length > 0);
  const [picked, setPicked] = useState('');
  const now = filled.find((g) => g.id === (picked || start)) || filled[0];
  return (
    <section className="menu" aria-label="功能選單">
      {start && (
        <>
          <h2>想做什麼？</h2>
          <div className="stages" role="group" aria-label="功能分類">
            {filled.map((g) => <button key={g.id} aria-pressed={g === now} onClick={() => setPicked(g.id)}>{g.name}</button>)}
          </div>
        </>
      )}
      {(start ? [now] : filled).map((g) => (
        <div key={g.id}>
          {!start && <h2>{g.name}</h2>}
          <ul className={tiles ? 'plaques tiles' : 'plaques'}>
            {g.items.map((f) => (
              <li key={f.id}><a href={link(f)} onClick={() => onPick?.(f)}>
                <Disc name={f.id} />
                <span className="grow"><strong>{f.name}</strong>{!tiles && <small>{f.about}</small>}</span>
                {!!badge(f) && <em>{badge(f)}</em>}
              </a></li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
