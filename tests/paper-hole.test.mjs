// 23 Dec 2026: a stop hit while the tab was hidden was never seen, a draft moved to another market with its old stop, trades at old prices
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); globalThis.BT = require('../assets/backtest-engine.js'); const P = require('../assets/ms-paper.js');
const src = fs.readFileSync(new URL('../assets/ms-paper.js', import.meta.url), 'utf8'), cp = fs.readFileSync(new URL('../assets/charts-pro.js', import.meta.url), 'utf8');
const T = 1780000020 - (1780000020 % 60), run = (a, n) => Array.from({ length: n }, (_, i) => ({ time: a + i * 60 }));
test('the last unbroken run of one-minute candles', () => {
  assert.equal(P.runFrom([]), null); assert.equal(P.runFrom(run(T, 50)), T);
  assert.equal(P.runFrom(run(T, 50).concat(run(T + 9000, 5))), T + 9000);            // a hidden tab: only what follows the hole
  assert.equal(P.runFrom(run(T, 10).concat(run(T + 10 * 60 + 240, 5))), T);          // a few quiet minutes are not a hole
});
test('a price is too old to trade at after fifteen minutes, an unknown age is not called old', () => {
  assert.equal(P.oldPrice(T, T + 900), false); assert.equal(P.oldPrice(T, T + 901), true); assert.equal(P.oldPrice(null, T), false);
});
test('Charts Pro asks for every minute since its last candle', () => {
  const m = cp.match(/const n = (PP\.m1\.length \? .*? : 1500), b = await bars/); assert.ok(m);
  const n = (last, now) => new Function('PP', 't', 'return ' + m[1])({ m1: last ? [{ time: last }] : [] }, now * 1000);
  assert.equal(n(null, T), 1500); assert.equal(n(T, T + 30), 5); assert.ok(n(T, T + 2400) * 60 >= 2400 + 60); assert.equal(n(T, T + 9e5), 1500);
});
test('page: the catch-up starts at a hole, a draft belongs to one market, hand trades need a live price', () => {
  assert.match(src, /runFrom\(b\) - H\(\)\.TZ > from/); assert.match(src, /runFrom\(H\(\)\.m1\(\)\) - H\(\)\.TZ/);
  assert.match(src, /if \(D && D\.mk !== H\(\)\.key\)/); assert.match(src, /if \(D\.at == null && shut\(D\.mk\)\) return;/); assert.match(src, /\(a === 'close' \|\| a === 'half'\) && shut\(p\.mk\)/);
});
