// 養角色的規則：能量從日常使用來，同一件事一天只能領一次。全部用台灣時間。
// 資料放在自己的筆記裡：pet＝拿到的蛋、xp＝領過的能量、evo＝進化過、buddy＝現在養誰。
import { meetTime } from './logic.js';
import { dayNumber, taiwan } from './time.js';

export const HATCH = 3; // 孵出來要的能量
export const STEP = 5; // 之後每 5 點升一級
export const EVOLVE = { 2: 5, 3: 15 }; // 第幾段要幾級
export const EGG_DAYS = 7; // 每養 7 天多一顆蛋

export const levelOf = (xp) => (xp < HATCH ? 0 : 1 + Math.floor((xp - HATCH) / STEP));
/** 這一級已經累積多少、滿了要多少。 */
export const progress = (xp) => (xp < HATCH ? { now: xp, need: HATCH } : { now: (xp - HATCH) % STEP, need: STEP });

/** 把筆記整理成一個角色池的現況。heroes 是這個池有哪些角色。 */
export function petState(notes, pool, heroes) {
  const claims = notes.filter((n) => n.kind === 'xp');
  const gained = (hero) => claims.reduce((sum, n) => sum + (n.gain[hero] || 0), 0);
  const pets = notes.filter((n) => n.kind === 'pet' && heroes.includes(n.hero)).map(({ hero, createdAt }) => {
    const xp = gained(hero);
    const born = notes.some((n) => n.id === `evo-${hero}-1`);
    const stage = born ? Math.max(1, ...notes.filter((n) => n.kind === 'evo' && n.hero === hero).map((n) => n.stage)) : 0;
    const level = levelOf(xp);
    const next = stage + 1;
    const ready = stage === 0 ? level >= 1 : stage < 3 && level >= EVOLVE[next];
    return { hero, createdAt, xp, level, stage, ready, next: stage < 3 ? next : 0 };
  });
  const latest = notes.filter((n) => (n.kind === 'pet' || n.kind === 'buddy') && heroes.includes(n.hero)).sort((a, b) => b.createdAt - a.createdAt)[0];
  const buddy = pets.find((p) => p.hero === latest?.hero) || null;
  const mine = claims.filter((n) => !n.fold && n.pool === pool);
  const days = new Set(mine.map((n) => n.day)).size + claims.filter((n) => n.fold).reduce((sum, n) => sum + (n.days[pool] || 0), 0);
  const evolved = notes.filter((n) => n.kind === 'evo' && n.stage > 1 && heroes.includes(n.hero)).length;
  const left = heroes.filter((h) => !pets.some((p) => p.hero === h));
  const eggs = Math.max(0, Math.min(left.length, 1 + evolved + Math.floor(days / EGG_DAYS) - pets.length));
  return { pets, buddy, days, eggs, left, nextEggIn: EGG_DAYS - (days % EGG_DAYS) };
}

/** 房間的家具：[編號, 所有角色等級加起來到多少就有, 名字]。 */
export const DECOR = [['rug', 2, '一塊地毯'], ['plant', 3, '一盆植物'], ['picture', 5, '一幅畫'], ['lamp', 7, '一盞落地燈'], ['shelf', 10, '一排書'], ['lights', 13, '一串燈泡'], ['fish', 17, '一缸金魚'], ['trophy', 22, '一座獎盃'], ['disco', 30, '一顆迪斯可球']];
/** 房間現在的樣子，和下一樣家具還差幾級。 */
export function roomOf(pets) {
  const level = pets.filter((p) => p.stage > 0).reduce((sum, p) => sum + p.level, 0);
  const next = DECOR.find(([, at]) => at > level);
  return { level, have: DECOR.filter(([, at]) => at <= level).map(([id]) => id), next: next ? { name: next[2], left: next[1] - level } : null };
}

/** 解鎖的每一個樣子：[look, 角色, 第幾段]。 */
export const formsOf = (state) => state.pets.flatMap((p) => Array.from({ length: p.stage }, (_, i) => [`${p.hero}-${i + 1}`, p.hero, i + 1]));

export const FOODS = ['雞排', '珍珠', '香菜', '臭豆腐', '仙草', '苦瓜'];
/** 每隻口味不一樣：love 愛吃、yum 還可以、hate 討厭。同一隻永遠一樣，記得住才好玩。 */
export const tasteOf = (hero, food) => ['love', 'yum', 'hate'][([...hero].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) + FOODS.indexOf(food) * 2) % 3];
/** 猜拳：1 我贏、0 平手、-1 牠贏。0 剪刀、1 石頭、2 布。 */
export const rps = (mine, pets) => [0, 1, -1][(mine - pets + 3) % 3];

export const claimId = (pool, day, task) => `xp-${pool}-${day}-${task}`;
const sameDay = (ms, now) => dayNumber(ms) === dayNumber(now);

/** 自己的每日能量。done＝今天做到了，taken＝已經領了。 */
export function soloTasks({ uid, notes, meets, now }) {
  const day = dayNumber(now);
  const added = (kind) => notes.some((n) => n.kind === kind && sameDay(n.createdAt, now));
  return tasks('solo', notes, day, [
    ['pat', '摸摸牠', 1, true, ''],
    ['feed', '餵牠吃東西', 1, false, ''],
    ['iou', '記一筆要付或可收的錢', 3, added('iou'), '#/me/money'],
    ['plan', '加一個行程', 2, added('plan'), '#/me/mymeets'],
    ['meet', '今天去了聚會', 5, meets.some((m) => m.slotId && !m.absent[uid] && meetTime(m) <= now && sameDay(meetTime(m), now)), '#/me/mymeets'],
  ]);
}
/** 情侶世界的每日能量，notes 是自己的筆記，shared 是兩個人共用的。 */
export function loveTasks({ uid, cid, spends, shared, notes, now }) {
  const day = dayNumber(now);
  return tasks('love', notes, day, [
    ['pat', '摸摸牠', 1, true, ''],
    ['feed', '餵牠吃東西', 1, false, ''],
    ['ledger', '記一筆共同的帳', 3, spends.some((e) => e.by === uid && sameDay(e.createdAt, now)), `#/c/${cid}/ledger`],
    ['memo', '完成共同清單的一件事', 2, shared.some((n) => n.kind === 'memo' && n.done && n.by === uid && n.doneAt && sameDay(n.doneAt, now)), `#/c/${cid}/memo`],
    ['save', '一起存一筆錢', 2, shared.some((n) => n.kind === 'save' && n.by === uid && sameDay(n.createdAt, now)), `#/c/${cid}/goals`],
  ]);
}
const tasks = (pool, notes, day, list) => list.map(([id, name, amount, done, href]) => {
  const key = claimId(pool, day, id);
  return { id, key, day, pool, name, amount, done, href, taken: notes.some((n) => n.id === key) };
});

/** 以前的月份合成一筆，讀取才不會越來越慢。回傳要合併的那個月，沒有就是 null。 */
export function foldable(notes, now) {
  const month = (day) => { const t = taiwan(day * 86400000); return t.year * 100 + t.month; };
  const old = notes.filter((n) => n.kind === 'xp' && !n.fold && month(n.day) < month(dayNumber(now)));
  const key = Math.min(...old.map((n) => month(n.day)));
  const id = `xpm-${key}`;
  if (!old.length || notes.some((n) => n.id === id)) return null;
  const list = old.filter((n) => month(n.day) === key);
  const gain = {};
  for (const n of list) for (const [hero, amount] of Object.entries(n.gain)) gain[hero] = (gain[hero] || 0) + amount;
  const days = Object.fromEntries(['solo', 'love'].map((pool) => [pool, new Set(list.filter((n) => n.pool === pool).map((n) => n.day)).size]));
  return { id, ids: list.map((n) => n.id), data: { kind: 'xp', name: '能量', fold: true, gain, days } };
}

/** 這個地方是不是跟著我的頭像走；另外選過角色的就不跟。 */
export const follows = (profile, seat) => seat.look === profile.look && seat.photo === profile.photo;
