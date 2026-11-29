import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { entryOf, tickOrder, verdictOf, nights, holm, inBand, queriesOf, SYM, N_MIN, UNRES_MAX, SWAP_LONG, W, W_BREAK, W_DAY, FILLS } from '../research/edge/nas100-eg-exec/run.mjs';
import { RULES, FROM, TO, WARM } from '../research/edge/nas100-eg-exec/orders.mjs';
const D = 'research/edge/nas100-eg-exec/';
test('pre-registration: the three rules, 2025 onwards, the bar', () => {
  const p = fs.readFileSync(D + 'PREREGISTRATION.md', 'utf8').toLowerCase();
  for (const w of ['2025 onwards', 'holm', 'financing', 'at least **40**', 'primary']) assert.ok(p.includes(w), w);
  assert.deepEqual(RULES.map((r) => r.group), ['nas100|eg|long|none|1.5|1', 'nas100|eg|long|none|1.5|2', 'nas100|efr96|long|none|3|0.5']);
  assert.equal(RULES.filter((r) => r.primary).map((r) => r.id).join(), 'e1');
  assert.equal(FROM, Date.UTC(2025, 0, 1) / 1000); assert.ok(TO > FROM); assert.equal(WARM, '2024-12-01');
  assert.equal(SYM, 'NAS100'); assert.equal(N_MIN, 40); assert.equal(UNRES_MAX, 0.1); assert.equal(SWAP_LONG, 0.62); assert.equal(FILLS, 'neg-fills');
  assert.deepEqual([W, W_BREAK, W_DAY], [10, 25, 1]);
});
test('no order before 2025: every stored order starts on or after the window', () => {
  const O = JSON.parse(fs.readFileSync(D + 'orders.json', 'utf8'));
  assert.ok(O.length > 0); for (const o of O) { assert.ok(o.ts >= FROM && o.ts < TO); assert.equal(o.side, 1); assert.ok(o.D > 0); }
});
test('entry at the ask with the broker basis; queries look on the candles at L - b0', () => {
  const M = new Map([[100, [100, 20000, 20000.8, 5]]]);
  const e = entryOf({ ts: 100, side: 1, fillM: 20016 }, M);
  assert.equal(e.A, 20000.8); assert.ok(Math.abs(e.b0 + 15.6) < 1e-9);
  const o = { id: 'x', ts: 3600 * 15, deadEnd: 3600 * 20, side: 1, D: 100, rr: 1 };
  const M5 = [{ t: 3600 * 15, o: 20016, h: 20020, l: 19920, c: 19930 }];
  const q = queriesOf(o, 20000.8, M5, 0, -15.6);
  assert.ok(q.ns === 1 && q.q[0][3] === 19900.8);
});
test('stop at the closing-side tick, target at its level, the time limit, financing', () => {
  const o = { id: 'a', ts: 100, deadEnd: 400, side: 1, D: 100, rr: 1, fillM: 20000, ns: 1, nt: 1 };
  const M = new Map([[100, [100, 20000, 20001, 5]]]), MD = new Map([[400, [400, 20050, 20051, 5]]]);
  assert.equal(tickOrder(o, new Map([['a|s0', ['a|s0', 150000, 19899, 19900]], ['a|t0', ['a|t0', null]]]), M, MD).ex, 'stop');
  const tg = tickOrder(o, new Map([['a|s0', ['a|s0', null]], ['a|t0', ['a|t0', 150000, 20101, 20102]]]), M, MD);
  assert.equal(tg.ex, 'target'); assert.ok(Math.abs(tg.R - 1) < 1e-9);
  assert.equal(tickOrder(o, new Map([['a|s0', ['a|s0', null]], ['a|t0', ['a|t0', null]]]), M, MD).px, 20050);
  const mon = Date.UTC(2026, 10, 16, 20) / 1000; assert.equal(nights(mon, mon + 3 * 3600), 1);
  assert.equal(verdictOf({ unresolvedShare: 0, net: { n: 39, mean: 1, monthT: 3 } }, 0.01), 'TOO FEW');
  assert.equal(verdictOf({ unresolvedShare: 0, net: { n: 50, mean: 0.3, monthT: 2.5 } }, 0.01), 'PASS');
  assert.deepEqual(holm([0.01, 0.04, 0.03]), [0.03, 0.06, 0.06]); assert.ok(inBand(21 * 3600));
});
test('result: the primary passes, every order with a quote resolved, and the report says what that does not show', () => {
  const R = JSON.parse(fs.readFileSync(D + 'result.json', 'utf8')), md = fs.readFileSync(D + 'RESULT.md', 'utf8');
  assert.match(md.split('\n')[2], /^\*\*Verdict: PASS on the primary rule \(e1\); 3 of 3 pass/);
  assert.deepEqual(R.window, ['2025-01-01', '2026-11-21']);
  assert.equal(R.rules.reduce((a, r) => a + r.stats.orders, 0), 204);
  for (const r of R.rules) { assert.equal(r.stats.exitUnresolved, 0, r.id); assert.ok(r.stats.net.n >= N_MIN); assert.deepEqual(Object.keys(r.stats.byYear), ['2025', '2026']); }
  assert.ok(md.includes('never an edge') && md.includes('not new evidence'));
});
