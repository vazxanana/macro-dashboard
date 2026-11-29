import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as R from '../research/edge/eurusd-auto6-exec/run.mjs';
import { RULES } from '../research/edge/eurusd-auto6-exec/orders.mjs';

const here = (f) => new URL(`../research/edge/eurusd-auto6-exec/${f}`, import.meta.url);
test('eurusd-auto6-exec: two market-entry EUR/USD rules, e1 primary, frozen genomes', () => {
  assert.deepEqual(RULES.map((r) => r.id), ['e1', 'e2']); assert.ok(RULES[0].primary);
  for (const L of RULES) { assert.equal(L.g.mk, 'eurusd'); assert.equal(L.g.entry.kind, 'mkt'); }
  assert.equal(RULES[0].g.stopMode, 'atr'); assert.equal(RULES[1].g.stopMode, 'cdl'); assert.deepEqual(RULES[1].g.dows, [3, 4, 5]);
  assert.equal(R.SYM, 'EURUSD'); assert.equal(R.FIN_PX, 0.00005); assert.equal(2 * R.COMM, 0.000045);
});
test('eurusd-auto6-exec: nights count every weekday 22:00 UTC, Wednesday three', () => {
  const wed = Date.UTC(2026, 10, 25, 12) / 1000; assert.equal(R.nights(wed, wed + 3600), 0); assert.equal(R.nights(wed, wed + 86400), 3);
  const thu = Date.UTC(2026, 10, 26, 12) / 1000; assert.equal(R.nights(thu, thu + 86400), 1);
});
test('eurusd-auto6-exec: a buy stops at the bid, books commission and financing; the stop is always on the losing side', () => {
  const o = { id: 'x', ts: 1000, side: 1, fillM: 1.1, D: 0.001, rr: 3, deadEnd: 1000 + 86400 * 2, ns: 1, nt: 1 };
  const M = new Map([[1000, [1000, 1.0999, 1.1, 0]]]), F = new Map([['x|s0', ['x|s0', 1500 * 1000, 1.0989, 1.099]], ['x|t0', ['x|t0', null]]]);
  const b = R.tickOrder(o, F, M, new Map()); assert.equal(b.ex, 'stop'); assert.ok(b.R < -0.9 && b.R > -1.2);
  assert.ok(b.net < b.R); assert.throws(() => R.queriesOf({ ...o, D: -1 }, 1.1, [], 0, 0));
});
test('eurusd-auto6-exec: the verdict follows the pre-registered bar', () => {
  const st = (n, mean, t, u = 0) => ({ unresolvedShare: u, net: { n, mean, monthT: t } });
  assert.equal(R.verdictOf(st(200, 0.1, 2.5), 0.01), 'PASS'); assert.equal(R.verdictOf(st(200, 0.1, 1.5), 0.2), 'FAIL');
  assert.equal(R.verdictOf(st(50, 0.3, 3), 0.01), 'TOO FEW'); assert.equal(R.verdictOf(st(200, 0.1, 3, 0.2), 0.01), 'INCONCLUSIVE');
});
test('eurusd-auto6-exec: the pre-registration names the bar; the committed result follows it', () => {
  const p = fs.readFileSync(here('PREREGISTRATION.md'), 'utf8');
  assert.match(p, /before any broker\s+tick/); assert.match(p, /month t >= 2, Holm\s+p < 0\.05, at least 100 resolved/);
  if (!fs.existsSync(here('result.json'))) return;
  const r = JSON.parse(fs.readFileSync(here('result.json'), 'utf8'));
  assert.deepEqual(r.rules.map((x) => x.id), ['e1', 'e2']);
  for (const x of r.rules) assert.equal(x.verdict, R.verdictOf(x.stats, x.holm));
});
