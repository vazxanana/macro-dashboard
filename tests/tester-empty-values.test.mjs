// 23 Dec 2026: an empty value in a saved optimisation or strategy stays empty; it was stored as 0
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { handle, cleanSpec } = createRequire(import.meta.url)('../api/tester.js');
const save = async (opt) => {
  let kept; const res = { setHeader() {}, status(c) { this.c = c; return this; }, json(j) { this.j = j; return this; } };
  await handle({ method: 'POST', headers: {}, body: JSON.stringify({ action: 'saveOpt', name: 'x', opt }) }, res, { env: {}, deps: {}, account: { u: 'owner' }, store: { get: async () => null, put: async (u, d) => { kept = d; } } });
  assert.equal(res.c, 200); return kept.opts[0];
};
test('a profit factor with no losing trade, a missing t and no reserved period come back empty, a real 0 stays 0', async () => {
  const o = await save({ axes: [{ key: 'stopK', values: [1, null, 2] }], rank: 'pf', tried: 2, tCrit: null, spec: { rule: 'cross' },
    rows: [{ over: { stopK: 1 }, n: 3, mean: 1, total: 3, pf: Infinity, maxDD: 0, t: null, oosN: 0, oosMean: null }] });
  const r = o.rows[0]; assert.equal(r.pf, null); assert.equal(r.t, null); assert.equal(r.oosMean, null); assert.equal(o.tCrit, null);
  assert.equal(r.maxDD, 0); assert.equal(r.oosN, 0); assert.equal(r.total, 3); assert.deepEqual(o.axes[0].values, [1, 2]);
});
test('an empty setting is left out, so the engine uses its own default', () => {
  const s = cleanSpec({ rule: 'cross', stopK: null, oos: '', beR: 0, targetR: '2.5', p: { fast: null, slow: 0, n: 5 } });
  assert.ok(!('stopK' in s) && !('oos' in s)); assert.equal(s.beR, 0); assert.equal(s.targetR, 2.5); assert.deepEqual(s.p, { slow: 0, n: 5 });
});
test('results saved before show a dash where the stored 0 can only mean no trade lost', () => {
  assert.match(fs.readFileSync(new URL('../tester.html', import.meta.url), 'utf8'), /r\.pf === 0 && r\.total > 0 \? Object\.assign\(\{\}, r, \{ pf: null \}\) : r/);
});
