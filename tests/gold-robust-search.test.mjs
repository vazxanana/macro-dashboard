// gold-robust-search: the grid, the period statistics, the finalist pick and the verdict rule (offline).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { grid, key, family, stats, pick, judge, passesD, SELECT } from '../research/edge/gold-robust-search/search.mjs';

const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;

test('the grid has 19,872 distinct rules, each with a stop and a hold', () => {
  const G = grid(); assert.equal(G.length, 19872); assert.equal(new Set(G.map(key)).size, G.length);
  for (const g of G) { assert.ok(g.hold > 0); assert.ok(g.stopMode === 'cdl' || g.stop > 0); }
});

test('month t counts every month of the period, an empty one as zero', () => {
  const T = [{ ts: U(2010, 0, 5), net: 1 }, { ts: U(2010, 2, 5), net: 1 }];
  const a = stats(T, U(2010), U(2010, 3)), b = stats(T, U(2010), U(2011));
  assert.equal(a.n, 2); assert.ok(a.monthT > b.monthT); assert.equal(b.yearsUp, 1);
});

test('finalists: passing rules only, best month t first, one a family, at most five', () => {
  const G = grid(), D = (t) => ({ n: 400, net: 0.05, monthT: t, yearsUp: 8 });
  const rows = [{ g: G[0], D: D(5) }, { g: G[1], D: D(6) }, { g: G[5000], D: D(4) }, { g: G[9000], D: { ...D(9), yearsUp: 6 } }];
  const F = pick(rows); assert.equal(F.length, 2); assert.equal(F[0].D.monthT, 6); assert.notEqual(family(F[0].g), family(F[1].g));
  assert.ok(!passesD({ n: SELECT.n - 1, net: 1, monthT: 9, yearsUp: 10 }));
});

test('a finalist holds only with all three tests', () => {
  const ok = { n: 500, net: 0.1, monthT: 4 }, F = judge([{ C1: ok, C1x2: ok, C2: ok }, { C1: ok, C1x2: { ...ok, net: -0.01 }, C2: ok }]);
  assert.equal(F[0].verdict, 'HOLDS'); assert.equal(F[1].verdict, 'FAILS');
});

test('the stored result, when there is one: each verdict follows its tests', () => {
  const f = new URL('../research/edge/gold-robust-search/result.json', import.meta.url); if (!fs.existsSync(f)) return;
  const r = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const x of r.finalists) assert.equal(x.verdict, x.tests.T1 && x.tests.T2 && x.tests.T3 ? 'HOLDS' : 'FAILS');
});
