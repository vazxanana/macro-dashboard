// X Charts on a computer (25 Dec 2026): flags and notes, the sizes of a layout, two chart types
import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
const C = createRequire(import.meta.url)('../assets/cp-core.js');
test('a flag and a note: known markets only, six colours, plain words, nothing empty kept', () => {
  assert.deepEqual(C.cleanFlags({ xau: { c: 2, n: '  a   note ' }, nope: { c: 1 }, xag: { c: 9 }, eurusd: { n: 'x'.repeat(300) }, spx500: 4 }), { xau: { c: 2, n: 'a note' }, eurusd: { n: 'x'.repeat(140) } });
  assert.deepEqual(C.normState({ wf: { xau: { c: 1 } } }).wf, { xau: { c: 1 } }); assert.equal(C.normState({}).wf, undefined); assert.equal(C.normState({ wf: [] }).wf, undefined);
});
test('the sizes of a layout fit that layout, and moving a line keeps the whole', () => {
  assert.deepEqual(C.tracks(C.layOf('2x2').c), [1, 1]);
  assert.deepEqual(C.cleanSizes({ '2x2': { c: [2, 1], r: [1, 2, 3] }, '3x1': { c: [1, 1, 'a'] }, zz: { c: [1] } }), { '2x2': { c: [2, 1] } });
  const T = C.moveTrack([1, 1, 1], 0, 0.1); assert.ok(Math.abs(T.reduce((a, b) => a + b) - 3) < 1e-6 && T[0] > 1.29 && T[2] === 1); const far = C.moveTrack([1, 1], 0, 5); assert.ok(far[1] >= 0.23, 'a chart never closes'); assert.deepEqual(C.moveTrack([1, 1], 0, 0), [1, 1]);
});
test('the panel keeps a sensible width, and the new chart types are kept', () => {
  assert.equal(C.normState({ wlw: 400 }).wlw, 400); assert.equal(C.normState({ wlw: 9000 }).wlw, undefined); assert.equal(C.normState({ type: 'volc' }).type, 'volc'); assert.equal(C.normState({ type: 'hilo' }).type, 'hilo');
});
test('session breaks: a line where the trading day turns, 17:00 New York in winter and summer, midnight UTC for crypto', () => {
  const H = (from, n) => Array.from({ length: n }, (_, i) => ({ time: Date.parse(from) / 1000 + i * 3600 })), at = (B, all) => C.dayBreaks(B, 0, B.length - 1, all).map((j) => new Date(B[j].time * 1000).toISOString().slice(0, 13));
  assert.deepEqual(at(H('2026-12-22T00:00:00Z', 48)), ['2026-12-22T22', '2026-12-23T22']); assert.deepEqual(at(H('2026-07-07T00:00:00Z', 48)), ['2026-07-07T21', '2026-07-08T21']); assert.deepEqual(at(H('2026-12-22T12:00:00Z', 24), true), ['2026-12-23T00']);
  const week = [...H('2026-12-18T12:00:00Z', 10), ...H('2026-12-20T22:00:00Z', 30)]; assert.deepEqual(at(week), ['2026-12-20T22', '2026-12-21T22'], 'the weekend is one line');
  assert.equal(C.normState({}).brk, false, 'off until chosen'); assert.equal(C.normState({ brk: true }).brk, true); assert.equal(C.normState({ brk: false }).brk, false);
});
