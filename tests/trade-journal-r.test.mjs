// 23 Dec 2026: the stop written in the journal was used nowhere, and a trade closed in parts lost its older parts after 90 days
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
const { rOf, merge, stats, groupDeals } = createRequire(import.meta.url)('../assets/ms-tj.js');
test('the result in R needs a stop on the losing side', () => {
  assert.equal(rOf({ side: 'buy', entry: 4000, exit: 4030, stop: 3980 }), 1.5); assert.equal(rOf({ side: 'sell', entry: 4000, exit: 4010, stop: 4010 }), -1);
  for (const x of [{ side: 'buy', entry: 4000, exit: 4030, stop: 4010 }, { side: 'buy', entry: 4000, exit: 4030, stop: null }, { side: 'sell', entry: 4000, exit: null, stop: 4010 }, { side: 'sell', entry: null, exit: 1, stop: 5 }, { side: 'buy', entry: 4000, exit: 4030, stop: 4000 }]) assert.equal(rOf(x), null);
  const s = stats([{ side: 'buy', entry: 100, exit: 120, stop: 90, net: 20 }, { side: 'buy', entry: 100, exit: 90, stop: 90, net: -10 }, { side: 'buy', entry: 1, exit: 2, net: 5 }]); assert.equal(s.rN, 2); assert.equal(s.avgR, 0.5); assert.equal(stats([]).avgR, null);
});
test('a saved trade keeps its whole result when the broker only still shows its last part', () => {
  const d = (lots, net, at) => ({ positionId: 7, symbol: 'XAUUSD', side: 'buy', lots, entry: 4000, exit: 4010, net, gross: net, closedAt: at }), acc = { id: 1, currency: 'USD' };
  const saved = { id: 'a', src: 'ct', ...groupDeals([d(1, 100, '2026-09-20T00:00:00Z'), d(0.5, 80, '2026-10-01T00:00:00Z')], acc)[0], notes: 'n' };
  const [m] = merge([saved], groupDeals([d(0.5, 80, '2026-10-01T00:00:00Z')], acc)); assert.equal(m.net, 180); assert.equal(m.lots, 1.5); assert.equal(m.notes, 'n');
  const [g] = merge([{ ...saved, lots: 0.5, net: 80 }], groupDeals([d(1, 100, '2026-10-02T00:00:00Z'), d(0.5, 80, '2026-10-01T00:00:00Z')], acc)); assert.equal(g.net, 180, 'a new part is still taken');
});
