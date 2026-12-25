// 23 Dec 2026: the ICT desk draws 40 signals first, and the Markets and Macro desk pages keep the room of what arrives late
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
test('the ICT signals table: 40 rows at first, a button for the rest, the counts over every signal', () => {
  const s = read('market-structure.html');
  assert.match(s, /const cap = S\.all \? 300 : 40;/); assert.match(s, /L\.slice\(0, cap\)\.map/); assert.match(s, /data-more>Show \$\{L\.length > 300 \? 'the newest 300' : 'all ' \+ L\.length\}/);
  assert.match(s, /closest\('\[data-more\]'\)\) \{ const n = \$\('ict-body'\)\.querySelectorAll\('tr\[data-id\]'\)\.length; S\.all = true; render\(\);/);
  assert.match(s, /`\$\{L\.length\} of \$\{T\.length\} signals`/);
});
test('the workspace bar keeps its room from the first paint, and gives it back when the bar never comes', () => {
  for (const f of ['markets.html', 'macro-desk.html']) assert.match(read(f), /localStorage\.getItem\('mxCtx'\) === '1'\) document\.documentElement\.dataset\.mxctx = '1'/, f);
  const js = read('assets/mx-header-refinement.js'); assert.match(js, /localStorage\.setItem\('mxCtx','1'\)/); assert.match(js, /function noBar\(\)\{[^\n]*delete document\.documentElement\.dataset\.mxctx[^\n]*removeItem\('mxCtx'\)/); assert.match(js, /setTimeout\(noBar,4000\)/);
  assert.match(read('assets/mx-header-refinement.css'), /html\[data-mxctx\] :is\(main#main,main\.wrap\):not\(:has\(>\.mx-context-nav:not\(\[hidden\]\)\)\)::before/);
  const m = read('macro-desk.html'); assert.match(m, /main\[data-loading\] \.toc \{ visibility: hidden; \}/); assert.match(m, /main\[data-loading\] \.pulse\[hidden\] \{ display: block !important; min-height: 191px; \}/);
});
test('the desks: the workspace bar and the live chart keep their room, and give it back when they do not come', () => {
  const s = read('market-structure.html'), js = read('assets/mx-header-refinement.js');
  assert.match(s, /localStorage\.getItem\('mxCtxDesk'\) === '1'\) document\.documentElement\.dataset\.mxctxd = '1'/);
  assert.match(js, /if\(canGroup&&deskHost\)try\{localStorage\.setItem\('mxCtxDesk','1'\)/); assert.match(js, /function noDeskBar\(\)\{[^\n]*delete root\.dataset\.mxctxd[^\n]*removeItem\('mxCtxDesk'\)/); assert.match(js, /setTimeout\(noDeskBar,6000\)/);
  assert.match(read('assets/mx-header-refinement.css'), /html\[data-mxctxd\] :is\(#v-ict,#v-mosha,#v-eg,#v-msnr\):not\(:has\(>\.mx-context-nav:not\(\[hidden\]\)\)\)::before/);
  assert.match(s, /html\[data-role="owner"\]:not\(\[data-dlfail\]\) :is\(\[id="v-mosha"\], #v-eg, #v-msnr\) \.mo-grid:not\(:has\(> \.dl-card\)\)::before/);
  assert.match(s, /if \(id === 'ms-desk-scripts'\) document\.documentElement\.dataset\.dlfail = '1'/);
  assert.match(read('assets/desk-live.js'), /c\.className = 'dl-card mo-wide'[\s\S]{0,4000}grid\.insertBefore\(c, grid\.firstChild\)/, 'the card is a direct child of the grid, which ends the placeholder');
});
test('the Mosha desk keeps what it read from a stored trade, and reads one still being worked out afresh', async () => {
  const s = read('assets/mosha-sop.js'), a = s.indexOf('  var READ = '), b = s.indexOf('  // a stored record\'s log and chart marks'); assert.ok(a > 0 && b > a);
  const f = new Function('document', s.slice(a, b) + '; return { readings: readings, readingsOf: readingsOf };')({});
  for (const id of ['xau:bar-old-j-sw-30m-c15-b1', 'xau:bar-r6-sop-f-v2-1', 'xau:bar-tap-m5-z-b1', 'bo-1h-1']) {
    const r = { id, src: 'live' }, g = f.readings(r); assert.deepEqual(g, f.readingsOf({ id })); assert.equal(f.readings(r), g, 'kept');
  }
  const w = { id: 'bar-1h-b1' }; assert.equal(f.readings(w).old, false); w.id = 'bar-old-1h-b1'; assert.equal(f.readings(w).old, true, 'no src: read again');
});
