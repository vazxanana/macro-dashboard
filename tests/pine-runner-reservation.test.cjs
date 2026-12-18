'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const MS = require('../assets/ms-script');

// Hand-calculated against the documented reservation and qty precedence rules.
// https://www.tradingview.com/pine-script-docs/concepts/strategies/
// Synthetic closed candles; not an observed TradingView execution.
for (const short of [false, true]) {
  const sign = short ? -1 : 1;
  for (const explicit of [false, true]) {
    const scaled = explicit ? 1 : 2;
    const retained = 5 - scaled;
    test(`${short ? 'short' : 'long'}: ${explicit ? 'quantity overrides percent' : '40% exit'} preserves the runner stop`, () => {
      const ohlc = short
        ? [[100,101,99,100],[100,101,98,99],[99,100,94,96],[96,98,95,97],[97,106,96,105]]
        : [[100,101,99,100],[100,102,99,101],[101,106,100,104],[104,105,102,103],[103,104,94,95]];
      const bars = ohlc.map(([open, high, low, close], i) => ({time: i * 60, open, high, low, close}));
      const stop = 100 - sign * 5;
      const limit = 100 + sign * 5;
      const source = [
        '//@version=6',
        'strategy("Reserved bracket")',
        'if bar_index == 0',
        `    strategy.entry("E", strategy.${short ? 'short' : 'long'}, qty=5)`,
        `    strategy.exit("Scale", "E", limit=${limit}, stop=${stop}, qty_percent=40${explicit ? ', qty=1' : ''})`,
        `    strategy.exit("Runner", "E", stop=${stop})`,
        'plot(strategy.position_size, "Position")',
      ].join('\n');
      const result = MS.run('pine', source, bars, {baseSec: 60, pointValue: 1, scriptFirst: true, executionModel: 'tradingview-ohlc'});
      assert.deepEqual(result.plots[0].v, [0, sign * 5, sign * retained, sign * retained, 0]);
      assert.deepEqual(result.strategy.trades.map(t => [t.exitId, t.qty, t.entry, t.exit, t.i, t.j, t.pnl]), [
        ['Scale', scaled, 100, limit, 1, 2, scaled * 5],
        ['Runner', retained, 100, stop, 1, 4, retained * -5],
      ]);
    });
  }
}

test('identical parent candles can scale out or stop first based on lower-candle order', () => {
  const bars = [
    {time: 0, open: 100, high: 100, low: 100, close: 100},
    {time: 180, open: 100, high: 108, low: 93, close: 100},
    {time: 360, open: 100, high: 100, low: 100, close: 100},
    {time: 540, open: 100, high: 100, low: 100, close: 100},
    {time: 720, open: 100, high: 100, low: 100, close: 100},
  ];
  const magnified = (targetFirst) => Array.from({length: 15}, (_, i) => ({
    time: i * 60, open: 100, high: 100, low: 100, close: 100,
    ...(i === (targetFirst ? 3 : 4) ? {high: 108} : {}),
    ...(i === (targetFirst ? 4 : 3) ? {low: 93} : {}),
  }));
  const source = `//@version=6
strategy("Intrabar reservations", use_bar_magnifier=true)
if bar_index == 0
    strategy.entry("E", strategy.long, qty=5)
    strategy.exit("Scale", "E", limit=105, stop=95, qty_percent=40)
    strategy.exit("Runner", "E", stop=95)
plot(strategy.position_size, "Position")
`;
  const run = (targetFirst) => MS.run('pine', source, bars, {
    baseSec: 180, magnifierSec: 60, magnifierBars: magnified(targetFirst),
    pointValue: 1, scriptFirst: true, executionModel: 'tradingview-ohlc',
  });
  const resultRows = (result) => result.strategy.trades.map(t => [t.exitId, t.qty, t.exit, t.t1, t.pnl]);
  const first = run(true), second = run(false);
  assert.deepEqual(resultRows(first), [['Scale', 2, 105, 180, 10], ['Runner', 3, 95, 240, -15]]);
  assert.deepEqual(resultRows(second), [['Scale', 2, 95, 180, -10], ['Runner', 3, 95, 180, -15]]);
  assert.deepEqual(first.plots[0].v, [0, 0, 0, 0, 0]);
  assert.deepEqual(second.plots[0].v, [0, 0, 0, 0, 0]);
});
