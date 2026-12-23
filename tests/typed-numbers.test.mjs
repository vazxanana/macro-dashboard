// node --test tests/typed-numbers.test.mjs: a price typed as the site prints it is read as that price (assets/ms-num.js, 23 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const n = createRequire(import.meta.url)('../assets/ms-num.js'), read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
test('thousands and decimal commas are told apart', () => {
  for (const [t, v] of [['4050.5', 4050.5], ['4,050.50', 4050.5], ['4,050', 4050], ['4050,5', 4050.5], ['4.050,50', 4050.5], ['1,250,000', 1250000], ['-1,250', -1250], ['-25,40', -25.4], ['0,652', 0.652], ['1,0852', 1.0852], ['$10 000', 10000], ['\u22122.5', -2.5], ['.5', 0.5], ['+3', 3]]) assert.equal(n(t), v, t);
});
test('a price of the market settles "1,085"', () => { assert.equal(n('1,085', 1.09), 1.085); assert.equal(n('4,050', 3990), 4050); assert.equal(n('1,085'), 1085); });
test('what is not a number stays not a number', () => { for (const t of ['', ' ', null, undefined, 'abc', '1e5', '4,05,0.5', '1.2.3', '4,050.5.1', '-', ',', '12a']) assert.ok(Number.isNaN(n(t)), String(t)); });
test('every page that reads typed prices loads it, and none turns the first comma into a point', () => {
  for (const p of ['markets.html', 'live.html', 'charts-pro.html', 'market-structure.html']) assert.match(read(p), /ms-num\.js" defer/, p);
  for (const p of ['assets/markets.js', 'assets/ms-tj.js', 'assets/ms-draw.js', 'assets/ms-paper.js', 'assets/cp-lens.js', 'market-structure.html']) { const s = read(p); assert.match(s, /msNum\(/, p); assert.doesNotMatch(s, /\.value\)?\.replace\(',', ?'\.'\)/, p); }
});
