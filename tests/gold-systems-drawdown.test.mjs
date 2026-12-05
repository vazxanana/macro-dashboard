// gold-systems-drawdown: the walker's break-even never moves a stop away from profit, and the book levers skip as written.
import test from 'node:test'; import assert from 'node:assert/strict';
import { walkEngine, applyBook } from '../research/edge/gold-systems-drawdown/study.mjs';

const D = (rows) => ({ t: rows.map((_, i) => i * 1800), o: rows.map((r) => r[0]), h: rows.map((r) => r[1]), l: rows.map((r) => r[2]), c: rows.map((r) => r[3]), n: rows.length, sec: 1800 });

test('break-even after +1.5R: the stop moves up to fill + cost and the trade exits there, not at the old stop', () => {
  // buy at 100, stop 90 (risk 10), target 120; candle 1 reaches 116 (+1.6R), candle 2 falls to 85
  const d = D([[100, 101, 99, 100], [100, 116, 99, 114], [114, 114, 85, 86], [86, 87, 80, 81]]);
  const x = { fi: 0, side: 1, fill: 100, dist: 10, stop: 90, tgt: 120 };
  assert.equal(walkEngine(d, x, 10, {}).gross, -1);
  const be = walkEngine(d, x, 10, { be: 1.5 });
  assert.ok(Math.abs(be.gross - 0.03) < 1e-12);   // exit at 100.30
  // a stop already beyond the break-even level is never pulled back
  assert.equal(walkEngine(d, { ...x, stop: 101 }, 10, { be: 1 }).gross, 0.1);
});

test('half off at +1R, the rest to the target', () => {
  const d = D([[100, 101, 99, 100], [100, 111, 99, 110], [110, 121, 109, 120]]);
  const r = walkEngine(d, { fi: 0, side: 1, fill: 100, dist: 10, stop: 90, tgt: 120 }, 10, { part: 1 });
  assert.equal(r.gross, 1.5);
});

test('daily loss stop and open cap', () => {
  const L = [{ ts: 0, exitT: 10, side: 1, net: -1, w: 1 }, { ts: 20, exitT: 30, side: 1, net: -1.5, w: 1 }, { ts: 40, exitT: 50, side: 1, net: 2, w: 1 },
    { ts: 86400, exitT: 86500, side: -1, net: 1, w: 1 }];
  assert.deepEqual(applyBook(L, { kind: 'DAY', x: 2 }).map((t) => t.ts), [0, 20, 86400]);
  const O = [{ ts: 0, exitT: 100, side: 1, net: 1, w: 1 }, { ts: 10, exitT: 50, side: 1, net: 1, w: 1 }, { ts: 60, exitT: 70, side: -1, net: 1, w: 1 }];
  assert.deepEqual(applyBook(O, { kind: 'OPEN', x: 1 }).map((t) => t.ts), [0]);
  assert.deepEqual(applyBook(O, { kind: 'SIDE', x: 1 }).map((t) => t.ts), [0, 60]);
});
