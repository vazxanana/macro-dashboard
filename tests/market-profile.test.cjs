const test = require('node:test'), assert = require('node:assert');
const C = require('../assets/cp-core.js');

test('a day is counted in 30-minute periods a price row, with POC and value area; a new day starts a new profile', () => {
  const day = Date.UTC(2027, 0, 4) / 1000, bar = (sec, low, high) => ({ time: sec, low, high });
  // three 5m candles of one period at the same price count once; the next two periods add one each
  const B = [bar(day, 100, 101), bar(day + 300, 100, 101), bar(day + 600, 100, 101), bar(day + 1800, 100, 112), bar(day + 3600, 100, 101), bar(day + 86400, 200, 224)];
  const [a, b] = C.marketProfile(B, 4, 5, true, 70, 12);
  assert.deepStrictEqual([a.a, a.z, b.a, b.z], [0, 4, 5, 5]);
  assert.strictEqual(a.max, 3); assert.strictEqual(a.poc, 1);
  assert.strictEqual(a.n[11], 1);
  assert.ok(a.vlo <= a.poc && a.vhi >= a.poc && a.n.slice(a.vlo, a.vhi + 1).reduce((s, v) => s + v, 0) >= 0.7 * a.n.reduce((s, v) => s + v, 0));
  assert.strictEqual(b.n.every((v) => v === 1), true);
});
