import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as R from '../research/edge/eurjpy-xag-auto6-exec/run.mjs';
import { RULES } from '../research/edge/eurjpy-xag-auto6-exec/orders.mjs';

const HERE = new URL('../research/edge/eurjpy-xag-auto6-exec/', import.meta.url);
test('eurjpy-xag-auto6-exec: two market-entry EUR/JPY rules, e1 primary, frozen genomes', () => {
  assert.deepEqual(RULES.map((r) => r.id), ['e1', 'e2']); assert.ok(RULES[0].primary);
  for (const L of RULES) { assert.equal(L.g.mk, 'eurjpy'); assert.equal(L.g.entry.kind, 'mkt'); assert.equal(L.g.stopMode, 'atr'); assert.notEqual(L.g.tf, '1m'); }
  assert.equal(RULES[1].g.side, 'long');
});
test('eurjpy-xag-auto6-exec: nights count every weekday 22:00 UTC, Wednesday three', () => {
  const mon = Date.UTC(2026, 10, 23, 12) / 1000; assert.equal(R.nights(mon, mon + 3600), 0); assert.equal(R.nights(mon, mon + 86400), 1);
  const wed = Date.UTC(2026, 10, 25, 12) / 1000; assert.equal(R.nights(wed, wed + 86400), 3);
});
test('eurjpy-xag-auto6-exec: a short pays the swap, a long is credited; the stop is always on the losing side', () => {
  const mk = (side) => ({ id: 'x', ts: 1000, side, fillM: 170, D: 0.4, rr: 1, deadEnd: 1000 + 86400 * 2, ns: 1, nt: 1 });
  const M = new Map([[1000, [1000, 169.99, 170.01, 0]]]), late = 1000 + 86400 * 1.5;
  const Fs = new Map([['x|s0', ['x|s0', late * 1000, 170.40, 170.41]], ['x|t0', ['x|t0', null]]]);
  const b = R.tickOrder(mk(-1), Fs, M, new Map()); assert.equal(b.ex, 'stop'); assert.ok(b.fin > 0 && b.net < b.R);
  const Fl = new Map([['x|s0', ['x|s0', late * 1000, 169.59, 169.60]], ['x|t0', ['x|t0', null]]]);
  const l = R.tickOrder(mk(1), Fl, M, new Map()); assert.equal(l.ex, 'stop'); assert.ok(l.fin < 0);
  assert.throws(() => R.queriesOf({ ...mk(1), D: -1 }, 170, [], 0, 0));
});
test('eurjpy-xag-auto6-exec: the verdict follows the pre-registered bar', () => {
  const st = (n, mean, t, u = 0) => ({ unresolvedShare: u, net: { n, mean, monthT: t } });
  assert.equal(R.verdictOf(st(200, 0.1, 2.5), 0.01), 'PASS'); assert.equal(R.verdictOf(st(200, 0.1, 1.5), 0.2), 'FAIL');
  assert.equal(R.verdictOf(st(50, 0.3, 3), 0.01), 'TOO FEW'); assert.equal(R.verdictOf(st(200, 0.1, 3, 0.2), 0.01), 'INCONCLUSIVE');
});
test('eurjpy-xag-auto6-exec: the pre-registration names the bar, the gate and the missing silver result', () => {
  const p = fs.readFileSync(new URL('PREREGISTRATION.md', HERE), 'utf8');
  assert.match(p, /before any broker tick/); assert.match(p, /month t >= 2, Holm p < 0\.05, at least 100 resolved/); assert.match(p, /no silver \(xag\) result/);
  const O = JSON.parse(fs.readFileSync(new URL('orders.json', HERE), 'utf8'));
  assert.equal(O.filter((o) => o.lead === 'e1').length, 331); assert.equal(O.filter((o) => o.lead === 'e2').length, 431);
  for (const o of O) { assert.ok(o.D > 0); assert.ok(o.ts >= Date.UTC(2025, 0, 1) / 1000); }
});
test('eurjpy-xag-auto6-exec: the result, when written, carries both rules and agrees with its own verdicts', { skip: !fs.existsSync(new URL('result.json', HERE)) }, () => {
  const r = JSON.parse(fs.readFileSync(new URL('result.json', HERE), 'utf8'));
  assert.deepEqual(r.rules.map((x) => x.id), ['e1', 'e2']);
  for (const x of r.rules) assert.equal(x.verdict, R.verdictOf(x.stats, x.holm));
});
