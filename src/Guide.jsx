import { useEffect, useRef, useState } from 'react';
import { Figure } from './art.jsx';
import { COUPLE_OPEN, GROUPS, LOVE_GROUPS, MY_GROUPS } from './features.js';
import { Gathering, Icon } from './scenes.jsx';

const PAGES = [...GROUPS, { name: '自己用也可以', look: 'clam', intro: '在「一人桌」，只有你看得到。', items: MY_GROUPS.filter((g) => g.id === 'purse' || g.id === 'self').flatMap((g) => g.items) },
  ...(COUPLE_OPEN ? [{ name: '兩個人的情侶世界', look: 'chili', intro: '每人最多一個，只有你們看得到。', items: LOVE_GROUPS.slice(0, 2).flatMap((g) => g.items) }] : [])];
const KEY = 'kaizhuo-guide';
// 瀏覽器不給存時，當作看過，才不會每次都跳出來
export const seenGuide = () => { try { return !!localStorage.getItem(KEY); } catch { return true; } };
const markSeen = () => { try { localStorage.setItem(KEY, '1'); } catch { /* 無法儲存就算了 */ } };

const START = [
  ['開一桌', '取個桌名，例如「大學室友」。'],
  ['把連結傳到 LINE', '朋友點連結、取個暱稱就入座，不用下載。'],
  ['揪一次聚會', '約時間、選店、記帳，照著畫面一步步做。'],
];
const JOIN = [
  ['取個暱稱', '選一個角色，或上傳自己的照片。'],
  ['勾有空的時間', '再投票選想去的店。'],
  ['吃完看結帳', '直接告訴你要付誰多少錢。'],
];

/** 第一次打開時的介紹；之後從大廳的「怎麼用」可以再看。 */
export function Guide({ invited, done }) {
  const [step, setStep] = useState(0);
  const title = useRef();
  const last = PAGES.length + 1;
  const group = PAGES[step - 1];
  useEffect(() => { scrollTo(0, 0); if (step) title.current?.focus(); }, [step]);
  const finish = () => { markSeen(); done(); };
  return (
    <main className="guide">
      <div className="guide-top">
        <span className="dots" role="img" aria-label={`第 ${step + 1} 頁，共 ${last + 1} 頁`}>{Array.from({ length: last + 1 }, (_, i) => <i key={i} data-on={i === step} />)}</span>
        {step < last && <button className="link" onClick={finish}>跳過介紹</button>}
      </div>
      <section className="guide-body" key={step}>
        {step === 0 && (
          <div className="guide-hello">
            <Gathering />
            <h1 ref={title} tabIndex="-1">跟朋友聚會，<br />從約時間到算清錢</h1>
            <p>不用下載，也不用註冊。</p>
          </div>
        )}
        {group && (
          <>
            <header className="guide-head"><svg viewBox="0 0 64 64" aria-hidden="true" stroke="#1F2A44" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><Figure look={group.look} /></svg>
              <div><h2 ref={title} tabIndex="-1">{group.name === '當天' ? '聚會當天' : group.name}</h2><p>{group.intro}</p></div></header>
            <ul className="guide-list">{group.items.map((f) => <li key={f.id}><span className="disc"><Icon name={f.id} /></span><span><b>{f.name}</b>{f.about}</span></li>)}</ul>
          </>
        )}
        {step === last && (
          <>
            <header className="guide-head plain"><div><h2 ref={title} tabIndex="-1">怎麼用？三步就好</h2></div></header>
            <ol className="guide-steps">{(invited ? JOIN : START).map(([name, text]) => <li key={name}><span><b>{name}</b>{text}</span></li>)}</ol>
            <p className="guide-note">忘記怎麼用時，大廳的「怎麼用」可以再看一次。</p>
          </>
        )}
      </section>
      <div className="guide-foot">
        {step > 0 && <button className="btn" onClick={() => setStep(step - 1)}>上一步</button>}
        <button className="btn primary" onClick={() => (step < last ? setStep(step + 1) : finish())}>{step < last ? '下一步' : '開始使用'}</button>
      </div>
    </main>
  );
}
