// node --test tests/trading-days.test.mjs: "the day before" is a day that traded (23 Dec 2026)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const C = createRequire(import.meta.url)('../assets/cp-core.js'), rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const at = (s) => Date.parse(s) / 1000, days = (skip) => { const o = []; for (let t = at('2026-11-30'), i = 0; t <= at('2026-12-21'); t += 86400, i++) if (!skip.includes(new Date(t * 1000).getUTCDay())) o.push({ time: t, open: i, high: i + 1, low: i - 1, close: i, volume: 5 }); return o; };
const iso = (b) => new Date(b.time * 1000).toISOString().slice(0, 10), FX = days([6]), BTC = days([]);
test('Monday compares with Friday, Tuesday with Monday; crypto with the real day before', () => {
  assert.equal(iso(C.prevDay(FX, at('2026-12-21T10:00Z'))), '2026-12-18'); assert.equal(iso(C.prevDay(FX, at('2026-12-20T23:00Z'))), '2026-12-18'); assert.equal(iso(C.prevDay(FX, at('2026-12-22T10:00Z'))), '2026-12-21');
  assert.equal(iso(C.prevDay(BTC, at('2026-12-21T10:00Z'), true)), '2026-12-20'); assert.equal(C.dayRange(BTC, 14, true).prevHigh, BTC[BTC.length - 2].high); assert.equal(C.dayRange(FX).prevHigh, FX.find((b) => iso(b) === '2026-12-18').high);
});
test('last week is Monday to Friday, also on the Sunday evening that opens the new one', () => {
  for (const now of ['2026-12-20T23:00Z', '2026-12-21T10:00Z', '2026-12-25T10:00Z']) assert.deepEqual(C.prevWeek(FX, at(now)).map(iso), ['14', '15', '16', '17', '18'].map((d) => '2026-12-' + d), now);
  assert.deepEqual(C.prevWeek(BTC, at('2026-12-21T10:00Z'), true).map(iso).join(), ['14', '15', '16', '17', '18', '19', '20'].map((d) => '2026-12-' + d).join()); assert.equal(iso(C.prevWeek(BTC, at('2026-12-20T23:00Z'), true)[0]), '2026-12-07');
});
test('the pivots, the 50% line and the assistant all use it', () => {
  const m = rd('assets/cp-markup.js'), p = rd('assets/charts-pro.js'); assert.equal(m.match(/CORE\.prevDay\(/g).length, 2); assert.match(m, /CORE\.prevWeek\(/); assert.match(p, /C\.prevDay\(B/); assert.match(p, /C\.prevWeek\(B/); assert.doesNotMatch(m, /b\.time < day\)\.pop/);
});
test('the Hull average rounds its lengths down, as TradingView does', () => {
  const v = Array.from({ length: 80 }, (_, i) => Math.sin(i / 3) * 9 + i % 7), w = (a, n) => a.map((_, i) => { if (i < n - 1 || a[i - n + 1] == null) return null; let s = 0; for (let j = 0; j < n; j++) s += a[i - j] * (n - j); return s / (n * (n + 1) / 2); });
  for (const [n, h, q] of [[9, 4, 3], [21, 10, 4], [55, 27, 7]]) { const a = w(v, h), b = w(v, n), r = w(v.map((_, i) => (b[i] == null ? null : 2 * a[i] - b[i])), q), got = C.hma(v, n); assert.ok(Math.abs(got[79] - r[79]) < 1e-9, n); }
});
