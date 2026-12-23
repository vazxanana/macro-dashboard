// 23 Dec 2026: a limit order took its target from a high older than its fill, and the spread was not in the position size
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
const BT = createRequire(import.meta.url)('../assets/backtest-engine.js'), bar = (time, open, high, low, close) => ({ time, open, high, low, close });
const buy = (o) => { const a = BT.newAccount(10000); BT.place(a, { side: 'buy', type: 'limit', price: 4000, stop: 3990, target: 4020, units: 10, ...o }, 1); return a; };
test('the bar that reaches a limit order counts its target only when it closes there', () => {
  let a = buy(), ev = BT.onBar(a, bar(2, 4019, 4021, 3999, 4001)); assert.deepEqual(ev.map((x) => x.kind), ['fill']); assert.equal(a.positions[0].mfe, 0.1);
  ev = BT.onBar(a, bar(3, 4001, 4021, 4000, 4010)); assert.equal(ev[0].trade.reason, 'target', 'the next bar counts in full');
  a = buy(); ev = BT.onBar(a, bar(2, 4025, 4030, 3999, 4001)); assert.equal(ev.length, 1, 'opened beyond the target, before the fill');
  a = buy(); ev = BT.onBar(a, bar(2, 4010, 4025, 3999, 4022)); assert.equal(ev[1].trade.reason, 'target');
  a = buy(); ev = BT.onBar(a, bar(2, 4019, 4021, 3989, 3995)); assert.equal(ev[1].trade.reason, 'stop');
  a = buy(); ev = BT.onBar(a, bar(2, 3998, 4021, 3997, 4001)); assert.equal(ev[1].trade.reason, 'target', 'opened at or under the limit: filled at the open, the high came after');
  a = BT.newAccount(10000); BT.place(a, { side: 'sell', type: 'limit', price: 4000, stop: 4010, target: 3980, units: 10 }, 1); assert.equal(BT.onBar(a, bar(2, 3981, 4001, 3979, 3999)).length, 1);
  a = BT.newAccount(10000); BT.place(a, { side: 'buy', type: 'stop', price: 4000, stop: 3990, target: 4020, units: 10 }, 1); assert.equal(BT.onBar(a, bar(2, 3999, 4021, 3995, 4001))[1].trade.reason, 'target', 'a stop order meets its price on the way to the target');
});
test('a trailing stop does not follow a high older than the fill, and never loosens', () => {
  const a = buy({ target: null, units: 1 }); a.orders[0].trail = 5; BT.onBar(a, bar(2, 4019, 4021, 3999, 4001)); assert.equal(a.positions[0].stop, 3996);
  BT.onBar(a, bar(3, 4001, 4002, 3998, 4000)); assert.equal(a.positions[0].stop, 3997); BT.onBar(a, bar(4, 4000, 4000, 3999, 3999)); assert.equal(a.positions[0].stop, 3997);
});
test('with a spread the loss at the stop is the risk that was set', () => {
  const a = BT.newAccount(10000, { spread: 0.5 }), p = BT.place(a, { side: 'buy', type: 'market', price: 4000, stop: 3998, units: BT.units(100, 4000, 3998, 0.5) }, 1); assert.equal(BT.r2(BT.pnl(p, 3998)), -100);
  assert.equal(BT.units(100, 4000, 3998), 50); assert.equal(BT.units(100, 5, 5, 1), 0);
});
