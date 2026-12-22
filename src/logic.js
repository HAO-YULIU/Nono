// 分帳與結算的純計算，不碰資料庫，方便測試。金額一律是整數元。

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

/** 正數代表該收回，負數代表該付出。已還的轉帳也算進去。 */
export function balances(bills, paidTransfers, ids) {
  const net = Object.fromEntries(ids.map((id) => [id, 0]));
  for (const bill of bills) {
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
export function yearReview(meets, bills, year) {
  const mine = meets.filter((m) => new Date(meetTime(m)).getFullYear() === year);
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
  const ranked = (map) => Object.entries(map).sort((a, b) => b[1] - a[1]);
  return { count: mine.length, spent, places: ranked(visits), late: ranked(late) };
}
