import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as R from '../research/edge/gold-auto6-exec/run.mjs';
import { RULES } from '../research/edge/gold-auto6-exec/orders.mjs';

test('gold-auto6-exec: two market-entry gold rules, g1 primary, frozen genomes', () => {
  assert.deepEqual(RULES.map((r) => r.id), ['g1', 'g2']); assert.ok(RULES[0].primary);
  for (const L of RULES) { assert.equal(L.g.mk, 'xau'); assert.equal(L.g.entry.kind, 'mkt'); assert.equal(L.g.stopMode, 'atr'); }
});
test('gold-auto6-exec: nights count every weekday 22:00 UTC, Friday three', () => {
  const wed = Date.UTC(2026, 10, 25, 12) / 1000; assert.equal(R.nights(wed, wed + 3600), 0);
  assert.equal(R.nights(wed, wed + 86400), 1);
  const fri = Date.UTC(2026, 10, 27, 12) / 1000; assert.equal(R.nights(fri, fri + 3 * 86400), 3); assert.equal(R.nights(fri, fri + 4 * 86400), 4);
});
test('gold-auto6-exec: a buy stops at the bid, books commission and financing; the stop is always on the losing side', () => {
  const o = { id: 'x', ts: 1000, side: 1, fillM: 100, D: 2, rr: 2, deadEnd: 1000 + 86400 * 2, ns: 1, nt: 1 };
  const M = new Map([[1000, [1000, 99.9, 100, 0]]]), F = new Map([['x|s0', ['x|s0', 1500 * 1000, 97.9, 98.0]], ['x|t0', ['x|t0', null]]]);
  const b = R.tickOrder(o, F, M, new Map()); assert.equal(b.ex, 'stop'); assert.ok(b.R < -0.9 && b.R > -1.2);
  assert.ok(b.net < b.R); assert.throws(() => R.queriesOf({ ...o, D: -1 }, 100, [], 0, 0));
});
test('gold-auto6-exec: the verdict follows the pre-registered bar', () => {
  const st = (n, mean, t, u = 0) => ({ unresolvedShare: u, net: { n, mean, monthT: t } });
  assert.equal(R.verdictOf(st(200, 0.1, 2.5), 0.01), 'PASS'); assert.equal(R.verdictOf(st(200, 0.1, 1.5), 0.2), 'FAIL');
  assert.equal(R.verdictOf(st(50, 0.3, 3), 0.01), 'TOO FEW'); assert.equal(R.verdictOf(st(200, 0.1, 3, 0.2), 0.01), 'INCONCLUSIVE');
});
test('gold-auto6-exec: the pre-registration was committed before any tick and names the bar', () => {
  const p = fs.readFileSync(new URL('../research/edge/gold-auto6-exec/PREREGISTRATION.md', import.meta.url), 'utf8');
  assert.match(p, /before any broker\s+tick/); assert.match(p, /month t >= 2, Holm p < 0\.05, at least 100 resolved/);
});
