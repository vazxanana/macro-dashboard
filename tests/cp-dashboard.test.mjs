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

// the design packs on the rest of Charts Pro (16 Dec 2026, owner: "make sure charts pro matches this theme design and effects", then
// "not the candles but the rest"): a neutral dark from the same palette, neutral badges, a restrained indicator palette, no blur on a
// phone, and the candles on the theme's own gain / loss colours, which no design block sets
test('the packs reach every part but the candles', () => {
  const css = fs.readFileSync(new URL('../assets/charts-pro.css', import.meta.url), 'utf8'), js = fs.readFileSync(new URL('../assets/charts-pro.js', import.meta.url), 'utf8');
  assert.match(js, /up: t\('--au-gain', raw\('--buy', '#26a69a'\)\), dn: t\('--au-loss', raw\('--sell', '#ef5350'\)\)/, 'candles read the theme gain / loss');
  assert.doesNotMatch(css, /--au-gain\s*:|--au-loss\s*:/, 'no block here changes the candle colours');
  assert.match(css, /html:root\[data-theme="dark"\] \{\n  --au-bg: #121213 !important;/); assert.match(css, /--cp-ind-1: #547C81;/); assert.match(css, /--cp-ind-1: #86AAAF;/);
  assert.match(css, /html:root body\.cp \.cp-wl \.bdg \{ color: var\(--au-ink-1\); background: var\(--lm-tint-2\); \}/);
  assert.match(css, /html:root body\.cp :is\(\.cp-bar, \.cp-tfs, \.cp-lg, \.cp-tabs, \.cp-st, \.cp-cycle, \.cp-kc\) \{ backdrop-filter: none;/);
  assert.match(js, /const IND_COL = new Proxy\(IND_COL0, \{ get: \(t, k\) => \(\(LK && LK\.ind\) \|\| t\)\[k\] \}\);/);
});

// the owner's video in the packs' shapes (21 Dec 2026, owner: "Packs plus features"): legend lines as chips with an eye that hides or shows
// the line without opening its settings; a hidden line stays in the legend, faded, with its short name; panels ease in, none with reduced motion
test('legend chips carry an eye, hidden lines stay listed, and panels ease in', () => {
  const css = fs.readFileSync(new URL('../assets/charts-pro.css', import.meta.url), 'utf8'), js = fs.readFileSync(new URL('../assets/charts-pro.js', import.meta.url), 'utf8');
  assert.match(js, /const eye = e\.target\.closest\('\[data-lgeye\]'\); if \(eye\) \{ e\.stopPropagation\(\);/);
  assert.match(js, /if \(x\.off\) delete x\.off; else x\.off = true;\n        save\(\);/);
  assert.match(js, /filter\(\(o\) => o\.x\.off && C\.IND\[o\.x\.t\]\)/); assert.match(js, /aria-label="Show \$\{esc\(shortName\(o\.x\)\)\}"/);
  assert.match(css, /@media \(prefers-reduced-motion: no-preference\) \{\n  @keyframes cp-ease-in/);
  assert.match(css, /@media \(pointer: coarse\) \{ html:root body\.cp :is\(\.cp-il, \.cp-ol\) \.eye \{ width: 32px; height: 32px; \} \}/);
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

test('the favourites bar is a soft pill with a sliding knob, driven by favFx and off with reduced motion', () => {
  const css = rd('assets/charts-pro.css'), js = rd('assets/charts-pro.js');
  assert.match(css, /\.ms-favbar \{[^}]*border-radius: 999px/);
  assert.match(css, /\.ms-favbar \.fx-knob \{[^}]*border-radius: 50%/);
  assert.match(css, /prefers-reduced-motion: no-preference\) \{\s*html:root body\.cp \.ms-favbar \.fx-knob \{ transition: transform/);
  assert.ok(!/\.ms-favbar \{ animation: cp-kc-in/.test(css), 'the bar is placed with a transform, so no transform animation on it');
  assert.match(js, /function favFx\(\)/);
  assert.match(js, /bar\.addEventListener\('pointerover'/);
});
