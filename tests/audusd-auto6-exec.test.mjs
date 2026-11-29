import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as R from '../research/edge/audusd-auto6-exec/run.mjs';
import { RULES } from '../research/edge/audusd-auto6-exec/orders.mjs';

const HERE = new URL('../research/edge/audusd-auto6-exec/', import.meta.url);

test('audusd-auto6-exec: two market-entry AUD/USD rules, a1 primary, frozen genomes', () => {
  assert.deepEqual(RULES.map((r) => r.id), ['a1', 'a2']); assert.ok(RULES[0].primary);
  for (const L of RULES) { assert.equal(L.g.mk, 'audusd'); assert.equal(L.g.entry.kind, 'mkt'); assert.equal(L.g.stopMode, 'atr'); assert.notEqual(L.g.tf, '1m'); }
  assert.deepEqual([RULES[0].g.tf, RULES[0].g.stop, RULES[0].g.rr, RULES[0].g.hold, RULES[0].g.hours], ['5m', 3, 1, 96, [19, 22]]);
  assert.deepEqual([RULES[1].g.tf, RULES[1].g.stop, RULES[1].g.rr, RULES[1].g.hold, RULES[1].g.hours], ['15m', 2, 6, 4, [11, 14]]);
});
test('audusd-auto6-exec: nights count every weekday 22:00 UTC, Wednesday three', () => {
  const tue = Date.UTC(2026, 10, 24, 12) / 1000; assert.equal(R.nights(tue, tue + 3600), 0);
  assert.equal(R.nights(tue, tue + 86400), 1); assert.equal(R.nights(tue, tue + 2 * 86400), 4);
});
test('audusd-auto6-exec: a buy stops at the bid, books commission and financing; the stop is always on the losing side', () => {
  const o = { id: 'x', ts: 1000, side: 1, fillM: 0.65, D: 0.0006, rr: 1, deadEnd: 1000 + 86400, ns: 1, nt: 1 };
  const M = new Map([[1000, [1000, 0.64995, 0.65, 0]]]), F = new Map([['x|s0', ['x|s0', 1500 * 1000, 0.64938, 0.6494]], ['x|t0', ['x|t0', null]]]);
  const b = R.tickOrder(o, F, M, new Map()); assert.equal(b.ex, 'stop'); assert.ok(b.R < -0.9 && b.R > -1.2); assert.ok(b.net < b.R);
  assert.throws(() => R.queriesOf({ ...o, D: -1 }, 0.65, [], 0, 0));
});
test('audusd-auto6-exec: the verdict follows the pre-registered bar', () => {
  const st = (n, mean, t, u = 0) => ({ unresolvedShare: u, net: { n, mean, monthT: t } });
  assert.equal(R.verdictOf(st(200, 0.1, 2.5), 0.01), 'PASS'); assert.equal(R.verdictOf(st(200, 0.1, 1.5), 0.2), 'FAIL');
  assert.equal(R.verdictOf(st(50, 0.3, 3), 0.01), 'TOO FEW'); assert.equal(R.verdictOf(st(200, 0.1, 3, 0.2), 0.01), 'INCONCLUSIVE');
});
test('audusd-auto6-exec: the pre-registration names the bar and the gate', () => {
  const p = fs.readFileSync(new URL('PREREGISTRATION.md', HERE), 'utf8');
  assert.match(p, /before any broker\s+tick/); assert.match(p, /month t >= 2, Holm p < 0\.05, at least 100 resolved/);
  assert.match(p, /a1 387\s+orders, \+0\.1293R; a2 319, \+0\.1458R/);
});
test('audusd-auto6-exec: result.json carries both rules with their verdicts', { skip: !fs.existsSync(new URL('result.json', HERE)) }, () => {
  const r = JSON.parse(fs.readFileSync(new URL('result.json', HERE), 'utf8'));
  assert.equal(r.study, 'audusd-auto6-exec'); assert.deepEqual(r.rules.map((x) => x.id), ['a1', 'a2']);
  for (const x of r.rules) { assert.ok(['PASS', 'FAIL', 'TOO FEW', 'INCONCLUSIVE'].includes(x.verdict)); assert.equal(x.verdict, R.verdictOf(x.stats, x.holm)); }
  assert.deepEqual(r.window, ['2025-01-01', '2026-11-21']);
});
