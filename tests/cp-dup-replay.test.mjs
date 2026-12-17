import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const draw = fs.readFileSync(new URL('../assets/ms-draw.js', import.meta.url), 'utf8');
const js = fs.readFileSync(new URL('../assets/charts-pro.js', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../assets/charts-pro.css', import.meta.url), 'utf8');

test('Ctrl+D duplicates the selected drawing, without its lock or alert (15 Dec 2026)', () => {
  assert.ok(draw.includes('function dupSel()') && draw.includes('delete c.lock; delete c.alert; delete c.fired;'), 'the copy sheds its lock and alert');
  assert.ok(draw.includes("data-m=\"dup\"") && draw.includes("k === 'dup') dupSel()"), 'in the right-click menu (Ctrl+D is the browser bookmark key, so no shortcut)');
  assert.ok(!draw.includes("e.code === 'KeyD' && SEL"), 'no Ctrl+D shortcut');
  assert.ok(!js.includes('<dt>Ctrl + D</dt>'), 'the Keys card no longer lists Ctrl+D');
});
test('the replay dock has drawn icons, a play button in the accent, speed and exit pills (15 Dec 2026)', () => {
  assert.ok(js.includes('const RP_IC = {') && js.includes('class="rpi rpp" data-rp="play"'), 'icons, not glyphs');
  assert.ok(js.includes("pb.innerHTML = c.replay.play ? RP_IC.pause : RP_IC.play"), 'the play button swaps its icon');
  assert.ok(css.includes('.cp-rp button.rpp { width: 40px;') && css.includes('.cp-rp button[data-rp="exit"] { height: 30px;'), 'the dock\'s look');
});
