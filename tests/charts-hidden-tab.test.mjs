// 23 Dec 2026: a chart back from a hidden tab had a hole, line alerts could not fire in the background, the compare line never moved
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { createRequire } from 'node:module';
const C = createRequire(import.meta.url)('../assets/cp-core.js'), js = fs.readFileSync(new URL('../assets/charts-pro.js', import.meta.url), 'utf8');
test('a look-in asks for every candle since the last answered one', () => {
  const T = 1780000000000;
  assert.equal(C.since(T, T + 2000, 60), 4); assert.equal(C.since(undefined, T, 60), 4);
  for (const [sec, min] of [[60, 38], [300, 38], [3600, 600]]) assert.ok((C.since(T, T + min * 60e3, sec) - 2) * sec >= min * 60, `${sec} s chart after ${min} minutes`);
  assert.equal(C.since(T, T + 5 * 86400e3, 60), 0, 'days away: loaded again');
});
test('the compare line only takes candles from its last one on', () => {
  const i = js.indexOf('  async function cmpPoll('), src = js.slice(i, js.indexOf('\n', i));
  const got = [], end = 300, series = { data: () => [{ time: 240 }, { time: end }], update: (b) => { if (b.time < end) throw new Error('Cannot update oldest data'); got.push(b.time); } };
  const S = { cells: [{ cmp: 'eurusd', tf: '1m' }] };
  return new Function('S', 'bars', 'tzOf', src + ';return cmpPoll;')(S, async () => [180, 240, 300, 360].map((time) => ({ time, close: 1 })), () => 0)({ i: 0, cmpS: series, key: 'k' }, 4).then(() => assert.deepEqual(got, [300, 360]));
});
test('page: a chart with a line alert is read once a minute in the background, the others are not', () => {
  assert.match(js, /if \(c\.i >= S\.n \|\| \(document\.hidden && !watched\(c\)\)/);
  const i = js.indexOf('  const watched = '), src = js.slice(i, js.indexOf('\n', i)), mk = (on, scripts = []) => new Function('window', 'S', 'salOf', src + '\nreturn watched;')({ msLineAlerts: () => ({ xau: { on } }) }, { cells: [{ k: 'xau' }] }, () => scripts);
  const c = { i: 0, okAt: Date.now() - 60e3 }; assert.equal(mk(0)(c), false); assert.equal(mk(1)(c), true); assert.equal(mk(1)(c), false, 'a look that failed is not repeated at once');
  assert.equal(mk(0, [{}])({ i: 0, okAt: Date.now() - 60e3 }), true, 'a script alert switched on is watched too');
});
