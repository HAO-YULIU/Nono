import { Icon } from './scenes.jsx';

/** 功能選單：每一格寫清楚這個功能在做什麼。badge(f) 可回傳右上角的提示。 */
export const Menu = ({ groups, link, onPick, badge = () => '' }) => (
  <section className="menu" aria-label="功能選單">
    {groups.map((g) => g.items.length > 0 && (
      <div key={g.id}>
        <h2>{g.name}</h2>
        <ul className="plaques">
          {g.items.map((f) => (
            <li key={f.id}><a href={link(f)} onClick={() => onPick?.(f)}>
              <span className="disc"><Icon name={f.id} /></span>
              <span className="grow"><strong>{f.name}</strong><small>{f.about}</small></span>
              {!!badge(f) && <em>{badge(f)}</em>}
            </a></li>
          ))}
        </ul>
      </div>
    ))}
  </section>
);
