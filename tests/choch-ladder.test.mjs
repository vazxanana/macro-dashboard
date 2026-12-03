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
