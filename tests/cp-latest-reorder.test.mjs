import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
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
