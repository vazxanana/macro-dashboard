// The Charts Pro strategy tester's engine (assets/cp-strategy.js): entries on the next open, a stop on every trade, the stop first in a
// candle that holds both, gaps filled at the open, costs off every trade, and the numbers that say how much to trust a result.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const S = createRequire(import.meta.url)('../assets/cp-strategy.js');
const bar = (t, o, h, l, c) => ({ time: t * 3600, open: o, high: h, low: l, close: c });
// 60 quiet candles around 100 (range 1, so the ATR is 1), then the test's own candles
const quiet = (n = 60) => Array.from({ length: n }, (_, i) => bar(i, 100, 100.5, 99.5, 100));
const spec = (o = {}) => ({ rule: 'donch', p: { n: 3 }, side: 'both', atrN: 14, stopK: 1.5, targetR: 2, maxBars: 50, costPct: 5, oos: 30, ...o });

test('stats: n, win rate, mean, profit factor, drawdown and the t of the mean, checked by hand', () => {
  const a = S.stats([1, -1, 2, -1, 0.5]);
  assert.equal(a.n, 5); assert.equal(a.wins, 3); assert.equal(a.winRate, 0.6); assert.ok(Math.abs(a.mean - 0.3) < 1e-9); assert.ok(Math.abs(a.total - 1.5) < 1e-9);
  assert.ok(Math.abs(a.pf - 1.75) < 1e-9); assert.ok(Math.abs(a.maxDD - 1) < 1e-9);
  assert.ok(Math.abs(a.sd - Math.sqrt(1.7)) < 1e-9); assert.ok(Math.abs(a.t - 0.3 / (Math.sqrt(1.7) / Math.sqrt(5))) < 1e-9);
  assert.equal(S.stats([]).n, 0); assert.equal(S.stats([1]).t, null, 'one trade has no t');
});

test('a long that reaches its target: entry on the NEXT open, stop below, R after costs', () => {
  const B = quiet().concat([bar(60, 100, 103, 100, 102.5), bar(61, 102.5, 110, 102, 109), bar(62, 109, 109.5, 108.5, 109)]);
  const r = S.run(B, spec()); const t = r.trades[0];
  assert.equal(t.dir, 1); assert.equal(t.i, 61); assert.equal(t.entry, 102.5, 'the signal candle closed at 102.5; the trade enters at the next open');
  assert.ok(t.stop < t.entry && t.target > t.entry, 'every trade has a stop');
  assert.equal(t.why, 'target'); assert.ok(Math.abs(t.R - (2 - 0.05)) < 1e-9, 'two R minus a 5 % cost');
});

test('a candle that holds both the stop and the target counts as the stop', () => {
  const B = quiet().concat([bar(60, 100, 103, 100, 102.5), bar(61, 102.5, 110, 95, 100), bar(62, 100, 100.5, 99.5, 100)]);
  const t = S.run(B, spec()).trades[0]; assert.equal(t.why, 'stop'); assert.ok(Math.abs(t.R - (-1 - 0.05)) < 1e-9);
});

test('a gap through the stop fills at the open, worse than minus one R', () => {
  const B = quiet().concat([bar(60, 100, 103, 100, 102.5), bar(61, 102.5, 103, 102.2, 102.6), bar(62, 90, 91, 89, 90.5), bar(63, 90, 91, 89, 90)]);
  const t = S.run(B, spec()).trades[0]; assert.equal(t.why, 'stop'); assert.equal(t.exit, 90); assert.ok(t.R < -1.05);
});

test('the time exit closes at the close of the last allowed candle', () => {
  const B = quiet().concat([bar(60, 100, 103, 100, 102.5)]).concat(Array.from({ length: 10 }, (_, i) => bar(61 + i, 102.5, 102.9, 102.1, 102.5)));
  const t = S.run(B, spec({ maxBars: 3 })).trades[0]; assert.equal(t.why, 'time'); assert.equal(t.j - t.i + 1, 3); assert.equal(t.exit, 102.5);
});

test('costs come off every trade, a side filter skips the other side, bad inputs fall back', () => {
  const B = quiet().concat([bar(60, 100, 103, 100, 102.5), bar(61, 102.5, 110, 102, 109), bar(62, 109, 109.5, 108.5, 109)]);
  const a = S.run(B, spec({ costPct: 0 })).trades[0].R, b = S.run(B, spec({ costPct: 20 })).trades[0].R; assert.ok(Math.abs(a - b - 0.2) < 1e-9);
  assert.equal(S.run(B, spec({ side: 'short' })).trades.length, 0);
  const c = S.cleanSpec({ rule: 'nope', stopK: -4, targetR: 'x', maxBars: 0, costPct: 500, oos: 99, p: { fast: 50, slow: 20 } }); assert.equal(c.rule, 'cross'); assert.equal(c.stopK, 1.5); assert.equal(c.targetR, 2); assert.equal(c.costPct, 5); assert.equal(c.oos, 30); assert.ok(c.p.fast < c.p.slow, 'the fast average stays the faster one');
  assert.ok(S.run(quiet(20), spec()).error, 'too few candles say so');
});

test('no look-ahead: a signal on a candle does not change when later candles change', () => {
  const rnd = (() => { let x = 7; return () => (x = (x * 16807) % 2147483647) / 2147483647; })();
  let p = 100; const B = Array.from({ length: 400 }, (_, i) => { const o = p, c = p + (rnd() - 0.5) * 2, h = Math.max(o, c) + rnd(), l = Math.min(o, c) - rnd(); p = c; return bar(i, o, h, l, c); });
  for (const k of Object.keys(S.RULES)) { const full = S.RULES[k].sig(B, S.defaults(k)), cut = S.RULES[k].sig(B.slice(0, 250), S.defaults(k)); assert.deepEqual(full.slice(0, 250), cut, k + ' reads only the past'); }
});

test('the words never call a result an edge, and ask for a forward record', () => {
  const rnd = (() => { let x = 11; return () => (x = (x * 16807) % 2147483647) / 2147483647; })(); let p = 100;
  const B = Array.from({ length: 800 }, (_, i) => { const o = p, c = p + (rnd() - 0.5) * 2, h = Math.max(o, c) + rnd(), l = Math.min(o, c) - rnd(); p = c; return bar(i, o, h, l, c); });
  const r = S.run(B, spec({ rule: 'cross', p: { fast: 10, slow: 30 } })); assert.ok(r.stats.n > 5); const w = r.words.join(' ');
  assert.match(w, /not an edge/); assert.match(w, /forward|still to come/);
  assert.ok(r.trades.every((t) => t.stop !== undefined && t.stop !== t.entry), 'every trade carries a stop');
});
