// the chart types built from price (assets/cp-types.js) against hand-worked prices
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
const T = createRequire(import.meta.url)('../assets/cp-types.js');
const B = (L) => L.map((c, i) => { const o = i ? L[i - 1] : c; return { time: (i + 1) * 3600, open: o, high: Math.max(o, c), low: Math.min(o, c), close: c, volume: 10 }; });
const oc = (L) => L.map((b) => [b.open, b.close]);
const wave = (n) => { const L = []; let p = 1000, s = 7; for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; p += (s / 2147483647 - 0.5) * 12; L.push(+p.toFixed(2)); } return B(L); };
test('Renko: bricks of one size, a turn needs two, and the last one follows the running price', () => {
  assert.deepEqual(oc(T.build('renko', B([100, 104, 131, 115, 109, 89, 95]), 10, true)), [[100, 110], [110, 120], [120, 130], [120, 110], [110, 100], [100, 90]]);
  assert.deepEqual(oc(T.build('renko', B([100, 121, 126]), 10)), [[100, 110], [110, 120], [120, 126]]); assert.deepEqual(oc(T.build('renko', B([100, 121, 105]), 10)).pop(), [110, 105]);
});
test('range bars: every finished bar is exactly the range high', () => { const L = T.build('range', wave(400), 9, true); assert.ok(L.length > 40); for (const b of L) { assert.ok(Math.abs(b.high - b.low - 9) < 1e-6); assert.ok(b.close === b.high || b.close === b.low); } for (let i = 1; i < L.length; i++) assert.equal(L[i].open, L[i - 1].close); });
test('line break: the close passes the last three lines', () => assert.deepEqual(oc(T.build('lbreak', B([10, 11, 12, 13, 12.5, 11, 10.5, 9, 14]), 1, true)), [[10, 11], [11, 12], [12, 13], [10, 9].map((v, i) => (i ? 9 : 12)), [12, 14]]));
test('Kagi: a turn takes two boxes; thick above the last shoulder, thin below the last waist', () => {
  const L = T.build('kagi', B([100, 105, 110, 106, 104, 112, 118, 116, 99]), 2.5, true); assert.deepEqual(oc(L), [[100, 110], [110, 104], [104, 118], [118, 99]]); assert.deepEqual(L.map((b) => b.thick), [true, true, true, true]); assert.equal(L[3].cut, 104, 'thin once below the waist');
});
test('point and figure: whole boxes, a turn takes three', () => {
  const L = T.build('pnf', B([100, 103.9, 101.5, 100.9, 99.2, 104]), 1, true); assert.deepEqual(L.map((b) => [b.up, b.low, b.high]), [[true, 100, 103], [false, 100, 102], [true, 101, 104]]);
});
test('every type: times rise, nothing finished changes when candles are added, and the last close is the price', () => {
  const all = wave(600), box = T.boxOf(all, 2, 1);
  for (const id of T.IDS) { const L = T.build(id, all, box); assert.ok(L.length > 5, id); for (let i = 1; i < L.length; i++) assert.ok(L[i].time > L[i - 1].time, id); assert.equal(L[L.length - 1].close, all[599].close, id); assert.ok(L.every((b) => b.high >= b.low && [b.open, b.high, b.low, b.close].every(Number.isFinite)), id);
    const cut = T.build(id, all.slice(0, 400), box), done = cut.slice(0, -2); assert.deepEqual(L.slice(0, done.length), done, id + ': a finished part stays'); assert.deepEqual(T.build(id, [], box), []); assert.equal(T.build(id, all.slice(0, 1), box).length, 1, id); }
});
test('the box is a round number, never finer than the market, and larger on request', () => { assert.equal(T.round(3.4, 3), 2.5); assert.equal(T.round(8, 3), 10); assert.equal(T.round(0.00063, 5), 0.0005); assert.equal(T.round(1e-9, 5), 0.00001); assert.equal(T.round(0, 2), 0.01); const w = wave(300); assert.ok(T.boxOf(w, 2, 4) > T.boxOf(w, 2, 1)); assert.ok(T.boxOf(w.slice(0, 1), 2) > 0); });
