// 目的地天氣：Open-Meteo 的公開資料，不用金鑰。只送出城市的座標，不會送出旅程內容。
import { dateInput } from './diary.js';

const KEY = 'kaizhuo-weather';
const HOUR = 3600000;
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const plus = (day, n) => dateInput(Date.parse(`${day}T12:00:00+08:00`) + n * 86400000);

// 世界氣象組織的天氣代碼，合成幾種看得懂的
const KINDS = [['sun', '晴天', 1], ['cloud', '多雲', 3], ['fog', '有霧', 48], ['rain', '下雨', 67], ['snow', '下雪', 77], ['rain', '陣雨', 82], ['snow', '陣雪', 86], ['storm', '雷雨', 99]];
export const weatherOf = (code) => { const [icon, name] = KINDS.find(([, , max]) => code <= max) || KINDS[1]; return { icon, name }; };

/** 旅程裡查得到預報的日子：最多從今天起 16 天。都查不到就回傳 null。 */
export function forecastDays({ start, end }, now = Date.now()) {
  const today = dateInput(now);
  const from = start > today ? start : today;
  const to = end < plus(today, 15) ? end : plus(today, 15);
  return from <= to ? { from, to } : null;
}

export function parseWeather({ daily }) {
  if (!daily?.time?.length) throw new Error('沒有天氣');
  return daily.time.map((day, i) => ({
    day, ...weatherOf(daily.weather_code[i]), high: Math.round(daily.temperature_2m_max[i]), low: Math.round(daily.temperature_2m_min[i]), wet: daily.precipitation_probability_max?.[i] ?? null,
  })).filter((d) => Number.isFinite(d.high) && Number.isFinite(d.low));
}

/** 查不到就用三天內存過的；都沒有是 null。 */
export async function getWeather(place, { from, to }, { fetcher = fetch, now = Date.now() } = {}) {
  const id = `${place.name} ${from} ${to}`;
  const saved = read()[id];
  if (saved && now - saved.got < 3 * HOUR) return saved.days;
  try {
    const res = await fetcher(`https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&start_date=${from}&end_date=${to}`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const days = parseWeather(await res.json());
    const old = Object.entries(read()).sort((a, b) => b[1].got - a[1].got).slice(0, 5);
    try { localStorage.setItem(KEY, JSON.stringify({ ...Object.fromEntries(old), [id]: { days, got: now } })); } catch { /* 無法儲存就算了 */ }
    return days;
  } catch (error) {
    console.warn('天氣讀取失敗', error.message);
    return saved && now - saved.got < 72 * HOUR ? saved.days : null;
  }
}
/** 給一句提醒：最冷、最熱和會不會下雨。 */
export function packTip(days) {
  if (!days?.length) return '';
  const low = Math.min(...days.map((d) => d.low));
  const high = Math.max(...days.map((d) => d.high));
  const wet = days.filter((d) => ['rain', 'storm', 'snow'].includes(d.icon) || d.wet >= 50).length;
  return `${low} 到 ${high} 度，${low < 8 ? '要帶厚外套' : low < 16 ? '帶件外套' : high >= 30 ? '會熱，記得防曬' : '穿著舒服就好'}${wet ? `；有 ${wet} 天可能下雨或下雪，帶把傘` : ''}。`;
}
