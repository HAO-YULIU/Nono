import test from 'node:test';
import assert from 'node:assert/strict';
import { claimId, foldable, follows, formsOf, levelOf, loveTasks, rps, tasteOf, FOODS, petState, progress, roomOf, soloTasks } from '../src/pet.js';
import { dayNumber } from '../src/time.js';

const H = ['cat', 'dog', 'boba'];
const now = Date.parse('2026-12-23T20:00:00+08:00');
const day = dayNumber(now);
const pet = (hero, createdAt = 1) => ({ id: `pet-${hero}`, kind: 'pet', hero, createdAt });
const evo = (hero, stage) => ({ id: `evo-${hero}-${stage}`, kind: 'evo', hero, stage, createdAt: 2 });
const xp = (hero, n, d = day, task = 'pat', pool = 'solo') => ({ id: claimId(pool, d, task), kind: 'xp', pool, day: d, gain: { [hero]: n }, createdAt: 3 });

test('等級：3 點孵化，之後每 5 點一級', () => {
  assert.deepEqual([0, 2, 3, 7, 8, 22, 23, 73].map(levelOf), [0, 0, 1, 1, 2, 4, 5, 15]);
  assert.deepEqual(progress(2), { now: 2, need: 3 });
  assert.deepEqual(progress(9), { now: 1, need: 5 });
});

test('一開始有一顆蛋，拿了就沒有', () => {
  assert.equal(petState([], 'solo', H).eggs, 1);
  const s = petState([pet('cat')], 'solo', H);
  assert.equal(s.eggs, 0);
  assert.equal(s.buddy.hero, 'cat');
  assert.deepEqual([s.buddy.stage, s.buddy.ready], [0, false]);
});

test('能量夠了才能孵化和進化，三段到頂', () => {
  const at = (n, ...more) => petState([pet('cat'), xp('cat', n), ...more], 'solo', H).buddy;
  assert.equal(at(3).ready, true);
  assert.equal(at(22, evo('cat', 1)).ready, false);
  assert.equal(at(23, evo('cat', 1)).ready, true);
  assert.equal(at(72, evo('cat', 1), evo('cat', 2)).ready, false);
  assert.equal(at(73, evo('cat', 1), evo('cat', 2)).ready, true);
  const top = at(500, evo('cat', 1), evo('cat', 2), evo('cat', 3));
  assert.deepEqual([top.stage, top.ready, top.next], [3, false, 0]);
});

test('進化一次、每養 7 天，各多一顆蛋；全部都有了就沒有', () => {
  const week = Array.from({ length: 7 }, (_, i) => xp('cat', 1, day - i));
  assert.equal(petState([pet('cat'), ...week], 'solo', H).eggs, 1);
  assert.equal(petState([pet('cat'), ...week, evo('cat', 1), evo('cat', 2)], 'solo', H).eggs, 2);
  assert.equal(petState([pet('cat'), evo('cat', 1)], 'solo', H).eggs, 0, '孵化不送蛋');
  assert.equal(petState([...H.map((h) => pet(h)), ...week, evo('cat', 2)], 'solo', H).eggs, 0);
});

test('情侶的池子分開算', () => {
  const notes = [pet('cat'), pet('sock'), xp('sock', 3, day, 'pat', 'love')];
  assert.equal(petState(notes, 'love', ['sock', 'lock']).buddy.xp, 3);
  assert.equal(petState(notes, 'solo', H).days, 0);
  assert.equal(petState(notes, 'solo', H).pets.length, 1);
});

test('最後選的那隻是現在養的，能量不會跑到別隻', () => {
  const s = petState([pet('cat', 1), pet('dog', 5), { id: 'b', kind: 'buddy', hero: 'cat', createdAt: 9 }, xp('cat', 4)], 'solo', H);
  assert.equal(s.buddy.hero, 'cat');
  assert.equal(s.pets.find((p) => p.hero === 'dog').xp, 0);
});

test('解鎖的樣子包含前面幾段', () => {
  assert.deepEqual(formsOf(petState([pet('cat'), pet('dog'), evo('cat', 1), evo('cat', 2)], 'solo', H)).map(([l]) => l), ['cat-1', 'cat-2']);
});

test('每日能量：今天做的才算，領過就標記', () => {
  const base = { uid: 'me', notes: [], meets: [], now };
  const done = (o) => soloTasks({ ...base, ...o }).filter((t) => t.done).map((t) => t.id);
  assert.deepEqual(done({}), ['pat']);
  assert.deepEqual(done({ notes: [{ kind: 'iou', createdAt: now - 86400000 }, { kind: 'memo', createdAt: now }] }), ['pat']);
  const meet = (at, more) => ({ slotId: 's', slots: { s: at }, absent: {}, ...more });
  assert.deepEqual(done({ notes: [{ kind: 'iou', createdAt: now }, { kind: 'plan', createdAt: now }], meets: [meet(now - 3600000)] }), ['pat', 'iou', 'plan', 'meet']);
  assert.deepEqual(done({ meets: [meet(now - 3600000, { absent: { me: true } }), meet(now + 3600000), meet(now - 86400000), { slotId: '', slots: {}, absent: {}, createdAt: now }] }), ['pat'], '沒去、還沒開始、昨天的、還沒定時間的都不算');
  assert.equal(soloTasks({ ...base, notes: [xp('cat', 1)] })[0].taken, true);
  assert.equal(soloTasks({ ...base, notes: [xp('cat', 1, day - 1)] })[0].taken, false);
});

test('情侶能量：對方做的不算我的', () => {
  const t = loveTasks({ uid: 'me', cid: 'c', notes: [], now, spends: [{ by: 'you', createdAt: now }], shared: [{ kind: 'memo', done: true, doneAt: now, by: 'me' }, { kind: 'save', by: 'you', createdAt: now }] });
  assert.deepEqual(t.filter((x) => x.done).map((x) => x.id), ['pat', 'memo']);
});

test('舊月份合成一筆，前後結果一樣', () => {
  const old = [40, 41, 41, 42].map((d, i) => xp('cat', 2, day - d, `t${i}`));
  const notes = [pet('cat'), ...old, xp('cat', 1)];
  const fold = foldable(notes, now);
  assert.equal(fold.ids.length, 4);
  const after = [...notes.filter((n) => !fold.ids.includes(n.id)), { id: fold.id, ...fold.data }];
  assert.deepEqual(petState(after, 'solo', H), petState(notes, 'solo', H));
  assert.equal(foldable(after, now), null);
});

test('另外選過角色的地方不跟著頭像換', () => {
  assert.equal(follows({ look: 'cap', photo: '' }, { look: 'cap', photo: '' }), true);
  assert.equal(follows({ look: 'cap', photo: '' }, { look: 'cat-2', photo: '' }), false);
});

test('口味固定，每隻都有愛吃和討厭的；猜拳輸贏正確', () => {
  for (const h of ['cat', 'boba', 'six']) assert.deepEqual([...new Set(FOODS.map((f) => tasteOf(h, f)))].sort(), ['hate', 'love', 'yum']);
  assert.deepEqual([rps(0, 0), rps(0, 2), rps(1, 0), rps(2, 1), rps(0, 1), rps(2, 0)], [0, 1, 1, 1, -1, -1]);
});

test('房間的家具跟著所有角色的等級變多，蛋不算', () => {
  assert.deepEqual(roomOf([]), { level: 0, have: [], next: { name: '一塊地毯', left: 2 } });
  assert.deepEqual(roomOf([{ stage: 1, level: 2 }, { stage: 2, level: 1 }, { stage: 0, level: 1 }]), { level: 3, have: ['rug', 'plant'], next: { name: '一幅畫', left: 2 } });
  assert.equal(roomOf([{ stage: 3, level: 40 }]).next, null);
});
