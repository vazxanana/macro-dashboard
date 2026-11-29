import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as R from '../research/edge/nzdchf-auto6-exec/run.mjs';
import { RULES, SYMS } from '../research/edge/nzdchf-auto6-exec/orders.mjs';

const RJ = new URL('../research/edge/nzdchf-auto6-exec/result.json', import.meta.url);

test('nzdchf-auto6-exec: two market-entry rules, n1 (NZD/USD) primary, c1 (USD/CHF), frozen genomes', () => {
  assert.deepEqual(RULES.map((r) => r.id), ['n1', 'c1']); assert.ok(RULES[0].primary);
  assert.deepEqual(RULES.map((r) => r.g.mk), ['nzdusd', 'usdchf']); assert.deepEqual(R.SYMBOLS, ['NZDUSD', 'USDCHF']);
  for (const L of RULES) { assert.equal(L.g.entry.kind, 'mkt'); assert.equal(L.g.stopMode, 'atr'); assert.equal(L.g.tf, '1h'); assert.ok(SYMS[L.g.mk]); }
});
test('nzdchf-auto6-exec: nights count every weekday 22:00 UTC, Wednesday three', () => {
  const tue = Date.UTC(2026, 10, 24, 12) / 1000; assert.equal(R.nights(tue, tue + 3600), 0);
  assert.equal(R.nights(tue, tue + 86400), 1); assert.equal(R.nights(tue, tue + 2 * 86400), 4);
});
test('nzdchf-auto6-exec: a buy stops at the bid, books commission and financing; the stop is always on the losing side', () => {
  const o = { id: 'x', sym: 'NZDUSD', ts: 1000, side: 1, fillM: 0.58, D: 0.0015, rr: 2, deadEnd: 1000 + 86400 * 2, ns: 1, nt: 1 };
  const M = new Map([[1000, [1000, 0.57995, 0.58, 0]]]), F = new Map([['x|s0', ['x|s0', 1500 * 1000, 0.5785, 0.57852]], ['x|t0', ['x|t0', null]]]);
  const b = R.tickOrder(o, F, M, new Map()); assert.equal(b.ex, 'stop'); assert.ok(b.R < -0.9 && b.R > -1.2);
  assert.ok(b.net < b.R); assert.throws(() => R.queriesOf({ ...o, D: -1 }, 0.58, [], 0, 0));
});
test('nzdchf-auto6-exec: the verdict follows the pre-registered bar', () => {
  const st = (n, mean, t, u = 0) => ({ unresolvedShare: u, net: { n, mean, monthT: t } });
  assert.equal(R.verdictOf(st(200, 0.1, 2.5), 0.01), 'PASS'); assert.equal(R.verdictOf(st(200, 0.1, 1.5), 0.2), 'FAIL');
  assert.equal(R.verdictOf(st(50, 0.3, 3), 0.01), 'TOO FEW'); assert.equal(R.verdictOf(st(200, 0.1, 3, 0.2), 0.01), 'INCONCLUSIVE');
});
test('nzdchf-auto6-exec: the pre-registration was committed before any tick and names the bar', () => {
  const p = fs.readFileSync(new URL('../research/edge/nzdchf-auto6-exec/PREREGISTRATION.md', import.meta.url), 'utf8');
  assert.match(p, /before any broker\s+tick/); assert.match(p, /month t >= 2, Holm p < 0\.05, at least 100 resolved/);
});
test('nzdchf-auto6-exec: result.json matches its gate and its verdicts follow the bar', { skip: !fs.existsSync(RJ) }, () => {
  const J = JSON.parse(fs.readFileSync(RJ, 'utf8'));
  assert.deepEqual(J.rules.map((r) => r.id), ['n1', 'c1']);
  for (const r of J.rules) { assert.equal(r.verdict, R.verdictOf(r.stats, r.holm)); assert.ok(r.stats.orders > 300); assert.ok(r.stats.byBreak); }
  assert.match(J.verdict, /primary rule \(n1\)/);
});
