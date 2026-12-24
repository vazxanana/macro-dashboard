// The strategy tester's risk numbers, stress test and repaint check (assets/cp-robust.js, 22 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const q = createRequire(import.meta.url), X = q('../assets/cp-robust.js'), ST = q('../assets/cp-strategy.js');
const B = []; { let p = 100, z = 9; const r = () => ((z = (z * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 1500; i++) { const o = p; p *= 1 + (r() - 0.5) * 0.02 + 0.003 * Math.sin(i / 25); B.push({ time: 1.7e9 + i * 3600, open: o, high: Math.max(o, p) * (1 + r() * 0.004), low: Math.min(o, p) * (1 - r() * 0.004), close: p, volume: 100 }); } }
const run = ST.run(B, { rule: 'cross' });
test('risk numbers by hand', () => {
  const x = X.risk([1, -1, 2, -1, -1, 3]); assert.equal(x.mean, 0.5); assert.ok(Math.abs(x.sortino - 0.5 / Math.sqrt(3 / 6)) < 1e-12); assert.equal(x.calmar, 3 / 2); assert.equal(x.under, 2); assert.ok(Math.abs(x.kelly - (0.5 - 0.5 / 2)) < 1e-12); assert.equal(x.tail5, null, 'no tail from six trades'); assert.equal(X.risk([1, 2]), null);
  const y = X.risk(Array.from({ length: 40 }, (_, i) => (i < 2 ? -5 : 1))); assert.equal(y.tail5, -5); assert.ok(y.skew < 0);
});
test('the stress test makes a result worse, never better by its own arithmetic, and leaves the run alone', () => {
  assert.ok(run.trades.length >= 15, String(run.trades.length)); const keep = JSON.stringify(run.trades), s = X.stress(B, run); assert.equal(JSON.stringify(run.trades), keep); const by = Object.fromEntries(s.rows.map((r) => [r.label, r])), base = by['As tested'];
  assert.ok(by['Costs twice as high'].mean < base.mean); assert.ok(Math.abs((base.mean - by['Costs three times as high'].mean) - 2 * (base.mean - by['Costs twice as high'].mean)) < 1e-9); assert.ok(by['Every entry one candle late'].n > 5); assert.ok(by['A target only touched does not fill']); assert.ok(s.rows.find((r) => /^Without its best/.test(r.label)).mean < base.mean); assert.equal(s.of, s.rows.length - 1); assert.deepEqual(X.stress(B, run), s, 'the same answer every time');
  assert.ok(X.stress(B, { trades: [] }).error); assert.match(X.view(s), /Stress test/);
});
test('a target only touched: with a partial close only the part that was left at the target pays the difference', () => {
  const sp = { rule: 'cross', targetR: 2, partialR: 1, partialPct: 80 }, r = ST.run(B, sp), far = ST.run(B, { ...sp, targetR: 2.05 }), t = far.trades.filter((x) => x.why === 'target'); assert.ok(t.length > 2);
  const row = X.stress(B, r).rows.find((x) => x.label === 'A target only touched does not fill'), all = far.trades.reduce((q, x) => q + x.R, 0), at = t.filter((x) => x.exit === x.target).length;
  assert.ok(Math.abs(row.total - (all - 0.05 * 0.2 * at)) < 1e-9);
});
test('repaint: an honest rule passes, a rule that reads the next candle is caught', () => {
  const sig = (b) => ST.RULES.cross.sig(b, ST.defaults('cross')); assert.deepEqual({ ...X.repaint(B, sig(B), sig), at: 0 }, { checked: 10, bad: 0, at: 0 });
  const cheat = (b) => b.map((x, i) => (b[i + 1] && b[i + 1].close > x.close * 1.005 ? 1 : 0)), c = X.repaint(B, cheat(B), cheat); assert.equal(c.bad, c.checked); assert.ok(c.checked > 0); assert.match(X.view({ rows: [], good: 0, of: 0, base: 1, repaint: c }), /later candles/);
  const again = (b) => ST.run(b, { rule: 'cross' }).trades, t = X.repaintTrades(B, run.trades, again); assert.equal(t.bad, 0); assert.ok(t.checked > 5); assert.ok(X.repaintTrades(B, run.trades, () => []).bad > 5);
});
