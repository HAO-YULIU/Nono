// 教學：第 1 步加到主畫面，第 2 步開啟通知。
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { copyText } from './ask.jsx';
import { Disc } from './scenes.jsx';
import { COUPLE_OPEN, WORLD_OPEN } from './features.js';
import { apple, device, insideApp, installed, outsideUrl, useInstall } from './install.js';
import { disablePush, enablePush, pushOn, pushSupport, usePushKey } from './push.js';
import { file, home } from './site.js';
import { Slip, useAction } from './ui.jsx';

const WHAT = ['朋友揪了新聚會、時間地點定了', '有人記了你的帳單、你要付多少', ...(WORLD_OPEN ? ['聊天室有新訊息，或有人戳你'] : []), ...(COUPLE_OPEN ? ['另一半記帳'] : [])];

const GLYPHS = {
  share: <path d="M12 15V3.5M8 7l4-4 4 4M7.5 10.5H5V21h14V10.5h-2.5" />,
  plus: <><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M12 8.5v7M8.5 12h7" /></>,
  dots: <path d="M12 5v.01M12 12v.01M12 19v.01" strokeWidth="3.5" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
};
const Glyph = ({ name }) => (name === 'app' ? <img src={file('icon-192.png?v=2')} alt="" width="44" height="44" /> : <svg viewBox="0 0 24 24" aria-hidden="true">{GLYPHS[name]}</svg>);

const STEPS = {
  apple: [['share', '點「分享」', '在螢幕下方或網址列旁邊。沒看到的話，先點「⋯」。'], ['plus', '選「加入主畫面」', '往下滑就會看到。'], ['check', '點右上角「加入」', ''], ['app', '從主畫面打開開桌', '用你的帳號登入，就能開啟通知。']],
  android: [['dots', '點瀏覽器右上角「⋮」', ''], ['plus', '選「加到主畫面」', '有的手機寫「安裝應用程式」。'], ['app', '從主畫面打開開桌', '之後點圖示就能用。']],
};

const HomePicture = () => (
  <div className="home-picture" aria-hidden="true">{Array.from({ length: 8 }, (_, i) => (i === 5 ? <span key={i}><img src={file('icon-192.png?v=2')} alt="" /><b>開桌</b></span> : <i key={i} />))}</div>
);

function ScanMe() {
  const [qr, setQr] = useState('');
  useEffect(() => { QRCode.toDataURL(`${home()}#/me/notify`, { margin: 1, width: 320, color: { dark: '#23263a', light: '#ffffff' } }).then(setQr); }, []);
  return <div className="scan"><p>這一步在手機上做。用手機掃一下，就會打開這一頁。</p>{qr && <img src={qr} alt="用手機打開開桌的 QR Code" width="160" height="160" />}</div>;
}

function AddToHome({ email }) {
  const run = useAction();
  const { done, ask } = useInstall();
  const kind = device();
  if (done) return <Slip title="1. 加到主畫面" note="完成"><p>{installed() ? '你正在用主畫面的開桌。' : '加好了，之後從手機主畫面點開桌的圖示就能用。'}</p></Slip>;
  return (
    <Slip title="1. 加到主畫面" note="建議">
      <HomePicture />
      <p>像 App 一樣，點一下圖示就打開，不用再找連結。</p>
      {!email && (kind === 'apple' || kind === 'inside') && (
        <div className="hint"><b>先申請帳號</b><p>{kind === 'apple' ? '從主畫面打開' : '換到瀏覽器'}時要重新登入一次。沒有帳號的話，現在的資料帶不過去。</p><a className="btn" href="#/me/account">申請帳號</a></div>
      )}
      {kind === 'inside' && (insideApp() === 'LINE'
        ? <><p>你現在是從 LINE 裡面打開的，要先換到手機的瀏覽器。</p><a className="btn primary wide" href={outsideUrl()}>用瀏覽器打開</a></>
        : <><p>你現在是從別的 App 裡面打開的。請複製網址，貼到 Safari 或 Chrome 打開。</p><button className="btn primary wide" onClick={() => run(() => copyText(`${home()}#/me/notify`), '已複製網址')}>複製網址</button></>)}
      {ask && <button className="btn primary wide" disabled={run.busy} onClick={() => run.once(ask)}>加到主畫面</button>}
      {!ask && STEPS[kind] && <ol className="how-steps">{STEPS[kind].map(([icon, name, more]) => <li key={name}><span className="glyph" data-app={icon === 'app'}><Glyph name={icon} /></span><span><b>{name}</b>{more}</span></li>)}</ol>}
      {!ask && kind === 'computer' && <ScanMe />}
    </Slip>
  );
}

function TurnOn({ uid, tables }) {
  const run = useAction();
  const key = usePushKey();
  const [on, setOn] = useState(() => pushOn(uid));
  const support = pushSupport();
  const ids = tables.map((t) => t.id);
  return (
    <Slip title="2. 開啟通知" note={on ? '完成' : '建議'}>
      <p>這些時候會通知你：</p>
      <ul className="dots-list">{WHAT.map((w) => <li key={w}>{w}</li>)}</ul>
      {insideApp() ? <p className="hint">在這裡收不到通知，先照第 1 步換到瀏覽器。</p>
        : support === 'install' ? <p className="hint">先做完第 1 步，再從主畫面打開開桌，這裡就會出現「開啟通知」。</p>
          : support === 'none' ? <p className="hint">這個瀏覽器收不到通知，請改用 Chrome 或 Safari 打開。</p>
            : support === 'blocked' ? <p className="hint">通知被關掉了。請到{apple() ? '手機的「設定 → 通知 → 開桌」，打開「允許通知」' : '瀏覽器的網站設定，把開桌的「通知」改成「允許」'}，再重新打開開桌。</p>
              : key === undefined ? null : !key ? <p className="hint">現在連不上通知服務，請稍後再試。</p>
                : !on ? <button className="btn primary wide" disabled={run.busy} onClick={async () => setOn(await run.once(() => enablePush(uid, ids), '通知開好了'))}>開啟通知</button>
                  : <button className="btn" disabled={run.busy} onClick={async () => { if (await run.once(() => disablePush(uid, ids), '通知關掉了')) setOn(false); }}>關閉這台的通知</button>}
      {support === 'ok' && key && !on && <p className="muted">按下後，手機會問你要不要允許，請選「允許」。</p>}
    </Slip>
  );
}

/** 我的 → 主畫面和通知。 */
export const NotifySettings = ({ uid, email, tables }) => <><AddToHome email={email} /><TurnOn uid={uid} tables={tables} /></>;

const NO = 'kaizhuo-setup-no';
const refused = () => { try { return localStorage.getItem(NO) || ''; } catch { return 'home push'; } };
/** 大廳的提醒：先教加到主畫面，做完再提醒開通知。每一步按過「先不要」就不再出現。 */
export function SetupHint({ uid }) {
  const key = usePushKey();
  const { done } = useInstall();
  const [no, setNo] = useState(refused);
  const support = pushSupport();
  const todo = [
    !done && device() !== 'computer' && 'home',
    key && !pushOn(uid) && ['ok', 'blocked'].includes(support) && 'push',
  ];
  const step = todo.find((id) => id && !no.includes(id)); // 按掉第 1 步，還是會提醒第 2 步
  if (!step) return null;
  const skip = () => { const next = `${no} ${step}`; try { localStorage.setItem(NO, next); } catch { /* 無法儲存就算了 */ } setNo(next); };
  return (
    <section className="setup">
      {step === 'home' ? <img src={file('icon-192.png?v=2')} alt="" width="52" height="52" /> : <Disc name="notify" />}
      <p><b>{step === 'home' ? '把開桌加到主畫面' : '開啟通知'}</b>{step === 'home' ? '像 App 一樣，點一下就打開。' : '朋友揪你、傳訊息才不會漏掉。'}</p>
      <div className="row"><a className="btn primary" href="#/me/notify">{step === 'home' ? '教我加' : '去開啟'}</a><button className="btn" onClick={skip}>先不要</button></div>
    </section>
  );
}
