// node --test tests/companion-heads-seat.test.mjs: the companion's heads-up takes a place that covers no control (23 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const J = fs.readFileSync(new URL('../assets/global-companion.js', import.meta.url), 'utf8'), i = J.indexOf(" const CONTROL="), src = J.slice(i, J.indexOf(' const reseat=', i));
function seat(controls) {   // controls: [left, top, right, bottom] on a 1366 x 800 page; the pet at the bottom left
  const heads = { hidden: false, style: {}, getBoundingClientRect: () => ({ left: 18, top: 654, bottom: 690, right: 254, width: 236, height: 36 }) };
  const root = { getBoundingClientRect: () => ({ left: 0, top: 650 }), contains: () => false }, pet = { offsetLeft: 0, offsetTop: 48, offsetWidth: 84, offsetHeight: 84 };
  const document = { elementsFromPoint: (x, y) => controls.filter((c) => x >= c[0] && x <= c[2] && y >= c[1] && y <= c[3]).map(() => ({ closest: () => true })) };
  new Function('heads', 'root', 'pet', 'document', 'innerWidth', 'innerHeight', src + '\nseat();')(heads, root, pet, document, 1366, 800); return heads.style.translate;
}
test('above the pet when free, beside it when a control is there, as before when nothing is free', () => {
  assert.equal(seat([]), ''); assert.equal(seat([[20, 634, 226, 688]]), '72px 68px'); assert.equal(seat([[0, 0, 1366, 800]]), '');
});
