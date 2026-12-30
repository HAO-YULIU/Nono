// 旅程回憶圖：把風景、花費和同行的人畫成一張可以分享的登機證。1080×1350，適合貼到 IG。
import { currencyName, showMoney } from './rates.js';
import { sharePicture } from './share.js';
import { tripDays, tripStats } from './trip.js';
import { money } from './ui.jsx';

const NUM = '"Barlow Semi Condensed", "Noto Sans TC", sans-serif';
const TEXT = '"Noto Sans TC", sans-serif';
const INK = '#1f2a44'; const SOFT = '#5d6880'; const SEA = '#0a7693';

const picture = (svg) => new Promise((resolve, reject) => {
  const copy = svg.cloneNode(true);
  copy.setAttribute('width', '1080'); copy.setAttribute('height', '450');
  const img = new Image();
  img.onload = () => resolve(img); img.onerror = () => reject(new Error('風景畫不出來'));
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
});

/** svg 是畫面上那張風景；totalTwd 是約合台幣，查不到匯率就是 0。 */
export async function postcard({ trip, people, bills, totalTwd, svg }) {
  const stats = tripStats(bills);
  await Promise.all([`700 96px ${NUM}`, `900 60px ${TEXT}`, `500 30px ${TEXT}`].map((font) => document.fonts.load(font, `${trip.name}TWD0123`)));
  const canvas = Object.assign(document.createElement('canvas'), { width: 1080, height: 1350 });
  const c = canvas.getContext('2d');
  const put = (text, x, y, font, color = INK, align = 'left', max = 920) => { c.font = font; c.fillStyle = color; c.textAlign = align; c.fillText(text, x, y, max); };
  c.drawImage(await picture(svg), 0, 0, 1080, 450);
  c.fillStyle = '#fff'; c.fillRect(0, 450, 1080, 900);
  put('旅行紀念', 72, 92, `700 34px ${TEXT}`, '#fff'); put('開桌旅遊分帳', 1008, 92, `500 30px ${TEXT}`, '#fff', 'right');
  put(trip.name, 72, 552, `900 60px ${TEXT}`);
  put(`${trip.start.replaceAll('-', '/')} 到 ${trip.end.replaceAll('-', '/')}`, 72, 612, `500 34px ${NUM}`, SOFT);
  put('TWD', 72, 744, `700 112px ${NUM}`, SEA); put(trip.currency, 1008, 744, `700 112px ${NUM}`, SEA, 'right');
  c.strokeStyle = SEA; c.lineWidth = 5; c.setLineDash([3, 14]); c.lineCap = 'round'; c.beginPath(); c.moveTo(310, 706); c.lineTo(770, 706); c.stroke(); c.setLineDash([]);
  c.save(); c.translate(540 - 42, 706 - 42); c.scale(3.5, 3.5); c.fillStyle = '#fff'; c.fillRect(-3, 0, 30, 24); c.fillStyle = SEA;
  c.fill(new Path2D('M21.500 12c0-.9-1-1.500-2-1.500h-5L9.500 3H7.700l2.300 7.500H5.500L3.700 8H2.200l1.100 4-1.100 4h1.500l1.800-2.500H10L7.700 21h1.800l5-7.500h5c1 0 2-.6 2-1.500z')); c.restore();
  // 撕線和兩側的缺口
  c.strokeStyle = '#cfd4e0'; c.lineWidth = 4; c.setLineDash([14, 14]); c.beginPath(); c.moveTo(60, 806); c.lineTo(1020, 806); c.stroke(); c.setLineDash([]);
  c.fillStyle = '#e9edf3'; for (const x of [0, 1080]) { c.beginPath(); c.arc(x, 806, 34, 0, Math.PI * 2); c.fill(); }
  // 花費
  put('一起花了', 72, 876, `500 32px ${TEXT}`, SOFT); put(showMoney(stats.total, trip.currency), 72, 976, `700 100px ${NUM}`);
  if (totalTwd > 0 && trip.currency !== 'TWD') put(`約合台幣 ${money(totalTwd)} 元`, 72, 1026, `500 32px ${TEXT}`, SOFT);
  const facts = [[`${tripDays(trip)}`, '天'], [`${people.length}`, '人'], [`${bills.length}`, '筆']];
  facts.forEach(([n, unit], i) => { const x = 640 + i * 130; put(n, x, 976, `700 84px ${NUM}`, SEA); const w = c.measureText(n).width; put(unit, x + w + 6, 976, `500 30px ${TEXT}`, SOFT); });
  // 分類比例
  const top = stats.cats.slice(0, 4); const max = top[0]?.total || 1;
  top.forEach((cat, i) => {
    const y = 1096 + i * 52;
    put(cat.name, 72, y, `500 32px ${TEXT}`); c.fillStyle = SEA; c.globalAlpha = 1 - i * 0.18; c.beginPath(); c.roundRect(170, y - 24, Math.max(8, (cat.total / max) * 700), 24, [0, 6, 6, 0]); c.fill(); c.globalAlpha = 1;
    put(`${Math.round((cat.total / stats.total) * 100)}%`, 1008, y, `600 34px ${NUM}`, INK, 'right');
  });
  put(`同行：${people.map((p) => p.name).join('、')}`, 72, 1312, `500 30px ${TEXT}`, SOFT, 'left', 936);
  // 紀念章
  c.save(); c.translate(900, 570); c.rotate(-0.2); c.globalAlpha = 0.86; c.strokeStyle = '#cb2e21'; c.fillStyle = '#cb2e21'; c.lineWidth = 6; c.beginPath(); c.arc(0, 0, 92, 0, Math.PI * 2); c.stroke(); c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, 80, 0, Math.PI * 2); c.stroke();
  c.textAlign = 'center'; c.font = `900 40px ${TEXT}`; c.fillText('到此一遊', 0, 4, 140); c.font = `600 28px ${NUM}`; c.fillText(trip.end.slice(0, 7).replace('-', '/'), 0, 44); c.restore();
  await sharePicture(canvas, `${trip.name}_旅行紀念_${currencyName(trip.currency)}`);
}
