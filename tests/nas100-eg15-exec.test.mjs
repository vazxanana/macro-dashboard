import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { entryOf, tickOrder, verdictOf, nights, holm, queriesOf, SYM, N_MIN, UNRES_MAX, SWAP_LONG, W, W_BREAK, W_DAY, FILLS } from '../research/edge/nas100-eg15-exec/run.mjs';
import { RULES, FROM, TO } from '../research/edge/nas100-eg15-exec/orders.mjs';
const D = 'research/edge/nas100-eg15-exec/';
test('pre-registration: the two rules, 2025 onwards, the bar', () => {
  const p = fs.readFileSync(D + 'PREREGISTRATION.md', 'utf8').toLowerCase();
  for (const w of ['2025 onwards', 'holm', 'financing', 'at least **100**', 'primary', 'credited nothing']) assert.ok(p.includes(w), w);
  assert.deepEqual(RULES.map((r) => r.group), ['nas100|15m|eg|noctx|mkt|cdl|both|with||3', 'nas100|15m|eg|noctx|mkt|cdl|both|none||4']);
  assert.equal(RULES.filter((r) => r.primary).map((r) => r.id).join(), 'f1');
  assert.equal(FROM, Date.UTC(2025, 0, 1) / 1000); assert.ok(TO > FROM);
  assert.equal(SYM, 'NAS100'); assert.equal(N_MIN, 100); assert.equal(UNRES_MAX, 0.1); assert.equal(SWAP_LONG, 0.62); assert.equal(FILLS, 'ne15-fills');
  assert.deepEqual([W, W_BREAK, W_DAY], [10, 25, 1]);
});
test('orders: 2025 onwards only, both sides, every stop on the losing side', () => {
  const O = JSON.parse(fs.readFileSync(D + 'orders.json', 'utf8'));
  assert.ok(O.length > 1000); assert.ok(O.some((o) => o.side < 0) && O.some((o) => o.side > 0));
  for (const o of O) { assert.ok(o.ts >= FROM && o.ts < TO); assert.ok(o.D > 0); }
});
test('a sell fills at the bid, stops at the ask, and pays no financing', () => {
  const M = new Map([[100, [100, 20000, 20001, 5]]]), MD = new Map([[400, [400, 19950, 19951, 5]]]);
  const e = entryOf({ ts: 100, side: -1, fillM: 20016 }, M); assert.equal(e.A, 20000);
  const o = { id: 'a', ts: 100, deadEnd: 400, side: -1, D: 20, rr: 3, fillM: 20016, ns: 1, nt: 1 };
  const st = tickOrder(o, new Map([['a|s0', ['a|s0', 150000, 20019, 20021]], ['a|t0', ['a|t0', null]]]), M, MD);
  assert.equal(st.ex, 'stop'); assert.equal(st.px, 20021); assert.equal(st.fin, 0); assert.ok(st.R < -1);
  const tm = tickOrder(o, new Map([['a|s0', ['a|s0', null]], ['a|t0', ['a|t0', null]]]), M, MD); assert.equal(tm.px, 19951);
  const q = queriesOf({ id: 'b', ts: 3600, deadEnd: 7200, side: -1, D: 20, rr: 3 }, 20000, [{ t: 3600, o: 20016, h: 20040, l: 19990, c: 20010 }], 0, -15);
  assert.ok(q.q.some((x) => x[3] === 20020 && x[4] === 1));
  assert.throws(() => queriesOf({ id: 'c', ts: 0, deadEnd: 1, side: 1, D: -1, rr: 1 }, 1, [], 0, 0));
  const mon = Date.UTC(2026, 10, 16, 20) / 1000; assert.equal(nights(mon, mon + 3 * 3600), 1);
  assert.equal(verdictOf({ unresolvedShare: 0, net: { n: 99, mean: 1, monthT: 3 } }, 0.01), 'TOO FEW');
  assert.deepEqual(holm([0.01, 0.04]), [0.02, 0.04]);
});
test('result: matches result.json, never called an edge', () => {
  const R = JSON.parse(fs.readFileSync(D + 'result.json', 'utf8'));
  const md = fs.readFileSync(D + 'RESULT.md', 'utf8');
  assert.ok(/PASS/.test(md)); assert.ok(md.includes('+0.226R')); assert.ok(md.includes('never an'));
  assert.ok(!/\bis an edge\b|proven edge/i.test(md));
  assert.ok(JSON.stringify(R).includes('f1'));
});
