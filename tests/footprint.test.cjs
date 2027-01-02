const test = require('node:test'), assert = require('node:assert');
const F = require('../assets/cp-footprint.js');

test('both Kraken feeds are read, bad rows and ordinary futures fills are left out', () => {
  const s = F.spot({ channel: 'trade', data: [{ symbol: 'BTC/USD', side: 'buy', price: 100, qty: 2, trade_id: 1, timestamp: '2027-01-02T10:00:00Z' }, { side: '<b>', price: 1, qty: 1, timestamp: '2027-01-02T10:00:00Z' }] });
  assert.deepStrictEqual(s.map((t) => [t.p, t.q, t.buy]), [[100, 2, true]]);
  const fill = { feed: 'trade', side: 'sell', type: 'fill', price: 100, qty: 1, time: 1, uid: 'a' };
  assert.strictEqual(F.futures(fill).length, 0);
  assert.strictEqual(F.futures({ ...fill, type: 'liquidation' })[0].liq, true);
  assert.strictEqual(F.futures({ feed: 'trade_snapshot', trades: [{ ...fill, type: 'liquidation' }, fill] }).length, 1);
  assert.strictEqual(F.spot({ channel: 'heartbeat' }).length + F.futures({ event: 'subscribed', feed: 'trade' }).length, 0);
});

test('trades fold into candles with buying and selling at each price, nothing lost', () => {
  const t = (sec, p, q, buy) => ({ ms: sec * 1000, p, q, buy });
  const C = F.fold([t(10, 100, 1, true), t(20, 112, 2, false), t(59, 100, 3, false), t(61, 105, 4, true)], 60, 6);
  assert.deepStrictEqual(C.map((c) => [c.time, c.buy, c.sell]), [[60, 4, 0], [0, 1, 5]]);
  assert.strictEqual(C[1].step, 1);
  assert.deepStrictEqual(C[1].rows, [{ price: 112, buy: 0, sell: 2 }, { price: 100, buy: 1, sell: 3 }]);
  assert.strictEqual(F.stepOf(0, 0.5) > 0, true);   // one price only: still a step
});
