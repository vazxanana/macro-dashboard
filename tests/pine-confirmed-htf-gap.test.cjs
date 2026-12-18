'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const MS = require('../assets/ms-script');
const HTF = require('../assets/astraea-htf');

// Fixed, independently calculated candles with one entirely absent hour.
// Exercises the documented confirmed HTF pattern on the same market:
// https://www.tradingview.com/pine-script-docs/concepts/other-timeframes-and-data/
test('the first chart candle after a gap sees only the last confirmed hourly close', () => {
  const groups = [0, 1, 2, 4, 5, 6];
  const closes = [110, 120, 130, 170, 180, 190];
  const bars = groups.flatMap((hour, i) => Array.from({length: 4}, (_, j) => {
    const price = closes[i];
    return {time: hour * 3600 + j * 900, open: price, high: price + 1, low: price - 1, close: price};
  }));
  const req = 'request.security(syminfo.tickerid, "60", close[1], lookahead=barmerge.lookahead_on)';
  const compare = (source) => {
    const p = HTF.prepare(source, bars, MS, 900);
    return MS.run('pine', p.source, p.bars, {baseSec: 900, pointValue: 1, scriptFirst: true, externalSeries: p.externalSeries});
  };
  const expected = [null, 110, 120, 130, 170, 180].flatMap(value => Array(4).fill(value));
  const indicator = compare(`//@version=6
indicator("Confirmed hourly")
plot(${req})
`);
  assert.deepEqual(indicator.plots[0].v, expected);
  const strategy = compare(`//@version=6
strategy("Confirmed hourly entry")
hourly = ${req}
if hourly >= 130 and hourly[1] < 130
    strategy.entry("E", strategy.long, qty=2)
if bar_index == 13
    strategy.close("E")
plot(hourly)
`);
  assert.deepEqual(strategy.plots[0].v, expected);
  assert.deepEqual(strategy.strategy.trades.map(t => [t.i, t.j, t.t0, t.t1, t.qty, t.entry, t.exit]), [
    [13, 14, 15300, 16200, 2, 170, 170],
  ]);
});
