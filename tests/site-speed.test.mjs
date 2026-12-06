// node --test tests/site-speed.test.mjs — site round 9 (6 Dec 2026, docs/notes/platform.md "First load on a phone, the update
// path, dead links"): the phone view's one style pass, the worker's own offline answer in light and dark, no dead link in out/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { rewrite } from '../cloudflare/src/routes.mjs';

const rd = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('phone view: every card of a desk is read before any row is put in (one style pass, not one per card)', () => {
  const desk = rd('market-structure.html'), at = desk.indexOf('  function desks() {'), fn = desk.slice(at, desk.indexOf('\n  addEventListener(\'hashchange\'', at));
  assert.ok(at > 0 && fn.length > 500);
  const read = fn.indexOf('var P = C.map('), write = fn.indexOf('C.forEach(function (c, i) {');
  assert.ok(read > 0 && write > read, 'the reads (row, gate, heading) come first');
  assert.match(fn.slice(read, write), /getComputedStyle\(c\)\.display === 'none'/);
  assert.match(fn.slice(read, write), /titleOf\(c, D\.two\)/);
  const loop = fn.slice(write);
  assert.doesNotMatch(loop, /getComputedStyle|titleOf\(/, 'nothing in the writing loop makes the browser work the styles out again');
  assert.match(loop, /if \(P\[i\]\.skip\) return;/);
  assert.match(loop, /var T = P\[i\]\.T;/);
});

test('the worker\'s own offline answer (when the offline page is not cached) reads in light and dark', () => {
  const sw = rd('sw.js'), ctx = {};
  vm.runInNewContext(sw.slice(sw.indexOf('const FALLBACK'), sw.indexOf('\n\n', sw.indexOf('const FALLBACK'))) + ';this.F = FALLBACK;', ctx);
  assert.match(ctx.F, /<html lang="en">/);
  assert.match(ctx.F, /<meta name="color-scheme" content="light dark">/);
  assert.match(ctx.F, /background:Canvas;color:CanvasText/);
  assert.doesNotMatch(ctx.F, /#08090c/);
  assert.match(ctx.F, /You\\?'re offline — prices and trades need a connection/);
});

test('out/: every local link, script, stylesheet, icon and font of the built pages and manifests exists', () => {
  const OUT = new URL('../out/', import.meta.url).pathname, V = JSON.parse(rd('vercel.json'));
  const files = [];
  (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (!/^(veteran|research|data)$/.test(e.name)) walk(p); } else if (/\.(html|webmanifest|css)$/.test(e.name) || e.name === 'manifest.json') files.push(p); } })(OUT);
  const exists = (pathname) => {
    const u = rewrite(V.rewrites, new URL(pathname, 'https://x/'));
    if (/^\/(api|cdata|md)(\/|$)/.test(u.pathname)) return true;
    let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(OUT, p);
    return (fs.existsSync(f) && fs.statSync(f).isFile()) || fs.existsSync(path.join(f, 'index.html'));
  };
  const bad = []; let checked = 0;
  for (const f of files) {
    const s = fs.readFileSync(f, 'utf8'), rel = '/' + path.relative(OUT, f).split(path.sep).join('/'), found = new Set();
    const res = f.endsWith('.html') ? [/<(?:a|link|script|img|source|iframe)\b[^>]*?\b(?:href|src)=["']([^"'#{}$<>\s]+)["']/g, /url\(\s*["']?(\/[^"')\s]+)["']?\s*\)/g]
      : f.endsWith('.css') ? [/url\(\s*["']?([^"')\s]+)["']?\s*\)/g] : [/"(?:src|url|start_url)"\s*:\s*"([^"]+)"/g];
    for (const re of res) for (const m of s.matchAll(re)) found.add(m[1]);
    for (const u of found) {
      if (/^(https?:|mailto:|tel:|javascript:|data:|blob:|\/\/|#)/.test(u)) continue;
      const abs = new URL(u, 'https://x' + rel); checked++;
      if (!exists(abs.pathname)) bad.push(rel + ' -> ' + abs.pathname);
    }
  }
  assert.ok(files.length >= 10 && checked >= 100, `the built pages were read (${files.length} files, ${checked} links)`);
  assert.deepEqual(bad, []);
});
