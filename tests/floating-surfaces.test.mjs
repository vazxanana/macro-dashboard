// node --test tests/floating-surfaces.test.mjs — 4 Dec 2026 (owner's phone screenshot): the desk notice card, the bell's list and
// the trade toasts float over the page, so they sit on the tint's solid surface; a phone shows one toast at a time.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const src = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('the notice card, the bell list and the toasts take a solid surface that beats the glass list (which holds IDs)', () => {
  const css = src('assets/soft.css');
  for (const t of ['light', 'midnight']) assert.match(css, new RegExp(`\\[data-theme="${t}"\\] \\{ --au-solid: var\\(--hz[LM]-solid`));
  assert.match(css, /:not\(\[data-theme="light"\]\) \{ --au-solid: var\(--hzD-solid/);
  const rule = /html:root:root:root body :is\(\.nt-in, \.nt-pop, #ms-toasts > \.ms-toast\) \{ background: var\(--au-solid\) !important;/;
  assert.match(css, rule);
  assert.ok(css.search(rule) > css.indexOf('background-color: var(--soft-glass) !important'), 'after the glass rule');
  for (const t of ['hzL', 'hzD', 'hzM']) assert.ok((css.match(new RegExp(`--${t}-solid:`, 'g')) || []).length >= 5, t + ' solid in every tint');
});

test('toasts: a tap closes one; up to 640 px only the newest shows, with "+N more"', () => {
  const h = src('market-structure.html'), m = /<script id="ms-toast-js">([\s\S]*?)<\/script>/.exec(h);
  assert.ok(m); assert.doesNotThrow(() => new vm.Script(m[1]));
  assert.match(m[1], /matchMedia\('\(max-width: 640px\)'\)/); assert.match(m[1], /' more'/); assert.match(m[1], /MutationObserver\(tidy\)/);
  assert.ok(h.indexOf('id="ms-toasts"') < h.indexOf('id="ms-toast-js"'), 'the script runs after the box exists');
});
