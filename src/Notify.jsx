import { useState } from 'react';
import { Icon } from './scenes.jsx';
import { COUPLE_OPEN, WORLD_OPEN } from './features.js';
import { disablePush, enablePush, pushOn, pushSupport, usePushKey } from './push.js';
import { Slip, useAction } from './ui.jsx';

const WHAT = ['朋友揪了新聚會', '時間或地點定了', '有人記了你的帳單', '結帳後你要付多少、誰付給你了'];

/** 我的設定：手機通知。 */
export function NotifySettings({ uid, tables }) {
  const what = [...WHAT, ...(WORLD_OPEN ? ['聊天室有新訊息，或有人戳你'] : []), ...(COUPLE_OPEN ? ['情侶世界有新的記帳、回答或紙條'] : [])];
  const run = useAction();
  const key = usePushKey();
  const [on, setOn] = useState(() => pushOn(uid));
  const support = pushSupport();
  const ids = tables.map((t) => t.id);
  if (!key) return <Slip title="手機通知"><p>通知還在準備中，開放後這裡會出現開關。</p></Slip>;
  return (
    <Slip title="手機通知" note={on ? '已開啟' : ''}>
      <p>這些時候會通知你：</p>
      <ul className="dots-list">{what.map((w) => <li key={w}>{w}</li>)}</ul>
      {support === 'install' && <div className="hint"><b>iPhone 要先把開桌加到主畫面</b><ol><li>先到「登入 Email」綁定 Email，主畫面的開桌要重新登入一次。</li><li>用 Safari 打開開桌，按「分享」，選「加入主畫面」。</li><li>從主畫面打開開桌、登入，再回到這裡開啟。</li></ol></div>}
      {support === 'none' && <p className="hint">這個瀏覽器收不到通知。如果是從 LINE 打開的，請改用 Chrome 或 Safari 開啟。</p>}
      {support === 'blocked' && <p className="hint">通知被關掉了。請到瀏覽器的網站設定，把開桌的「通知」改成「允許」，再重新整理。</p>}
      {support === 'ok' && !on && <button className="btn primary wide" disabled={run.busy} onClick={async () => setOn(await run.once(() => enablePush(uid, ids), '通知開好了'))}>開啟通知</button>}
      {support === 'ok' && on && <button className="btn" disabled={run.busy} onClick={async () => { if (await run.once(() => disablePush(uid, ids), '通知關掉了')) setOn(false); }}>關閉這台的通知</button>}
    </Slip>
  );
}

/** 首頁的提醒，按過「先不要」就不再出現。 */
export function NotifyHint({ uid }) {
  const key = usePushKey();
  const [hidden, setHidden] = useState(() => { try { return !!localStorage.getItem('kaizhuo-push-no'); } catch { return true; } });
  if (!key || hidden || pushOn(uid) || pushSupport() === 'none') return null;
  return (
    <section className="nudge"><Icon name="bell" /><p>開啟通知，朋友揪你才不會漏掉。</p>
      <span className="row links"><a className="link" href="#/me/notify">去開啟</a>
      <button className="link" onClick={() => { try { localStorage.setItem('kaizhuo-push-no', '1'); } catch { /* 無法儲存就算了 */ } setHidden(true); }}>先不要</button></span></section>
  );
}
