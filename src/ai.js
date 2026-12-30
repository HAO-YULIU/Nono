// 請 Google 的 AI（Gemini，透過 Firebase AI Logic）看照片或寫建議。金鑰放在 Firebase，不在網頁裡。
// Google 規定要搭配 App Check，確認是從我們的網站送出的。APP_CHECK_KEY 是公開的網站代碼，不是密碼；留空的話，AI 的按鈕不會出現。
import { app } from './firebase.js';

const APP_CHECK_KEY = '6Lc8z1QuAAAAACaeGgmvjLyhxa47EZE02WEBEjsZ';
const TEST = !!import.meta.env?.VITE_EMULATOR;
export const hasAI = TEST || !!APP_CHECK_KEY;
// 實測第一個約 2 秒，第二個要 20 秒以上；第一個忙不過來或額度用完，才換第二個
const MODELS = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'];

let ready;
const load = () => {
  ready ||= (async () => {
    const [ai, check] = await Promise.all([import('firebase/ai'), import('firebase/app-check')]);
    if (!TEST) check.initializeAppCheck(app, { provider: new check.ReCaptchaEnterpriseProvider(APP_CHECK_KEY), isTokenAutoRefreshEnabled: true });
    return { ai, home: ai.getAI(app, { backend: new ai.GoogleAIBackend() }) };
  })();
  ready.catch(() => { ready = null; });
  return ready;
};

/** makeSchema(Schema) 回傳答案的格式；parts 是文字或圖片。回傳整理好的 JSON，失敗就丟出看得懂的原因。 */
export async function askAI(makeSchema, parts) {
  const fail = (userMessage) => Object.assign(new Error(userMessage), { userMessage });
  if (!navigator.onLine) throw fail('現在沒有網路，連上再試');
  const { ai, home } = await load().catch(() => { throw fail('AI 沒有載入成功，請再試一次'); });
  let last;
  for (const model of MODELS) {
    try {
      const { response } = await ai.getGenerativeModel(home, { model, generationConfig: { responseMimeType: 'application/json', responseSchema: makeSchema(ai.Schema) } }, { timeout: 30000 }).generateContent(parts);
      return JSON.parse(response.text());
    } catch (error) { last = error; console.warn('AI 沒有回答', model, error.message); }
  }
  throw fail(/429|quota/i.test(last?.message) ? '今天的免費 AI 次數用完了，明天再試' : 'AI 現在沒有回答，請等一下再試');
}

/** 照片縮小再送，快很多，也不會帶著拍照地點。 */
export async function photoPart(file, size = 1600) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, size / Math.max(image.width, image.height));
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(image.width * scale), height: Math.round(image.height * scale) });
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  return { inlineData: { mimeType: 'image/jpeg', data: canvas.toDataURL('image/jpeg', 0.85).split(',')[1] } };
}
const OK = 'ai-ok';
export const agreed = () => { try { return localStorage.getItem(OK) === '1'; } catch { return false; } };
export const agree = () => { try { localStorage.setItem(OK, '1'); } catch { /* 下次再問 */ } };
