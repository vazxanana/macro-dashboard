import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const dir = new URL('../research/edge/nas100-5m-cost/', import.meta.url);
const R = JSON.parse(fs.readFileSync(new URL('result.json', dir))), P = fs.readFileSync(new URL('PREREGISTRATION.md', dir), 'utf8'), T = fs.readFileSync(new URL('RESULT.md', dir), 'utf8');
const { monthT, PRIMARY } = await import(new URL('run.mjs', dir));
test('nas100-5m-cost: the verdict follows the pre-registered bar', () => {
  const c = R.primary.C1; assert.equal(R.primary.group, PRIMARY); assert.ok(P.includes(PRIMARY));
  const pass = c.all.mean > 0 && c.all.t >= 2 && c.search.mean > 0 && c.check.mean > 0 && R.primary.C2.all.mean > 0;
  assert.equal(R.verdict, pass ? 'PASS' : 'FAIL'); assert.ok(R.primary.C1.all.mean < R.primary.C0.all.mean);
  assert.ok(T.includes('never an edge')); assert.ok(T.includes(String(c.all.n.toLocaleString('en-US'))));
});
test('nas100-5m-cost: month t', () => { assert.equal(monthT(new Map([[1, 1], [2, 3]])), 2); assert.equal(monthT(new Map([[1, 1]])), null); });
