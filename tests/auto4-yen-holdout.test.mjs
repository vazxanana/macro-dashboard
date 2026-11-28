// auto4-yen-holdout: the frozen rules, Holm over the two primaries, the report against result.json
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { FROZEN, MARKETS, verdicts, familyOf } from '../research/edge/auto4-yen-holdout/run.mjs';

const R = JSON.parse(fs.readFileSync(new URL('../research/edge/auto4-yen-holdout/result.json', import.meta.url)));
const md = fs.readFileSync(new URL('../research/edge/auto4-yen-holdout/RESULT.md', import.meta.url), 'utf8');

test('383 frozen yen rules; each primary is its market best by the research month t', () => {
  assert.equal(FROZEN.rules.length, 383);
  for (const mk of MARKETS) { const m = FROZEN.rules.filter((r) => r.g.mk === mk), best = Math.max(...m.map((r) => r.ALL.t));
    assert.equal(m.find((r) => r.group === FROZEN.primary[mk]).ALL.t, best); }
});

test('Holm and the conditions', () => {
  const ok = { n: 200, mean: 0.1, t: 3 }, h = [{ mean: 0.1 }, { mean: 0.1 }];
  const V = verdicts({ a: { all: ok, halves: h, flip: { mean: -0.1 } }, b: { all: { n: 200, mean: 0.05, t: 1 }, halves: h, flip: { mean: -0.1 } } });
  assert.equal(V.a.pass, true); assert.equal(V.b.pass, false);
  assert.equal(verdicts({ a: { all: ok, halves: h, flip: { mean: 0.1 } } }).a.pass, false);
  assert.equal(familyOf([{ mean: 0.1, t: 1 }, { mean: 0.1, t: 1 }, { mean: -0.1, t: -1 }]).holds, true);
});

test('the report says what result.json holds', () => {
  assert.equal(R.verdict, 'FAIL');
  for (const mk of MARKETS) { assert.equal(R.primaries[mk].pass, false); assert.equal(R.family[mk].all.holds, false);
    assert.match(md, new RegExp(`n ${R.primaries[mk].all.n}, t ${R.primaries[mk].all.t.toFixed(2).replace('-', '−')}`)); }
  assert.match(md, new RegExp(`${R.family.usdjpy.all.positive} \\(`));
  assert.equal(R.rules.filter((x) => x.t >= 2).length, 7);
});
