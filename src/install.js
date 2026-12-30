// 加到主畫面：判斷手機種類，並記住瀏覽器給的「安裝」按鈕。
import { useEffect, useState } from 'react';
import { home } from './site.js';

const UA = navigator.userAgent;
export const apple = () => /iPhone|iPad|iPod/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
/** LINE、IG、FB 裡面打開的網頁不能加到主畫面，也收不到通知。 */
export const insideApp = () => (/ Line\//i.test(UA) ? 'LINE' : /Instagram|FBAN|FBAV|Threads|Barcelona/.test(UA) ? 'app' : '');
export const device = () => (insideApp() ? 'inside' : apple() ? 'apple' : /Android/i.test(UA) ? 'android' : 'computer');
/** LINE 看到這個參數，會改用手機的瀏覽器打開。 */
export const outsideUrl = () => `${home()}?openExternalBrowser=1#/me/notify`;

const KEY = 'kaizhuo-installed';
const saved = () => { try { return !!localStorage.getItem(KEY); } catch { return false; } };
let offer = null; // 這個事件很早就會來，所以一載入就先接住
const watchers = new Set();
const tellAll = () => watchers.forEach((f) => f());
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  offer = e;
  try { localStorage.removeItem(KEY); } catch { /* 無法儲存就算了 */ } // 還能安裝，代表沒裝或已經移除
  tellAll();
});
addEventListener('appinstalled', () => {
  offer = null;
  try { localStorage.setItem(KEY, '1'); } catch { /* 無法儲存就算了 */ }
  tellAll();
});

/** done：已經在主畫面；ask：有的話，按一下就能裝（Android 和電腦的 Chrome）。 */
export function useInstall() {
  const [, redraw] = useState(0);
  useEffect(() => { const f = () => redraw((n) => n + 1); watchers.add(f); return () => watchers.delete(f); }, []);
  const ask = offer && (async () => { const now = offer; offer = null; now.prompt(); await now.userChoice; tellAll(); });
  return { done: installed() || saved(), ask };
}
