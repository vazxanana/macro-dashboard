// node --test tests/site-tidy.test.mjs: one menu on every page, the resting pet, the folded old trades (23 Dec 2026)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('a side page lists the Desk\'s places a member may open, in the Desk\'s order', () => {
  const s = src('assets/mx-nav.js'), a = s.indexOf('  function placesFor(me) {'), b = s.indexOf('  window.mxPlaces = placesFor;');
  const names = (me) => new Function(s.slice(a, b) + '; return placesFor;')()(me).map((x) => x[1]).join(' ');
  assert.equal(names({ u: 'owner', role: 'owner' }), 'Home Obsidian X Journal Users');
  assert.equal(names({ u: 'a', role: 'reviewer', perms: { obsidian: true } }), 'Home Obsidian Journal');
  assert.equal(names({ u: 'a', role: 'viewer', perms: { obsidian: true, obsidianX: true } }), 'Home Obsidian X Journal');
  assert.equal(names({ u: 'a', role: 'reviewer' }), 'Home Journal Desks');
  assert.equal(names({ u: 'a', role: 'viewer' }), 'Home Journal');
  assert.equal(names({ u: 'a', role: 'viewer', perms: { desk: false } }), 'Home Journal');
  assert.equal(names(null), ''); assert.equal(names({ role: 'public' }), '');
});

test('old shadow trades of stopped systems are folded, never dropped from the figures', () => {
  const h = src('market-structure.html');
  assert.match(h, /const old = SI\.shOff \|\| SI\.cob \? items\.filter\(\(i\) => i\.x\.shadow\) : \[\]/);
  assert.match(h, /window\.MS_LIVE = \{ items: items\.map/);
});
