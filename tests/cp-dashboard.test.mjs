import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const C = createRequire(import.meta.url)('../assets/cp-core.js');
const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('spark draws a path of the closes and refuses a short series', () => {
  assert.equal(C.spark([1]), null);
  assert.equal(C.spark([]), null);
  const p = C.spark([1, 3, 2, NaN, 5], 100, 30, 2);
  assert.match(p, /^M2\.0 28\.0L/);
  assert.equal((p.match(/L/g) || []).length, 3);
  assert.match(C.spark([4, 4, 4]), /^M[\d.]+ [\d.]+L/);   // a flat line does not divide by zero
});

test('the stat cards sit in their own grid row on a desktop and are hidden elsewhere', () => {
  assert.match(rd('charts-pro.html'), /<section class="cp-kpi" id="cp-kpi"/);
  const css = rd('assets/charts-pro.css');
  assert.match(css, /"rail kpi wl" auto "rail grid wl" minmax\(0, 1fr\)/);
  assert.match(css, /\.cp-kpi \{ display: none; \}/);
  assert.match(css, /body\[data-focus\] \.cp-kpi \{ display: none !important; \}/);
});

test('the cards are redrawn from the clock and from the day stat, only when something changed', () => {
  const js = rd('assets/charts-pro.js');
  assert.match(js, /function clock\(\) \{\s*feed\(\); kpi\(\);/);
  assert.match(js, /kpi\(\); if \(!d \|\| !d\.share\)/);
  assert.match(js, /el\.dataset\.sig === sig\) return/);
});

test('the favourites bar takes the page\'s panel look on Charts Pro only', () => {
  const css = rd('assets/charts-pro.css');
  assert.match(css, /body\.cp \.ms-favbar \{[^}]*border: 1px solid var\(--au-line\)[^}]*box-shadow: var\(--au-shadow\)/);
  assert.match(css, /body\.cp \.ms-favbar button\[aria-pressed="true"\]/);
});

test('the effects are short, tied to the cards, and switched off with reduced motion', () => {
  const css = rd('assets/charts-pro.css'), js = rd('assets/charts-pro.js');
  const eff = css.slice(css.indexOf('/* Effects (16 Dec 2026'));
  assert.match(eff, /@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*cp-kc-in[\s\S]*cp-fl-up/);
  assert.ok(!/animation[^;]*infinite/.test(eff), 'nothing loops');
  assert.match(js, /classList\.add\('in'\)/);
  assert.match(js, /'fl-up' : 'fl-dn'/);
});
