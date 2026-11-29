import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { entryOf, tickOrder, verdictOf, RR, N_MIN, SYM, COMM } from '../research/edge/gold-ef24-exec/run.mjs';
import { G, FROM, TO, finR } from '../research/edge/gold-ef24-exec/orders.mjs';
import { nights, FIN } from '../council/fills.mjs';
const D = 'research/edge/gold-ef24-exec/';
test('pre-registration names the rule, the window, the test and the bars', () => {
  const p = fs.readFileSync(D + 'PREREGISTRATION.md', 'utf8');
  for (const w of ['89 orders', 'month t >= 2', 'at least 60', 'one run', 'commission', 'financing', 'xau|ef24|long|none|3|4', '2025 onwards']) assert.ok(p.toLowerCase().includes(w.toLowerCase()), w);
  assert.deepEqual(G, { mk: 'xau', trig: [{ kind: 'ef', life: 24 }], side: 'long', hours: null, dows: [2, 3, 4], trend: 'none', vol: 'none', volP: 0.5, stop: 3, rr: 4, hold: 240 });
  assert.equal(RR, 4); assert.equal(N_MIN, 60); assert.equal(SYM, 'XAUUSD'); assert.equal(COMM, 0.000024);
  assert.equal(FROM, Date.UTC(2025, 0, 1) / 1000); assert.ok(FROM < TO);
});
test('the orders: 2025 on only, every buy has its stop under the entry and its target 4R above, Tue-Thu entries', () => {
  const O = JSON.parse(fs.readFileSync(D + 'orders-XAUUSD.json', 'utf8'));
  assert.equal(O.length, 89);
  for (const o of O) { assert.equal(o.side, 1); assert.ok(o.stop < o.fillM && o.tgt > o.fillM); assert.ok(Math.abs((o.tgt - o.fillM) - 4 * (o.fillM - o.stop)) < 1e-6);
    assert.ok(o.ts >= FROM && o.ts < TO); assert.ok([2, 3, 4].includes(new Date(o.ts * 1000).getUTCDay())); }
  for (const f of ['marks-entry.json', 'marks-dead.json']) for (const t of JSON.parse(fs.readFileSync(D + f, 'utf8'))[SYM]) assert.ok(t >= FROM, f);
});
test('a buy fills at the ask; the stop books at the bid tick; financing is charged per rollover held', () => {
  const o = { id: 'g0', ts: 1764000000, deadEnd: 1764000000 + 86400 * 3, side: 1, D: 40, fillM: 3600, ns: 1, nt: 1 };
  const M = new Map([[o.ts, [o.ts, 3600, 3600.2, 5]]]), MD = new Map([[o.deadEnd, [o.deadEnd, 3610, 3610.2, 5]]]);
  assert.equal(entryOf(o, M).A, 3600.2);
  const stop = tickOrder(o, new Map([['g0|s0', ['g0|s0', (o.ts + 600) * 1000, 3559.9, 3560.1]], ['g0|t0', ['g0|t0', null]]]), M, MD);
  assert.equal(stop.ex, 'stop'); assert.ok(stop.R < -1); assert.equal(stop.fin, 0);
  const time = tickOrder(o, new Map([['g0|s0', ['g0|s0', null]], ['g0|t0', ['g0|t0', null]]]), M, MD);
  assert.equal(time.ex, 'time'); const n = nights(o.ts, o.deadEnd); assert.ok(n >= 2);
  assert.ok(Math.abs(time.fin - (n * FIN.xau.long * 3600) / 40) < 1e-9);
  assert.ok(Math.abs(time.net - (time.R - (2 * COMM * 3600.2) / 40 - time.fin)) < 1e-9);
  assert.equal(finR(o, o.ts), 0);
});
test('verdict rules', () => {
  assert.equal(verdictOf({ unresolvedShare: 0.2, net: { n: 80, mean: 1, monthT: 3 } }), 'INCONCLUSIVE');
  assert.equal(verdictOf({ unresolvedShare: 0, net: { n: 59, mean: 1, monthT: 3 } }), 'TOO FEW');
  assert.equal(verdictOf({ unresolvedShare: 0, net: { n: 80, mean: 0.3, monthT: 1.9 } }), 'FAIL');
  assert.equal(verdictOf({ unresolvedShare: 0, net: { n: 80, mean: 0.4, monthT: 2.1 } }), 'PASS');
});
test('result: PASS at the broker\'s ticks, every probe read, and the report says what that does not show', () => {
  const R = JSON.parse(fs.readFileSync(D + 'result.json', 'utf8')), md = fs.readFileSync(D + 'RESULT.md', 'utf8');
  assert.match(md.split('\n')[2], /^\*\*Verdict: PASS\./);
  assert.deepEqual(R.window, ['2025-01-01', '2026-11-20']);
  const p = R.primary;
  assert.equal(p.orders, 89); assert.equal(p.net.n, 86); assert.ok(p.net.n >= N_MIN && p.unresolvedShare <= 0.1);
  assert.ok(p.net.mean > 0 && p.net.monthT >= 2);
  assert.equal(verdictOf(p), 'PASS');
  assert.deepEqual(Object.keys(p.byYear), ['2025', '2026']);
  assert.ok(md.includes('never an edge') && md.includes('not new evidence'));
});
