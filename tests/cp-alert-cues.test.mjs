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
