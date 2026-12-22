// 手機通知。金鑰放在伺服器；伺服器還沒設定好時，畫面上不會出現通知的選項。
import { useEffect, useState } from 'react';
import { auth } from './firebase.js';
import { savePush, removePush } from './store.js';

const KEY = 'kaizhuo-push';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };
const write = (value) => { try { if (value) localStorage.setItem(KEY, JSON.stringify(value)); else localStorage.removeItem(KEY); } catch { /* 無法儲存就算了 */ } };

const apple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
/** ok 可以開；install 要先加到主畫面（iPhone）；blocked 被關掉了；none 這個瀏覽器不支援。 */
export function pushSupport() {
  const able = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if (apple() && !installed()) return 'install';
  if (!able) return 'none';
  return Notification.permission === 'denied' ? 'blocked' : 'ok';
}

let asked;
const serverKey = () => (asked ||= fetch('/api/push').then((r) => (r.ok ? r.json() : {})).then((d) => d.key || '').catch(() => ''));
export function usePushKey() {
  const [key, setKey] = useState('');
  useEffect(() => { let live = true; serverKey().then((k) => live && setKey(k)); return () => { live = false; }; }, []);
  return key;
}

const bytes = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
export const pushOn = (uid) => read()?.uid === uid && pushSupport() === 'ok' && Notification.permission === 'granted';

export async function enablePush(uid, tableIds) {
  const key = await serverKey();
  if (await Notification.requestPermission() !== 'granted') throw Object.assign(new Error('denied'), { userMessage: '你沒有允許通知。要開的話，到瀏覽器的網站設定改成「允許」' });
  await navigator.serviceWorker.register('/sw.js');
  const worker = await navigator.serviceWorker.ready;
  const sub = (await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) })).toJSON();
  const mine = { endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth };
  await Promise.all(tableIds.map((tid) => savePush(tid, uid, mine)));
  write({ uid, sub: mine, tables: tableIds });
}

export async function disablePush(uid, tableIds) {
  const saved = read();
  write(null);
  const worker = await navigator.serviceWorker.getRegistration();
  await (await worker?.pushManager.getSubscription())?.unsubscribe();
  if (saved) await Promise.all(tableIds.map((tid) => removePush(tid, uid, saved.sub.endpoint)));
}

/** 要登記通知的地方：每一桌，加上情侶世界。 */
export const pushRooms = (tables, couple) => [...(tables || []), ...(couple ? [{ id: `c:${couple.id}` }] : [])];

/** 開通知之後才加入的桌，也要自動登記。 */
export function usePushSync(uid, tables) {
  const ids = (tables || []).map((t) => t.id).join();
  useEffect(() => {
    let timer;
    // 剛開的桌可能還沒存到雲端，第一次會被拒絕，所以隔幾秒再試
    const sync = async (tries) => {
      const saved = read();
      const missing = ids && pushOn(uid) ? ids.split(',').filter((tid) => !saved.tables.includes(tid)) : [];
      if (!missing.length) return;
      try {
        await Promise.all(missing.map((tid) => savePush(tid, uid, saved.sub)));
        if (read()) write({ ...saved, tables: ids.split(',') });
      } catch { if (tries) timer = setTimeout(sync, 1500, tries - 1); }
    };
    sync(5);
    return () => clearTimeout(timer);
  }, [uid, ids]);
}

/** 通知同桌的人。內容由伺服器照資料產生；送不出去也不影響正在做的事。回傳送到幾台裝置。 */
export async function notify(tid, kind, id = '') {
  try {
    if (!await serverKey()) return 0;
    const res = await fetch('/api/push', {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${await auth.currentUser.getIdToken()}` },
      body: JSON.stringify({ tid, kind, id }),
    });
    return res.ok ? (await res.json()).sent : 0;
  } catch (error) { console.error(error); return 0; }
}
