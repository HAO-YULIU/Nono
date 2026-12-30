// 養角色：拿蛋、領能量、孵化、進化、圖鑑，以及每個地方要用哪個角色。
import { useEffect, useRef, useState } from 'react';
import { ask, copyText } from './ask.jsx';
import { Avatar, LOOKS } from './art.jsx';
import { Egg, HEROES, Hero, LOVERS, eggHint, formLine, formName, heroOf, linesOf } from './heroes.jsx';
import { EGG_DAYS, EVOLVE, FOODS, foldable, follows, formsOf, levelOf, petState, progress, rps, tasteOf } from './pet.js';
import { claimEnergy, evolvePet, foldEnergy, pickEgg, raisePet, wearLook } from './store.js';
import { Icon } from './scenes.jsx';
import { home } from './site.js';
import { Slip, burst, useAction } from './ui.jsx';

const POOLS = { solo: HEROES, love: LOVERS };
export const poolState = (notes, pool) => petState(notes, pool, POOLS[pool]);
export const allForms = (notes) => ['solo', 'love'].flatMap((pool) => formsOf(poolState(notes, pool)));
const Pic = ({ id, stage, mood, size }) => <svg className="pet-pic" viewBox="0 0 64 64" style={size && { width: size }} aria-hidden="true">{stage ? <Hero id={id} stage={stage} mood={mood} /> : <Egg id={id} />}</svg>;
export const nameOf = (p) => (p.stage ? formName(p.hero, p.stage) : '神祕的蛋');
export const cracksOf = (p) => (p.ready ? 3 : Math.min(2, p.xp));

/** 現在該做什麼，大廳的小卡和養成頁都用同一句。 */
export function nextWord(p) {
  if (p.ready) return p.stage ? '可以進化了！' : '蛋在晃，快孵出來了！';
  const { now, need } = progress(p.xp);
  if (!p.stage) return `再 ${need - now} 點能量就孵化`;
  if (!p.next) return `最終型態，再 ${need - now} 點升級`;
  return `Lv.${EVOLVE[p.next]} ${p.next === 3 ? '終極' : ''}進化成…？`;
}
export const Bar = ({ p }) => {
  const { now, need } = p.ready ? { now: 1, need: 1 } : progress(p.xp);
  return <span className="pet-bar" role="progressbar" aria-label="能量" aria-valuemin={0} aria-valuemax={need} aria-valuenow={now}><i style={{ width: `${(now / need) * 100}%` }} /></span>;
};

/** 大廳和情侶世界的小卡。 */
export function PetCard({ notes, pool, tasks, href }) {
  const s = poolState(notes, pool);
  const p = s.buddy;
  const ready = tasks.filter((t) => t.done && !t.taken).reduce((sum, t) => sum + t.amount, 0);
  if (!p) {
    return (
      <a className="pet-card" href={href}>
        <span className="pet-face"><svg viewBox="0 0 64 64" className="pet-pic wobble" aria-hidden="true"><Egg id={POOLS[pool][0]} /></svg></span>
        <span className="grow"><b>{pool === 'love' ? '選一顆情侶專屬的蛋' : '你有一顆蛋'}</b><small>選一顆來養，孵出你的角色</small></span><em>去選</em>
      </a>
    );
  }
  return (
    <a className="pet-card" href={href}>
      <span className="pet-face"><svg viewBox="0 0 64 64" className={`pet-pic ${p.ready ? 'wobble' : ''}`} aria-hidden="true">{p.stage ? <Hero id={p.hero} stage={p.stage} /> : <Egg id={p.hero} cracks={cracksOf(p)} />}</svg></span>
      <span className="grow"><b>{nameOf(p)}{p.stage > 0 && <i>Lv.{p.level}</i>}</b><Bar p={p} /><small>{nextWord(p)}</small></span>
      {p.ready ? <em>{p.stage ? '進化' : '孵化'}</em> : ready > 0 ? <em>領 +{ready}</em> : s.eggs > 0 && <em>有新的蛋</em>}
    </a>
  );
}

const POKES = ['嗯？', '再摸一下', '今天辛苦了', '嘿嘿', '你來啦', '帳記了沒？', '喝口水吧', '我有在長大喔'];
const any = (list) => list[Math.floor(Math.random() * list.length)];
const BITES = {
  love: ['就是這個！再來三份', '我可以吃一整天', '你怎麼知道我愛吃這個'],
  yum: ['嗯，還不錯', '可以，但不會特別想念', '有吃有保庇'],
  hate: ['你認真？', '我把它藏在盆栽裡了', '這個留給你就好'],
};
const HANDS = ['剪刀', '石頭', '布'];
const ACTS = [['feed', 'food', '餵食'], ['rps', 'hand', '猜拳'], ['toss', 'up', '丟高高'], ['chat', 'chat', '聊天']];

/** 朋友的角色：點一下會跳起來說話。照片和一般人物就是普通頭像。 */
export function PetAvatar({ person, size }) {
  const [n, setN] = useState(0);
  const [at, setAt] = useState();
  const hero = !person.photo && heroOf(person.look);
  useEffect(() => { if (!n) return undefined; const t = setTimeout(() => setN(0), 2400); return () => clearTimeout(t); }, [n]);
  if (!hero) return <Avatar person={person} size={size} label={false} />;
  return (
    <button type="button" className="pet-avatar" aria-label={`跟${person.name}的${formName(hero.id, hero.stage)}打招呼`} onClick={(e) => {
      const r = e.currentTarget.getBoundingClientRect();
      const x = r.left + r.width / 2;
      setAt({ left: x, top: r.top - 6, translate: `-${(x / innerWidth) * 100}% -100%` }); // 靠邊的人，泡泡往中間長，不會被切掉
      setN(n + 1);
    }}>
      <span key={n} className={n ? 'jump' : ''}><Avatar person={person} size={size} label={false} /></span>
      {n > 0 && <span className="pet-say" style={at} data-show="true" role="status">{linesOf(hero.id)[n % 3]}</span>}
    </button>
  );
}

/** 進化的那一刻：先搖晃、閃一下，再揭曉。 */
function Reveal({ show, onWear, worn, onClose }) {
  const box = useRef();
  const run = useAction();
  const [open, setOpen] = useState(false);
  const { hero, stage } = show;
  useEffect(() => {
    box.current.showModal();
    const t = setTimeout(() => setOpen(true), matchMedia('(prefers-reduced-motion: reduce)').matches ? 300 : 1900);
    return () => clearTimeout(t);
  }, []);
  const name = formName(hero, stage);
  const title = stage === 1 ? `孵出「${name}」！` : stage === 2 ? '進化成功！' : '終極進化！';
  const brag = stage === 1 ? `我在開桌孵出一隻「${name}」` : `我的「${formName(hero, stage - 1)}」進化成「${name}」了，${formLine(hero, stage)}`;
  return (
    <dialog ref={box} className="reveal" data-open={open} data-final={stage === 3} aria-label={open ? title : '正在變化'} onCancel={(e) => { e.preventDefault(); if (open) onClose(); }}>
      <div className="reveal-stage">
        {open && <span className="rays" aria-hidden="true" />}
        <svg key={String(open)} viewBox="0 0 64 64" className={open ? 'born' : 'shaking'} aria-hidden="true">
          {open ? <Hero id={hero} stage={stage} /> : stage === 1 ? <Egg id={hero} cracks={3} /> : <Hero id={hero} stage={stage - 1} mood="wow" />}
        </svg>
        {open && <span className="confetti" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ '--i': i }} />)}</span>}
      </div>
      {open ? (
        <div className="reveal-text">
          <h2>{title}</h2>
          {stage > 1 && <p className="change">{formName(hero, stage - 1)} <span aria-label="變成">→</span> <b>{name}</b></p>}
          <p>{formLine(hero, stage)}</p>
          {!worn && <button className="btn primary wide" onClick={async () => { if (await run(onWear, '換好了')) onClose(); }}>當我的頭像</button>}
          <button className={`btn wide ${worn ? 'primary' : ''}`} onClick={onClose}>{worn ? '太好了' : '先不要'}</button>
          <button className="link" onClick={() => run(() => copyText(`${brag}。你也來養一隻：${home()}`), '複製好了，貼給朋友看')}>複製一句話跟朋友炫耀</button>
        </div>
      ) : <p className="reveal-wait" role="status">{stage === 1 ? '蛋裂開了…' : '咦？牠怪怪的…'}</p>}
    </dialog>
  );
}

/** 養成頁。pool 是 solo 或 love；places 是頭像會出現的地方。 */
export function PetRoom({ uid, notes, pool, tasks: all, now, profile, tables, couple }) {
  const run = useAction();
  const s = poolState(notes, pool);
  const p = s.buddy;
  const tasks = all.filter((t) => p?.stage || t.id !== 'feed'); // 蛋還不會吃東西
  const [react, setReact] = useState(null); // 牠現在的反應：表情、說的話、動作
  const [menu, setMenu] = useState('');
  const [score, setScore] = useState([0, 0]);
  const [egg, setEgg] = useState(0); // 蛋一次看 6 顆
  const count = useRef(0);
  const [show, setShow] = useState(null);
  const [picking, setPicking] = useState(false);
  const love = pool === 'love';
  const fold = foldable(notes, now);
  useEffect(() => { if (fold) foldEnergy(uid, fold).catch(() => {}); }, [fold?.id]); // 沒合成功也不影響，下次再合
  useEffect(() => { if (!react) return undefined; const t = setTimeout(() => setReact(null), react.anim === 'space' ? 3600 : 2600); return () => clearTimeout(t); }, [react]);
  const reply = (say, mood = 'ha', anim = 'jump') => { count.current += 1; setReact({ n: count.current, say, mood, anim }); };

  const take = (t) => run.item(t.key, async () => {
    if (t.taken) return;
    await claimEnergy(uid, t, p.hero);
    burst(document.querySelector('.pet-touch'));
  }, (() => { const to = levelOf(p.xp + t.amount); return p.stage && to > p.level ? `能量 +${t.amount}，升到 Lv.${to}！` : `能量 +${t.amount}`; })());
  const daily = (id) => { const t = tasks.find((x) => x.id === id); if (!t.taken) take(t); };
  const pat = () => { reply(p.stage ? POKES[count.current % POKES.length] : '（咚咚）'); daily('pat'); };
  const act = (id) => {
    if (id === 'feed' || id === 'rps') return setMenu(menu === id ? '' : id);
    setMenu('');
    if (id === 'chat') return reply(any(linesOf(p.hero).filter((x) => x !== react?.say)), any(['ha', 'love', 'cool', 'wow']));
    return Math.random() < 0.25 ? reply('……牠去太空了', 'wow', 'space') : reply(any(['再高一點！', '我看到隔壁在吃什麼了', '接好喔接好喔', '我會怕，但是再一次']), 'wow', 'toss');
  };
  const feed = (food) => {
    const taste = tasteOf(p.hero, food);
    reply(`${food}？${any(BITES[taste])}`, { love: 'love', yum: 'yum', hate: 'angry' }[taste], taste === 'hate' ? 'refuse' : 'jump');
    daily('feed');
  };
  const play = (mine) => {
    const its = Math.floor(Math.random() * 3);
    const win = rps(mine, its);
    if (win) setScore(([a, b]) => (win > 0 ? [a + 1, b] : [a, b + 1]));
    reply(`${HANDS[its]}！${win > 0 ? any(['你偷看吧', '三戰兩勝啦', '我讓你的']) : win < 0 ? any(['承讓承讓', '太簡單了', '去幫我倒水']) : '心有靈犀'}`, win > 0 ? 'cry' : win < 0 ? 'ha' : 'love');
  };
  const seats = { me: profile, tables, couple };
  const grow = () => run.once(async () => {
    const worn = p.stage > 0 && await evolvePet(uid, p.hero, p.next, seats);
    if (!p.stage) await evolvePet(uid, p.hero, 1, {});
    setShow({ hero: p.hero, stage: p.next, worn });
  });
  const wear = (hero, stage) => wearLook(uid, `${hero}-${stage}`, love ? { couple } : { ...seats, me: profile });
  const use = async (hero, stage) => {
    const place = love ? '情侶世界的頭像' : '我的頭像';
    if (await ask({ title: `把「${formName(hero, stage)}」當${place}？`, text: formLine(hero, stage), yes: '換上' })) run(() => wear(hero, stage), '換好了');
  };
  const choose = (hero) => run.once(async () => { await pickEgg(uid, hero); setPicking(false); scrollTo({ top: 0, behavior: 'smooth' }); }, '好好照顧牠');
  const got = formsOf(s).length;

  const shown = s.left.slice(egg, egg + 6);
  const eggs = s.eggs > 0 && (
    <Slip title={p ? '你有新的蛋' : '選一顆蛋'} note={`可以選 ${s.eggs} 顆`}>
      <p>{love ? '這些角色只有情侶世界才有。每顆蛋裡的角色都不一樣，看提示猜猜看。' : '每顆蛋裡的角色都不一樣，看提示猜猜看。沒選到的，之後還會有蛋。'}</p>
      {p && !picking ? <button className="btn primary wide" onClick={() => setPicking(true)}>選一顆新的蛋</button> : (
        <><div className="eggs">{shown.map((h) => (
          <button key={h} disabled={run.busy} onClick={() => choose(h)}><svg viewBox="0 0 64 64" aria-hidden="true"><Egg id={h} /></svg><span>{eggHint(h)}</span></button>
        ))}</div>
        {s.left.length > 6 && <button className="btn" onClick={() => setEgg(egg + 6 < s.left.length ? egg + 6 : 0)}>看其他的蛋（{egg / 6 + 1}/{Math.ceil(s.left.length / 6)}）</button>}</>
      )}
      {p && picking && <p className="muted">選了就換養牠。原本的還在，隨時能換回來。</p>}
    </Slip>
  );

  return (
    <>
      {show && <Reveal key={`${show.hero}${show.stage}`} show={show} worn={show.worn} onWear={() => wear(show.hero, show.stage)} onClose={() => setShow(null)} />}
      {!p && eggs}
      {p && (
        <section className="pet-stage" data-pool={pool}>
          <button type="button" className="pet-touch" aria-label={`摸摸${nameOf(p)}`} onClick={pat}>
            <span className="pet-say" data-show={!!react} role="status">{react?.say}</span>
            <svg key={react?.n || 0} viewBox="0 0 64 64" className={react ? react.anim : p.ready ? 'wobble' : 'breathe'} aria-hidden="true">{p.stage ? <Hero id={p.hero} stage={p.stage} mood={react?.mood} /> : <Egg id={p.hero} cracks={cracksOf(p)} />}</svg>
            <i className="floor" />
          </button>
          {p.stage > 0 && <div className="pet-acts">{ACTS.map(([id, icon, name]) => <button key={id} type="button" aria-expanded={['feed', 'rps'].includes(id) ? menu === id : undefined} onClick={() => act(id)}><Icon name={icon} />{name}</button>)}</div>}
          {p.stage > 0 && menu === 'feed' && <div className="chips pet-menu" role="group" aria-label="餵什麼">{FOODS.map((x) => <button key={x} type="button" onClick={() => feed(x)}>{x}</button>)}</div>}
          {p.stage > 0 && menu === 'rps' && <div className="chips pet-menu" role="group" aria-label="出什麼拳">{HANDS.map((x, i) => <button key={x} type="button" onClick={() => play(i)}>{x}</button>)}<span>你 {score[0]}：{score[1]} 牠</span></div>}
          <h1>{nameOf(p)}{p.stage > 0 && <span>Lv.{p.level}</span>}</h1>
          <p>{p.stage ? formLine(p.hero, p.stage) : eggHint(p.hero)}</p>
          <Bar p={p} />
          {p.ready
            ? <button className="btn primary wide glow" disabled={run.busy} onClick={grow}>{p.stage === 0 ? '孵出來' : p.next === 3 ? '終極進化' : '進化'}</button>
            : <p className="muted">{nextWord(p)}</p>}
        </section>
      )}
      {p && (
        <Slip title="今天的能量" note={`${tasks.filter((t) => t.taken).length}/${tasks.length}`}>
          <p className="muted">做了就能領，每天重新算。</p>
          <ul className="lines energy">
            {tasks.map((t) => (
              <li key={t.id} data-taken={t.taken}><span className="grow">{t.name}</span><b>+{t.amount}</b>
                {t.taken ? <span className="got">領過了</span> : t.done ? <button className="btn primary small" onClick={() => take(t)}>領取</button> : t.id === 'feed' ? <button className="btn small" onClick={() => { setMenu('feed'); scrollTo({ top: 0, behavior: 'smooth' }); }}>去餵</button> : <a className="btn small" href={t.href}>去做</a>}</li>
            ))}
          </ul>
        </Slip>
      )}
      {p && eggs}
      {p && (
        <Slip title="圖鑑" note={`${got}/${POOLS[pool].length * 3}`}>
          {got > 0 && <p className="muted">解鎖過的樣子，點一下就能當頭像。</p>}
          <ul className="dex">
            {POOLS[pool].map((h) => {
              const own = s.pets.find((x) => x.hero === h);
              return (
                <li key={h} data-own={!!own}>
                  {[1, 2, 3].map((n) => (
                    <span key={n} className="form">{own && own.stage >= n
                      ? <button type="button" aria-label={`把${formName(h, n)}當頭像`} onClick={() => use(h, n)}><Pic id={h} stage={n} /><small>{formName(h, n)}</small></button>
                      : n === 1 ? <><Pic id={h} stage={0} /><small>{own ? '孵化中' : '還沒有'}</small></> : <><i>？</i><small>{own ? `Lv.${EVOLVE[n]}` : ''}</small></>}</span>
                  ))}
                  {own && (own.hero === p.hero ? <em>正在養</em> : <button className="link" aria-label={`換養${nameOf(own)}`} onClick={() => run.once(() => raisePet(uid, own.hero, notes), `換養${nameOf(own)}了`)}>換養牠</button>)}
                </li>
              );
            })}
          </ul>
          <p className="muted">{s.left.length ? `拿到新蛋的方法：進化一次，或再養 ${s.nextEggIn} 天（每 ${EGG_DAYS} 天一顆，不用連續）。` : '全部的蛋都拿到了。'}</p>
        </Slip>
      )}
      {got > 0 && <a className="reply" href="#/me/wear"><span className="grow"><b>換頭像</b><small>大廳、每一桌、情侶世界，都能用不同的角色</small></span>去換</a>}
    </>
  );
}

/** 每個地方用哪個角色。 */
export function Wear({ uid, profile, notes, tables, couple }) {
  const run = useAction();
  const [open, setOpen] = useState('');
  const forms = allForms(notes); // 解鎖過的，不管在哪裡養的，每個地方都能用
  const nameBy = (look) => { const [h, n] = look.split('-'); return n ? formName(h, +n) : LOOKS.find(([id]) => id === look)?.[1] || '人物'; };
  const places = [
    { id: 'me', name: '我的頭像', person: profile, where: { me: profile, tables, couple } },
    ...tables.map((t) => ({ id: t.id, name: t.name, person: t.people[uid], where: { tables: [t], only: true } })),
    ...(couple ? [{ id: 'love', name: '情侶世界', person: couple.people[uid], where: { couple, only: true } }] : []),
  ];
  const pick = (place, look, photo = '') => run.once(() => wearLook(uid, look, place.where, photo), '換好了').then((ok) => { if (ok) setOpen(''); });
  return (
    <Slip id="wear" title="各個地方的角色">
      <ul className="lines wear">
        {places.map((x) => {
          const same = x.id !== 'me' && follows(profile, x.person);
          const option = (look, label, photo = '') => (
            <button key={look + photo.slice(0, 4)} type="button" disabled={run.busy} aria-pressed={!same && x.person.look === look && x.person.photo === photo} onClick={() => pick(x, look, photo)}>
              <Avatar person={{ ...x.person, look, photo }} size={54} label={false} /><span>{label}</span></button>
          );
          return (
            <li key={x.id}>
              <Avatar person={x.person} size={52} label={false} />
              <span className="grow">{x.name}<small>{same ? '跟我的頭像一樣' : x.person.photo ? '自己的照片' : nameBy(x.person.look)}</small></span>
              <button className="btn small" aria-expanded={open === x.id} aria-label={`換${x.name}的角色`} onClick={() => setOpen(open === x.id ? '' : x.id)}>{open === x.id ? '收起' : '換'}</button>
              {open === x.id && (
                <div className="closet">
                  {x.id !== 'me' && <button type="button" className="same" disabled={run.busy} aria-pressed={same} onClick={() => pick(x, profile.look, profile.photo)}><Avatar person={profile} size={54} label={false} /><span>跟我的一樣</span></button>}
                  {forms.map(([look, h, n]) => option(look, formName(h, n)))}
                  {LOOKS.map(([look, label]) => option(look, label))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="muted">{forms.length ? '養到新的樣子，這裡就會多一個。' : <>角色要先養才有。<a className="link" href="#/me/pet">去選一顆蛋</a></>}{couple && !forms.some(([, h]) => LOVERS.includes(h)) && <>情侶專屬角色在<a className="link" href={`#/c/${couple.id}/pet`}>情侶世界</a>養。</>}</p>
    </Slip>
  );
}
