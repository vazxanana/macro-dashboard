// Condition alerts of Charts Pro (assets/cp-rules.js): what a rule may hold, when it is true, and its words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const R = createRequire(import.meta.url)('../assets/cp-rules.js');
const bars = (L) => L.map((c, i) => ({ time: i * 3600, open: c, high: c + 1, low: c - 1, close: c, volume: 1 })), px = { t: 'px' }, num = (v) => ({ t: 'num', v }), one = (a, op, b, x) => R.clean({ k: 'xau', tf: '1h', all: [{ a, op, b }], ...x });
test('a rule that cannot be read is refused, never guessed', () => {
  assert.equal(one(px, 'up', num('')), null); assert.equal(one(px, 'up', num('abc')), null); assert.equal(one(num(1), 'up', px), null); assert.equal(one(px, 'up', px), null); assert.equal(one(px, 'toString', num(1)), null);
  assert.equal(one({ t: 'ind', i: 'vwap', p: {} }, 'up', num(1)), null); assert.equal(one({ t: 'ind', i: 'custom' }, 'up', num(1)), null); assert.equal(one(px, 'up', num(1), { tf: '7m' }), null); assert.equal(one(px, 'up', num(1), { k: 'btc', tf: '30m' }), null);
  assert.equal(R.clean({ k: 'xau', tf: '1h', all: Array(4).fill({ a: px, op: 'up', b: num(1) }) }), null); assert.deepEqual(one({ t: 'ind', i: 'rsi', p: { n: 9999 }, o: 7 }, 'down', num('30')).all[0].a, { t: 'ind', i: 'rsi', p: { n: 14 }, o: 0 });
});
test('true on finished candles, said at the start, and all conditions together', () => {
  const B = bars([1, 2, 5, 6, 7, 2, 8]), h = (r, since = 0, now = 1e9) => R.hits(r, B, since, now).map((x) => x.i);
  assert.deepEqual(h(one(px, 'up', num(4))), [2, 6]); assert.deepEqual(h(one(px, 'above', num(4))), [2, 6]); assert.deepEqual(h(one(px, 'down', num(4))), [5]);
  assert.deepEqual(h(one(px, 'up', num(4)), 3 * 3600), [6], 'a candle that closed before the alert was made does not count'); assert.deepEqual(h(one(px, 'up', num(4)), 0, 6.5 * 3600), [2], 'the running candle does not count');
  assert.deepEqual(h(R.clean({ k: 'xau', tf: '1h', all: [{ a: px, op: 'up', b: num(4) }, { a: px, op: 'above', b: num(7) }] })), [6]);
  assert.deepEqual(h(one(px, 'above', { t: 'ind', i: 'donch', p: { n: 3 }, o: 0 })), [], 'highs, not closes'); assert.deepEqual(R.states(one(px, 'above', { t: 'ind', i: 'sma', p: { n: 3 } }), B).slice(0, 3), [null, null, true]);
  assert.equal(R.hits(one(px, 'above', { t: 'ind', i: 'donch', p: { n: 3 }, o: 0 }), bars([1, 1, 1, 1, 9]), 0, 1e9).length, 1, 'the channel is that of the candles before');
});
test('the words', () => { assert.equal(R.words(R.clean({ k: 'xau', tf: '1h', all: [{ a: { t: 'ind', i: 'rsi', p: { n: 14 } }, op: 'down', b: num(30) }, { a: px, op: 'above', b: { t: 'ind', i: 'bb', p: { n: 20, k: 2 }, o: 2 } }] })), 'RSI 14 crosses below 30 and price is above BB lower (20, 2)'); });
test('the timer\'s shorter history gives the same answer as a long one', () => {
  const B = Array.from({ length: 3000 }, (_, i) => { const c = 3500 + 60 * Math.sin(i / 25) + 9 * Math.sin(i / 3); return { time: i * 3600, open: c, high: c + 2, low: c - 2, close: c, volume: 1 }; });
  for (const i of R.INDS) { const r = one(px, 'above', { t: 'ind', i, p: {} }), a = R.states(r, B).slice(-60), b = R.states(r, B.slice(-R.need(r))).slice(-60); assert.deepEqual(b, a, i); }
});
test('the screener: how a market stands on its last finished candle', () => {
  const r = one(px, 'above', num(4)), B = bars([1, 5, 6, 7, 1]); assert.deepEqual(R.stand(r, B, 4.5 * 3600), { on: true, n: 3, t: 4 * 3600, close: 7 }, 'the running candle does not count'); assert.deepEqual([R.stand(r, B, 1e9).on, R.stand(r, B, 1e9).n], [false, 0]);
  assert.equal(R.stand(r, [], 1e9), null); assert.equal(R.stand(one(px, 'above', { t: 'ind', i: 'sma', p: { n: 50 } }), B, 1e9), null, 'not enough candles is not "no"');
});
