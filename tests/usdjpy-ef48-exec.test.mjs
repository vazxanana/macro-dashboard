import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { entryOf, tickOrder, verdictOf, RR, N_MIN, SYM, COMM, W } from '../research/edge/usdjpy-ef48-exec/run.mjs';
import { G, FROM, TO, SWAP_LONG, finR, LOAD_FROM } from '../research/edge/usdjpy-ef48-exec/orders.mjs';
import { nights } from '../council/fills.mjs';
const D = 'research/edge/usdjpy-ef48-exec/';
test('pre-registration names the rule, the window, the test and the bars', () => {
  const p = fs.readFileSync(D + 'PREREGISTRATION.md', 'utf8');
  for (const w of ['133 orders', 'month t >= 2', 'at least 100', 'one run', 'commission', 'swap', 'usdjpy|ef48|long|none|3|4', '2025 onwards', 'without the swap credit']) assert.ok(p.toLowerCase().includes(w.toLowerCase()), w);
  assert.deepEqual(G, { mk: 'usdjpy', trig: [{ kind: 'ef', life: 48 }], side: 'long', hours: null, dows: null, trend: 'none', vol: 'low', volP: 0.5, stop: 3, rr: 4, hold: 48 });
  assert.equal(RR, 4); assert.equal(N_MIN, 100); assert.equal(SYM, 'USDJPY'); assert.equal(COMM, 0.000045); assert.equal(W, 0.005);
  assert.ok(Math.abs(SWAP_LONG - 0.00725) < 1e-12);
  assert.equal(FROM, Date.UTC(2025, 0, 1) / 1000); assert.equal(LOAD_FROM, '2024-11-15'); assert.ok(FROM < TO);
});
test('the orders: 2025 on only, every buy has its stop below the entry and its target 4R above', () => {
  const O = JSON.parse(fs.readFileSync(D + 'orders-USDJPY.json', 'utf8'));
  assert.equal(O.length, 133);
  for (const o of O) { assert.equal(o.side, 1); assert.ok(o.stop < o.fillM && o.tgt > o.fillM); assert.ok(Math.abs((o.tgt - o.fillM) - 4 * (o.fillM - o.stop)) < 1e-9); assert.ok(o.ts >= FROM && o.ts < TO); }
});
test('a buy fills at the ask; the stop books at the bid tick; the swap is a credit per rollover held', () => {
  const o = { id: 'u0', ts: 1764000000, deadEnd: 1764000000 + 2 * 86400, side: 1, D: 0.5, fillM: 155, ns: 1, nt: 1 };
  const M = new Map([[o.ts, [o.ts, 155, 155.01, 5]]]), MD = new Map([[o.deadEnd, [o.deadEnd, 155.2, 155.21, 5]]]);
  assert.equal(entryOf(o, M).A, 155.01);
  const stop = tickOrder(o, new Map([['u0|s0', ['u0|s0', (o.ts + 600) * 1000, 154.49, 154.5]], ['u0|t0', ['u0|t0', null]]]), M, MD);
  assert.equal(stop.ex, 'stop'); assert.ok(stop.R < -1); assert.ok(stop.fin === 0);
  const time = tickOrder(o, new Map([['u0|s0', ['u0|s0', null]], ['u0|t0', ['u0|t0', null]]]), M, MD);
  assert.equal(time.ex, 'time'); assert.ok(Math.abs(time.px - 155.2) < 1e-12);
  const n = nights(o.ts, o.deadEnd); assert.ok(n >= 1); assert.ok(Math.abs(time.fin + (n * SWAP_LONG) / 0.5) < 1e-9);
  assert.ok(time.net > time.noSwap); assert.ok(Math.abs(time.noSwap - (time.R - (COMM * 155.01) / 0.5)) < 1e-9); assert.equal(finR(o, o.ts) === 0, true);
});
test('verdict rules: the swap credit alone cannot pass it', () => {
  assert.equal(verdictOf({ unresolvedShare: 0.2, net: { n: 200, mean: 1, monthT: 3 }, noSwap: { mean: 1 } }), 'INCONCLUSIVE');
  assert.equal(verdictOf({ unresolvedShare: 0, net: { n: 99, mean: 1, monthT: 3 }, noSwap: { mean: 1 } }), 'TOO FEW');
  assert.equal(verdictOf({ unresolvedShare: 0, net: { n: 200, mean: 0.3, monthT: 1.9 }, noSwap: { mean: 0.3 } }), 'FAIL');
  assert.equal(verdictOf({ unresolvedShare: 0, net: { n: 200, mean: 0.4, monthT: 2.1 }, noSwap: { mean: -0.01 } }), 'FAIL');
  assert.equal(verdictOf({ unresolvedShare: 0, net: { n: 200, mean: 0.4, monthT: 2.1 }, noSwap: { mean: 0.3 } }), 'PASS');
});
test('result: FAIL as pre-registered, read with its caveats', () => {
  const R = JSON.parse(fs.readFileSync(D + 'result.json', 'utf8')), m = fs.readFileSync(D + 'RESULT.md', 'utf8');
  assert.match(m.split('\n')[2], /^\*\*Verdict: FAIL\./);
  assert.equal(R.primary.orders, 133); assert.equal(R.primary.entryUnresolved, 2); assert.equal(R.primary.exitUnresolved, 0);
  assert.equal(R.primary.net.n, 131); assert.ok(R.primary.net.mean > 0 && R.primary.net.monthT < 2); assert.ok(R.primary.noSwap.mean > 0);
  assert.equal(R.window[0], '2025-01-01');
  for (const y of Object.keys(R.primary.byYear)) assert.ok(+y >= 2025, y);
  assert.match(m, /Not\s+an edge/); assert.match(m, /billions of tries/); assert.match(m, /Nothing live changed/);
});
