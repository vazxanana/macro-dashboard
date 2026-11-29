// council/order-runner.mjs: the hour's Nasdaq orders from one process with connections opened before the hour. Offline.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const R = await import('../council/order-runner.mjs');
const SRC = fs.readFileSync(new URL('../council/order-runner.mjs', import.meta.url), 'utf8');
const NQ = fs.readFileSync(new URL('../council/nq-demo.mjs', import.meta.url), 'utf8');
const YML = fs.readFileSync(new URL('../.github/workflows/council.yml', import.meta.url), 'utf8');
test('a step waiting for the hour candle or failing a read is asked again; anything else is done', () => {
  assert.equal(R.finished({ skipped: 'waiting for the candle of this hour' }), false); assert.equal(R.finished({ error: true }), false); assert.equal(R.finished(null), false);
  for (const r of [{ skipped: 'no signal' }, { skipped: 'off' }, { did: ['l1 bought'] }, { skipped: 'market shut (no candle of this hour)' }]) assert.equal(R.finished(r), true);
  assert.ok(R.START_MS >= 1000, 'nq-demo looks from second 1 of the hour');
});
test('the same step code, the same connect of each mode; the handed connection is not closed by the step', () => {
  assert.match(SRC, /import \{ step, oandaH1 \} from '\.\/nq-demo\.mjs'/); assert.match(SRC, /a\.X\.connect\(/); assert.match(SRC, /modeOf\(mode, cfg, env/);
  assert.ok(!/NEW_ORDER_REQ|CLOSE_POSITION_REQ|AMEND_/.test(SRC), 'the runner itself sends no order');
  assert.match(NQ, /session \? await session\(account\) : await X\.connect/); assert.match(NQ, /if \(s && !session\) s\.close\(\)/);
  assert.match(YML, /flock -w 20 "\$\(lk council\/nq-demo\.mjs data\)" timeout 150 node council\/order-runner\.mjs data/); assert.ok(!/lk council\/nq-demo\.mjs data --live\)" [^\n]*order-runner/.test(YML), "never holds the live lock while demo only"); assert.match(SRC, /ORDER_RUNNER_LIVE === 'on' \? \['live', 'demo'\] : \['demo'\]/);
});
test('with nothing to trade it ends inside its window and opens nothing it cannot', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'orun-')); let now = Date.UTC(2026, 10, 30, 13, 59, 20);
  const r = await R.run({ env: {}, dir, WS: function () { throw new Error('no network'); }, clock: () => now, sleep: async (ms) => { now += Math.max(1, ms); }, bars: async () => [], log: () => {} });
  assert.ok(now <= Date.UTC(2026, 10, 30, 14, 0, 0) + R.UNTIL_S * 1000 + 1000); assert.deepEqual(r.early, []);
});
