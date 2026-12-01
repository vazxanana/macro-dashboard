// nas100-ef30-exec: the study's one frozen rule, and the report matches result.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { RULES } from '../research/edge/nas100-ef30-exec/orders.mjs';
import { year26, months26, overlap26 } from '../research/edge/nas100-ef30-exec/run.mjs';
const DIR = new URL('../research/edge/nas100-ef30-exec/', import.meta.url);
const R = JSON.parse(fs.readFileSync(new URL('result.json', DIR), 'utf8')), MD = fs.readFileSync(new URL('RESULT.md', DIR), 'utf8');

test('one frozen rule, L11, the researcher\'s group', () => {
  assert.deepEqual(RULES.map((r) => r.id), ['L11']); const g = RULES[0].g;
  assert.equal(RULES[0].group, 'nas100|30m|ef12|noctx|mkt|atr|both|none|1.5|2');
  assert.deepEqual([g.mk, g.tf, g.trig[0].kind, g.trig[0].life, g.stop, g.rr, g.hold, g.entry.kind, g.stopMode, g.side], ['nas100', '30m', 'ef', 12, 1.5, 2, 24, 'mkt', 'atr', 'both']);
});
test('the months and the overlap are worked out from the rows', () => {
  const t = (m, d) => Date.UTC(2026, m, d) / 1000, rows = [{ ts: t(0, 5), b: { R: 1, net: 1, at: t(0, 6) } }, { ts: t(1, 5), b: { R: -2, net: -2, at: t(1, 6) } }, { ts: Date.UTC(2025, 3, 1) / 1000, b: { R: 5, net: 5, at: 1 } }];
  const m = months26(rows); assert.deepEqual(m.by, { '2026-01': 1, '2026-02': -2 }); assert.equal(m.losing, 1); assert.equal(m.worst, -2);
  const o = overlap26(rows, [{ kind: 'obsidian-f1', t: t(0, 5) + 60, endT: t(0, 5) + 120 }, { kind: 'obsidian-n2', t: t(1, 5) + 60, endT: null }], t(11, 1));
  assert.deepEqual([o.n, o.anyDeskRule, o.liveRules], [2, 2, 1]);
  const r = R.rules[0]; assert.equal(Object.values(r.months.by).filter((v) => v < 0).length, r.months.losing); assert.ok(MD.includes(`Losing months: ${r.months.losing} of`));
});
test('the verdict follows the pre-registered bar and the report says what the file says', () => {
  for (const r of R.rules) { const s = r.stats, pass = s.unresolvedShare <= 0.10 && s.net.n >= 100 && s.net.mean > 0 && s.net.monthT >= 2 && r.holm < 0.05;
    assert.equal(r.verdict === 'PASS', pass); assert.ok(MD.includes(`| ${r.verdict} |`)); assert.ok(MD.includes(String(s.net.monthT))); }
  assert.ok(MD.startsWith('# ') && MD.includes(`**Verdict: ${R.verdict}**`));
  assert.ok(/never an edge/.test(MD) && !/\(to be written\)/.test(MD));
});
test('year26 counts 2026 trades only and measures the drawdown from the running high', () => {
  const t = (d) => Date.UTC(2026, 0, d) / 1000, rows = [{ ts: Date.UTC(2025, 5, 1) / 1000, b: { R: 9, net: 9 }, midR: 9 },
    { ts: t(2), b: { R: 1, net: 1 }, midR: 1 }, { ts: t(3), b: { R: -1, net: -1 }, midR: -1 }, { ts: t(4), b: { R: -1, net: -1 }, midR: -1 }, { ts: t(5), b: { R: 2, net: 2 }, midR: 2 }, { ts: t(6), b: { entryUnresolved: true }, midR: 0 }];
  const y = year26(rows); assert.equal(y.n, 4); assert.equal(y.total, 1); assert.equal(y.worstDD, 2);
});
