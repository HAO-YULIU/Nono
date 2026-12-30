// 記帳、固定支出、存錢、打卡和情侶世界的計算。全部用台灣時間。
import { dayNumber, taiwan, taiwanMidnight } from './time.js';

export const CATS = [['food', '吃喝'], ['ride', '交通'], ['shop', '購物'], ['fun', '娛樂'], ['life', '生活'], ['meet', '聚會'], ['other', '其他']];
export const IN_CATS = [['pay', '薪資'], ['bonus', '獎金'], ['invest', '投資'], ['gift', '禮金'], ['income', '其他收入']];
export const catName = (id) => ([...CATS, ...IN_CATS].find(([key]) => key === id) || CATS.at(-1))[1];
const IN_WORDS = [['pay', /薪|打工|工讀|家教|時薪/], ['bonus', /獎|分紅|年終/], ['invest', /股|利息|配息|投資/], ['gift', /紅包|禮金|零用|生活費/]];
export const guessInCat = (name) => IN_WORDS.find(([, re]) => re.test(name))?.[0] || 'income';
const WORDS = [
  ['food', /早餐|午餐|晚餐|宵夜|飲料|咖啡|奶茶|便當|飯|麵|鍋|餐|水果|點心|零食|蛋糕|燒烤|壽司|吃|喝/],
  ['ride', /交通|捷運|公車|火車|高鐵|計程車|加油|停車|悠遊卡|機車|車票|機票|YouBike|Uber/i],
  ['fun', /電影|唱歌|卡拉|KTV|遊戲|演唱會|展覽|門票|桌遊|旅遊|住宿|Netflix|Spotify/i],
  ['life', /房租|水電|電費|水費|瓦斯|網路|電話費|手機費|衛生紙|洗衣|剪髮|看醫生|藥|學費|保險/],
  ['shop', /衣|鞋|褲|包包|書|文具|蝦皮|禮物|保養|化妝/],
];
/** 照名稱猜分類，猜不到就是「其他」；使用者可以自己改。 */
export const guessCat = (name) => WORDS.find(([, re]) => re.test(name))?.[0] || 'other';

export const monthKey = (ms) => { const { year, month } = taiwan(ms); return year * 12 + month - 1; };
export const monthParts = (key) => ({ year: Math.floor(key / 12), month: (key % 12) + 1 });
export const daysIn = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();
const two = (n) => String(n).padStart(2, '0');
/** 給日期欄位用的 2026-12-22 */
export const dateInput = (ms) => { const { year, month, day } = taiwan(ms); return `${year}-${two(month)}-${two(day)}`; };
/** 日期欄位的值換成那天中午；不是真的日期就回傳 NaN。 */
export const noonOf = (value) => (/^\d{4}-\d{2}-\d{2}$/.test(value) ? Date.parse(`${value}T12:00:00+08:00`) : NaN);

/** 真的花掉的錢：收入和「還清」都不算。 */
export const isSpend = (e) => !e.kind;
const sum = (list) => list.reduce((total, e) => total + e.amount, 0);

/** 某個月的整理：總額、每天、各分類，以及跟上個月同一天為止的比較。 */
export function monthReport(entries, key, now = Date.now(), limit = 0) {
  const inMonth = entries.filter((e) => monthKey(e.createdAt) === key);
  const spends = inMonth.filter(isSpend);
  const spent = sum(spends);
  const { year, month } = monthParts(key);
  const today = taiwan(now);
  const current = key === monthKey(now);
  const days = [...new Set(inMonth.map((e) => dayNumber(e.createdAt)))].sort((a, b) => b - a).map((day) => {
    const items = inMonth.filter((e) => dayNumber(e.createdAt) === day).reverse();
    return { day, at: items[0].createdAt, items, total: sum(items.filter(isSpend)) };
  });
  const cats = CATS.map(([id, name]) => ({ id, name, total: sum(spends.filter((e) => (e.cat || 'other') === id)) })).filter((c) => c.total > 0).sort((a, b) => b.total - a.total);
  const last = entries.filter((e) => isSpend(e) && monthKey(e.createdAt) === key - 1 && (!current || taiwan(e.createdAt).day <= today.day));
  const restDays = daysIn(year, month) - today.day + 1;
  return {
    spent, earned: sum(inMonth.filter((e) => e.kind === 'in')), days, cats, last: sum(last),
    today: current ? sum(spends.filter((e) => dayNumber(e.createdAt) === dayNumber(now))) : 0,
    left: limit ? limit - spent : null,
    perDay: limit && current ? Math.max(0, Math.floor((limit - spent) / restDays)) : 0,
  };
}

/** 最近幾個月的收入和支出，由舊到新；以 key 那個月為最後一個月。 */
export function incomeVsSpend(entries, key, count = 6) {
  return Array.from({ length: count }, (_, i) => key - count + 1 + i).map((k) => {
    const list = entries.filter((e) => monthKey(e.createdAt) === k);
    return { key: k, month: monthParts(k).month, earned: sum(list.filter((e) => e.kind === 'in')), spent: sum(list.filter(isSpend)) };
  });
}

/** 最近常記的項目，點一下就填好。 */
export function frequent(entries, now = Date.now()) {
  const map = new Map();
  for (const e of entries) {
    if (!isSpend(e) || e.fixed || e.createdAt < now - 60 * 86400000) continue;
    map.set(e.name, { name: e.name, amount: e.amount, cat: e.cat || 'other', count: (map.get(e.name)?.count || 0) + 1 });
  }
  return [...map.values()].filter((x) => x.count > 1).sort((a, b) => b.count - a.count).slice(0, 4);
}

/** 固定支出這個月的狀態。每月 31 號的項目，在小月算最後一天。 */
export function fixedState(fix, entries, now = Date.now()) {
  const key = monthKey(now);
  const { year, month, day } = taiwan(now);
  const due = Math.min(fix.day, daysIn(year, month));
  const paid = entries.some((e) => e.fixed === fix.id && monthKey(e.createdAt) === key);
  return { paid, due, left: due - day, at: due < day ? taiwanMidnight(year, month, due) + 12 * 3600000 : now };
}

/** 打卡：連續幾天、這個月幾次。今天還沒打不算中斷。 */
export function habitStats(marks, habit, now = Date.now()) {
  const days = new Set(marks.filter((m) => m.habit === habit).map((m) => m.day));
  const today = dayNumber(now);
  let streak = 0;
  for (let d = days.has(today) ? today : today - 1; days.has(d); d -= 1) streak += 1;
  const { day } = taiwan(now);
  return { days, streak, month: [...days].filter((d) => d > today - day && d <= today).length };
}

/** 清單的期限。 */
export function dueText(ms, now = Date.now()) {
  const n = dayNumber(ms) - dayNumber(now);
  if (n < 0) return `過了 ${-n} 天`;
  return ['今天', '明天', '後天'][n] || `${n} 天後`;
}

/* ---------- 情侶世界 ---------- */

export const SPLITS = [['half', '一人一半'], ['none', '不用分'], ['all', '全算對方'], ['own', '自己填']];
/** 沒先付的那個人要分擔多少。除不盡的 1 元由先付的人出。 */
export const partOf = (mode, amount, own = 0) => ({ half: Math.floor(amount / 2), none: 0, all: amount })[mode] ?? own;
/** 正數代表對方要給我，負數代表我要給對方。 */
export const balanceOf = (entries, me) => entries.reduce((total, e) => total + (e.payer === me ? 1 : -1) * (e.owe || 0), 0);

/** 在一起第幾天，當天算第 1 天；還沒設定或還沒到就是 0。 */
export const dayTogether = (since, now = Date.now()) => (since ? Math.max(0, dayNumber(now) - dayNumber(noonOf(since)) + 1) : 0);

/** 每年這一天，下一次是哪天。2/29 在平年算 2/28。 */
function nextYearly(month, day, now) {
  const { year } = taiwan(now);
  const on = (y) => taiwanMidnight(y, month, Math.min(day, daysIn(y, month))) + 12 * 3600000;
  const at = dayNumber(on(year)) >= dayNumber(now) ? on(year) : on(year + 1);
  return { at, year: taiwan(at).year };
}
/** 接下來的日子：每 100 天、週年、生日和自己加的，由近到遠。 */
export function comingDays({ since, people = [], days = [] }, now = Date.now()) {
  const list = [];
  const nth = dayTogether(since, now);
  if (nth) {
    const next = Math.ceil(nth / 100) * 100;
    list.push({ id: 'hundred', name: `在一起 ${next} 天`, at: noonOf(since) + (next - 1) * 86400000 });
    const [y, m, d] = since.split('-').map(Number);
    let year = nextYearly(m, d, now);
    if (year.year === y) year = nextYearly(m, d, year.at + 86400000); // 今天才在一起，下一個就是明年
    list.push({ id: 'year', name: `${year.year - y} 週年`, at: year.at });
  }
  for (const p of people) if (p.birthday) list.push({ id: `b-${p.id}`, name: `${p.name}的生日`, at: nextYearly(...p.birthday.split('-').map(Number), now).at });
  for (const x of days) {
    const [, m, d] = x.date.split('-').map(Number);
    const at = x.yearly ? nextYearly(m, d, now).at : noonOf(x.date);
    if (dayNumber(at) >= dayNumber(now)) list.push({ id: x.id, name: x.name, at, own: x });
  }
  return list.map((x) => ({ ...x, left: dayNumber(x.at) - dayNumber(now) })).sort((a, b) => a.left - b.left);
}

export const QUESTIONS = [
  '今天最想跟我分享的一件事？', '第一次見面時，你注意到我什麼？', '最近哪一刻讓你覺得很幸福？', '下次約會最想去哪裡？', '你最喜歡我們一起做的哪件事？',
  '有什麼小事，我做了會讓你開心？', '最近壓力最大的是什麼？我可以怎麼幫忙？', '如果明天一起放假，想怎麼過？', '我說過哪句話讓你一直記得？', '最想跟我一起學會什麼？',
  '你覺得我們最像的地方是什麼？', '你覺得我們最不一樣的地方是什麼？', '最近吃過最好吃的東西是什麼？', '一年後，希望我們一起完成什麼？', '你累的時候，最想被怎麼對待？',
  '我做過哪件事讓你很感動？', '如果開一間店，我們會賣什麼？', '小時候的夢想是什麼？', '最想帶我回去看的地方是哪裡？', '你最喜歡我的哪個習慣？',
  '哪一首歌會讓你想到我？', '最近一次偷偷笑是因為什麼？', '你想再去一次哪次約會？', '今天幫自己打幾分？為什麼？', '你希望我們多花時間在什麼事上？',
  '有什麼事你一直想說，但還沒說？', '你理想中的週末早上是什麼樣子？', '如果一起養寵物，要養什麼？取什麼名字？', '你最近最感謝我什麼？', '下一個想一起存錢買的東西是什麼？',
];
/** 每天一題，兩個人看到同一題。 */
export const questionOf = (day) => QUESTIONS[((day % QUESTIONS.length) + QUESTIONS.length) % QUESTIONS.length];
