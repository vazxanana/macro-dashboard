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
test('X Charts scripts from Astraea: opened, saved back under the same one, a new one when it is gone, never past twenty', async () => {
  const M = new Map(), st = { getItem: (k) => (M.has(k) ? M.get(k) : null), setItem: (k, x) => M.set(k, x), removeItem: (k) => M.delete(k) }, all = () => JSON.parse(M.get('ms-scripts-Ann'));
  assert.equal(K.memberOf({ u: 'owner', role: 'owner', name: 'X' }), 'owner'); assert.equal(K.memberOf({ u: 'ann', name: 'Ann' }), 'Ann'); assert.deepEqual(K.shelf('Ann', st), []);
  M.set('ms-scripts-Ann', JSON.stringify([{ id: 'p', name: 'Py', lang: 'python', code: 'x', at: 9 }, { id: 'a', name: 'One', lang: 'pine', code: 'A', ran: 'old', osc: true, at: 1 }])); assert.deepEqual(K.shelf('Ann', st).map((q) => q.id), ['a']);
  let r = await K.shelve('Ann', { id: 'a', name: 'Other', code: 'B' }, st); assert.equal(r.made, false); assert.deepEqual([all().length, all()[1].name, all()[1].code, all()[1].ran, all()[1].osc], [2, 'One', 'B', undefined, true]);
  r = await K.shelve('Ann', { id: 'gone', name: 'New', code: 'C' }, st); assert.ok(r.made && r.rec.id !== 'gone'); assert.equal(all()[0].code, 'x', 'the Python one is untouched');
  M.set('ms-scripts-Ann', JSON.stringify(Array.from({ length: 20 }, (_, i) => ({ id: 'q' + i, name: 'n', lang: 'pine', code: 'c' })))); assert.equal((await K.shelve('Ann', { code: 'D' }, st)).why, 'full'); assert.equal(all().length, 20);
  assert.equal((await K.shelve('Bob', { code: 'D' }, { ...st, setItem() { throw Error('quota'); } })).why, 'room');
  K.hand('Ann', { code: 'H', name: 'h' }, st); assert.equal(K.take('Bob', st), null, 'only the member who handed it over'); K.hand('Ann', { code: 'H' }, st); assert.equal(K.take('Ann', st).code, 'H'); assert.equal(K.take('Ann', st), null, 'read once');
});
