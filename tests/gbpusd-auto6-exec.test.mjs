import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as R from '../research/edge/gbpusd-auto6-exec/run.mjs';
import { RULES } from '../research/edge/gbpusd-auto6-exec/orders.mjs';

test('gbpusd-auto6-exec: two market-entry GBP/USD rules, p1 primary, frozen genomes', () => {
  assert.deepEqual(RULES.map((r) => r.id), ['p1', 'p2']); assert.ok(RULES[0].primary);
  for (const L of RULES) { assert.equal(L.g.mk, 'gbpusd'); assert.equal(L.g.entry.kind, 'mkt'); assert.equal(L.g.stopMode, 'cdl'); assert.notEqual(L.g.tf, '1m'); }
  assert.equal(RULES[0].g.rr, 4); assert.equal(RULES[1].g.rr, 0);
});
test('gbpusd-auto6-exec: nights count every weekday 22:00 UTC, Wednesday three', () => {
  const tue = Date.UTC(2026, 10, 24, 12) / 1000; assert.equal(R.nights(tue, tue + 3600), 0); assert.equal(R.nights(tue, tue + 86400), 1);
  const wed = Date.UTC(2026, 10, 25, 12) / 1000; assert.equal(R.nights(wed, wed + 86400), 3);
  const fri = Date.UTC(2026, 10, 27, 12) / 1000; assert.equal(R.nights(fri, fri + 3 * 86400), 1);
});
test('gbpusd-auto6-exec: a buy stops at the bid, books commission and financing; the stop is always on the losing side', () => {
  const o = { id: 'x', ts: 1000, side: 1, fillM: 1.3, D: 0.0015, rr: 4, deadEnd: 1000 + 86400 * 2, ns: 1, nt: 1 };
  const M = new Map([[1000, [1000, 1.29995, 1.3, 0]]]), F = new Map([['x|s0', ['x|s0', 1500 * 1000, 1.2985, 1.29852]], ['x|t0', ['x|t0', null]]]);
  const b = R.tickOrder(o, F, M, new Map()); assert.equal(b.ex, 'stop'); assert.ok(b.R < -0.9 && b.R > -1.2); assert.ok(b.net < b.R);
  assert.throws(() => R.queriesOf({ ...o, D: -1 }, 1.3, [], 0, 0));
});
test('gbpusd-auto6-exec: a rule with no target asks for no target windows', () => {
  const o = { id: 'y', ts: 0, side: 1, fillM: 1.3, D: 0.001, rr: 0, deadEnd: 3000 };
  const M5 = [0, 300, 600].map((t) => ({ t, o: 1.3, h: 1.31, l: 1.2999, c: 1.3 }));
  const r = R.queriesOf(o, 1.3, M5, 0, 0); assert.equal(r.nt, 0); assert.ok(r.q.every((q) => q[0].includes('|s')));
});
test('gbpusd-auto6-exec: the verdict follows the pre-registered bar', () => {
  const st = (n, mean, t, u = 0) => ({ unresolvedShare: u, net: { n, mean, monthT: t } });
  assert.equal(R.verdictOf(st(200, 0.1, 2.5), 0.01), 'PASS'); assert.equal(R.verdictOf(st(200, 0.1, 1.5), 0.2), 'FAIL');
  assert.equal(R.verdictOf(st(50, 0.3, 3), 0.01), 'TOO FEW'); assert.equal(R.verdictOf(st(200, 0.1, 3, 0.2), 0.01), 'INCONCLUSIVE');
});
test('gbpusd-auto6-exec: the pre-registration names the bar; the result (once written) follows it', () => {
  const p = fs.readFileSync(new URL('../research/edge/gbpusd-auto6-exec/PREREGISTRATION.md', import.meta.url), 'utf8');
  assert.match(p, /before any broker\s+tick/); assert.match(p, /month t >= 2, Holm p < 0\.05, at least 100 resolved/);
  const f = new URL('../research/edge/gbpusd-auto6-exec/result.json', import.meta.url);
  if (fs.existsSync(f)) { const r = JSON.parse(fs.readFileSync(f, 'utf8'));
    for (const x of r.rules) assert.equal(x.verdict, R.verdictOf(x.stats, x.holm)); }
});
