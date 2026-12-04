import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const R = JSON.parse(fs.readFileSync(new URL('../research/edge/nas100-m1-exec/result.json', import.meta.url)));
const O = JSON.parse(fs.readFileSync(new URL('../research/edge/nas100-m1-exec/orders.json', import.meta.url)));
test('nas100-m1-exec: orders equal the engine and the verdict is FAIL', async () => {
  assert.equal(O.length, 321);
  assert.ok(O.every((o) => o.side === 1 && o.D > 0 && o.rr === 4));
  const { OBS_QM } = await import('../council/edge-desks-2.mjs');
  assert.equal(R.rules[0].id, OBS_QM[0].id);
  assert.equal(R.rules[0].verdict, 'FAIL');
  assert.ok(R.rules[0].stats.net.mean < 0 && R.rules[0].stats.mid.mean > 0);
});
