import test from 'node:test';
import assert from 'node:assert/strict';
import { deribitHistory } from '../cloudflare/src/deribit-history.mjs';

const now = 1798799436471;
function row(n, overrides = {}) {
  return { instrument_name: 'BTC-PERPETUAL', timestamp: now - n, trade_id: String(n),
    price: 49000 + n, direction: 'sell', amount: n * 10, ...overrides };
}
const fixture = trades => async () => Response.json({ jsonrpc: '2.0', result: { trades, has_more: true } });

test('public inverse contracts use fixed URLs, manual redirects, no credentials and limited observations', async () => {
  for (const market of ['btc', 'eth']) {
    const instrument = market.toUpperCase() + '-PERPETUAL';
    const value = await deribitHistory(market, now, async (url, options) => {
      assert.equal(url, 'https://www.deribit.com/api/v2/public/get_last_trades_by_instrument?instrument_name=' + instrument + '&count=1000&sorting=desc');
      assert.deepEqual(Object.keys(options).sort(), ['redirect', 'signal']);
      assert.equal(options.redirect, 'manual');
      assert.ok(options.signal instanceof AbortSignal);
      return fixture([row(1, { instrument_name: instrument })])();
    });
    assert.deepEqual(value, { venue: 'Deribit', unit: 'USD', partial: true, count: 0, long: 0, short: 0,
      from: now - 1, to: now - 1, peaks: [] });
  }
  for (const bad of ['ETH', 'doge', 'btc&count=2', null])
    await assert.rejects(deribitHistory(bad, now, () => assert.fail('unexpected fetch')), /Unsupported/);
  await assert.rejects(deribitHistory('btc', NaN), /Invalid snapshot/);
});

test('ordinary trades bound the sample, maker is opposite taker, peaks are per side and amount is already USD', async () => {
  const trades = [row(1), row(2, { liquidation: 'T' }), row(3, { liquidation: 'M' }),
    row(4, { liquidation: 'T', direction: 'buy' }), row(5, { liquidation: 'M', direction: 'buy' }), row(6)];
  const value = await deribitHistory('btc', now, fixture(trades));
  assert.deepEqual(value, { venue: 'Deribit', unit: 'USD', partial: true, count: 4, long: 70, short: 70,
    from: now - 6, to: now - 1, peaks: [
      { side: 'long', price: 49005, value: 50, at: now - 5 },
      { side: 'short', price: 49004, value: 40, at: now - 4 }
    ] });
});

test('both sides under liquidation count once per trade, equal peaks prefer latest, later trades excluded', async () => {
  const value = await deribitHistory('btc', now, fixture([
    row(2, { liquidation: 'MT' }), row(1, { liquidation: 'T', amount: 20 }),
    row(5, { liquidation: 'MT', timestamp: now + 1 })
  ]));
  assert.equal(value.count, 2);
  assert.equal(value.long, 40);
  assert.equal(value.short, 20);
  assert.equal(value.to, now - 1);
  assert.deepEqual(value.peaks, [
    { side: 'long', price: 49001, value: 20, at: now - 1 },
    { side: 'short', price: 49002, value: 20, at: now - 2 }
  ]);
});

test('invalid feeds never masquerade as an empty liquidation sample', async () => {
  for (const bad of [[], null, Array(1001).fill(row(1)), [row(1), row(1)], [row(1, { timestamp: now + 1 })],
    ...[null, { price: 0 }, { amount: -10 }, { trade_id: '' }, { liquidation: 'unreported' },
      { direction: 'other' }, { timestamp: '123' }, { instrument_name: 'ETH-PERPETUAL' }]
      .map(x => [row(2), x === null ? null : row(1, x)])]) {
    await assert.rejects(deribitHistory('btc', now, fixture(bad)));
  }
  for (const response of [new Response(null, { status: 302 }), new Response(null, { status: 429 }),
    new Response('invalid'), Response.json({ error: { code: -1 }, result: { trades: [row(1)] } })])
    await assert.rejects(deribitHistory('btc', now, async () => response));
});

test('timeout aborts an unfinished request after four seconds and clears its timer', async t => {
  const before = globalThis.setTimeout, clear = globalThis.clearTimeout;
  let fire, cleared = false;
  t.after(() => { globalThis.setTimeout = before; globalThis.clearTimeout = clear; });
  globalThis.setTimeout = (fn, ms) => { assert.equal(ms, 4000); fire = fn; return 123; };
  globalThis.clearTimeout = id => { assert.equal(id, 123); cleared = true; };
  const pending = deribitHistory('btc', now, (_, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason));
  }));
  fire();
  await assert.rejects(pending, { name: 'AbortError' });
  assert.equal(cleared, true);
});
