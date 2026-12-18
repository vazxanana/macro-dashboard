'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const MS = require('../assets/ms-script.js');
const prices = [1, 3, 5, 7, 9, 11];
const bars = prices.map((close, i) => ({time: i * 60, open: close, close, high: close + 1, low: close - 1}));
const run = (version, code, candles = bars) => MS.run('pine', '//@version=' + version + '\nindicator("ALMA")\n' + code, candles).plots.map(p => p.v);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, a + ' != ' + b);

for (const version of [5, 6]) {
  test('Pine v' + version + ': ta.alma supports Gaussian offsets and optional floor', () => {
    const [newest, oldest, floored, fractional] = run(version, [
      'plot(ta.alma(close, 2, 1, 2))',
      'plot(ta.alma(series=close, length=2, offset=0, sigma=2))',
      'plot(ta.alma(close, 3, 0.75, 3, floor=true))',
      'plot(ta.alma(close, 3, 0.75, 3, false))'
    ].join('\n'));
    const w = Math.exp(-0.5);
    assert.equal(newest[0], null);
    near(newest[1], (w + 3) / (1 + w));
    near(oldest[1], (1 + 3 * w) / (1 + w));
    assert.deepEqual(floored.slice(0, 3), [null, null, 3]);
    const edge = Math.exp(-1.125), center = Math.exp(-0.125);
    near(fractional[2], (edge + 8 * center) / (edge + 2 * center));
  });
}
test('ta.alma preserves missing values and retains history when series length increases', () => {
  const [gaps, dynamic] = run(6, [
    's = bar_index == 2 ? na : close',
    'plot(ta.alma(s, 2, 0.5, 2))',
    'n = bar_index == 3 ? 3 : 1',
    'plot(ta.alma(close, n, 0.5, 2))'
  ].join('\n'));
  assert.deepEqual(gaps, [null, 2, null, null, 8, 10]);
  dynamic.forEach((value, i) => near(value, [1, 3, 5, 5, 9, 11][i]));
});
test('ta.alma is causal and observes runtime window limits', () => {
  const code = 'plot(ta.alma(close, 3, 0.75, 3))';
  assert.deepEqual(run(6, code, bars.slice(0, 5))[0], run(6, code)[0].slice(0, 5));
  assert.throws(() => run(6, 'plot(ta.alma(close, 5001, 0.75, 3))'), /Indicator length/);
  assert.throws(() => run(6, 'plot(ta.alma(close, 3, 0.75, 0))'), /sigma/);
});
