// node --test tests/markets-no-price.test.mjs: a market whose candles fail still shows what needs none, and says what waits (23 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const J = fs.readFileSync(new URL('../assets/markets.js', import.meta.url), 'utf8'), H = fs.readFileSync(new URL('../markets.html', import.meta.url), 'utf8');
test('without prices the news, fundamentals, macro read and positioning are still drawn', () => {
  const c = J.slice(J.indexOf("'The prices did not load. '"), J.indexOf('// ---- live quotes'));
  for (const f of ['drawMacro', 'drawFund', 'drawNews', 'drawBackdrop', 'drawCrucial', 'drawPos']) assert.ok(c.includes(f), f);
  assert.match(c, /if \(my !== S\.seq\) return;/, 'never over a market chosen since');
});
test('each card that needs prices has the heading the note goes under, and the note leaves with the next choice', () => {
  const ids = /\[([^\]]+)\]\.forEach\(noPx\)/.exec(J)[1].match(/\w+/g); assert.equal(ids.length, 6);
  for (const id of ids) assert.ok(H.includes(`<h2 id="${id}-t"`), id);
  assert.match(J, /querySelectorAll\('\.no-px'\)\.forEach\(function \(x\) \{ x\.remove\(\); \}\)/);
});
