// 24 Dec 2026, names in the phone header, the pet at the edge, places held while a page loads
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const steady = createRequire(import.meta.url)('../assets/mx-steady.js');
const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('steady: one list a view and width, the oldest leave, strange stored data is ignored', () => {
  assert.equal(steady.name('/market-structure.html', 'mosha', 390), '/#mosha|s'); assert.equal(steady.name('/', 'mosha', 390), '/#mosha|s');
  assert.equal(steady.name('/macro-desk', '', 1837), '/macro-desk#|x');
  let all = {}; for (let i = 0; i < 40; i++) all = steady.put(all, 'k' + i, [['#a', 10, null]], i);
  assert.equal(Object.keys(all).length, 28); assert.ok(all.k39 && !all.k0);
  assert.ok(steady.good(['#a', 120, null])); assert.ok(steady.good(['#a', 120, '#b', 'main', 0, 1]));
  for (const bad of [null, {}, ['#a', 0, null], ['#a', 99999, null], [5, 10, null], ['#a', 10, 7]]) assert.ok(!steady.good(bad));
});

test('steady: only names and heights are stored, and it is on the four pages that moved', () => {
  const s = read('assets/mx-steady.js'); assert.ok(!/textContent(?! = '\.mx)|innerText|innerHTML/.test(s));
  for (const p of ['market-structure.html', 'macro-desk.html', 'markets.html', 'tester.html']) assert.ok(read(p).includes('<script src="/assets/mx-steady.js"></script>'), p);
});

test('phone: the header lists its places by name, and the pet rests at the edge', () => {
  const h = read('market-structure.html');
  assert.match(h, /id="ms-hdr-menu" aria-expanded="false" aria-controls="ms-hdr-sw">Sections<\/button>\s*<nav class="hdr-sw" id="ms-hdr-sw"/);
  assert.ok(h.includes('html:root:not([data-role="owner"]) header.top > .hdr-menu + nav.hdr-sw > a.own { display: none !important; }'));
  assert.match(read('assets/companion.css'), /@media \(max-width:640px\)\{\s*#aureumCompanion \.ac-pet\{transition:translate/);
});
