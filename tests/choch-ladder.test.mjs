import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { structure } from '../research/edge/choch-ladder/run.mjs';
test('choch-ladder: structure events are known at their own close (cut test)', () => {
  let x = 100, s = 7; const B = [];
  for (let i = 0; i < 3000; i++) { s = (s * 16807) % 2147483647; x += ((s / 2147483647) - 0.5) * 2; B.push({ t: i * 300, o: x, h: x + 0.5, l: x - 0.5, c: x, e: i * 300 + 300 }); }
  const full = structure(B).ev;
  for (const cut of [800, 1500, 2600]) {
    const part = structure(B.slice(0, cut)).ev;
    assert.deepEqual(part, full.filter((e) => e.j < cut));
  }
});
test('choch-ladder: result is a pre-registered FAIL', () => {
  const r = JSON.parse(fs.readFileSync(new URL('../research/edge/choch-ladder/result.json', import.meta.url)));
  assert.equal(r.verdict, 'FAIL'); assert.equal(Object.keys(r.tests).length, 3);
  assert.ok(fs.readFileSync(new URL('../research/edge/choch-ladder/PREREGISTRATION.md', import.meta.url), 'utf8').includes('m15 choch means h1 targets'));
});
test('choch-ladder-zones: zones are causal and the result is a FAIL', async () => {
  const { egZones } = await import('../research/edge/choch-ladder-zones/run.mjs');
  let x = 100, s = 11; const B = [];
  for (let i = 0; i < 2000; i++) { s = (s * 16807) % 2147483647; const o = x; x += ((s / 2147483647) - 0.5) * 2; B.push({ t: i * 3600, o, h: Math.max(o, x) + 0.3, l: Math.min(o, x) - 0.3, c: x, e: i * 3600 + 3600 }); }
  const full = egZones(B), cut = egZones(B.slice(0, 1200)), T = B[1199].e;
  const fk = full.filter((z) => z.known <= T).map((z) => [z.side, z.lo, z.hi, z.known, z.dead <= T ? z.dead : null]);
  const ck = cut.map((z) => [z.side, z.lo, z.hi, z.known, z.dead <= T ? z.dead : null]);
  assert.deepEqual(ck, fk);
  const r = JSON.parse(fs.readFileSync(new URL('../research/edge/choch-ladder-zones/result.json', import.meta.url)));
  assert.equal(r.verdict, 'FAIL');
});
