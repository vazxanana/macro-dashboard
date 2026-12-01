// usdcad-eg15-exec: the study's one frozen rule, and the report matches result.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { RULES } from '../research/edge/usdcad-eg15-exec/orders.mjs';
import { year26, queriesOf } from '../research/edge/usdcad-eg15-exec/run.mjs';
const DIR = new URL('../research/edge/usdcad-eg15-exec/', import.meta.url);
const R = JSON.parse(fs.readFileSync(new URL('result.json', DIR), 'utf8')), MD = fs.readFileSync(new URL('RESULT.md', DIR), 'utf8');

test('one frozen rule, e1: the researcher\'s USD/CAD 15-minute engulf with no target', () => {
  assert.deepEqual(RULES.map((r) => r.id), ['e1']); const g = RULES[0].g;
  assert.equal(RULES[0].group, 'usdcad|15m|eg|noctx|mkt|atr|both|with|2|0');
  assert.deepEqual([g.mk, g.tf, g.trig[0].kind, g.stop, g.rr, g.hold, g.trend, g.hours, g.dows], ['usdcad', '15m', 'eg', 2, 0, 240, 'with', [9, 17], [1, 2, 3, 4, 5]]);
});
test('a rule with no target asks for no target window', () => {
  const o = { id: 'x', ts: 1000, side: 1, D: 0.002, rr: 0, deadEnd: 1000 + 3000 }, M5 = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => ({ t: 900 + i * 300, o: 1.4, h: 1.4005 + i * 0.001, l: 1.3995, c: 1.4 }));
  const r = queriesOf(o, 1.4, M5, 0, 0); assert.equal(r.nt, 0); assert.ok(r.q.every((q) => /\|s\d+$/.test(q[0])));
});
test('year26: 2026 trades only, the drawdown from the running high, the losing months', () => {
  const t = (m, d) => Date.UTC(2026, m, d) / 1000, rows = [{ ts: Date.UTC(2025, 5, 1) / 1000, b: { net: 9 } }, { ts: t(0, 2), b: { net: 1 } }, { ts: t(0, 3), b: { net: -1 } }, { ts: t(1, 4), b: { net: -1 } }, { ts: t(1, 5), b: { net: 0.5 } }, { ts: t(2, 6), b: { entryUnresolved: true } }];
  const y = year26(rows); assert.deepEqual([y.n, y.total, y.losing, y.worstDD], [4, -0.5, 1, 2]); assert.deepEqual(y.months, { '2026-01': 0, '2026-02': -0.5 });
});
test('the verdict follows the pre-registered bar and the report says what the file says', () => {
  for (const r of R.rules) { const s = r.stats, pass = s.unresolvedShare <= 0.10 && s.net.n >= 100 && s.net.mean > 0 && s.net.monthT >= 2 && r.holm < 0.05;
    assert.equal(r.verdict === 'PASS', pass); assert.ok(MD.includes(`| ${r.verdict} |`)); assert.ok(MD.includes(String(s.net.monthT)));
    assert.equal(Object.values(r.y26.months).filter((v) => v < 0).length, r.y26.losing); assert.ok(MD.includes(`${r.y26.losing} losing months of`)); }
  assert.ok(MD.includes(`**Verdict: ${R.verdict}**`)); assert.ok(/never an edge/.test(MD) && !/\(to be written\)/.test(MD));
});
