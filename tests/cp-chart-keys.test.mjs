import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const js = fs.readFileSync(new URL('../assets/charts-pro.js', import.meta.url), 'utf8');

test('chart keys like TradingView: scroll, zoom, first and latest candle, reset (15 Dec 2026)', () => {
  assert.ok(js.includes('function navKey(e, c, tg)'), 'one handler');
  assert.ok(js.includes("if (navKey(e, c, tg)) { e.preventDefault(); return; }"), 'called from the page keydown, after fields and dialogs are ruled out');
  assert.ok(js.includes("!pop.hidden || !pal.hidden") && js.includes("tg.closest('.cp-cell')"), 'a menu, a field or a focused button keeps its own keys');
  assert.ok(js.includes('&& !sel)'), 'a selected drawing keeps the arrow keys (they nudge it)');
  assert.ok(js.includes("e.key === 'End'") && js.includes("e.key === 'Home'") && js.includes("e.code !== 'KeyR'"), 'Home, End, Alt+R');
  for (const row of ['<dt>← →  (Shift: ten)</dt>', '<dt>+ −</dt>', '<dt>Home / End</dt>', '<dt>Alt + R</dt>']) assert.ok(js.includes(row), row);
});
