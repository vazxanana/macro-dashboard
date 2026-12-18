const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../assets/ms-script.js');

const bars = [
  { high: 12, low: 8, open: 9, close: 10 },
  { high: 20, low: 17, open: 18, close: 19 },
  { high: 13, low: 10, open: 12, close: 11 },
  { high: 13, low: 10, open: 12, close: 11 },
  { high: 13, low: 10, open: 12, close: 11 },
].map((bar, i) => ({...bar, time: 1700000000 + 60 * i, volume: 100}));

// The TradingView built-ins guide distinguishes the true-range series from
// ta.tr(true), which uses high-low when no previous close is available.
for (const version of [5, 6]) {
  const run = script => S.run('pine', '//@version=' + version + '\nindicator("Historical reference")\n' + script, bars).plots.map(p => p.v);
  test('Pine v' + version + ': ta.tr falls back only when requested, but ATR always falls back', () => {
    assert.deepEqual(run('plot(ta.tr)\nplot(ta.tr(true))\nplot(ta.tr(handle_na=false))\nplot(ta.atr(2))'), [
      [null, 10, 9, 3, 3], [4, 10, 9, 3, 3], [null, 10, 9, 3, 3], [null, 7, 8, 5.5, 4.25],
    ]);
  });
  test('Pine v' + version + ': last confirmed history identifies the final historical candle only', () => {
    assert.deepEqual(run('plot(barstate.islastconfirmedhistory ? 1 : 0)\nplot(barstate.isrealtime ? 1 : 0)'), [
      [0, 0, 0, 0, 1], [0, 0, 0, 0, 0],
    ]);
  });
}
