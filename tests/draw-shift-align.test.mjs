import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const js = fs.readFileSync(new URL('../assets/ms-draw.js', import.meta.url), 'utf8');
const pro = fs.readFileSync(new URL('../assets/charts-pro.js', import.meta.url), 'utf8');

test('Shift while placing a drawing keeps it level, upright or at 45 degrees; a box or ellipse becomes a square (15 Dec 2026)', () => {
  assert.ok(js.includes('function aligned(cx, d, a, ev)') && js.includes('if (!ev || !ev.shiftKey'), 'the helper reads Shift');
  assert.ok(js.includes('const SQ = { r: 1, o: 1 };'), 'box and ellipse go square');
  assert.ok(js.includes('ay < ax * 0.4142) dy = 0; else if (ax < ay * 0.4142) dx = 0;'), 'level and upright within 22.5 degrees, else 45');
  assert.ok(js.includes("(ev.shiftKey && !(TOOL && DRAFT))"), 'a Shift click still places the second point');
  assert.ok(js.includes("if (!P3(dd.type)) a = aligned(cx, dd, a, ev);"), 'the preview and the click both align (the three-point drawings stay free)');
  assert.ok(pro.includes('<dt>Shift while drawing</dt>'), 'the Keys card says so');
});
