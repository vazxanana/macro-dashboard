import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import C from '../assets/cp-core.js';
const js = fs.readFileSync(new URL('../assets/charts-pro.js', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../assets/charts-pro.css', import.meta.url), 'utf8');

test('a "Latest" button appears on a chart scrolled back in history and returns to the newest candle (16 Dec 2026)', () => {
  assert.ok(js.includes('class="cp-now" hidden') && js.includes('function nowBtn(c, r)') && js.includes('r.to < n - 3'), 'shown only when the latest candle is out of view');
  assert.ok(js.includes("$('.cp-now', el).addEventListener('click', () => { chart.timeScale().scrollToRealTime(); });") && js.includes('nowBtn(c, r);'), 'wired to the range and to a click');
  assert.ok(css.includes('.cp-now { position: absolute;') && css.includes('@media (pointer: coarse) { .cp-now {'), 'a 44 px tap on touch');
});
test('the watchlist reorders by drag and keeps the order (16 Dec 2026)', () => {
  assert.ok(js.includes('draggable="true"') && js.includes('function wlDrag()') && js.includes('S.watch = a; WLD = null; save(); wl();'), 'drop writes the saved order');
  for (const ev of ['dragstart', 'dragend', 'dragover', 'drop']) assert.ok(js.includes(`ul.addEventListener('${ev}'`), ev);
  assert.ok(css.includes('.cp-wl li.over-t') && css.includes('.cp-wl li.drag'), 'a line shows where the row lands');
});

test('several watchlists: only what can be read is kept, and the open list is the watchlist', () => {
  const s = C.normState({ watch: ['btc'], wls: { a: 1, l: [{ n: '  Main ', k: ['xau', 'xau', 'nope'] }, { n: '', k: ['eurusd', 'xag'] }, 'x', { n: 'y'.repeat(60), k: [] }] }, wsort: 'az' });
  assert.deepEqual(s.wls.l.map((x) => [x.n, x.k]), [['Main', ['xau']], ['List 2', ['eurusd', 'xag']], ['y'.repeat(24), []]]); assert.deepEqual(s.watch, ['eurusd', 'xag']); assert.equal(s.wsort, 'az');
  assert.equal(C.normState({ wls: { l: [] }, wsort: 'odd' }).wls, undefined); assert.equal(C.normState({ wsort: 'odd' }).wsort, undefined); assert.equal(C.cleanLists({ a: 9, l: [{ n: 'a', k: [] }] }).a, 0);
  assert.equal(C.cleanLists({ a: 0, l: Array.from({ length: 30 }, () => ({ n: 'a', k: [] })) }).l.length, C.MAX_LISTS);
  const ch = { xau: -1, eurusd: 2, btc: null, xag: 0.5 }, L = ['xau', 'btc', 'eurusd', 'xag'], by = (h) => C.sortWatch(L, h, (k) => ch[k]);
  assert.deepEqual(by('up'), ['eurusd', 'xag', 'xau', 'btc']); assert.deepEqual(by('dn'), ['xau', 'xag', 'eurusd', 'btc'], 'one with no price yet stands last either way'); assert.deepEqual(by(''), L); assert.deepEqual(by('az'), by('za').reverse());
});
