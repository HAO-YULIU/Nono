// 世界的頭像：可以上傳照片；沒上傳時，用這一桌風格的圖案。
import { useRef, useState } from 'react';
import { WORLD_OPEN } from './features.js';
import { shrinkPhoto } from './photo.js';
import { Icon } from './scenes.jsx';
import { setWorldPhoto } from './store.js';
import { themeOf } from './themes.jsx';
import { useAction } from './ui.jsx';

const EYES = <g fill="#3b2d33"><circle cx="26" cy="38" r="2.4" /><circle cx="38" cy="38" r="2.4" /><path d="M29 42q3 3 6 0" fill="none" stroke="#3b2d33" strokeWidth="1.9" strokeLinecap="round" /></g>;
const BLUSH = <g fill="#f58f86" opacity=".7"><ellipse cx="21" cy="42" rx="3" ry="1.8" /><ellipse cx="43" cy="42" rx="3" ry="1.8" /></g>;
const STEAM = <path d="M24 17q-4-4 0-8M32 15q-4-4 0-8M40 17q-4-4 0-8" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />;
const ART = {
  stirfry: ['#ffb3a3', <>{STEAM}<path d="M4 31h9v7H4zM51 31h9v7h-9z" fill="#4a4458" /><path d="M10 29h44q0 25-22 25T10 29z" fill="#5d566e" /><path d="M10 30q5-9 13-5 9-7 17-1 10-4 14 6z" fill="#ffd45e" /><circle cx="24" cy="26" r="3" fill="#6fb27a" /><circle cx="39" cy="26" r="3" fill="#ef5a4c" /><g transform="translate(0 2)"><g fill="#fff"><circle cx="26" cy="38" r="2.4" /><circle cx="38" cy="38" r="2.4" /><path d="M29 42q3 3 6 0" fill="none" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" /></g>{BLUSH}</g></>],
  market: ['#ffd59b', <><path d="M34 22l6-16 7 2" fill="none" stroke="#ef5a4c" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /><path d="M16 20h32l-4 36q-12 4-24 0z" fill="#e9b98a" /><path d="M17 27h30l-1.5 12h-27z" fill="#fff3df" opacity=".55" /><path d="M13 16h38v6H13z" fill="#fff" />{EYES}{BLUSH}<g fill="#4a2f2a"><circle cx="25" cy="51" r="3" /><circle cx="32" cy="53" r="3" /><circle cx="39" cy="51" r="3" /></g></>],
  izakaya: ['#b9c6fb', <><path d="M46 26h5q7 0 7 9t-7 9h-5" fill="none" stroke="#fff" strokeWidth="5" /><path d="M14 20h33v32q0 5-5 5H19q-5 0-5-5z" fill="#ffc53d" /><path d="M11 23q-2-9 7-10 3-7 12-4 8-4 12 3 10 0 8 9-2 6-8 3-3 5-8 1-4 6-9 1-5 4-14-3z" fill="#fff" /><g transform="translate(-1.5 2)">{EYES}{BLUSH}</g></>],
  ktv: ['#eab9f3', <><path d="M27 36h10l-2 23h-6z" fill="#4a4458" /><circle cx="32" cy="24" r="16" fill="#a86ad8" /><path d="M16.5 28q15.5 8 31 0l-1 4q-14.5 7-29 0z" fill="#ffd45e" /><g transform="translate(0 -17)">{EYES}{BLUSH}</g><path d="M54 14v13M54 14l6-2v12M8 34V22l6-2" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></>],
  beach: ['#a5e0f2', <><path d="M2 50q30-10 60 0v14H2z" fill="#ffe3a8" /><path d="M32 12v44" stroke="#a5633a" strokeWidth="3.6" strokeLinecap="round" /><path d="M8 33Q10 9 32 9t24 24q-6-5-12 0-6-5-12 0-6-5-12 0-6-5-12 0z" fill="#ef5a4c" /><path d="M20 33Q22 12 32 9q10 3 12 24-6-5-12 0-6-5-12 0z" fill="#fff" /><circle cx="48" cy="52" r="6" fill="#fff" /><path d="M48 46v12M42 52h12" stroke="#4fa3e0" strokeWidth="2.4" /></>],
  camp: ['#b9e3c0', <><path d="M50 8l2 5 5 1-4 3 1 5-4-3-5 3 2-5-4-3 5-1z" fill="#ffd45e" /><path d="M32 12L60 54H4z" fill="#f28c4b" /><path d="M32 12l10 42H22z" fill="#fff3df" /><path d="M32 12v42" stroke="#e0a97a" strokeWidth="1.8" /><g transform="translate(0 4)"><g transform="translate(9.6 11.4) scale(.7)">{EYES}{BLUSH}</g></g></>],
  love: ['#ffc3d3', <><path d="M32 55Q4 37 9 21q6-13 23-2 17-11 23 2 5 16-23 34z" fill="#f0476b" /><path d="M15 24q2-7 9-6" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".6" /><g transform="translate(0 -5)">{EYES}</g><path d="M50 9q4-5 7-1 1 4-7 9-7-6-5-9 3-4 5 1z" fill="#fff" /></>],
};

export function WorldPic({ world, love, size = 48 }) {
  const [ground, art] = ART[love ? 'love' : themeOf(world.theme).id] || ART.stirfry;
  const photo = world.photo || '';
  return (
    <span className="world-pic" style={{ '--size': `${size}px`, background: ground }}>
      {photo.startsWith('data:image/jpeg;base64,') ? <img src={photo} alt="" /> : <svg viewBox="0 0 64 64" aria-hidden="true">{art}</svg>}
    </span>
  );
}

/** 可以換頭像的人看到相機；其他人只看得到圖。 */
export function WorldPhoto({ path, world, love, size, can }) {
  const run = useAction();
  const file = useRef();
  const [error, setError] = useState('');
  if (!can || !WORLD_OPEN) return <WorldPic world={world} love={love} size={size} />;
  const choose = async (e) => {
    const picked = e.target.files[0];
    e.target.value = '';
    if (!picked) return;
    let photo;
    try { photo = await shrinkPhoto(picked); } catch { return setError('讀不到這張圖片，請改用 JPG 或 PNG'); }
    setError('');
    run.once(() => setWorldPhoto(path, photo), '頭像換好了');
  };
  return (
    <span className="world-photo">
      <button type="button" className="photo-btn" disabled={run.busy} aria-label="換這個世界的頭像" onClick={() => file.current.click()}><WorldPic world={world} love={love} size={size} /><i><Icon name="camera" /></i></button>
      <input ref={file} type="file" accept="image/*" hidden onChange={choose} data-testid="world-photo" />
      {world.photo && <button type="button" className="link" onClick={() => run.once(() => setWorldPhoto(path, ''), '改回圖案了')}>改回圖案</button>}
      {error && <span className="error" role="alert">{error}</span>}
    </span>
  );
}
