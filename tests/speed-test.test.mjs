// council/speed-test.mjs: timed BTC market orders on a demo account, each with a stop, closed at once. Offline.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const T = await import('../council/speed-test.mjs');
const SRC = fs.readFileSync(new URL('../council/speed-test.mjs', import.meta.url), 'utf8');
const WF = fs.readFileSync(new URL('../.github/workflows/demo-speed-test.yml', import.meta.url), 'utf8');
test('demo only, a stop on every order, started by hand, writes nothing', async () => {
  assert.match(SRC, /import \{ connect \} from '\.\/gotobi\.mjs'/); assert.match(SRC, /CTRADER_ENV[^\n]*!== 'demo'/);
  assert.match(SRC, /relativeStopLoss: relative\(stopDist, digits\)/); assert.equal((SRC.match(/PT\.NEW_ORDER_REQ/g) || []).length, 3); assert.match(SRC, /stopLoss: at\(q\.ask \* 0\.97\)/); assert.match(SRC, /stopLoss: at\(q2\.ask \* 0\.98\)/);
  assert.ok(!/writeFileSync|AMEND_/.test(SRC)); assert.ok(T.MAX_ROUNDS <= 5);
  assert.ok(!/\blabel:|\bcomment:|clientOrderId|tradeData\.label/.test(SRC), 'no marks at the broker (4 Dec 2026)'); assert.equal(T.LABEL, undefined);
  const r = await T.run({ env: { CTRADER_ENV: 'live' }, log: () => {} }); assert.equal(r.error, 'not demo');
  assert.match(WF, /workflow_dispatch/); assert.ok(!/schedule:|push:|pull_request/.test(WF)); assert.match(WF, /contents: read/);
});
test('summary and the Kraken reader', async () => {
  const s = T.summary([{ fillMs: 100, closeMs: 90, stopSeen: true }, { fillMs: 300, closeMs: 110, stopSeen: true }, { fillMs: 200, closeMs: 100, stopSeen: true }]);
  assert.deepEqual([s.filled, s.fillMsMedian, s.fillMsMax, s.closeMsMedian, s.stopOnAll], [3, 200, 300, 100, true]);
  const q = await T.krakenPrice(async () => ({ ok: true, json: async () => ({ result: { XXBTZUSD: { a: ['90010.0'], b: ['90000.0'] } } }) }));
  assert.deepEqual(q, { bid: 90000, ask: 90010 }); await assert.rejects(T.krakenPrice(async () => ({ ok: false, status: 500 })));
});
