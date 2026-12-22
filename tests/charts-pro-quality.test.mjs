// Charts Pro's picture and kept candles (22 Dec 2026): the pure parts; the browser part is scripts/audit/charts-pro-quality.cjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const rd = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8'), load = (f) => { const w = {}; vm.runInNewContext(rd('assets/' + f), { window: w, Date, Promise }); return w; };
test('the picture is 8K or 4K on its longer side, never under the screen itself, never more than the device holds', () => {
const f = load('cp-hires.js').MXHires.scaleFor, near = (a, b) => assert.ok(Math.abs(a - b) < 1, a + ' / ' + b); near(1000 * f(1000, 600, 1, 80e6, 7680), 7680); near(1000 * f(1000, 600, 1, 80e6, 3840), 3840); near(824 * f(390, 824, 3, 32e6, 7680), 7680); assert.equal(f(4000, 1000, 2, 80e6, 3840), 2); for (const a of [16e6, 32e6]) assert.ok(3000 * 3000 * f(3000, 3000, 2, a, 7680) ** 2 <= a + 1);
});
test('several charts keep their places; the titles push the rows down, never onto a chart', () => {
  const P = load('cp-picture.js').MXPicture.place, H = 60, c = (x, y, w, h) => ({ x, y, w, h: h + H, head: H }), r = P([c(100, 50, 400, 600), c(500, 50, 400, 300), c(500, 350, 400, 300)]);
  assert.deepEqual(JSON.parse(JSON.stringify(r.at)), [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 360 }]); assert.equal(r.w, 800); assert.equal(r.h, 720);
});
test('kept candles are used only when whole, in order and under 14 days old', () => {
  const g = load('cp-disk.js').CPDisk.good, now = Date.now(), b = (time, o = 2) => ({ time, open: o, high: 3, low: 1, close: 2 }), B = [b(1), b(2), b(3)];
  assert.equal(g({ at: now, B }, now), B); assert.equal(g({ at: now - 15 * 864e5, B }, now), null); assert.equal(g({ at: now, B: [b(2), b(1)] }, now), null); assert.equal(g({ at: now, B: [b(1), b(2, 9)] }, now), null); assert.equal(g(null, now), null); assert.equal(g({ at: now, B: [b(1), null] }, now), null);
});
test('wiring: the size hook loads before the chart library; old candles take no live price; the picture names no account', () => {
  const h = rd('charts-pro.html'), js = rd('assets/charts-pro.js'); assert.ok(h.indexOf('cp-hires.js') < h.indexOf('lightweight-charts-5.3.0.js') && h.indexOf('cp-hires.js') > 0); assert.match(js, /!c\.stale && C\.fold\(/);
  const pic = js.slice(js.indexOf('function photo('), js.indexOf('// ---- the phone app')); assert.ok(pic.length > 1000 && !/\bME\b|account\.|\.name\b(?!\.replace)(?!,)(?!\()/.test(pic.replace(/m\.name|r\.name/g, ''))); assert.doesNotMatch(rd('assets/cp-disk.js'), /fetch\(|localStorage/);
});
