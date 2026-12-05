// gold-recent-search: the selection (sells must not lose), the verdict rule and the stored result (offline).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { grid } from '../research/edge/gold-robust-search/search.mjs';
import { passesD, pick, judge, sideStats, PERIODS } from '../research/edge/gold-recent-search/search.mjs';

test('discovery ends before confirmation starts, and confirmation ends after 4 Dec 2026', () => {
  assert.equal(PERIODS.D[1], PERIODS.C[0]); assert.ok(PERIODS.C[1] > Date.UTC(2026, 11, 4) / 1000);
});

test('a rule that earns only on buys does not pass discovery', () => {
  const D = { n: 200, net: 0.2, monthT: 3 };
  assert.ok(passesD({ D, Dside: { buys: { n: 150, net: 0.3 }, sells: { n: 50, net: 0.01 } } }));
  assert.ok(!passesD({ D, Dside: { buys: { n: 150, net: 0.4 }, sells: { n: 50, net: -0.05 } } }));
  assert.ok(!passesD({ D, Dside: { buys: { n: 190, net: 0.3 }, sells: { n: 10, net: 0.5 } } }));
  const s = sideStats([{ side: 1, net: 1 }, { side: -1, net: -1 }, { side: -1, net: 0 }]);
  assert.equal(s.buys.n, 1); assert.equal(s.sells.net, -0.5);
});

test('finalists: one a family; a finalist holds only with all three tests', () => {
  const G = grid(), ok = { D: { n: 200, net: 0.2, monthT: 3 }, Dside: { buys: { n: 100, net: 0.2 }, sells: { n: 100, net: 0.1 } } };
  assert.equal(pick([{ ...ok, g: G[0] }, { ...ok, g: G[1] }]).length, 1);
  const c = { n: 100, net: 0.2, monthT: 4 }, side = { buys: { n: 50, net: 0.2 }, sells: { n: 50, net: 0.1 } };
  const F = judge([{ C: c, Cx2: c, Cside: side }, { C: c, Cx2: c, Cside: { ...side, sells: { n: 50, net: -0.1 } } }]);
  assert.equal(F[0].verdict, 'HOLDS'); assert.equal(F[1].verdict, 'FAILS');
});

test('the stored result: each verdict follows its tests', () => {
  const f = new URL('../research/edge/gold-recent-search/result.json', import.meta.url); if (!fs.existsSync(f)) return;
  const r = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const x of r.finalists) assert.equal(x.verdict, x.tests.T1 && x.tests.T2 && x.tests.T3 ? 'HOLDS' : 'FAILS');
  assert.deepEqual(r.holds, r.finalists.filter((x) => x.verdict === 'HOLDS').map((x) => x.key));
});
