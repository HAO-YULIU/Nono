// 旅程的計算：統計、結算和信用卡海外回饋。金額都是該幣別的最小單位整數。
import { balances, billShares, billTotal, settle, toCsv } from './logic.js';
import { noonOf } from './diary.js';
import { currencyName, fromMinor, toTwd } from './rates.js';

export const TRIP_CATS = [['move', '交通'], ['eat', '美食'], ['stay', '住宿'], ['ticket', '門票'], ['buy', '購物'], ['etc', '其他']];
export const tripCat = (id) => (TRIP_CATS.find(([c]) => c === id) || TRIP_CATS.at(-1))[1];
const WORDS = [
  ['ticket', /門票|樂園|迪士尼|環球|展|美術館|博物館|晴空塔|纜車/], ['stay', /住宿|飯店|旅館|民宿|酒店|hotel|airbnb/i],
  ['move', /車票|特快|新幹線|地鐵|電車|巴士|公車|計程車|機票|租車|加油|西瓜卡|suica|JR|uber/i],
  ['eat', /餐|燒肉|拉麵|壽司|咖啡|早餐|宵夜|居酒屋|火鍋|甜點|飲料|吃|麵|飯/], ['buy', /娃娃|伴手禮|御守|藥妝|衣|鞋|紀念品|購物|唐吉|禮物/],
];
export const guessTripCat = (name) => WORDS.find(([, re]) => re.test(name))?.[0] || 'etc';

export const cleanEmail = (text) => text.normalize('NFKC').trim().toLowerCase();
export const goodEmail = (text) => /^[^\s@,;"<>]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(text);

export function checkTrip({ name, start, end, currency }) {
  if (!name.trim()) return '請輸入旅程名稱';
  if (Number.isNaN(noonOf(start)) || Number.isNaN(noonOf(end))) return '請選開始和結束的日期';
  if (end < start) return '結束日期不能比開始日期早';
  if ((noonOf(end) - noonOf(start)) / 86400000 > 365) return '一趟旅程最多一年，請確認年份';
  return currency ? '' : '請選幣別';
}
export const tripDays = ({ start, end }) => Math.round((noonOf(end) - noonOf(start)) / 86400000) + 1;
/** 成員依加入順序；自己是用帳號或綁定的 Email 認的。 */
export const tripPeople = (trip) => Object.entries(trip.people).map(([id, p]) => ({ id, ...p })).sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1));
export const whoAmI = (trip, { uid, email }) => (trip.people[uid] ? uid : Object.keys(trip.people).find((id) => email && trip.people[id].email === cleanEmail(email)) || '');

/** 一筆支出存成帳單的樣子，跟聚會分帳用同一套計算。custom 是每個人各付多少。 */
export const splitItems = (name, amount, eaters, custom) => (custom
  ? eaters.filter((id) => custom[id] > 0).map((id) => ({ name, amount: custom[id], eaters: [id] }))
  : [{ name, amount, eaters }]);
export const eatersOf = (bill) => [...new Set(bill.items.flatMap((it) => it.eaters))];
export const isCustom = (bill) => bill.items.length > 1 || (bill.items.length === 1 && !!bill.custom);

/** 結算：先算每個人的淨額，再用最少的轉帳還清。已經還的會先扣掉。 */
export function settleTrip(bills, paid, ids) {
  const net = balances(bills, paid, ids);
  return { net, transfers: settle(net, ids) };
}
export function memberTotals(bills, ids) {
  const rows = Object.fromEntries(ids.map((id) => [id, { paid: 0, share: 0 }]));
  for (const bill of bills) {
    rows[bill.payerId].paid += billTotal(bill);
    for (const [id, n] of Object.entries(billShares(bill, ids))) rows[id].share += n;
  }
  return rows;
}
const group = (bills, key) => bills.reduce((map, b) => ({ ...map, [key(b)]: (map[key(b)] || 0) + billTotal(b) }), {});
export function tripStats(bills) {
  const cats = group(bills, (b) => b.cat || 'etc');
  const days = group(bills, (b) => b.date);
  return {
    total: bills.reduce((t, b) => t + billTotal(b), 0),
    cats: TRIP_CATS.map(([id, name]) => ({ id, name, total: cats[id] || 0 })).filter((c) => c.total).sort((a, b) => b.total - a.total),
    days: Object.entries(days).map(([day, total]) => ({ day, total })).sort((a, b) => (a.day < b.day ? -1 : 1)),
  };
}

/** 刷一筆海外消費：台幣金額、銀行收的海外手續費、拿到的回饋。left 是還能拿多少回饋，沒有上限就是 Infinity。 */
export function swipe(card, twd, left = card.cap || Infinity) {
  const fee = Math.round((twd * card.fee) / 100);
  const full = Math.round((twd * card.rate) / 100);
  const back = Math.min(full, Math.max(0, left));
  return { twd, fee, full, back, capped: back < full, net: back - fee, pay: twd + fee - back };
}
/** 每張卡刷了多少、回饋多少；依日期先後扣上限。rateOf(bill) 是那一筆的匯率，還不知道就是 0。 */
export function cardReport(cards, bills, currency, rateOf) {
  const order = [...bills].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt));
  return cards.map((card) => {
    let left = card.cap || Infinity;
    const rows = order.filter((b) => b.cardId === card.id && rateOf(b) > 0).map((bill) => {
      const r = swipe(card, toTwd(billTotal(bill), currency, rateOf(bill)), left);
      left -= r.back;
      return { bill, ...r };
    });
    const total = (k) => rows.reduce((t, r) => t + r[k], 0);
    return { card, rows, twd: total('twd'), fee: total('fee'), back: total('back'), net: total('net'), left };
  });
}
/** 同一筆錢刷哪張卡最划算：實際付出最少的在前面。reports 用來知道每張卡的上限還剩多少。 */
export const bestCard = (reports, twd) => reports.map(({ card, left }) => ({ card, ...swipe(card, twd, left) })).sort((a, b) => a.pay - b.pay);

export function tripCsv(trip, bills, cards, rateOf) {
  const people = tripPeople(trip);
  const ids = people.map((p) => p.id);
  const nameOf = (id) => people.find((p) => p.id === id)?.name || '';
  return toCsv([
    ['日期', '項目', '分類', '付款人', `金額（${currencyName(trip.currency)}）`, '匯率', '約合台幣', '刷哪張卡', ...people.map((p) => `${p.name}應付`)],
    ...[...bills].sort((a, b) => (a.date < b.date ? -1 : 1)).map((b) => {
      const shares = billShares(b, ids);
      const rate = rateOf(b);
      return [b.date, b.name, tripCat(b.cat), nameOf(b.payerId), fromMinor(billTotal(b), trip.currency), rate || '', rate ? toTwd(billTotal(b), trip.currency, rate) : '', cards.find((c) => c.id === b.cardId)?.name || '', ...ids.map((id) => fromMinor(shares[id], trip.currency))];
    }),
  ]);
}
