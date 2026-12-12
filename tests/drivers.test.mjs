// The drivers card (11 Dec 2026): the markets tied to each currency, set beside how it has really moved with them.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const js = fs.readFileSync(new URL('../assets/markets.js', import.meta.url), 'utf8'), html = fs.readFileSync(new URL('../markets.html', import.meta.url), 'utf8');
const grab = (name) => { const i = js.indexOf('  function ' + name + '('); return js.slice(i, js.indexOf('\n  }\n', i) + 4); };
const P = new Function(grab('pearson') + grab('driverRead') + grab('drvWord') + '\nreturn { pearson: pearson, driverRead: driverRead, drvWord: drvWord };')();
const DX = new Function('return ' + js.slice(js.indexOf('var DX = {') + 9, js.indexOf('};', js.indexOf('var DX = {')) + 1))();
const DRV = new Function('return ' + js.slice(js.indexOf('var DRV = {') + 10, js.indexOf('};', js.indexOf('var DRV = {')) + 1))();
const day = 86400;
const series = (f) => Array.from({ length: 90 }, (_, i) => ({ time: 1.7e9 + i * day, close: f(i) }));
const mulberry = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

test('two series that move together read +1, opposite read -1, unrelated read near 0', () => {
  const r = mulberry(7), walk = []; let v = 100; for (let i = 0; i < 90; i++) { v *= 1 + (r() - 0.5) * 0.02; walk.push(v); }
  const a = series((i) => walk[i]), b = series((i) => walk[i] * 3), c = series((i) => 1e4 / walk[i]);
  assert.ok(P.driverRead(a, b).r > 0.99);
  assert.ok(P.driverRead(a, c).r < -0.9);
  const r2 = mulberry(99), other = []; let w = 50; for (let i = 0; i < 90; i++) { w *= 1 + (r2() - 0.5) * 0.02; other.push(w); }
  assert.ok(Math.abs(P.driverRead(a, series((i) => other[i])).r) < 0.4);
});

test('the month change is the last close against the one 21 days back; too few shared days gives nothing', () => {
  const a = series((i) => 100 + i), b = series((i) => 200 + 2 * i), d = P.driverRead(a, b);
  assert.ok(Math.abs(d.own - (189 / 168 - 1)) < 1e-9); assert.ok(Math.abs(d.drv - (378 / 336 - 1)) < 1e-9);
  assert.equal(P.driverRead(a.slice(0, 20), b.slice(0, 20)), null);
});

test('the words follow the sign the link is expected to have', () => {
  assert.equal(P.drvWord(1, 0.5)[0], 'moving as expected'); assert.equal(P.drvWord(-1, -0.5)[0], 'moving as expected');
  assert.equal(P.drvWord(1, -0.5)[0], 'moving the opposite way lately'); assert.equal(P.drvWord(1, 0.1)[0], 'not linked lately');
  assert.equal(P.drvWord(1, null)[0], 'not enough days');
});

test('each currency has its own, different drivers, and every driver is a market of the page', () => {
  assert.ok(DRV.CAD.length >= 5 && DRV.CAD[0][0] === 'wtico'); assert.ok(DRV.AUD.some((x) => x[0] === 'xcu'));
  assert.ok(DRV.NOK.some((x) => x[0] === 'bco')); assert.ok(DRV.JPY.some((x) => x[0] === 'spx500' && x[1] === -1));
  const keys = new Set(['usd', 'eur', 'gbp', 'jpy', 'aud', 'nzd', 'cad', 'chf', 'cnh', 'nok', 'zar', 'xau', 'xag', 'xpt', 'xpd', 'xcu', 'spx500', 'jp225', 'au200', 'de40', 'bco', 'wtico', 'btc', 'eth', 'nas100', 'sol', 'xrp', 'uk100', 'us30', 'hk33', 'eu50', 'natgas']);
  for (const [k, L] of Object.entries(DRV)) for (const x of L) { assert.ok(keys.has(x[0]) || DX[x[0]], k + ' names ' + x[0]); assert.ok(x[1] === 1 || x[1] === -1); assert.ok(x[2].length > 5); }
  assert.deepEqual(DRV.eth.map((x) => x[0]), ['btc', 'nas100']); assert.ok(Object.keys(DRV).filter((k) => k.length === 3 && k === k.toUpperCase()).every((k) => DRV[k].length >= 3), 'every currency has at least three drivers'); assert.ok(DRV.JPY.some((x) => x[0] === 'usb10y' && x[1] === 1) && DRV.USD.some((x) => x[0] === 'usb02y' && x[1] === -1), 'bond prices run opposite to yields'); assert.ok(DRV.btc.some((x) => x[0] === 'nas100' && x[1] === 1));
  assert.ok(!/\bClaude\b/.test(js.slice(js.indexOf('var DRV'), js.indexOf('function pearson'))));
});

test('the card is on the page, after the backdrop, hidden until a market with drivers is chosen, and reset when the market changes', () => {
  assert.ok(html.indexOf('id="drcard"') > html.indexOf('id="bdcard"')); assert.match(html, /id="drcard"[^>]*hidden/);
  assert.match(js, /if \(\$\('drcard'\)\) \$\('drcard'\)\.hidden = true;/); assert.match(js, /drawAll\(\); drawDrivers\(\);/);
  assert.ok(/c-drv"[^>]*data-t="fu"/.test(html) && html.includes('"drv drv drv drv"') && html.includes('"drv drv"') && html.includes('"drv"'));
});
