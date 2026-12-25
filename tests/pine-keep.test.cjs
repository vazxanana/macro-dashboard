'use strict';
// Unsaved code and earlier versions of a script (assets/pine-keep.js, 25 Dec 2026). The storage itself is checked in a browser (scripts/audit/pine-keep.cjs).
const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs');
const K = require('../assets/pine-keep.js'), DAY = 864e5;
const v = (key, o = {}) => ({ key, s: 'a', kind: 'save', at: key, n: 100, ...o });
test('the newest twenty of a script stay, others are not touched', () => {
  const L = Array.from({ length: 25 }, (_, i) => v(i + 1)); assert.deepEqual(K.prune([...L, v(0, { s: 'b' })], 100).sort((a, b) => a - b), [1, 2, 3, 4, 5]);
});
test('a deleted script goes after 30 days; the oldest go when there are too many or they are too big', () => {
  assert.deepEqual(K.prune([v(1, { kind: 'deleted', at: 0 }), v(2, { s: 'b', kind: 'deleted', at: 2 * DAY })], 31 * DAY), [1]);
  assert.equal(K.prune(Array.from({ length: 230 }, (_, i) => v(i, { s: 's' + i })), 300).length, 30);
  assert.deepEqual(K.prune([v(1, { n: 7e6 }), v(2, { n: 7e6 }), v(3, { n: 10 })], 9), [1]);
});
test('lines added and removed; a moved line is neither', () => { assert.deepEqual(K.delta('a\nb\nc', 'c\na\nx\ny'), { add: 2, cut: 1 }); assert.deepEqual(K.delta('a', 'a'), { add: 0, cut: 0 }); });
test('without storage nothing breaks, and nothing is ever sent', async () => {
  assert.deepEqual(await K.list('ann'), []); assert.equal(await K.readDraft('ann', 'charts|new'), null); await K.keep('ann', 'save', { s: 'a', code: 'plot(close)' }); await K.draft('ann', 'x', null);
  assert.doesNotMatch(fs.readFileSync('assets/pine-keep.js', 'utf8'), /fetch\(|XMLHttp|sendBeacon|https?:/);
});
