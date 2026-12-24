// 24 Dec 2026, improvements 1 to 4 of 10: names in the phone header, the pet at the edge, places held while a page loads, big blocks in cached files
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { split, PAGES, MIN } from '../scripts/split-pages.mjs';
const steady = createRequire(import.meta.url)('../assets/mx-steady.js');
const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('split: large blocks leave in order, everything else stays', () => {
  const big = 'x'.repeat(50), html = `<head><style media="print">a{${big}}</style><style>s{}</style><!-- <script>${big}</script> --></head><body><template><script>${big}</script></template><script id="k">var a="${big}"</script><script type="application/json">${big}</script><script src="/a.js"></script><script>document.currentScript;${big}</script><style>i{background:url(rel.png);${big}}</style></body>`;
  const r = split(html, 'p', 40);
  assert.deepEqual(r.files.map((f) => f.file), ['p-01.css', 'p-02.js']);
  assert.ok(r.page.includes('<link rel="stylesheet" media="print" href="/assets/pages/p-01.css">') && r.page.includes('<script id="k" src="/assets/pages/p-02.js"></script>'));
  assert.equal(r.files[1].body, `var a="${big}"`);
  for (const keep of ['s{}', `<!-- <script>${big}`, `<template><script>${big}`, 'application/json', 'document.currentScript', 'url(rel.png)']) assert.ok(r.page.includes(keep), keep);
});

test('split: every file a built page names is there, and the pages are light', () => {
  for (const p of PAGES) {
    const html = read('out/' + p), names = [...html.matchAll(/\/assets\/pages\/([\w-]+\.(?:css|js))\?v=[0-9a-f]{10}/g)].map((m) => m[1]);
    assert.ok(names.length, p); assert.equal((html.match(/\/assets\/pages\//g) || []).length, names.length, p + ': every address carries its version');
    for (const n of names) assert.ok(fs.existsSync(new URL('../out/assets/pages/' + n, import.meta.url)), n);
  }
  assert.ok(read('out/index.html').length < 900e3); assert.ok(MIN >= 2000);
});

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
