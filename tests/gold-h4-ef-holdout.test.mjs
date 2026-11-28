// gold-h4-ef-holdout: the frozen rules, the verdict rule and the report against result.json
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { FAMILY, LEAD, WIN, verdict } from '../research/edge/gold-h4-ef-holdout/run.mjs';

const R = JSON.parse(fs.readFileSync(new URL('../research/edge/gold-h4-ef-holdout/result.json', import.meta.url)));
const md = fs.readFileSync(new URL('../research/edge/gold-h4-ef-holdout/RESULT.md', import.meta.url), 'utf8');

test('56 frozen rules, all gold H4 engulf failures, the lead among them, the window before the search years', () => {
  assert.equal(FAMILY.length, 56);
  for (const r of FAMILY) { assert.equal(r.g.mk, 'xau'); assert.equal(r.g.tf, '4h'); assert.ok(r.g.trig.some((t) => t.kind === 'ef')); }
  assert.ok(FAMILY.some((r) => r.group === LEAD));
  assert.ok(WIN.to <= Date.UTC(2021, 0, 1) / 1000);
});

test('verdict rule: every condition is needed', () => {
  const h = [{ mean: 0.1 }, { mean: 0.1 }], fam = [{ mean: 0.1, t: 1 }, { mean: 0.1, t: 1 }, { mean: -0.1, t: -1 }];
  assert.equal(verdict({ n: 200, mean: 0.1, t: 2.5 }, { mean: -0.1 }, h, fam).primary, 'PASS');
  assert.equal(verdict({ n: 99, mean: 0.1, t: 2.5 }, { mean: -0.1 }, h, fam).primary, 'FAIL');
  assert.equal(verdict({ n: 200, mean: 0.1, t: 2.5 }, { mean: 0.1 }, h, fam).primary, 'FAIL');
  assert.equal(verdict({ n: 200, mean: 0.1, t: 2.5 }, { mean: -0.1 }, [{ mean: 0.1 }, { mean: -0.01 }], fam).primary, 'FAIL');
  assert.equal(verdict({ n: 200, mean: 0.1, t: 2.5 }, { mean: -0.1 }, h, fam).family.holds, true);
});

test('the report says what result.json holds', () => {
  assert.equal(R.verdict, 'FAIL');
  assert.equal(R.family.holds, false);
  assert.equal(R.rules.length, 56);
  assert.match(md, /Verdict: FAIL/);
  assert.match(md, new RegExp(String(R.lead.afterCosts.n)));
  assert.match(md, new RegExp(R.lead.afterCosts.t.toFixed(2).replace('-', '−')));
  assert.match(md, new RegExp(`${R.family.positive} of 56`));
});
