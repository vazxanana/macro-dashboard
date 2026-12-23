import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const draw = fs.readFileSync(new URL('../assets/ms-draw.js', import.meta.url), 'utf8');
const js = fs.readFileSync(new URL('../assets/charts-pro.js', import.meta.url), 'utf8');

test('an alert makes a sound (switchable) and flashes the tab title when the tab is in the background (16 Dec 2026)', () => {
  assert.ok(draw.includes('function alertCue(msg)') && draw.includes('const on = window.msAlertSnd !== false;'), 'the chime, on unless switched off');
  assert.ok(draw.includes('alertToast(msg); alertCue(msg);'), 'fired with every alert');
  assert.ok(draw.includes('if (document.hidden) {') && draw.includes('window.msAlertFlash'), 'the title flashes only in a background tab, and stops when you come back');
  assert.ok(js.includes('data-snd') && js.includes('S.asnd = e.target.checked; window.msAlertSnd = S.asnd; save();'), 'the Alerts panel has the switch');
});
test('the tab title carries the last price; an alert\'s flash wins while it flashes (16 Dec 2026)', () => {
  assert.ok(js.includes('function titleTick()') && js.includes('if (window.msAlertFlash) return;') && js.includes('setInterval(titleTick, 2000)'));
  assert.ok(js.includes("· Charts Pro`"), 'price, market, the page\'s name');
});

test('an alert sees a wick between two looks and a sleeping tab, not the candle\'s past, and never a replay (23 Dec 2026)', async () => {
  const { createRequire } = await import('node:module'), { swept } = createRequire(import.meta.url)('../assets/ms-draw.js'), b = (time, low, high, close) => ({ time, low, high, close });
  const was = { px: 100, t: 60, hi: 104, lo: 98, sec: 60 };
  assert.deepEqual(swept(was, [b(0, 1, 999, 100), b(60, 98, 104, 101)], 60), [100, 101], 'the range the candle had at the last look, and older candles, do not count');
  assert.deepEqual(swept(was, [b(60, 98, 105, 100)], 60), [100, 105], 'up and back between two looks'); assert.deepEqual(swept(was, [b(60, 97, 104, 100)], 60), [97, 100]);
  assert.deepEqual(swept(was, [b(60, 98, 104, 101), b(120, 99, 110, 102), b(180, 96, 103, 100)], 60), [96, 110], 'the candles while the tab slept');
  assert.deepEqual(swept(was, [b(0, 90, 120, 101)], 3600), [100, 101], 'another timeframe: the prices only');
  assert.match(draw, /if \(done\.has\(mk\) \|\| \(cx\.replay && cx\.replay\(\)\)\) continue;/); assert.match(js, /replay: \(\) => !!c\.replay,/);
});
