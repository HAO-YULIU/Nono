// 全站一律用台灣時間（UTC+8，沒有日光節約），不看裝置設定的時區。
const OFFSET = 8 * 3600000;

export function taiwan(ms = Date.now()) {
  const d = new Date(ms + OFFSET);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes() };
}
/** 台灣某天 0 點的時間戳。 */
export const taiwanMidnight = (year, month, day) => Date.UTC(year, month - 1, day) - OFFSET;
/** 日曆日編號，相減就是差幾天。 */
export const dayNumber = (ms) => Math.floor((ms + OFFSET) / 86400000);
/** datetime-local 欄位的值，當成台灣時間解讀。 */
export const fromInput = (value) => Date.parse(`${value}+08:00`);
export const clockText = (ms) => {
  const { hour, minute } = taiwan(ms);
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
};

export const PHASES = { morning: '早晨', day: '白天', dusk: '傍晚', night: '晚上' };
export function phaseOf(ms) {
  const { hour, minute } = taiwan(ms);
  const t = hour + minute / 60;
  if (t < 5 || t >= 18.5) return 'night';
  if (t < 9) return 'morning';
  return t < 16.5 ? 'day' : 'dusk';
}
