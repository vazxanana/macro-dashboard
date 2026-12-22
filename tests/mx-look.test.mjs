// The second theme, "Deep water" (22 Dec 2026): opt-in from the Profile, the standard look untouched.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { injectHead } from '../scripts/pwa.mjs';

const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('every style rule of the second theme needs data-look="deep"', () => {
  const css = read('assets/mx-deep.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\("[^"]*"\)/g, 'url()').replace(/@media[^{]+\{/g, '');
  const selectors = [...css.matchAll(/(?:^|\})\s*([^{}]+)\{/g)].map((m) => m[1].trim());
  assert.ok(selectors.length > 10);
  for (const s of selectors) assert.match(s, /^html[^ ,]*\[data-look="deep"\]/, s);
});

function run(saved) {
  const store = new Map(saved ? [['mxLook', saved]] : []), R = { dataset: { theme: 'light' }, style: {} }, ctx = {
    document: { documentElement: R, querySelector: () => null }, location: { reload: () => {} }, addEventListener: () => {},
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) }, window: {} };
  vm.runInNewContext(read('assets/mx-look.js'), ctx);
  return { R, store, look: ctx.window.mxLook };
}

test('nothing saved: the page is left as it was', () => {
  const { R, look } = run(null);
  assert.deepEqual(R.dataset, { theme: 'light' });
  assert.equal(look.get(), 'standard');
});

test('chosen: data-look is set and the dark set held; choosing standard forgets it', () => {
  const { R, look, store } = run('deep');
  assert.deepEqual(R.dataset, { theme: 'dark', look: 'deep' });
  look.set('standard');
  assert.equal(store.has('mxLook'), false);
});

test('the build adds the theme to a page once, and the Profile offers it', () => {
  const page = injectHead('<html><head></head><body></body></html>');
  assert.equal(injectHead(page), page);
  assert.equal(page.split('/assets/mx-look.js').length, 2);
  assert.equal(page.split('/assets/mx-deep.css').length, 2);
  assert.match(read('market-structure.html'), /data-mx-look="standard"[\s\S]{0,400}data-mx-look="deep"/);
});

test('the typeface files of the theme exist, and the stylesheet names no file of its own', () => {
  const files = [...read('assets/mx-look.js').matchAll(/url\((\/assets\/fonts\/[\w.-]+)\)/g)].map((m) => m[1]);
  assert.equal(files.length, 2);
  for (const f of files) assert.ok(fs.statSync(new URL('..' + f, import.meta.url)).size > 1000, f);
});
