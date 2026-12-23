// Council trades: the Stop column is the first stop, a moved one is named under it (23 Dec 2026, docs/notes/desk.md)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const rd = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8'), H = rd('market-structure.html');
const src = H.slice(H.indexOf('  const firstStop = '), H.indexOf("    set('ms-c-trades', tableList.length"));
const cell = new Function('fmtI', 'dI', src + 'return stopCell;')((v) => v.toFixed(1), () => 0);
test('the stop a trade was opened with, never the trailed one alone', () => {
  assert.equal(cell({ side: 'sell', entry: 3751.3, stop: 3646.6, r0: 21, trailMoved: true }), '3772.3<small class="c-stmv">moved to 3646.6</small>');
  assert.equal(cell({ side: 'buy', entry: 100, stop: 100, r0: 2, beMoved: true }), '98.0<small class="c-stmv">moved to 100.0</small>');
  assert.equal(cell({ side: 'buy', entry: 100, stop: 97, r0: 3 }), '97.0', 'not moved: one number');
  assert.equal(cell({ side: 'buy', entry: 100, stop: 101, trailMoved: true }), '101.0', 'no recorded risk: nothing is made up');
  // the helper stands in the table's own function, where the price formatter dI is in reach (outside it the table came out empty)
  const fn = H.lastIndexOf('const dI = ', H.indexOf('const stopCell = ')); assert.ok(fn > 0 && !/^  (async )?function |^  const \w+ = \([^)]*\) => \{$/m.test(H.slice(fn, H.indexOf('const stopCell = '))));
  assert.match(H, /<td class="n">\$\{stopCell\(x\)\}<\/td>/);
});
test('Home says the macro score\'s label in words, with a real minus sign', () => {
  const J = rd('assets/ms-tj.js'), f = new Function(J.match(/const scoreWords = [^\n]*/)[0] + '\nreturn scoreWords;')();
  assert.equal(f('Gold Macro Score -0.52: AUCTION (no macro edge).'), 'Gold Macro Score \u22120.52: no lean either way.');
});
