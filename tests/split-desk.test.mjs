// The Home page's long styles and scripts in files of their own (scripts/split-desk.mjs, 24 Dec 2026): the same rules and the same code, in the same order.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { split, slim } from '../scripts/split-desk.mjs';
import { hoist } from '../scripts/hoist-styles.mjs';
test('every rule and every line of code is kept, in order, and nothing else of the page changes', () => {
  const page = hoist(fs.readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8')), { html, files } = split(page);
  // put the files back where their tags are: the page of before, apart from CSS comments and white space
  const back = html.replace(/<link rel="stylesheet"[^>]*href="\/assets\/desk\/([^"]+)">/g, (m, f) => `<style>${files[f]}</style>`).replace(/<script([^>]*?) src="\/assets\/desk\/([^"]+)"><\/script>/g, (m, a, f) => `<script${a}>${files[f]}</script>`);
  const css = (h) => [...h.slice(0, h.search(/<\/head/i)).matchAll(/<style[^>]*>([\s\S]*?)<\/style\b[^>]*>/gi)].map((x) => slim(x[1])).join('').replace(/\s+/g, ''), js = (h) => [...h.slice(h.search(/<\/head/i)).matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\b[^>]*>/gi)].map((x) => x[1].trim());
  assert.equal(css(back), css(page)); assert.deepEqual(js(back), js(page)); assert.equal(back.slice(back.search(/<\/head/i)).replace(/\s+/g, ''), page.slice(page.search(/<\/head/i)).replace(/\s+/g, ''));
  assert.ok(html.length < 450e3, 'the page itself stays small: ' + html.length); assert.ok(Object.keys(files).length <= 26);
  assert.match(html, /<link rel="stylesheet" id="ms-mosha-css" href="\/assets\/desk\//); for (const [f, c] of Object.entries(files)) if (/\.css$/.test(f)) assert.doesNotMatch(c, /url\(\s*(?!["']?(?:data:|#|\/|https:))/, 'an address that depended on the page');
});
test('slim leaves strings and data addresses alone', () => assert.equal(slim('a { content: "/* x */  y";\n   b: url(data:x/*y*/) } /* gone */'), 'a { content: "/* x */  y";\nb: url(data:x/*y*/) } '));
