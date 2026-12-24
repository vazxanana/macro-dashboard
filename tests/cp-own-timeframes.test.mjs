// Timeframes of the member's own on Charts Pro (24 Dec 2026): 7m, 45m, 5h, 2d, 3w, 3M are built from the candles the service has.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs';
const C = createRequire(import.meta.url)('../assets/cp-core.js'), T = (s) => Date.parse(s + 'Z') / 1000;
const mk = (from, n, sec) => Array.from({ length: n }, (_, i) => ({ time: from + i * sec, open: i, high: i + 2, low: i - 2, close: i + 1, volume: 1 }));

test('ids: one id a length, only lengths that can be built, and nothing from the object prototype', () => {
  assert.equal(C.tfId(120, 'm'), '2h'); assert.equal(C.tfId(24, 'h'), '1d'); assert.equal(C.tfId(12, 'M'), '1Y'); assert.equal(C.tfId(14, 'd'), '2w');
  assert.equal(C.TF['45m'].base, '15m'); assert.equal(C.TF['7m'].base, '1m'); assert.equal(C.TF['5h'].base, '1h'); assert.equal(C.TF['3M'].base, '1M');
  for (const id of ['120m', '0m', '7d', '121m', '7s', 'constructor', '__proto__', 'toString']) assert.equal(C.TF[id], undefined, id);
  assert.equal(C.TF['1h'].own, undefined); assert.equal(Object.keys(C.TF).length, C.TFS.length);
  assert.ok(C.tfOk('btc', '45m') && !C.tfOk('btc', '35s') && !C.tfOk('btc', '2w') && C.baseTf('90m', 'btc') === '15m' && C.baseTf('90m', 'xau') === '30m' && C.baseTf('1Y', 'xau') === '1M');
  assert.equal(C.tfWhy(45, 'm', 'xau'), ''); for (const [n, u] of [[0, 'm'], [1.5, 'h'], [31, 'd'], [27, 'w'], [13, 'M'], [7, 's'], [121, 'm'], [1500, 'm']]) assert.ok(C.tfWhy(n, u, 'xau').length > 5, n + u);
});
test('candles: open of the first, close of the last, the extremes and the volume between; each day starts again at midnight', () => {
  const day = T('2026-12-22T00:00'), B = C.ownBars(mk(day, 1440 * 2, 60), '7m', 'xau');
  assert.deepEqual(B[1], { time: day + 420, open: 7, high: 15, low: 5, close: 14, volume: 7 });
  const end = B.filter((b) => b.time < day + 86400).pop(); assert.equal(end.time, day + 205 * 420); assert.equal(end.volume, 5); assert.ok(B.some((b) => b.time === day + 86400));
  assert.equal(C.tfEnd('7m', end.time, 'xau'), day + 86400); assert.equal(C.tfEnd('1h', day, 'xau'), day + 3600);
});
test('days count weekdays, weeks start on Monday, months follow the calendar although the service dates them a day early', () => {
  const d = ['2026-12-18', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23'].map((x, i) => ({ ...mk(T(x + 'T00:00'), 1, 1)[0], volume: 10 ** i }));
  const two = C.ownBars(d, '2d', 'xau'); assert.deepEqual(two.map((b) => b.volume), [111, 11000]);   // Friday, Sunday evening and Monday; Tuesday and Wednesday
  assert.equal(new Date(C.ownSpan(C.TF['2w'], T('2026-12-20T23:00'), 'xau')[0] * 1000).getUTCDay(), 1);
  const m = ['2025-12-31', '2026-01-31', '2026-02-28', '2026-03-31'].map((x, i) => ({ ...mk(T(x + 'T00:00'), 1, 1)[0], volume: 10 ** i }));
  assert.deepEqual(C.ownBars(m, '3M', 'xau').map((b) => [b.time, b.volume]), [[T('2026-01-01T00:00'), 111], [T('2026-04-01T00:00'), 1000]]);
  assert.deepEqual(C.yearOf(m).map((b) => [b.time, b.volume]), [[T('2026-01-01T00:00'), 1111]]);   // the January candle, dated 31 December, was put in the year before
});
test('a live price opens the next candle where it starts, midnight included', () => {
  const day = T('2026-12-22T00:00'), B = [{ time: day + 205 * 420, open: 1, high: 1, low: 1, close: 1, volume: 0 }];
  C.fold(B, 420, day + 86399, 3, '7m', 'xau'); assert.equal(B.length, 1); assert.equal(B[0].high, 3);
  C.fold(B, 420, day + 86401, 2, '7m', 'xau'); assert.deepEqual(B.map((b) => b.time), [day + 205 * 420, day + 86400]);
});
test('kept with the charts, cleaned on the way in; the page never asks the service for one', () => {
  const s = C.normState({ myTf: ['45m', '45m', '1h', 'x', '3d'], favTf: ['7m', 'nope'], cells: [{ k: 'xau', tf: '45m' }, { k: 'btc', tf: '2w' }] });
  assert.deepEqual(s.myTf, ['45m', '3d']); assert.deepEqual(s.favTf, ['7m']); assert.equal(s.cells[0].tf, '45m'); assert.equal(s.cells[1].tf, '1h');
  const early = /\/(\^\(5s[^/]*)\/\.test\(t\)/.exec(readFileSync(new URL('../charts-pro.html', import.meta.url), 'utf8')); assert.ok(early); const re = new RegExp(early[1]);
  for (const t of C.TFS) assert.equal(re.test(t.id), t.id !== '1Y', t.id); assert.ok(!re.test('45m'));
});
