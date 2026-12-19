import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const lib = createRequire(import.meta.url)('../assets/backtest-engine.js');
const draw = fs.readFileSync(new URL('../assets/ms-draw.js', import.meta.url), 'utf8');

test('a cross line is one point, a triangle three; both are kept, moved, resized and hit (16 Dec 2026)', () => {
  assert.equal(lib.drawNorm([{ type: 'cl', t1: 5, p1: 9 }]).length, 1); assert.equal(lib.drawNorm([{ type: 'cl', t1: 5 }]).length, 0, 'a cross line needs a price and a time');
  const tri = { type: 'tri', t1: 1, p1: 2, t2: 3, p2: 5, t3: 6, p3: 1 };
  assert.equal(lib.drawNorm([tri]).length, 1); assert.equal(lib.drawNorm([{ ...tri, p3: undefined }]).length, 0, 'a triangle needs all three corners');
  assert.equal(lib.drawResize(tri, 'c', 7, 0).t3, 7); assert.equal(lib.drawResize(tri, 'b', 4, 6).p2, 6); assert.equal(lib.drawResize({ type: 'cl', t1: 5, p1: 9 }, 'a', 6, 10).p1, 10);
  const crossGeo = lib.drawGeom({type:'cl',t1:20,p1:30},t=>t,p=>p,200,200);
  assert.equal(lib.drawHit(crossGeo,20,90),'body');
  assert.equal(lib.drawHit(crossGeo,75,30),'body');
  assert.equal(lib.drawHit(crossGeo,75,90),null);
  const triGeo = lib.drawGeom(tri,t=>t*10,p=>p*10,200,200);
  assert.equal(lib.drawHit(triGeo,30,27),'body');
  assert.equal(lib.drawHit(triGeo,60,10),'c');
  assert.equal(lib.drawHit(triGeo,125,130),null);
  const moved = lib.drawMove(tri, (t) => t + 10, (q) => q * 2); assert.equal(moved.t3, 16); assert.equal(moved.p3, 2);
});
test('the tools: rail icons, names, hot keys, hints, paint', () => {
  assert.ok(draw.includes('cl: \'Cross line: a level and a time in one (Alt+K)\'') && draw.includes('tri: \'Triangle (Alt+N)\''), 'named in the rail');
  assert.ok(draw.includes("KeyK: 'cl', KeyN: 'tri'") && draw.includes("TOOL === 'cl'"), 'hot keys and placement');
  assert.ok(draw.includes("g.type === 'cl'") && draw.includes("g.type === 'tri'"), 'painted');
  assert.ok(lib.THREE_ANCHOR_TYPES.includes('tri'));
  assert.ok(!lib.THREE_ANCHOR_TYPES.includes('cl'));
  assert.match(draw,/\bP3\(TOOL\)/,'three-point catalog drives placement');
});
