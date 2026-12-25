// node --test tests/site-speed.test.mjs — site round 9 (6 Dec 2026, docs/notes/platform.md "First load on a phone, the update
// path, dead links"): the phone view's one style pass, the worker's own offline answer in light and dark, no dead link in out/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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
  const OUT = fileURLToPath(new URL('../out/', import.meta.url)), V = JSON.parse(rd('vercel.json'));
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

// site round 10 (6 Dec 2026, docs/notes/platform.md "M5 candles when idle, a focus ring on every page")
test('the Desk loads M5 last: Home\'s first screen reads D1, H4, H1, M15 and M1 only, M5 comes when the browser is idle', () => {
  const desk = rd('market-structure.html');
  const at = desk.indexOf('  function topDown() {'), td = desk.slice(at, desk.indexOf('\n  }\n', at));
  assert.ok(at > 0 && td.length > 500);
  assert.doesNotMatch(td, /panes\['5m'\]/, 'Home\'s reading does not read M5, so M5 may wait');
  const boot = desk.slice(desk.indexOf('  async function boot() {'), desk.indexOf('  // ─── Controls ───'));
  assert.match(boot, /const LATE = ACTIVE\.filter\(\(tf\) => tf\.id === '5m' && !stashed\(tf\)/);
  assert.match(boot, /Promise\.allSettled\(FIRST\.map\(/);
  assert.match(boot, /panes\[FIRST\[k\]\.id\]\.raw = r\.value\.bars/);
  assert.match(boot, /if \(LATE\.length\) lateLoad\(LATE\);/);
  assert.match(boot, /function lateLoad\(list\) \{[\s\S]*requestIdleCallback\(go, \{ timeout: 2000 \}\)/);
  assert.match(boot, /if \(I !== INST \|\| !P \|\| P\.raw\) return;/, 'a late answer never replaces candles the pane already has');
  assert.match(desk, /if \(G\.late && G\.late\.has\(tf\.id\)\) \{ setTimeout\(tick, iv\(\)\); return; \}/, 'its polling waits for the first candles');
});

test('keyboard focus: fields carry the accent ring, and the dark sign-in card uses the dark look\'s accent', () => {
  const css = rd('assets/soft.css');
  assert.match(css, /html:root:root body :is\(input:not\(\[type="hidden"\]\), select, textarea\):focus-visible \{ outline: 2px solid var\(--au-accent\) !important;/);
  assert.match(css, /html:root:root body #ms-gate :is\(a, button, summary, input, select, textarea, \[tabindex\]\):focus-visible \{ outline: 2px solid var\(--hzD-accent, #a9b4ff\) !important;/);
  assert.ok((css.match(/--hzD-accent:/g) || []).length >= 5, 'every tint defines the dark accent');
  const gate = css.match(/html:root:root body #ms-gate \{([^}]+)\}/);
  assert.ok(gate, 'the dark sign-in card takes the dark look\'s tokens in both looks');
  for (const t of ['accent', 'primary', 'on-primary', 'line-strong', 'ink']) assert.match(gate[1], new RegExp(`--au-${t}: var\\(--hzD-${t}\\)`));
});

test('Y stays inside Obsidian and its replay files are served by the owner route', () => {
  const worker = rd('cloudflare/src/worker.mjs');
  assert.ok(worker.includes("['/y','/y/replay.js','/y/book.json'].includes(orig.pathname)"));
  assert.ok(worker.includes("account?.role !== 'owner'"));
  assert.ok(worker.includes("headers.set('Location', '/#obsidian/y')"));
  assert.ok(rd('assets/desk-trades.js').includes("js.src = '/y/replay.js'"));
  assert.ok(rd('cloudflare/src/obsidian-y/replay.txt').includes("['/y?panel=1','/y/book.json']"));
  assert.ok(fs.existsSync(new URL('../cloudflare/src/obsidian-y/book.bin', import.meta.url)));
  assert.doesNotMatch(rd('market-structure.html'), /href="(?:\/y|#obsidian\/y)"|data-go="y"/);
});
