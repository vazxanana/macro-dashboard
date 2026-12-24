// The morning page's arithmetic (assets/morning.js, 24 Dec 2026). Made-up candles only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const M = createRequire(import.meta.url)('../assets/morning.js'), T = (s) => Date.parse(s) / 1000, bar = (t, h, l, c) => ({ time: T(t), open: c, high: h, low: l, close: c });
test('the New York close, winter and summer', () => {
  assert.equal(M.nyClose(Date.parse('2026-12-24T07:30:00Z')), T('2026-12-23T22:00:00Z')); assert.equal(M.nyClose(Date.parse('2026-07-15T07:30:00Z')), T('2026-07-14T21:00:00Z')); assert.equal(M.nyClose(Date.parse('2026-12-24T22:00:00Z')), T('2026-12-24T22:00:00Z'));
});
test('overnight: from the last candle before the close, over a weekend too; nothing since = closed', () => {
  const B = [bar('2026-12-23T21:45:00Z', 101, 99, 100), bar('2026-12-23T23:00:00Z', 103, 100, 102), bar('2026-12-24T07:00:00Z', 102, 98, 101)], o = M.overnight(B, Date.parse('2026-12-24T07:30:00Z'));
  assert.equal(+o.ch.toFixed(6), 1); assert.deepEqual([o.hi, o.lo, o.at, o.px], [103, 98, 0.6, 101]); assert.equal(M.overnight(B.slice(0, 1), Date.parse('2026-12-24T07:30:00Z')).quiet, true); assert.equal(M.overnight([], 1e12), null);
});
test('levels: the nearest above and below, named; the running day is not "yesterday"', () => {
  const D = []; for (let i = 0; i < 24; i++) { const t = new Date(Date.UTC(2026, 11, 1 + i)); if (t.getUTCDay() % 6) D.push(bar(t.toISOString(), 4305 + i, 4255 + i, 4280)); }
  const L = M.levels(D, 4310, Date.parse('2026-12-24T07:30:00Z')); assert.deepEqual(L.down, { p: 4300, name: 'round number' }); assert.equal(L.up.p, 4322); assert.equal(L.up.name, 'last week\'s high'); assert.equal(L.atr, 50);
  const mon = M.levels(D.slice(0, 14), 4310, Date.parse('2026-12-21T07:30:00Z')); assert.ok(!JSON.stringify(mon).includes('yesterday'));
});
test('today by the reader\'s clock; an unread or old calendar is never an empty day', () => {
  const now = Date.now(), e = (h, impact) => ({ at: Math.floor(new Date(now).setHours(h, 0, 0, 0) / 1000), impact, country: 'USD', title: 'X' });
  assert.deepEqual(M.today([e(15, 'High'), e(9, 'Medium'), e(10, 'Low'), { ...e(9, 'High'), at: e(9).at + 86400 }], now).map((x) => x.impact), ['Medium', 'High']); assert.equal(M.today(null, now), null); assert.equal(M.today([], now), null);
  assert.equal(M.covers([{ at: now / 1000 - 5 * 86400 }], now), false); assert.equal(M.covers([{ at: now / 1000 + 5 }], now), true);
});
test('holidays are one line', () => { assert.deepEqual(M.holidays([{ impact: 'Holiday', country: 'EUR' }, { impact: 'High', country: 'USD' }, { impact: 'Holiday', country: 'EUR' }, { impact: 'Holiday', country: 'AUD' }]), ['EUR', 'AUD']); assert.deepEqual(M.holidays(null), []); });
test('the page has its address, its sign-in return and no inline handler', () => {
  const h = fs.readFileSync('morning.html', 'utf8'); assert.doesNotMatch(h, / on\w+="/); assert.ok(JSON.parse(fs.readFileSync('vercel.json', 'utf8')).rewrites.some((r) => r.source === '/morning' && r.destination === '/morning.html')); assert.match(fs.readFileSync('scripts/build.sh', 'utf8'), /morning\.html/);
  assert.match(fs.readFileSync('market-structure.html', 'utf8'), /morning: '\/morning'/);
});
