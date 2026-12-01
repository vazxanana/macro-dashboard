// nas100-l9l10-exec: the study's rules are the desk's frozen genomes, and the report matches result.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { RULES } from '../research/edge/nas100-l9l10-exec/orders.mjs';
import { year26 } from '../research/edge/nas100-l9l10-exec/run.mjs';
import { OBS_NEW } from '../council/edge-desks-2.mjs';
const DIR = new URL('../research/edge/nas100-l9l10-exec/', import.meta.url);
const R = JSON.parse(fs.readFileSync(new URL('result.json', DIR), 'utf8')), MD = fs.readFileSync(new URL('RESULT.md', DIR), 'utf8');

test('the rules are the Obsidian desk\'s own genomes, L9 primary', () => {
  assert.deepEqual(RULES.map((r) => r.id), ['L9', 'L10']);
  for (const r of RULES) assert.deepEqual(r.g, OBS_NEW.find((x) => x.id === r.id).g);
  assert.equal(RULES.find((r) => r.primary).id, 'L9');
});
test('the verdict follows the pre-registered bar and the report says what the file says', () => {
  for (const r of R.rules) { const s = r.stats, pass = s.unresolvedShare <= 0.10 && s.net.n >= 100 && s.net.mean > 0 && s.net.monthT >= 2 && r.holm < 0.05;
    assert.equal(r.verdict === 'PASS', pass); assert.ok(MD.includes(`| ${r.verdict} |`)); assert.ok(MD.includes(String(s.net.monthT))); }
  assert.ok(MD.startsWith('# ') && MD.includes(`**Verdict: ${R.verdict}**`));
  assert.ok(/never edges/.test(MD) && !/\(to be written\)/.test(MD));
});
test('year26 counts 2026 trades only and measures the drawdown from the running high', () => {
  const t = (d) => Date.UTC(2026, 0, d) / 1000, rows = [{ ts: Date.UTC(2025, 5, 1) / 1000, b: { R: 9, net: 9 }, midR: 9 },
    { ts: t(2), b: { R: 1, net: 1 }, midR: 1 }, { ts: t(3), b: { R: -1, net: -1 }, midR: -1 }, { ts: t(4), b: { R: -1, net: -1 }, midR: -1 }, { ts: t(5), b: { R: 2, net: 2 }, midR: 2 }, { ts: t(6), b: { entryUnresolved: true }, midR: 0 }];
  const y = year26(rows); assert.equal(y.n, 4); assert.equal(y.total, 1); assert.equal(y.worstDD, 2);
});
