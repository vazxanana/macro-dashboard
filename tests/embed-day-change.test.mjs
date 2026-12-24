// The gold chart for other websites (assets/embed.js): "in a day" is 24 hours, whatever the timeframe button (24 Dec 2026)
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
const { dayChange } = createRequire(import.meta.url)('../assets/embed.js');
const Q = 900, T = Date.UTC(2026, 11, 16, 12) / 1000, day = (from, to, px) => { const L = []; for (let t = from; t < to; t += Q) L.push({ time: t, close: px(t) }); return L; };
test('the change is against the price 24 hours ago, not a number of candles ago (gold trades 23 hours a day)', () => {
  const D = day(T - 3 * 86400, T, (t) => 100 + (t + Q - T) / 86400).filter((b) => new Date(b.time * 1000).getUTCHours() !== 22);
  assert.ok(Math.abs(dayChange(D, 100, T) - 100 * (100 / 99 - 1)) < 1e-9);
});
test('after a weekend it is against the last close before it; a closed market is measured to its close', () => {
  const fri = Date.UTC(2026, 11, 18, 22) / 1000, sun = Date.UTC(2026, 11, 20, 23) / 1000, F = day(fri - 2 * 86400, fri, (t) => (t < fri - 86400 ? 90 : 100)), M = F.concat(day(sun, sun + 7200, () => 101));
  assert.ok(Math.abs(dayChange(M, 102, sun + 7200) - 2) < 1e-9, 'Friday\'s last price'); assert.ok(Math.abs(dayChange(F, 99, fri + 86400) - 10) < 1e-9, 'on Saturday: Thursday\'s price at the closing hour');
});
test('too little history says nothing', () => { assert.equal(dayChange([], 100, T), null); assert.equal(dayChange(day(T - 3600, T, () => 100), 100, T), null); });
