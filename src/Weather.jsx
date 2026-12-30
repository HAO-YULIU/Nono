// 旅程頁的天氣：還沒過、而且查得到預報的那幾天。
import { useEffect, useState } from 'react';
import { noonOf } from './diary.js';
import { placeOf } from './places.js';
import { dayText } from './ui.jsx';
import { forecastDays, getWeather, packTip } from './weather.js';

const CLOUD = 'M7 18h10a4 4 0 0 0 .6-7.950A6 6 0 0 0 6.100 9.600 4.300 4.300 0 0 0 7 18z';
const UP = 'M7 14h10a4 4 0 0 0 .6-7.950A6 6 0 0 0 6.100 5.600 4.300 4.300 0 0 0 7 14z';
const DRAW = {
  sun: <><circle cx="12" cy="12" r="4.800" fill="#f6a821" /><path d="M12 2.500v2.500M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300L7 7M17 17l1.700 1.700M18.700 5.300L17 7M7 17l-1.700 1.700" stroke="#f6a821" strokeWidth="2" strokeLinecap="round" /></>,
  cloud: <><circle cx="16.500" cy="8" r="4" fill="#f6a821" /><path d={CLOUD} fill="#b6c8d6" /></>,
  fog: <path d="M4 8h16M6 12h14M4 16h13" stroke="#93a9b8" strokeWidth="2.400" strokeLinecap="round" />,
  rain: <><path d={UP} fill="#93a9b8" /><path d="M8.500 17l-1 3M12.500 17l-1 3M16.500 17l-1 3" stroke="#257de0" strokeWidth="2" strokeLinecap="round" /></>,
  snow: <><path d={UP} fill="#b6c8d6" /><path d="M8 18.500h.01M12 20.500h.01M16 18.500h.01" stroke="#4a9fe0" strokeWidth="3" strokeLinecap="round" /></>,
  storm: <><path d={UP} fill="#7b8c9c" /><path d="M12.500 14l-3 4.500h4l-2 4" fill="none" stroke="#f6a821" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></>,
};

export function Weather({ trip, now }) {
  const place = placeOf(trip);
  const range = forecastDays(trip, now);
  const key = range && `${place.name} ${range.from} ${range.to}`;
  const [state, setState] = useState({});
  useEffect(() => { let live = true; if (key) getWeather(place, range).then((days) => live && setState({ key, days })); return () => { live = false; }; }, [key]);
  const days = state.key === key ? state.days : undefined;
  if (!key || days === null) return null;
  return (
    <section className="slip weather" aria-label={`${place.name}的天氣`}>
      <h2 className="sub">{place.name}天氣{days && <small>{packTip(days)}</small>}</h2>
      <ol>{(days || Array.from({ length: 5 }, (_, i) => ({ day: `wait${i}` }))).map((d) => (
        <li key={d.day}>{d.icon ? <><span>{dayText(noonOf(d.day)).replace(/（週?(.)）/, ' $1')}</span><svg viewBox="0 0 24 24" fill="none" role="img" aria-label={d.name}>{DRAW[d.icon]}</svg><b className="num">{d.high}°<small> {d.low}°</small></b><small className="num wet">{d.wet === null ? '' : `雨 ${d.wet}%`}</small></> : <span>…</span>}</li>))}</ol>
      <small>{place.guessed && `旅程名稱沒有寫城市，先看${place.name}。`}資料來自 <a className="plain-link" href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a></small>
    </section>
  );
}
