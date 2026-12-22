import test from 'node:test';
import assert from 'node:assert/strict';
import { QUESTIONS, balanceOf, comingDays, dayTogether, dueText, fixedState, frequent, guessCat, habitStats, monthKey, monthReport, noonOf, partOf, questionOf } from '../src/diary.js';
import { FEATURES, HOW, LOVE_GROUPS, MY_GROUPS } from '../src/features.js';
import { toCsv } from '../src/logic.js';
import { dayNumber } from '../src/time.js';

const now = noonOf('2026-12-22');
const e = (date, amount, more) => ({ id: date + amount, name: '早餐', amount, createdAt: noonOf(date), ...more });

test('分類照名稱猜，猜不到算其他', () => {
  assert.deepEqual(['早餐', '捷運', 'Netflix', '房租', '球鞋', '阿伯'].map(guessCat), ['food', 'ride', 'fun', 'life', 'shop', 'other']);
});

test('月報：收入和還清不算花費，並算出還能花多少', () => {
  const list = [e('2026-12-01', 300), e('2026-12-22', 65), e('2026-12-22', 5000, { kind: 'in' }), e('2026-12-22', 999, { kind: 'back' }), e('2026-11-10', 100), e('2026-11-25', 700)];
  const r = monthReport(list, monthKey(now), now, 1365);
  assert.equal(r.spent, 365); assert.equal(r.earned, 5000); assert.equal(r.today, 65);
  assert.equal(r.left, 1000); assert.equal(r.perDay, 100); // 22 到 31 號剩 10 天
  assert.equal(r.last, 100); // 上個月只比到 22 號
  assert.equal(r.days.length, 2); assert.equal(r.days[0].total, 65);
  assert.equal(monthReport(list, monthKey(now) - 1, now).spent, 800);
  assert.equal(monthReport(list, monthKey(now), now, 100).perDay, 0);
});

test('台灣時間跨月：11/30 半夜 12 點後就是 12 月', () => {
  assert.equal(monthKey(Date.parse('2026-11-30T16:00:00Z')), monthKey(now));
  assert.equal(monthKey(Date.parse('2026-11-30T15:59:00Z')), monthKey(now) - 1);
});

test('常記的項目要記過兩次以上', () => {
  assert.deepEqual(frequent([e('2026-12-20', 60), e('2026-12-21', 65), { ...e('2026-12-21', 30), name: '茶' }], now).map((x) => [x.name, x.amount]), [['早餐', 65]]);
});

test('固定支出：31 號在小月算最後一天，記過就算付了', () => {
  const fix = { id: 'f', day: 31 };
  assert.deepEqual([fixedState(fix, [], noonOf('2026-02-28')).left, fixedState(fix, [], now).left], [0, 9]);
  assert.equal(fixedState({ id: 'f', day: 5 }, [], now).left, -17);
  assert.equal(fixedState(fix, [e('2026-12-20', 1, { fixed: 'f' })], now).paid, true);
  assert.equal(fixedState(fix, [e('2026-11-30', 1, { fixed: 'f' })], now).paid, false);
});

test('打卡：今天還沒打不算中斷', () => {
  const d = dayNumber(now);
  const marks = [d - 1, d - 2, d - 4].map((day) => ({ habit: 'h', day }));
  assert.equal(habitStats(marks, 'h', now).streak, 2);
  assert.equal(habitStats([...marks, { habit: 'h', day: d }], 'h', now).streak, 3);
  assert.equal(habitStats([{ habit: 'h', day: d - 22 }], 'h', now).month, 0); // 11/30
  assert.equal(dueText(noonOf('2026-12-23'), now), '明天');
  assert.equal(dueText(noonOf('2026-12-20'), now), '過了 2 天');
});

test('兩人分帳：除不盡的 1 元由先付的人出，還清後歸零', () => {
  assert.equal(partOf('half', 101), 50); assert.equal(partOf('all', 101), 101); assert.equal(partOf('none', 101), 0); assert.equal(partOf('own', 101, 30), 30);
  const list = [{ payer: 'a', owe: 50 }, { payer: 'b', owe: 80 }];
  assert.equal(balanceOf(list, 'a'), -30); assert.equal(balanceOf(list, 'b'), 30);
  assert.equal(balanceOf([...list, { payer: 'a', owe: 30, kind: 'back' }], 'a'), 0);
});

test('在一起的天數和接下來的日子', () => {
  assert.equal(dayTogether('2026-12-22', now), 1);
  assert.equal(dayTogether('2025-12-24', now), 364);
  assert.equal(dayTogether('', now), 0); assert.equal(dayTogether('2027-01-01', now), 0);
  const days = comingDays({ since: '2025-12-24', people: [{ id: 'a', name: '小明', birthday: '12-22' }, { id: 'b', name: '小華', birthday: '' }], days: [{ id: 'x', name: '旅行', date: '2026-12-01', yearly: false }, { id: 'y', name: '初吻', date: '2024-02-29', yearly: true }] }, now);
  assert.deepEqual(days.map((d) => [d.name, d.left]), [['小明的生日', 0], ['1 週年', 2], ['在一起 400 天', 36], ['初吻', 68]]);
  assert.equal(comingDays({ since: '2026-12-22' }, now).some((d) => d.id === 'year'), true);
});

test('每天的題目固定，題目不會太長存不進去', () => {
  assert.equal(questionOf(3), questionOf(3 + QUESTIONS.length));
  assert.ok(QUESTIONS.every((q) => q.length <= 60) && new Set(QUESTIONS).size === QUESTIONS.length);
});

test('每個功能都有說明，編號不重複', () => {
  for (const groups of [MY_GROUPS, LOVE_GROUPS]) {
    const ids = groups.flatMap((g) => g.items.map((f) => f.id));
    assert.equal(new Set(ids).size, ids.length);
    for (const id of ids.filter((x) => !['look', 'pay', 'notify', 'account', 'set'].includes(x))) assert.ok(HOW[id], id);
  }
  assert.equal(FEATURES.length, 16);
});

test('匯出：像公式的文字會加單引號', () => assert.equal(toCsv([['=1+1', 'a,b', 5]]), '\'=1+1,"a,b",5'));
