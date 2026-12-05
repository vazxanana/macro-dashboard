// research/edge/gold-session-sweep-recent: the rule's pieces on hand-made candles (offline)
import test from 'node:test'; import assert from 'node:assert/strict';
import { dayLevels, sessionTrades, sim } from '../research/edge/gold-session-sweep-recent/study.mjs';

const d0 = Date.UTC(2024, 0, 2) / 1000, H = 3600;
const bar = (t, o, h, l, c) => ({ t, o, h, l, c });
function day() {
  const C = [];
  for (let i = 0; i < 72; i++) C.push(bar(d0 + i * 300, 100.5, 101, 100, 100.5));                 // Asia 00:00-06:00: 100-101
  for (let i = 0; i < 12; i++) C.push(bar(d0 + 6 * H + i * 300, 100.5, 100.8, 100.2, 100.5));     // 06:00-07:00 inside
  const L = [[100.5, 100.7, 100.4, 100.6], [100.6, 100.8, 100.5, 100.7], [100.7, 100.75, 100.3, 100.4], [100.4, 100.9, 100.35, 100.85],
    [100.85, 101.0, 100.5, 100.95], [100.95, 101.8, 100.9, 101.6], [101.6, 101.7, 101.2, 101.3], [100.85, 100.88, 100.2, 100.25],
    [100.3, 100.5, 99.9, 100.0], [100.0, 100.95, 99.95, 100.9], [100.9, 100.95, 99.5, 99.6]];
  L.forEach((x, i) => C.push(bar(d0 + 7 * H + i * 300, ...x)));
  for (let t = d0 + 7 * H + L.length * 300; t < d0 + 21 * H; t += 300) C.push(bar(t, 99.6, 99.65, 99.55, 99.6));
  return C;
}
const prev = Array.from({ length: 288 }, (_, i) => bar(d0 - 86400 + i * 300, 100, 102, 99, 100));

test('levels: Asia range and the previous day', () => {
  assert.deepEqual(dayLevels(day(), prev, d0), { AH: 101, AL: 100, PDH: 102, PDL: 99 });
  assert.deepEqual(dayLevels(day().slice(40), prev.slice(100), d0), {});   // too few candles: skipped
});

test('London sweep of the Asia high: CHoCH and FVG sells, exits and twins', () => {
  const C = day(), T = sessionTrades(C, d0, dayLevels(C, prev, d0), 'lon'), by = Object.fromEntries(T.map((x) => [x.cell, x]));
  assert.deepEqual(Object.keys(by).sort(), ['choch-lon-1R', 'choch-lon-2R', 'fvg-lon-1R', 'fvg-lon-2R']);   // 'other' (Asia low) is nearer than 1R
  const ch = by['choch-lon-1R'];
  assert.equal(ch.side, -1); assert.equal(ch.kind, 'asia'); assert.equal(ch.ts, d0 + 7 * H + 8 * 300); assert.equal(ch.risk, 1.8);
  assert.equal(ch.how, 'time'); assert.ok(Math.abs(ch.gross - 0.7 / 1.8) < 1e-9); assert.ok(Math.abs(ch.net - (0.7 - 0.3) / 1.8) < 1e-9);
  const fv = by['fvg-lon-1R'];
  assert.equal(fv.ts, d0 + 7 * H + 9 * 300); assert.equal(fv.risk, 1.22); assert.equal(fv.how, 'target');
  assert.ok(Math.abs(fv.gross - 1) < 1e-9); assert.ok(Math.abs(fv.twin - (-1 - 0.3 / 1.22)) < 1e-9);
  assert.equal(by['fvg-lon-2R'].how, 'time');
  assert.equal(sessionTrades(C, d0, dayLevels(C, prev, d0), 'ny').length, 0);   // nothing swept in New York
});

test('the buy side mirrors the sell side exactly', () => {
  const C = day().map((b) => ({ t: b.t, o: 200 - b.o, h: 200 - b.l, l: 200 - b.h, c: 200 - b.c }));
  const P = prev.map((b) => ({ t: b.t, o: 200 - b.o, h: 200 - b.l, l: 200 - b.h, c: 200 - b.c }));
  const A = sessionTrades(day(), d0, dayLevels(day(), prev, d0), 'lon'), B = sessionTrades(C, d0, dayLevels(C, P, d0), 'lon');
  assert.equal(A.length, B.length);
  A.forEach((a, i) => { assert.equal(B[i].side, -a.side); assert.equal(B[i].cell, a.cell); assert.ok(Math.abs(B[i].net - a.net) < 1e-9); });
});

test('sim: a gap past the stop exits at the open; a candle with both is a stop', () => {
  const C = [bar(0, 10, 10.5, 9.5, 10), bar(300, 8, 8, 7, 7.5)];
  assert.deepEqual(sim(C, 1, 0, 10, 9, 12, 900), { exitI: 1, exit: 8, how: 'stop' });
  assert.deepEqual(sim([bar(0, 10, 12, 8, 10)], 1, 0, 10, 9, 11, 900), { exitI: 0, exit: 9, how: 'stop' });
  assert.deepEqual(sim([bar(0, 10, 12, 9.5, 10)], -1, 0, 10, 13, 9.6, 900, true), { exitI: 0, exit: 10, how: 'time' });   // fill candle: no target
});
