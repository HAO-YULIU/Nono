import { useEffect, useRef, useState } from 'react';
import { Figure } from './art.jsx';
import { COUPLE_OPEN, WORLD_OPEN, GROUPS, LOVE_GROUPS, MY_GROUPS, myLink } from './features.js';
import { Disc } from './scenes.jsx';
import { file } from './site.js';

const chat = WORLD_OPEN ? [{ id: 'chat', name: '聊天室' }] : [];
const [purse, others] = ['purse', 'friends'].map((id) => MY_GROUPS.find((g) => g.id === id).items);
const own = [...purse, ...others];
// 每種用法一頁；朋友的功能多，照時間順序分段。
const PAGES = [
  { name: '管自己的錢', look: 'clam', intro: '記帳、股票、外幣和分期，都在「資產」。', items: purse },
  { name: '出國和其他', look: 'crab', intro: '旅遊分帳會自動換匯率、算刷卡回饋。', items: others },
  ...(COUPLE_OPEN ? [{ name: '兩個人用', look: 'chili', intro: '情侶世界：每人最多一個。', items: [...chat, ...LOVE_GROUPS.flatMap((g) => g.items).filter((f) => f.id !== 'set')] }] : []),
  { name: '一群朋友用', look: 'beer', intro: '從約時間到算清錢，照順序做。', stages: [...(chat.length ? [{ id: 'chat', name: '隨時', items: chat }] : []), ...GROUPS] },
];
const KINDS = [['trips', '出國', '記支出、算誰付誰、刷卡回饋'], ['assets', '自己', '記帳、股票、外幣、分期'], ['meets', '朋友和另一半', '約時間、選餐廳、一起記帳']];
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
export function Guide({ invited, linked, done }) {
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
            <img className="logo" src={file('logo.jpg')} alt="開桌" width="180" height="180" />
            <h1 ref={title} tabIndex="-1">旅遊分帳和理財，<br />一個地方管好</h1>
            <ul className="guide-list kinds">{KINDS.map(([icon, name, text]) => <li key={name}><Disc name={icon} /><span><b>{name}</b>{text}</span></li>)}</ul>
            <p>不用下載，也不用註冊。</p>
          </div>
        )}
        {group && (
          <>
            <header className="guide-head"><svg viewBox="0 0 64 64" aria-hidden="true" stroke="#1F2A44" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><Figure look={group.look} /></svg>
              <div><h2 ref={title} tabIndex="-1">{group.name}</h2><p>{group.intro}{linked && [purse, others].includes(group.items) && '點一下就能用。'}</p></div></header>
            {group.items && <ul className="guide-grid">{group.items.map((f) => { const face = <><Disc name={f.id} /><b>{f.name}</b></>; return <li key={f.id}>{linked && own.includes(f) ? <a href={myLink(f)}>{face}</a> : face}</li>; })}</ul>}
            {group.stages && <ol className="guide-stages">{group.stages.map((g) => <li key={g.id}><b>{g.name}</b><ul>{g.items.map((f) => <li key={f.id}><Disc name={f.id} />{f.name}</li>)}</ul></li>)}</ol>}
          </>
        )}
        {step === last && (
          <>
            <header className="guide-head plain"><div><h2 ref={title} tabIndex="-1">怎麼用？三步就好</h2></div></header>
            <ol className="guide-steps">{(invited ? JOIN : START).map(([name, text]) => <li key={name}><span><b>{name}</b>{text}</span></li>)}</ol>
            <p className="guide-note">建議把開桌加到手機主畫面，大廳會教你怎麼加。忘記怎麼用時，按大廳右上角的問號再看一次。</p>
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
