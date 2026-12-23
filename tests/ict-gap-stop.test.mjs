// 23 Dec 2026: an ICT trade whose market opened beyond its stop was booked at the stop, not at that open
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { stopFill, MARKETS } from '../ict/tracker.mjs'; import { simulate } from '../ict/replay.mjs';
test('a stop is booked at the open that jumped it, never better than the stop', () => {
  const b = (open) => ({ open }); assert.equal(stopFill(b(95), 98, 1), 95); assert.equal(stopFill(b(99), 98, 1), 98); assert.equal(stopFill(b(98), 98, 1), 98); assert.equal(stopFill(b(105), 102, -1), 105); assert.equal(stopFill(b(101), 102, -1), 102);
  assert.equal(stopFill(b(95), 98, 1, true), 98, 'the entry candle'); assert.equal(stopFill({}, 98, 1), 98);
});
test('the replay books the gap, and an ordinary stop as before', () => {
  const T = 1788300000 - (1788300000 % 3600), g = { side: 1, entry: 100, stop: 98, r0: 2, close: T, model: 'x', t: T, sweepT: T, swept: 99, fvg: [99, 100], ih: null, dol: null, valid: true, feat: {}, grade: { total: 7 } };
  const run = (o) => { const H = [{ time: T, open: 100, high: 101, low: 99, close: 100 }, { time: T + 3600, open: o, high: o + 0.5, low: 95, close: 96 }]; return simulate(g, MARKETS.es, 'es', { H, m5: [], m5days: new Set() }, T + 90000); };
  const a = run(96), b = run(99.5); assert.equal(a.R / (a.size || 1), -2); assert.equal(a.exitPx, 96); assert.equal(a.exit, 'stop'); assert.equal(a.stop0, 98); assert.equal(b.R / (b.size || 1), -1); assert.equal(b.exitPx, 98);
});
test('the live tracker uses the same price', () => { const js = fs.readFileSync(new URL('../ict/tracker.mjs', import.meta.url), 'utf8'); assert.match(js, /px = stopFill\(b, tr\.stop, s, b\.time <= \(tr\.signalAt \|\| tr\.opened\)\)/); });
