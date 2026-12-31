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

// the look belongs to the account on this device (26 Dec 2026): mxLook:<account>, dark until the member chooses otherwise
const ME = { u: 'ann', role: 'viewer' };
function run(saved = {}, acct = ME) {
  const store = new Map(Object.entries(saved)), R = { dataset: { theme: 'light' }, style: {} }, ctx = {
    document: { documentElement: R, querySelector: () => null }, location: { reload: () => {} }, addEventListener: () => {},
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) }, window: { MS_ACCT: acct } };
  vm.runInNewContext(read('assets/mx-look.js'), ctx);
  return { R, store, look: ctx.window.mxLook };
}

test('a guest: the page is left as it was, and no look can be chosen', () => {
  const { R, look } = run({ 'mxLook:ann': 'deep' }, null);
  assert.deepEqual(R.dataset, { theme: 'light' });
  assert.equal(look, undefined);
});

test('a member who saved nothing: the standard look, dark; a light side chosen before is kept', () => {
  const { R, look } = run();
  assert.deepEqual(R.dataset, { theme: 'dark' });
  assert.equal(look.get(), 'standard');
  assert.equal(run({ msPrefs: '{"theme":"light"}' }).R.dataset.theme, 'light');
});

test('chosen: data-look is set and the dark set held; standard is remembered, for this account only', () => {
  const { R, look, store } = run({ 'mxLook:ann': 'deep', 'mxLook:bob': 'liquid' });
  assert.deepEqual(R.dataset, { theme: 'dark', look: 'deep' });
  look.set('standard');
  assert.equal(store.get('mxLook:ann'), 'standard'); assert.equal(store.get('mxLook:bob'), 'liquid');
});

test('the choice made before looks belonged to accounts passes once to the member who signs in', () => {
  const { look, store } = run({ mxLook: 'deep' });
  assert.equal(look.get(), 'deep'); assert.equal(store.has('mxLook'), false); assert.equal(store.get('mxLook:ann'), 'deep');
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
  assert.equal(files.length, 4);
  for (const f of files) assert.ok(fs.statSync(new URL('..' + f, import.meta.url)).size > 1000, f);
});
