// 一句話記帳：把「兔兔付燒肉 35500 大家分」拆成項目、金額、日期、付款人和分攤對象。
// 全部在自己的裝置上處理，不用連網路。
import { dateInput, noonOf } from './diary.js';

const DIGIT = { 零: 0, 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const UNIT = { 十: 10, 百: 100, 千: 1000 };
/** 三萬五千五、一千二、3萬5 這種說法換成數字。 */
export function wordNumber(text) {
  let total = 0; let part = 0; let digit = 0; let last = 1;
  for (const token of text.match(/\d+(?:\.\d+)?|./g) || []) {
    if (/^\d/.test(token)) { digit = +token; last = last === 1 ? 1 : last; } else if (token in DIGIT) digit = DIGIT[token];
    else if (token in UNIT) { part += (digit || 1) * UNIT[token]; digit = 0; last = UNIT[token]; } else if (token === '萬') { total += (part + digit) * 10000; part = 0; digit = 0; last = 10000; }
  }
  // 口語「一千二」是 1200，「三萬五」是 35000；「一百零二」才是 102
  return total + part + (digit && last > 10 && digit < 10 && !text.includes('零') ? digit * (last / 10) : digit);
}
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** 只寫月和日時，選旅程期間的那一年；旅程外就選最近的。 */
function pickDay(month, day, trip, today) {
  const make = (y) => `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const years = [...new Set([trip.start.slice(0, 4), trip.end.slice(0, 4), today.slice(0, 4)])].map(make).filter((d) => !Number.isNaN(noonOf(d)));
  return years.find((d) => d >= trip.start && d <= trip.end) || years[0] || '';
}

/**
 * people：[{ id, name }]；me 是說話的人。找不到的欄位就不放，由表單用預設值。
 * 回傳 { name, amount（文字）, date, payerId, eaters }。
 */
export function parseSay(input, { people, me, trip, now = Date.now() }) {
  let text = ` ${input.normalize('NFKC').replace(/[。！!]/g, ' ')} `;
  const today = dateInput(now);
  const out = {};
  const take = (re, use) => { const m = re.exec(text); if (m && use(m) !== false) text = text.replace(m[0], ' ， '); return m; };

  // 日期
  take(/(\d{4})\s*[/\-年.]\s*(\d{1,2})\s*[/\-月.]\s*(\d{1,2})\s*[日號]?/, (m) => { const d = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`; if (Number.isNaN(noonOf(d))) return false; out.date = d; return true; })
    || take(/(\d{1,2})\s*[/月]\s*(\d{1,2})\s*[日號]?/, (m) => { const d = pickDay(+m[1], +m[2], trip, today); if (!d) return false; out.date = d; return true; })
    || take(/今天|昨天|前天/, (m) => { out.date = dateInput(now - { 今天: 0, 昨天: 1, 前天: 2 }[m[0]] * 86400000); });

  // 人名：長的先比，「小八」才不會被「小」搶走；「我」是說話的人
  const names = [...people.map((p) => [p.name, p.id]), ...(me && !people.some((p) => p.name === '我') ? [['我', me]] : [])].sort((a, b) => b[0].length - a[0].length);
  const who = names.map(([n]) => escape(n)).join('|');
  const idOf = (n) => names.find(([x]) => x.toLowerCase() === n.toLowerCase())?.[1];
  const list = `(?:${who})(?:\\s*(?:[、,，和跟與及]|還有)?\\s*(?:${who}))*`;
  const idsIn = (part) => [...new Set([...part.matchAll(new RegExp(who, 'gi'))].map((m) => idOf(m[0])))];
  const all = people.map((p) => p.id);
  const inOrder = (ids) => all.filter((id) => ids.includes(id));

  // 誰要分
  take(new RegExp(`(?:不含|不包括|不包含|不算|除了|扣掉|沒有)\\s*(${list})\\s*(?:以外|之外|都要分|都分|不用分|沒分|外)?`, 'i'), (m) => { const no = idsIn(m[1]); out.eaters = all.filter((id) => !no.includes(id)); })
    || take(new RegExp(`(?:只有|只算|分給|由|是)?\\s*(${list})\\s*(?:[兩二三四五六七八九\\d]\\s*個?人?)?\\s*(?:一起|平均|平)?\\s*(?:均分|平分|分攤|分)`, 'i'), (m) => { out.eaters = inOrder(idsIn(m[1])); });
  take(/(?:全部|大家|所有人|每個人|我們|\d+\s*個?人|五個人)?\s*(?:一起|平均|都要|都)?\s*(?:均分|平分|分攤|分帳|一起分|分)(?=[\s，,]|$)|全部人?(?=[\s，,]|$)|大家(?=[\s，,]|$)/, () => { out.eaters ||= all; });

  // 誰付的
  take(new RegExp(`(${who})\\s*(?:先)?(?:幫大家|幫忙)?\\s*(?:代墊|墊付|付款|付|出錢|出|墊|刷卡|刷|請客|請|買|結帳)(?:的|了|錢)*`, 'i'), (m) => { out.payerId = idOf(m[1]); })
    || take(new RegExp(`(?:付款人|付錢的)\\s*(?:是|:)?\\s*(${who})`, 'i'), (m) => { out.payerId = idOf(m[1]); });

  // 金額：有寫單位的優先，再來是最大的數字
  const money = '(?:円|圓|日圓|日幣|日元|韓元|韓幣|美金|美元|歐元|英鎊|泰銖|台幣|元|塊錢|塊|yen|jpy|usd)';
  const digits = [...text.matchAll(new RegExp(`(?:[¥$€£₩฿]\\s*)?(\\d{1,3}(?:,\\d{3})+|\\d+)(\\.\\d+)?\\s*([萬千百])?\\s*(\\d(?!\\d))?\\s*(${money})?`, 'gi'))].map((m) => {
    const base = m[1].replaceAll(',', '') + (m[2] || '');
    return { raw: m[0], value: m[3] ? wordNumber(`${base}${m[3]}${m[4] || ''}`) : +`${base}${m[4] || ''}`, unit: !!m[5] };
  }).filter((x) => x.value > 0);
  const best = digits.sort((a, b) => b.unit - a.unit || b.value - a.value)[0];
  if (best) { out.amount = String(best.value); text = text.replace(best.raw, ' ， '); } else {
    take(new RegExp(`([零一二兩三四五六七八九十百千萬]{2,})\\s*${money}?`), (m) => { const n = wordNumber(m[1]); if (!(n >= 10)) return false; out.amount = String(n); return true; });
  }

  // 剩下最長的一段就是項目
  const name = text.split(/[，,;；]/).map((x) => x.replace(/^(?:\s|花了|花|買了|買|吃了|吃|的|是|共|總共|一共|金額|項目|了)+|(?:\s|花了|花|的|是|共|總共|一共|了)+$/g, '').trim()).sort((a, b) => b.length - a.length)[0];
  if (name) out.name = name.slice(0, 40);
  return out;
}
