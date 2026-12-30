import test from 'node:test';
import assert from 'node:assert/strict';
import { noonOf } from '../src/diary.js';
import { placeOf } from '../src/places.js';
import { parseSay, wordNumber } from '../src/say.js';
import { forecastDays, getWeather, packTip, parseWeather } from '../src/weather.js';

const people = [['me', '小明'], ['w', 'Weichi'], ['c', '吉伊'], ['t', '兔兔'], ['h', '小八']].map(([id, name]) => ({ id, name }));
const trip = { name: '日本東京跨年', currency: 'JPY', start: '2026-12-26', end: '2027-01-03' };
const say = (text) => parseSay(text, { people, me: 'me', trip, now: noonOf('2026-12-30') });
const all = ['me', 'w', 'c', 't', 'h'];

test('一句話記帳：老師的 5 筆支出都能用說的', () => {
  assert.deepEqual(say('12/26 Weichi 付成田特快車票 15,700 円大家分'), { date: '2026-12-26', payerId: 'w', eaters: all, amount: '15700', name: '成田特快車票' });
  assert.deepEqual(say('12月28日兔兔付了敘敘院燒肉35500全部人平分'), { date: '2026-12-28', payerId: 't', eaters: all, amount: '35500', name: '敘敘院燒肉' });
  assert.deepEqual(say('昨天吉伊買富士山娃娃 20500，不含 Weichi'), { date: '2026-12-29', payerId: 'c', eaters: ['me', 'c', 't', 'h'], amount: '20500', name: '富士山娃娃' });
  assert.deepEqual(say('12/31 迪士尼樂園門票 39800 兔兔先付，除了小八都要分'), { date: '2026-12-31', payerId: 't', eaters: ['me', 'w', 'c', 't'], amount: '39800', name: '迪士尼樂園門票' });
  assert.deepEqual(say('1/1 我付開運御守5000，只有我跟Weichi分'), { date: '2027-01-01', payerId: 'me', eaters: ['me', 'w'], amount: '5000', name: '開運御守' });
});

test('一句話記帳：沒說的欄位不亂猜，由表單用預設值', () => {
  assert.deepEqual(say('拉麵 980'), { amount: '980', name: '拉麵' });
  assert.deepEqual(say('便利商店'), { name: '便利商店' });
  assert.deepEqual(say('今天計程車三千二百元'), { date: '2026-12-30', amount: '3200', name: '計程車' });
  assert.equal(say('7-11 買飲料 650 日圓').amount, '650');
  assert.deepEqual(say(''), {});
});

test('口語數字', () => {
  for (const [text, n] of [['三萬五千五', 35500], ['一千二', 1200], ['3萬5', 35000], ['一百零二', 102], ['兩萬', 20000], ['十五', 15], ['三千二百', 3200]]) assert.equal(wordNumber(text), n, text);
});

test('目的地：先看名稱，再看幣別', () => {
  assert.equal(placeOf(trip).name, '東京');
  assert.equal(placeOf({ name: '畢業旅行', currency: 'KRW' }).name, '首爾');
  assert.equal(placeOf({ name: '畢業旅行', currency: 'KRW' }).guessed, true);
  assert.equal(placeOf({ name: '巴黎蜜月', currency: 'EUR' }).scene, 'EUR');
});

test('天氣：只查還沒過、16 天以內的日子', () => {
  assert.deepEqual(forecastDays(trip, noonOf('2026-12-30')), { from: '2026-12-30', to: '2027-01-03' });
  assert.deepEqual(forecastDays(trip, noonOf('2026-12-15')), { from: '2026-12-26', to: '2026-12-30' });
  assert.equal(forecastDays(trip, noonOf('2026-11-01')), null);
  assert.equal(forecastDays(trip, noonOf('2027-01-04')), null);
});

const reply = { daily: { time: ['2026-12-30', '2026-12-31'], weather_code: [0, 71], temperature_2m_max: [10.6, 5.2], temperature_2m_min: [1.4, -0.6], precipitation_probability_max: [0, 80] } };
test('天氣：整理成看得懂的資料，查不到回傳 null', async () => {
  const days = parseWeather(reply);
  assert.deepEqual(days[1], { day: '2026-12-31', icon: 'snow', name: '下雪', high: 5, low: -1, wet: 80 });
  assert.match(packTip(days), /-1 到 11 度，要帶厚外套；有 1 天/);
  assert.equal((await getWeather(placeOf(trip), { from: '2026-12-30', to: '2026-12-31' }, { fetcher: async () => ({ ok: true, json: async () => reply }) })).length, 2);
  assert.equal(await getWeather(placeOf(trip), { from: 'a', to: 'b' }, { fetcher: async () => { throw new Error('斷線'); } }), null);
  assert.throws(() => parseWeather({}));
});
