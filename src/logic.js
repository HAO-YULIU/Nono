// 分帳與結算的純計算，不碰資料庫，方便測試。金額一律是整數元。
import { dayNumber, taiwan, taiwanMidnight } from './time.js';

/** 把 total 依 weights 比例分成整數；餘數先給小數最大的人，同分依順序。 */
export function allocate(total, weights) {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum === 0) return weights.map(() => 0);
  const shares = weights.map((w) => Math.floor((total * w) / sum));
  const left = total - shares.reduce((a, b) => a + b, 0);
  weights
    .map((w, i) => ({ i, rest: (total * w) % sum }))
    .sort((a, b) => b.rest - a.rest || a.i - b.i)
    .slice(0, left)
    .forEach(({ i }) => shares[i]++);
  return shares;
}

export const itemsTotal = (bill) => bill.items.reduce((sum, item) => sum + item.amount, 0);

export const billTotal = (bill) => itemsTotal(bill) + (bill.service || 0) - (bill.discount || 0);

/** 回傳 { 成員id: 應付金額 }。ids 的順序就是加入順序。 */
export function billShares(bill, ids) {
  const subtotal = ids.map(() => 0);
  for (const item of bill.items) {
    allocate(item.amount, ids.map((id) => (item.eaters.includes(id) ? 1 : 0))).forEach((v, i) => {
      subtotal[i] += v;
    });
  }
  const shares = allocate(billTotal(bill), subtotal);
  return Object.fromEntries(ids.map((id, i) => [id, shares[i]]));
}

/** 把沒來的人從每道菜扣掉；emptied 是扣掉後沒人分的菜名。 */
export function removeEater(items, id) {
  const next = items.map((item) => ({ ...item, eaters: item.eaters.filter((x) => x !== id) }));
  return { items: next, emptied: next.filter((item) => !item.eaters.length).map((item) => item.name) };
}

/** 帳單的付款人是公費時用的代號。 */
export const POOL = 'pool';

/** 公費：每人交的錢扣掉自己在公費帳單的份，合計就是餘額。 */
export function poolStatus(entries, bills, ids) {
  const left = Object.fromEntries(ids.map((id) => [id, 0]));
  for (const e of entries) left[e.who] += e.amount;
  for (const bill of bills.filter((b) => b.payerId === POOL)) {
    for (const [id, share] of Object.entries(billShares(bill, ids))) left[id] -= share;
  }
  return { left, total: Object.values(left).reduce((a, b) => a + b, 0) };
}

/** 正數代表該收回，負數代表該付出。已還的轉帳也算進去。 */
export function balances(bills, paidTransfers, ids) {
  const net = Object.fromEntries(ids.map((id) => [id, 0]));
  for (const bill of bills) {
    if (bill.payerId === POOL) continue; // 公費付的，不算誰欠誰
    net[bill.payerId] += billTotal(bill);
    for (const [id, share] of Object.entries(billShares(bill, ids))) net[id] -= share;
  }
  for (const t of paidTransfers) {
    net[t.from] += t.amount;
    net[t.to] -= t.amount;
  }
  return net;
}

/** 每次讓欠最多的人付給該收最多的人。 */
export function settle(net, ids) {
  const left = { ...net };
  const transfers = [];
  for (;;) {
    const to = ids.reduce((a, b) => (left[b] > left[a] ? b : a));
    const from = ids.reduce((a, b) => (left[b] < left[a] ? b : a));
    const amount = Math.min(left[to], -left[from]);
    if (amount <= 0) return transfers;
    transfers.push({ from, to, amount });
    left[to] -= amount;
    left[from] += amount;
  }
}

/** 帳單在結算後被改過時，未還的轉帳會跟目前餘額對不上。 */
export function needsSettling(bills, transfers, ids) {
  const net = balances(bills, transfers, ids);
  return ids.some((id) => net[id] !== 0);
}

/** 票數最高的項目；沒有任何票時回傳空陣列。 */
export function leaders(options, countOf) {
  const top = Math.max(0, ...options.map(countOf));
  return top === 0 ? [] : options.filter((o) => countOf(o) === top);
}

export function validateBill({ name, items, service, discount }) {
  if (!name.trim()) return '請輸入帳單名稱';
  for (const item of items) {
    if (!item.name.trim()) return '請輸入品名';
    if (!Number.isInteger(item.amount) || item.amount <= 0) return '請輸入大於 0 的整數金額';
    if (item.eaters.length === 0) return `「${item.name}」請勾選誰有吃`;
  }
  if (![service, discount].every((n) => Number.isInteger(n) && n >= 0)) return '服務費和折扣請輸入 0 以上的整數';
  if (billTotal({ items, service, discount }) < 0) return '折扣不能超過總金額';
  return '';
}

export const mapUrl = (name) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}`;

/** 目前欠最多的人；沒有人欠錢時回傳 null。 */
export function suggestPayer(net, ids) {
  if (!ids.length) return null;
  const id = ids.reduce((a, b) => (net[b] < net[a] ? b : a));
  return net[id] < 0 ? { id, owes: -net[id] } : null;
}

/** 遲到幾分鐘；準時或提早為 0。 */
export const lateMinutes = (scheduled, arrived) => Math.max(0, Math.floor((arrived - scheduled) / 60000));

/** 把每人填的餐點整理成 [{ text, ids }]，多的在前。 */
export function groupOrders(orders) {
  const groups = new Map();
  for (const [id, raw] of Object.entries(orders)) {
    const text = raw.trim().replace(/\s+/g, ' ');
    if (text) groups.set(text, [...(groups.get(text) || []), id]);
  }
  return [...groups].map(([text, ids]) => ({ text, ids })).sort((a, b) => b.ids.length - a.ids.length);
}

export const meetTime = (meet) => meet.slots[meet.slotId] ?? meet.createdAt;

/** 某一年的回顧。 */
export function yearReview(meets, bills, year, { uid = '', ids = [], now = Date.now() } = {}) {
  const mine = meets.filter((m) => taiwan(meetTime(m)).year === year);
  const meetIds = new Set(mine.map((m) => m.id));
  const spent = bills.filter((b) => meetIds.has(b.meetId)).reduce((sum, b) => sum + billTotal(b), 0);
  const visits = {};
  const late = {};
  for (const m of mine) {
    const place = m.places[m.placeId]?.name;
    if (place) visits[place] = (visits[place] || 0) + 1;
    if (!m.slotId) continue;
    for (const [id, at] of Object.entries(m.arrivals)) late[id] = (late[id] || 0) + lateMinutes(meetTime(m), at);
  }
  const together = {};
  const trips = {};
  for (const m of mine.filter((x) => x.slotId && meetTime(x) <= now)) {
    if (m.absent[uid]) continue;
    for (const id of ids) if (id !== uid && !m.absent[id]) together[id] = (together[id] || 0) + 1;
  }
  for (const b of bills) if (meetIds.has(b.meetId) && b.payerId !== POOL) trips[b.payerId] = (trips[b.payerId] || 0) + billTotal(b);
  const ranked = (map) => Object.entries(map).sort((a, b) => b[1] - a[1]);
  return { count: mine.length, spent, places: ranked(visits), late: ranked(late), together: ranked(together), advanced: ranked(trips) };
}

/** 距離聚會還有幾天，以日曆日計算。 */
export function countdown(at, now = Date.now()) {
  const days = dayNumber(at) - dayNumber(now);
  if (days < 0 || at < now) return '';
  return days === 0 ? '就是今天' : days === 1 ? '就在明天' : `還有 ${days} 天`;
}

export const voteClosed = (meet, now = Date.now()) => meet.deadline > 0 && now >= meet.deadline;

/** 桌遊總分，高分在前；同分同名次。 */
export function gameRanking(games) {
  const sum = {};
  for (const g of Object.values(games)) for (const [id, n] of Object.entries(g.scores)) sum[id] = (sum[id] || 0) + n;
  const list = Object.entries(sum).sort((a, b) => b[1] - a[1]);
  return list.map(([id, score]) => ({ id, score, rank: 1 + list.filter((x) => x[1] > score).length }));
}

/** 去過的店：次數、平均評分、最近一次，評分高的在前。 */
export function foodMap(meets, now = Date.now()) {
  const shops = {};
  for (const m of meets) {
    const name = m.places[m.placeId]?.name;
    if (!name || !m.slotId || meetTime(m) > now) continue;
    const shop = (shops[name] ||= { name, visits: 0, last: 0, reviews: [] });
    shop.visits += 1;
    shop.last = Math.max(shop.last, meetTime(m));
    shop.reviews.push(...Object.entries(m.ratings).map(([id, r]) => ({ id, ...r })));
  }
  return Object.values(shops).map((shop) => ({
    ...shop,
    stars: shop.reviews.length ? shop.reviews.reduce((sum, r) => sum + r.stars, 0) / shop.reviews.length : 0,
  })).sort((a, b) => b.stars - a.stars || b.visits - a.visits);
}

/** 離下次生日幾天；沒填回傳 null。birthday 格式為「月-日」，例如 03-09。 */
export function birthdayIn(birthday, now = Date.now()) {
  if (!birthday) return null;
  const [month, day] = birthday.split('-').map(Number);
  const { year } = taiwan(now);
  const daysTo = (y) => dayNumber(taiwanMidnight(y, month, day)) - dayNumber(now);
  return daysTo(year) >= 0 ? daysTo(year) : daysTo(year + 1);
}

/** 還沒回覆的人：時間沒定就看有沒有勾時段，地點沒定就看有沒有投票。 */
export function waitingFor(meet, voters) {
  const askTime = !meet.slotId && Object.keys(meet.slots).length > 0;
  const askPlace = !meet.placeId && Object.keys(meet.places).length > 0;
  return voters.filter((p) => (askTime && !meet.free[p.id]?.some((id) => id in meet.slots)) || (askPlace && !meet.votes[p.id]));
}

/** 全桌帳目的 CSV，一列一張帳單，每人一欄是他要付的金額。 */
export function billsCsv(bills, meets, people) {
  const ids = people.map((p) => p.id);
  const nameOf = (id) => (id === POOL ? '公費' : people.find((p) => p.id === id)?.name || '');
  // 開頭是 = + - @ 的文字，Excel 會當公式執行，所以前面加單引號
  const cell = (v) => {
    const text = typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v);
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const rows = [['日期', '聚會', '帳單', '誰先付', '總額', ...people.map((p) => p.name)]];
  for (const bill of bills) {
    const d = taiwan(bill.createdAt);
    const shares = billShares(bill, ids);
    rows.push([
      `${d.year}/${d.month}/${d.day}`, meets.find((m) => m.id === bill.meetId)?.name || '',
      bill.name, nameOf(bill.payerId), billTotal(bill), ...ids.map((id) => shares[id] || 0),
    ]);
  }
  return rows.map((row) => row.map(cell).join(',')).join('\r\n');
}

/** 大廳要帶人進哪一場聚會：最近要開始或 12 小時內剛開始的；沒有就挑還在約的，再來是最新的一場。 */
export function currentMeet(meets, now = Date.now()) {
  const dated = meets.filter((m) => m.slotId && meetTime(m) > now - 12 * 3600000).sort((a, b) => meetTime(a) - meetTime(b));
  const latest = [...meets].sort((a, b) => b.createdAt - a.createdAt);
  return dated[0] || latest.find((m) => !m.slotId) || latest[0] || null;
}

/** 最近幾個月每月的總額，由舊到新，沒花錢的月份是 0。entries：{ at, amount } */
export function monthlyTotals(entries, now = Date.now(), count = 6) {
  const { year, month } = taiwan(now);
  const index = (y, m) => y * 12 + m - 1;
  const months = Array.from({ length: count }, (_, i) => {
    const key = index(year, month) - (count - 1 - i);
    return { key, month: (key % 12) + 1, total: 0 };
  });
  for (const e of entries) {
    const d = taiwan(e.at);
    const slot = months.find((m) => m.key === index(d.year, d.month));
    if (slot) slot.total += e.amount;
  }
  return months;
}

/** 預算投票。選項跟有空的時段放在同一格（只有本人能改），用開頭區分。 */
export const BUDGETS = [200, 400, 600, 1000];
const budgetId = (n) => `budget:${n}`;
export const myBudget = (meet, uid) => BUDGETS.find((n) => meet.free[uid]?.includes(budgetId(n))) || 0;
export const withBudget = (meet, uid, n) => [...(meet.free[uid] || []).filter((id) => !id.startsWith('budget:')), ...(n ? [budgetId(n)] : [])];
/** 每個上限有幾人選，以及大家都付得起的金額（最低的那個）。 */
export function budgetResult(meet, ids) {
  const picks = ids.map((id) => myBudget(meet, id)).filter(Boolean);
  return { total: picks.length, lowest: picks.length ? Math.min(...picks) : 0, counts: BUDGETS.map((n) => ({ n, count: picks.filter((x) => x === n).length })) };
}

const shuffle = (list, random) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
/** 隨機分組，每組人數最多差 1。 */
export function splitTeams(names, count, random = Math.random) {
  const teams = Array.from({ length: count }, () => []);
  shuffle(names, random).forEach((name, i) => teams[i % count].push(name));
  return teams;
}

/** 徽章：每種列出目前拿到的人，並列第一都算。 */
export function badges({ meets, bills, transfers }, ids, now = Date.now()) {
  const past = meets.filter((m) => m.slotId && meetTime(m) <= now);
  const tally = (list, idOf, n = () => 1) => {
    const sum = Object.fromEntries(ids.map((id) => [id, 0]));
    for (const x of list) for (const id of [idOf(x)].flat()) if (id in sum) sum[id] += n(x);
    return sum;
  };
  const best = (sum) => {
    const max = Math.max(0, ...Object.values(sum));
    return max ? ids.filter((id) => sum[id] === max) : [];
  };
  const checkins = tally(past, (m) => Object.keys(m.arrivals));
  const lates = tally(past, (m) => Object.keys(m.arrivals).filter((id) => lateMinutes(meetTime(m), m.arrivals[id])));
  const games = meets.flatMap((m) => Object.values(m.games));
  const winners = (g) => Object.keys(g.scores).filter((id) => g.scores[id] === Math.max(...Object.values(g.scores)));
  const paid = tally(transfers.filter((t) => t.paid), (t) => t.from);
  const owing = tally(transfers.filter((t) => !t.paid), (t) => t.from);
  return [
    { id: 'full', name: '全勤王', how: '聚會滿 2 次，而且每次都有到', who: past.length < 2 ? [] : ids.filter((id) => past.every((m) => !m.absent[id])) },
    { id: 'host', name: '主揪王', how: '發起最多次聚會', who: best(tally(meets, (m) => m.by)) },
    { id: 'payer', name: '墊錢王', how: '先付最多錢', who: best(tally(bills, (b) => b.payerId, billTotal)) },
    { id: 'ontime', name: '準時達人', how: '打卡滿 2 次，從不遲到', who: ids.filter((id) => checkins[id] >= 2 && !lates[id]) },
    { id: 'clear', name: '有借有還', how: '還過錢，而且現在沒有欠款', who: ids.filter((id) => paid[id] && !owing[id]) },
    { id: 'critic', name: '美食評論家', how: '評分最多次', who: best(tally(meets, (m) => Object.keys(m.ratings))) },
    { id: 'gamer', name: '桌遊王', how: '計分板贏最多局', who: best(tally(games, winners)) },
  ];
}
