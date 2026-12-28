// node --test tests/charts-pro.test.mjs: X Charts (/pro), the charts-only app of its own (1 Dec 2026).
// The pure part (assets/cp-core.js) against the candle service's own lists and against hand-worked values, and the page's wiring:
// display only (no order, no POST), one display preference in the browser, the Desk's drawing styles copied in at build.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const C = require('../assets/cp-core.js'), O = require('../api/_oanda.js');
const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} vs ${b}`);
const B = (cl) => cl.map((c, i) => ({ time: 1796000000 + i * 3600, open: i ? cl[i - 1] : c, high: Math.max(c, i ? cl[i - 1] : c) + 1, low: Math.min(c, i ? cl[i - 1] : c) - 1, close: c, volume: 10 + i }));

test('markets: every market of the candle service, with its decimals and group, each once', () => {
  assert.deepEqual(C.MARKETS.filter((m) => !C.CRYPTO.has(m.k) && !C.FUTURES.has(m.k)).map((m) => [m.k, m.dec, m.group]), O.LIST.map(([k, , dec, g]) => [k, dec, g]));   // crypto: Kraken (charts-pro-tools)
  assert.equal(new Set(C.MARKETS.map((m) => m.label)).size, C.MARKETS.length, 'labels are unique');
  for (const m of C.MARKETS) { assert.ok(m.name && !/undefined/.test(m.name), m.k); assert.ok(C.GROUPS.some((g) => g[0] === m.group)); }
  assert.equal(C.BY.eurusd.label, 'EUR/USD'); assert.equal(C.BY.xau.label, 'XAU/USD'); assert.equal(C.BY.usdjpy.name, 'US dollar / Yen');
});

test('timeframes: each is one the candle service takes, with its length', () => {
  const src = rd('api/bars.js'), m = /const TF = Object\.assign\(Object\.create\(null\), (\{[^;]*\})\);/.exec(src); assert.ok(m, 'api/bars.js TF table');
  const TF = new Function('return ' + m[1])();
  for (const t of C.TFS) { if (t.id === '1Y') { assert.ok(TF['1M'], 'the yearly candle is made from the served monthly ones'); continue; } assert.ok(TF[t.id], 'served: ' + t.id); assert.equal(TF[t.id][1], t.sec, t.id); }
  assert.equal(new Set(C.TFS.map((t) => t.id)).size, C.TFS.length);
});

test('quick type: a number is a timeframe, a name is a market', () => {
  const tf = { 1: '1m', 5: '5m', 15: '15m', 60: '1h', 240: '4h', '4h': '4h', '30s': '30s', '5s': '5s', d: '1d', D: '1d', '1d': '1d', w: '1w', M: '1M', '1M': '1M', y: '1Y', '1y': '1Y', year: '1Y', 1440: '1d', '12h': '12h', '2': '2m' };
  for (const [q, id] of Object.entries(tf)) assert.equal(C.parseTf(q), id, q);
  for (const [q, id] of Object.entries({ 7: '7m', 45: '45m', 90: '90m', '5h': '5h', '2d': '2d', '3w': '3w', '3M': '3M', '7d': '1w' })) assert.equal(C.parseTf(q), id, q);   // any other length is the member's own (24 Dec 2026)
  for (const q of ['', '7s', '121', 'x', '0', '99999', '2y']) assert.equal(C.parseTf(q), null, q);
  assert.equal(C.matchMarkets('gold')[0].k, 'xau'); assert.equal(C.matchMarkets('nas')[0].k, 'nas100'); assert.equal(C.matchMarkets('eurusd')[0].k, 'eurusd');
  assert.equal(C.matchMarkets('EUR/USD')[0].k, 'eurusd'); assert.equal(C.matchMarkets('oil')[0].group, 'energy'); assert.ok(C.matchMarkets('yen').every((m) => /jpy/.test(m.k)));
  assert.equal(C.matchMarkets('zzzz').length, 0); assert.equal(C.matchMarkets('', 5).length, 5);
});

test('indicators: hand-worked values, the right length, nothing before its first full window', () => {
  const v = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  assert.deepEqual(C.sma(v, 3), [null, null, 2, 3, 4, 5, 6, 7, 8, 9]);
  const e = C.ema(v, 3); assert.equal(e[1], null); near(e[2], 2); near(e[3], 3); near(e[9], 9);   // a straight line: the average trails by one
  near(C.wma([1, 2, 3], 3)[2], (1 + 4 + 9) / 6);
  near(C.stdev([2, 4, 4, 4, 5, 5, 7, 9], 8)[7], 2);
  const bars = B([10, 11, 12, 11, 13, 14, 13, 15, 16, 15, 17, 18, 17, 19, 20, 19, 21, 22, 21, 23, 24, 23, 25, 26, 25, 27, 28, 27, 29, 30, 29, 31, 32, 31, 33, 34, 33, 35, 36, 35]);
  const r = C.rsi(bars, 14); assert.equal(r.length, bars.length); assert.equal(r[13], null); assert.ok(r[14] > 50 && r[14] <= 100); assert.ok(r.slice(14).every((x) => x >= 0 && x <= 100));
  assert.equal(C.rsi(B(Array.from({ length: 30 }, (_, i) => 100 + i)), 14)[20], 100, 'only gains = 100');
  const m = C.macd(bars), i = bars.length - 1; near(m.hist[i], m.line[i] - m.sig[i]); near(m.line[i], C.ema(bars.map((b) => b.close), 12)[i] - C.ema(bars.map((b) => b.close), 26)[i]); assert.equal(m.sig[32], null); assert.ok(m.sig[33] != null);
  const bb = C.bb(bars, 20, 2); near(bb.up[25] - bb.mid[25], bb.mid[25] - bb.dn[25]); assert.equal(bb.mid[18], null);
  const a = C.atr(bars, 14); assert.equal(a[12], null); assert.ok(a[13] > 0);
  const st = C.stoch(bars, 14, 3); assert.ok(st.k.slice(13).every((x) => x >= 0 && x <= 100)); assert.equal(st.d[14], null); assert.ok(st.d[15] != null);
  const dn = C.donch(bars, 5); assert.equal(dn.up[10], Math.max(...bars.slice(6, 11).map((b) => b.high))); assert.equal(dn.dn[10], Math.min(...bars.slice(6, 11).map((b) => b.low)));
  const day0 = Math.floor(bars[0].time / 86400), vw = C.vwap(bars); near(vw[0], (bars[0].high + bars[0].low + bars[0].close) / 3); const j = bars.findIndex((b) => Math.floor(b.time / 86400) !== day0); if (j > 0) near(vw[j], (bars[j].high + bars[j].low + bars[j].close) / 3);
  const sp = C.supertrend(bars, 10, 3); assert.ok(sp.line[i] < bars[i].close && sp.dir[i] === 1, 'a rising market: the line is under the price');
  for (const k of Object.keys(C.IND)) { const d = C.IND[k], p = {}; for (const [key, , def] of d.p) p[key] = def; for (const o of d.out(bars, p)) { assert.equal(o.v.length, bars.length, k); assert.ok(o.v.every((x) => x == null || Number.isFinite(x)), k); } assert.ok(['price', 'osc'].includes(d.on)); }
});

test('indicators: no look-ahead (a later candle never changes an earlier value)', () => {
  const cl = Array.from({ length: 80 }, (_, i) => 100 + Math.sin(i / 3) * 5 + i * 0.1), full = B(cl), cut = full.slice(0, 60);
  for (const k of Object.keys(C.IND)) { const d = C.IND[k], p = {}; for (const [key, , def] of d.p) p[key] = def; const a = d.out(full, p), b = d.out(cut, p); a.forEach((o, n) => { for (let i = 0; i < 60; i++) { if (o.v[i] == null) assert.equal(b[n].v[i], null, k); else near(o.v[i], b[n].v[i], 1e-9); } }); }
});

test('candles: clean, merge, a tick folded into its slot, Heikin-Ashi', () => {
  assert.equal(C.clean([{ time: 1, open: 1, high: 2, low: 0, close: 1 }, { time: 2, open: 'x', high: 2, low: 0, close: 1 }, null]).length, 1);
  const a = [{ time: 10, close: 1 }, { time: 20, close: 2 }], b = [{ time: 20, close: 9 }, { time: 30, close: 3 }]; assert.deepEqual(C.merge(a, b).map((x) => [x.time, x.close]), [[10, 1], [20, 9], [30, 3]]);
  const bars = [{ time: 3600, open: 5, high: 6, low: 4, close: 5, volume: 0 }];
  assert.ok(C.fold(bars, 3600, 3700, 7)); assert.deepEqual([bars[0].high, bars[0].close, bars.length], [7, 7, 1]);
  assert.ok(C.fold(bars, 3600, 3600 * 3 + 5, 3)); assert.deepEqual([bars.length, bars[1].time, bars[1].open], [2, 3600 * 3, 3], 'the slot the tick belongs to, not the next one blindly');
  assert.equal(C.fold(bars, 3600, 100, 1), false, 'an older tick is ignored'); assert.equal(C.fold([], 60, 1, 1), false); assert.equal(C.fold(bars, 3600, 99999, NaN), false);
  const day = [{ time: 86400, open: 1, high: 2, low: 1, close: 1, volume: 0 }]; C.fold(day, 86400, 86400 * 3, 5); assert.equal(day.length, 1, 'a day candle is never opened from a tick');
  const h = C.heikin(B([10, 12, 11])); near(h[0].open, 10); near(h[0].close, (10 + 11 + 9 + 10) / 4); near(h[1].open, (h[0].open + h[0].close) / 2); assert.ok(h.every((x) => x.high >= Math.max(x.open, x.close) && x.low <= Math.min(x.open, x.close)));
});

test('the day range, sessions, and the saved layout is checked field by field', () => {
  const D = Array.from({ length: 10 }, (_, i) => ({ time: Date.UTC(2026, 10, 16 + i) / 1000, open: 100, high: 110, low: 100, close: 105 })); D[D.length - 1].high = 105;   // 16 Nov 2026 is a Monday
  const r = C.dayRange(D); assert.equal(r.avg, 10); assert.equal(r.now, 5); assert.equal(r.share, 0.5); assert.equal(r.prevHigh, 110); assert.ok(r.n < 9, 'weekend days are left out');
  assert.equal(C.dayRange(D.slice(0, 1)), null);
  const at = (h) => Date.UTC(2026, 10, 18, h) / 1000; assert.deepEqual([at(3), at(8), at(14), at(21), at(23)].map(C.sessionOf), ['asia', 'london', 'ny', 'late', 'asia']);
  assert.ok(C.weekend(Date.UTC(2026, 10, 21, 12) / 1000)); assert.ok(!C.weekend(Date.UTC(2026, 10, 18, 12) / 1000));
  const s = C.normState({ n: 9, act: 7, type: 'pie', cells: [{ k: 'constructor', tf: '__proto__' }, { k: 'eurusd', tf: '5m' }], ind: [{ t: 'rsi', p: { n: -4 } }, { t: 'nope' }, { t: 'bb', p: { n: 30, k: 2.5 } }], watch: ['xau', 'xau', 'toString', 'nas100'], sync: 'yes', wl: false });
  assert.deepEqual([s.n, s.lay, s.act, s.type, s.syn.time, s.wl], [1, '1x1', 0, 'candles', true, false]); assert.deepEqual(s.cells[0], { k: 'xau', tf: '1h' }); assert.deepEqual(s.cells[1], { k: 'eurusd', tf: '5m' });
  assert.deepEqual(s.ind, [{ t: 'rsi', p: { n: 14 } }, { t: 'bb', p: { n: 30, k: 2.5 } }]); assert.deepEqual(s.watch, ['xau', 'nas100']);
  assert.deepEqual(C.normState(null), C.normState('x')); assert.equal(C.cleanInd(Array.from({ length: 20 }, () => ({ t: 'sma' }))).length, 8);
});

test('the page: display only, one preference in the browser, the Desk\'s drawing styles, its own address and app', () => {
  const js = rd('assets/charts-pro.js'), core = rd('assets/cp-core.js'), html = rd('charts-pro.html'), built = rd('out/charts-pro.html'), v = JSON.parse(rd('vercel.json'));
  assert.ok(js.includes("fetch('/api/profile',{credentials:'same-origin',cache:'no-store'})"), 'load only the current account profile, without caching');
  assert.ok(js.includes('image.onload=') && js.includes('jpeg|png|webp'), 'keep the initial until a supported profile picture loads');
  for (const src of [js, core]) { assert.ok(!/\beval\(|new Function\(|method:\s*['"](POST|PUT|DELETE|PATCH)/.test(src)); assert.ok(!/NEW_ORDER|placeOrder|ctrader|\/api\/(?!me\b|tester'|profile')/i.test(src), 'only read account, profile and tester settings'); }
  assert.deepEqual([...new Set([...js.matchAll(/fetch\((['`][^'`]*['`])/g)].map((m) => m[1]))].sort(), ["'/api/me'", "'/api/profile'", "'/api/tester'", '`${MD}bars?${src}sym=${k}&tf=${encodeURIComponent(tf)}&${q}`'].sort(), 'only the listed read endpoints are used'); assert.equal((js.match(/fetch\(/g) || []).length, 4);   // 21 Dec 2026: + the owner / macro saved tester settings (GET) assert.match(js, /new EventSource\(`\$\{MD\}stream\?sym=\$\{k\}`\)/);
  assert.deepEqual([...new Set([...js.matchAll(/ls\.(?:get|set)\('([^']+)'/g)].map((m) => m[1]))], ['cp-state', 'cp-phone-canvas', 'cp-sal-seen', 'ms-dr-', 'cp-cond-seen', 'cp-dr-last', 'cp-draw-rail', 'cp-range-strip', 'cp-ideas', 'cp-new'], 'the display preferences (24 Dec 2026: + the view on a phone) and the Explore switches; the drawings only when a member keeps a copy of a shared view');
  assert.ok(!/localStorage\.(setItem|getItem)\((?!k\b)/.test(js.replace(/const ls = \{[^\n]*\n/, '')), 'storage only through ls');
  assert.match(js, /if \(j\) \{ if \(VT\) await openView\(\);[^\n]*start\(\)/, 'members and guests (limited, step 1d) once the sign-in check answers'); assert.match(js, /function auSolid\(/, 'tokens handed to a canvas are made solid');
  assert.match(js, /window\.msCharts\.add\(\{ id: 'cp' \+ i/, 'the Desk\'s drawing layer draws on these charts'); assert.match(js, /bars: \(\) => shown\(c\)\.map\(tl\(c\)\)/, 'the drawing magnet never sees candles the replay has not reached');
  assert.match(html, /window\.CP_EARLY = \{ me: fetch\('\/api\/me'/, 'who is here and the first candles are asked for from the page head'); assert.match(js, /delete E\.bars\[key\]/, 'an early answer is used once');
  assert.match(js, /if \(c\.indSig !== sig\)/, 'indicator lines are made once per setting, not on every tick'); assert.match(js, /rafQ = requestAnimationFrame/, 'ticks are painted once a frame'); assert.match(js, /CACHE\.size > 60/, 'a bounded memory of candles');
  assert.match(html, /<!-- @charts-pro:draw-css -->/); assert.match(built, /<style id="ms-dr-css">/); assert.ok(!built.includes('@charts-pro:draw-css'));
  assert.match(built, /<link rel="manifest" href="\/pro\.webmanifest">/); assert.ok(!/fonts\.googleapis/.test(built), 'fonts are served from the site');
  for (const a of ['xc-drawing.js', 'xc-studies.js', 'xc-workspace.js', 'xc-canvas.js', 'lightweight-charts-5.3.0.js']) assert.ok(built.includes('/assets/' + a + '?v='), a);
  for (const id of ['ms-dr-bar', 'ms-dr-note', 'ms-toasts', 'cp-grid', 'cp-pop', 'cp-pal', 'cp-wl-list', 'cp-st-day']) assert.match(html, new RegExp('id="' + id + '"'), id);
  assert.ok(v.rewrites.some((r) => r.source === '/pro' && r.destination === '/charts-pro.html')); assert.ok(v.headers.some((h) => h.source === '/pro.webmanifest'));
  const m = JSON.parse(rd('pro.webmanifest')); assert.equal(m.start_url, '/pro'); assert.equal(m.id, '/pro'); assert.notEqual(m.id, JSON.parse(rd('app.webmanifest')).id);
  assert.match(rd('market-structure.html'), /id="ms-me-pro" href="\/pro"/); assert.match(rd('scripts/build.sh'), /charts-pro-page\.mjs out\b[\s\S]*charts-pro-page\.mjs out --manifest/);
  const css = rd('assets/charts-pro.css'); for (const m2 of css.matchAll(/font(?:-size)?:\s*(?:[\d ]*?)(\d+(?:\.\d+)?)px/g)) assert.ok(+m2[1] >= 12, 'no text under 12 px: ' + m2[0]);
  assert.ok(!/infinite/.test(css), 'nothing loops');
});

test('X Charts: the phone app (tab bar, sheets, one-tap timeframes, safe areas, install and share)', () => {
  const html = fs.readFileSync(new URL('../charts-pro.html', import.meta.url), 'utf8');
  const css = fs.readFileSync(new URL('../assets/charts-pro.css', import.meta.url), 'utf8');
  const js = fs.readFileSync(new URL('../assets/charts-pro.js', import.meta.url), 'utf8');
  assert.match(html, /viewport-fit=cover/);
  for (const id of ['cp-tabs', 'cp-tfs', 'cp-shade', 'cp-px']) assert.ok(html.includes(`id="${id}"`), id);
  for (const t of ['wl', 'ind', 'draw', 'rp', 'more']) assert.ok(html.includes(`data-tab="${t}"`), t);
  // the new parts are not drawn on a wide mouse screen; a closed menu can never cover the page
  assert.match(css, /\.cp-tabs, \.cp-tfs, \.cp-shade, \.cp-px \{ display: none; \}/);
  assert.match(css, /\.cp-pop\[hidden\] \{ display: none !important; \}/);
  for (const s of ['safe-area-inset-top', 'safe-area-inset-bottom', 'safe-area-inset-left', 'font-size: 16px !important', 'orientation: landscape']) assert.ok(css.includes(s), s);
  // display only: the phone block sends nothing and stores nothing
  const blk = js.slice(js.indexOf('// ---- the phone app'), js.indexOf('// ---- wiring ----'));
  assert.ok(blk.length > 500);
  assert.doesNotMatch(blk, /fetch\(|localStorage|method:\s*'POST'/);
  for (const s of ['beforeinstallprompt', 'navigator.wakeLock', 'Add to Home Screen']) assert.ok(blk.includes(s), s);
  assert.match(js, /navigator\.share\(\{ files/);
  assert.match(js, /e\.target\.id !== 'cp-shade'/);   // a tap on the shade closes the sheet and never reaches what is under it
});

test('X Charts: real indicator panes, the Windows app and pop-out windows (1 Dec 2026)', () => {
  const js = fs.readFileSync('assets/charts-pro.js', 'utf8'), css = fs.readFileSync('assets/charts-pro.css', 'utf8'), html = fs.readFileSync('charts-pro.html', 'utf8');
  const m = JSON.parse(fs.readFileSync('pro.webmanifest', 'utf8'));
  assert.match(html, /lightweight-charts-5\.3\.0\.js/); assert.ok(fs.existsSync('assets/lightweight-charts-5.3.0.js'));
  assert.ok(!/addCandlestickSeries|addLineSeries|addHistogramSeries|addAreaSeries/.test(js), 'the version 5 series calls only');
  assert.match(js, /addSeries\(LW\.CandlestickSeries/); assert.match(js, /setStretchFactor/); assert.match(js, /attributionLogo: false/); assert.match(js, /tradingview\.com/, 'the library is credited in Help');
  assert.match(js, /paneH: \(\) => paneH\(c\)/, 'drawings are clipped to the price pane'); assert.match(fs.readFileSync('assets/ms-draw.js', 'utf8'), /cx\.paneH/);
  assert.deepEqual(m.display_override, ['window-controls-overlay', 'standalone']); assert.equal(m.shortcuts.length, 4); for (const s of m.shortcuts) assert.match(s.url, /^\/pro\?s=[a-z0-9]+$/);
  assert.match(css, /@media \(display-mode: window-controls-overlay\)/); assert.match(css, /app-region: drag/); assert.match(css, /titlebar-area-x/);
  for (const id of ['cp-b-install', 'cp-b-pop', 'cp-b-theme']) assert.ok(html.includes('id="' + id + '"'), id);
  assert.match(js, /const store = \(\) => \{ if \(!POP && !VT\) \{ ls\.set\('cp-state'/, 'a pop-out window or a shared view never writes the saved layout');
  assert.equal(C.normState({ theme: 'light' }).theme, 'light'); assert.equal(C.normState({ theme: '<x>' }).theme, undefined);
});

test('drawing tools made easy: the next step, keep on, named tools on a phone', () => {
  const d = fs.readFileSync('assets/ms-draw.js', 'utf8'), j = fs.readFileSync('assets/charts-pro.js', 'utf8'), desk = fs.readFileSync('market-structure.html', 'utf8');
  const steps = /const STEPS = (\{[\s\S]*?\});/.exec(d), names = /const NAME = (\{[\s\S]*?\});/.exec(d);
  assert.ok(steps && names);
  const S = new Function('return ' + steps[1])(), N = new Function('return ' + names[1])();
  for (const k of Object.keys(N)) if (k) assert.ok(Array.isArray(S[k]) && S[k].length >= 1 && S[k].every((x) => x.length > 3), 'a next step for tool ' + k);
  assert.match(d, /if \(STAY && TOOL\) \{ SEL = null; hint\(\); \}/, 'a kept tool stays on after a drawing');
  assert.match(d, /host\.addEventListener\('dblclick'/, 'a double-click keeps the tool on');
  assert.match(d, /data-x title="Stop drawing \(Esc\)">Cancel/, 'a phone can cancel without Esc');
  assert.match(d, /ls\.get\(MAGK\) == null \? 1 :/, 'the weak magnet is the default');
  const block = d.slice(d.indexOf('// ---- what to do next'), d.indexOf("addEventListener('resize', () => { if (TOOL) hint(); });"));
  assert.ok(block.length > 500 && !/fetch\(|localStorage|ls\.set|order/i.test(block), 'the hint is display only');
  assert.match(desk, /\.ms-dhint \{ position: fixed;/); assert.match(desk, /:not\(\.ms-dsel\):not\(\.ms-dhint\)/, 'the hint shows in full screen');
  assert.match(j, /else if \(t === 'draw'\) openDraw\(b\);/, 'the phone Draw tab opens the named sheet');
  assert.match(j, /function tips\(\)/);
});

test('colours (1 Dec 2026): the saved candle, background and indicator colours are checked field by field', () => {
  const s = C.normState({ col: { up: '#FFFFFF', dn: 'red', wUp: '#12345', bg: '#000000', grid: true, evil: '#111111' },
    ind: [{ t: 'bb', p: {}, c: ['#112233', 'javascript:1', null, '#445566', '#778899'], fill: { c: '#445566', a: 9 } }, { t: 'sma', p: {}, fill: { c: '#445566', a: 0.2 } }, { t: 'rsi', p: {}, fill: { c: 'blue' } }] });
  assert.deepEqual(s.col, { up: '#ffffff', bg: '#000000', grid: true });
  assert.deepEqual(s.ind[0].c, ['#112233', null, null, '#445566', '#778899'], 'a colour a line, twelve at most (23 Dec 2026; it was four)'); assert.deepEqual(s.ind[0].fill, { c: '#445566', a: 0.12 });
  assert.equal(s.ind[1].fill, undefined, 'a single line has no background'); assert.equal(s.ind[2].fill, undefined);
  assert.deepEqual(C.normState({}).col, {}); assert.deepEqual(C.cleanCol(null), {});
  for (const P of C.PRESETS) assert.deepEqual(C.cleanCol(P.col), P.col, P.id);
  assert.ok(C.lum('#ffffff') > 0.99 && C.lum('#000000') === 0 && C.lum('#f7f8fa') > 0.4 && C.lum('#121315') < 0.05);
  for (const k of ['bb', 'donch']) assert.ok(Array.isArray(C.IND[k].fill)); for (const k of ['rsi', 'stoch']) { assert.equal(C.IND[k].fill, 'lv'); assert.equal(C.IND[k].lv.length, 2); }
});

test('colours and chart-only mode are wired: the panel, the buttons, no storage of its own', () => {
  const html = fs.readFileSync(new URL('../charts-pro.html', import.meta.url), 'utf8'), js = fs.readFileSync(new URL('../assets/charts-pro.js', import.meta.url), 'utf8'), css = fs.readFileSync(new URL('../assets/charts-pro.css', import.meta.url), 'utf8');
  for (const id of ['cp-b-look', 'cp-b-focus', 'cp-focus-x']) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(js, /function openLook\(/); assert.match(js, /function fillsPaint\(/); assert.match(js, /function relook\(/); assert.match(js, /borderUpColor: hide \? X : LK\.bUp/); assert.match(js, /wickDownColor: hide \? X : LK\.wDn/);
  assert.match(css, /body\[data-focus\] \.cp-bar/); assert.match(css, /\.cp-cell\[data-chart="light"\]/);
  assert.deepEqual([...new Set([...js.matchAll(/ls\.(?:get|set)\('([^']+)'/g)].map((m) => m[1]))], ['cp-state', 'cp-phone-canvas', 'cp-sal-seen', 'ms-dr-', 'cp-cond-seen', 'cp-dr-last', 'cp-draw-rail', 'cp-range-strip', 'cp-ideas', 'cp-new']);
});

test('more studies (1 Dec 2026): every indicator gives finite values, none looks ahead, hide and width are kept', () => {
  const b = []; let p = 100; for (let i = 0; i < 300; i++) { const o = p; p += Math.sin(i / 7) * 2 + ((i * 7919) % 13 - 6) * 0.3; b.push({ time: 1796000000 + i * 3600, open: o, high: Math.max(o, p) + 1, low: Math.min(o, p) - 1, close: p, volume: 10 + i % 5 }); }
  const b2 = b.map((x, i) => (i > 200 ? { ...x, high: x.high + 50, low: x.low - 50, close: x.close + 30 } : x));
  for (const k of Object.keys(C.IND)) { const d = C.IND[k], pp = {}; d.p.forEach(([a, , v]) => { pp[a] = v; });
    const o = d.out(b, pp), o2 = d.out(b2, pp); assert.ok(d.out([], pp).length === o.length, k + ' on no candles');
    o.forEach((x, j) => { assert.equal(x.v.length, 300, k); assert.ok(x.v.slice(-50).every((v) => Number.isFinite(v)), k + ' finite'); assert.ok(x.v.slice(0, 201).every((v, i) => v === o2[j].v[i]), k + ' looks ahead'); });
    if (Array.isArray(d.fill)) assert.ok(o[d.fill[0]] && o[d.fill[1]], k + ' fill lines'); if (d.fill === 'lv') assert.equal(d.lv.length, 2, k); }
  for (const k of ['hma', 'kc', 'ichi', 'adx', 'cci', 'willr', 'mfi', 'obv']) assert.ok(C.IND[k], k);
  // hand-worked: Williams %R of a close at the top of its range is 0, at the bottom -100; OBV adds the volume of a rising candle
  const flat = [10, 11, 12, 13, 14].map((c, i) => ({ time: i, open: c, high: c, low: c, close: c, volume: 5 }));
  near(C.willr(flat, 3)[4], 0); near(C.willr(flat.slice().reverse().map((x, i) => ({ ...x, time: i })), 3)[4], -100); assert.deepEqual(C.obv(flat), [0, 5, 10, 15, 20]);
  const s = C.cleanInd([{ t: 'kc', p: {}, off: true, w: 3 }, { t: 'sma', p: {}, off: 'yes', w: 9 }]); assert.equal(s[0].off, true); assert.equal(s[0].w, 3); assert.equal(s[1].off, undefined); assert.equal(s[1].w, undefined);
});

test('speed and tools (1 Dec 2026): a tick recomputes only a tail and gets the same last value; setups and the CSV are checked', () => {
  const b = []; let p = 100; for (let i = 0; i < 6000; i++) { const o = p; p += Math.sin(i / 7) * 2 + ((i * 7919) % 13 - 6) * 0.3; b.push({ time: 1796000000 + i * 60, open: o, high: Math.max(o, p) + 1, low: Math.min(o, p) - 1, close: p, volume: 10 + i % 5 }); }
  for (const k of Object.keys(C.IND)) for (const big of [0, 1]) { const d = C.IND[k], pp = {}; d.p.forEach(([a, , v]) => { pp[a] = big && a !== 'k' ? 120 : v; });
    const t = C.tailOf({ t: k, p: pp }); if (d.cum) { assert.equal(t, null, k); continue; } assert.ok(t >= 1500 && t >= 40 * (big ? 120 : 1));
    const full = d.out(b, pp), T = b.slice(-t), part = d.out(T, pp); full.forEach((x, j) => { const a = x.v[b.length - 1], z = part[j].v[T.length - 1]; assert.ok(Math.abs(a - z) <= 1e-9 * Math.max(1, Math.abs(a)), `${k} ${a} ${z}`); }); }
  const s = C.normState({ sets: [{ name: ' My <b>setup\n ', ind: [{ t: 'rsi', p: {} }, { t: 'nope' }], col: { up: '#FFFFFF', x: 1 }, type: 'weird' }, { name: '' }, { name: 'My bsetup' }, ...Array.from({ length: 12 }, (_, i) => ({ name: 'n' + i }))] });
  assert.equal(s.sets.length, 8); assert.deepEqual(s.sets[0], { name: 'My bsetup', ind: [{ t: 'rsi', p: { n: 14 } }], col: { up: '#ffffff' }, type: 'candles' }); assert.equal(s.sets.filter((x) => x.name === 'My bsetup').length, 1);
  assert.equal(C.csv(b.slice(0, 2), 2).split('\n')[0], 'time_utc,open,high,low,close,volume'); assert.match(C.csv(b.slice(0, 1), 3), /^time_utc.*\n2026-\d\d-\d\d \d\d:\d\d:\d\d,100\.000,/);
  const js = fs.readFileSync(new URL('../assets/charts-pro.js', import.meta.url), 'utf8'); for (const f of ['function openTools(', 'function exportCsv(', 'function goDate(', 'function feed(', 'C.tailOf(x)']) assert.ok(js.includes(f), f);
  assert.ok(!/fetch\([^)]*method:\s*'POST'/.test(js), 'display only: no POST');
});

test('one chart again (6 Dec 2026): a first visit opens one chart, each chart of a grid offers "Only this chart", small charts get the short legend', () => {
  assert.equal(C.normState(null).n, 1, 'a first visit (nothing saved) opens one chart');
  for (const bad of [0, 5, '4', 2.5, null]) assert.equal(C.normState({ n: bad }).n, 1, 'a stored layout out of range falls back to one chart: ' + bad);
  const cells = [{ k: 'xau', tf: '1h' }, { k: 'nas100', tf: '15m' }, { k: 'eurusd', tf: '15m', cmp: 'gbpusd' }, { k: 'usdjpy', tf: '15m' }];
  const s = C.soloCells(cells, 2);
  assert.deepEqual(s.map((c) => c.k), ['eurusd', 'nas100', 'xau', 'usdjpy'], 'the chart asked for takes the first place, the first takes its place');
  assert.equal(s[0].cmp, 'gbpusd', 'its compare line goes with it'); assert.equal(cells[0].k, 'xau', 'the saved list is not changed in place');
  for (const i of [0, -1, 4, 1.5, undefined]) assert.deepEqual(C.soloCells(cells, i).map((c) => c.k), cells.map((c) => c.k), 'no move for ' + i);
  assert.equal(C.smallCell(523, 318), true); assert.equal(C.smallCell(480, 259), true); assert.equal(C.smallCell(800, 474), false); assert.equal(C.smallCell(0, 0), false);
  const js = rd('assets/charts-pro.js'), css = rd('assets/charts-pro.css');
  assert.match(js, /class="cp-solo"[^>]*aria-label="Show only this chart"/); assert.ok(js.includes("$('.cp-solo', el).addEventListener('click', () => solo(i));"));
  assert.match(js, /function solo\(i\)[\s\S]{0,400}C\.soloCells\(S\.cells, i\)[\s\S]{0,200}layout\(1\)/, 'solo moves the chart to the first place and shows one chart');
  assert.ok(js.includes('setAct(S.act); streams(); sizeCells();'), 'the small-chart mark follows the layout'); assert.ok(js.includes('new ResizeObserver(() => { sizeCells();'), '… and the window size');
  assert.ok(css.includes('.cp-grid[data-n="1"] .cp-solo, html[data-pop="1"] .cp-solo { display: none; }'), 'no button where one chart already shows');
  assert.ok(css.includes('.cp-cell[data-sm] .cp-sym span, .cp-cell[data-sm] .cp-il { display: none; }'), 'a small chart drops the market name and indicator lines from its legend');
  assert.ok(!/fetch\([^)]*method:\s*'POST'/.test(js), 'still display only');
});

test('a phone (6 Dec 2026): the top bar fits 390 px signed in; two charts stack only with 300 px each, else one with a switch', () => {
  assert.equal(C.phoneOne(1, 400), false, 'one chart: no switch'); assert.equal(C.phoneOne(2, 685), false, 'a 390 x 844 phone stacks two (342 px each)');
  assert.equal(C.phoneOne(2, 540), true, 'too low for two: one with a switch'); assert.equal(C.phoneOne(4, 599), true, 'a phone shows at most two'); assert.equal(C.phoneOne(4, 600), false);
  assert.equal(C.phoneOne(2, 0), false, 'not measured yet: no change');
  const js = rd('assets/charts-pro.js'), css = rd('assets/charts-pro.css'), html = rd('charts-pro.html');
  assert.match(html, /<div class="cp-csw" id="cp-csw" hidden><\/div>/); assert.ok(js.includes('<div class="tabs" role="tablist" aria-label="Chart in view">'), 'the tabs are a tab list of their own');
  assert.match(js, /function sizeCells\(\)[\s\S]{0,500}C\.phoneOne\(S\.n, g\.clientHeight/, 'the switch follows the grid height'); assert.ok(js.includes("if (ph && S.act >= C.PHONE_MAX) setAct(0);"), 'the chart in use is one a phone shows');
  assert.match(js, /\$\('#cp-csw'\)\.addEventListener\('click'[^\n]*setAct\(\+b\.dataset\.i\)/);
  assert.ok(css.includes('"bar" auto "tfs" auto "csw" auto'), 'the switch has its row on a phone');
  assert.ok(css.includes('.cp-grid[data-one] .cp-cell:not(.act) { display: none !important; }'));
  assert.ok(css.includes('.cp-bar > .cp-px { flex: 0 1 auto; min-width: 0;'), 'the price gives way before the account button');
  assert.ok(css.includes('@media (max-width: 430px) { .cp-bar > .cp-px { flex-direction: column;'), 'the narrow bar keeps the day change, under the price (round 15; the legend has the candle\'s change, not the day\'s)');
});

test('round 3 (6 Dec 2026): "Only this chart" beside the phone switch, the short legend there, whole market names in the watchlist', () => {
  const js = rd('assets/charts-pro.js'), css = rd('assets/charts-pro.css');
  assert.match(js, /function csw\(\)[\s\S]{0,900}class="cp-csw-one" data-one="1"[^>]*aria-label="Show only this chart"/, 'the switch row carries the button');
  assert.ok(js.includes("if (e.target.closest('[data-one]')) { buzz(); solo(S.act); return; }"), 'it shows the chart in use alone');
  assert.ok(css.includes('.cp-grid[data-one] .cp-ch :is(.cp-sym, .cp-tf, .cp-solo) { display: none !important; }'), 'not on the chart, so never over the legend');
  assert.ok(js.includes("c.el.toggleAttribute('data-sm', S.n > 1 && (one || C.smallCell(r.width, r.height)));"), 'the lone chart of the switch gets the short legend');
  assert.match(css, /@media \(pointer: fine\) \{ \.cp-wl-c, \.cp-wl li \{ grid-template-columns: minmax\(0, 1fr\) auto 58px; \}/, 'with a mouse the remove button takes no column');
  assert.match(css, /\.cp-wl li \.rm \{ position: absolute;[^}]*width: 58px;/, '… it floats over the day change column on hover');
});

test('round 4 (6 Dec 2026): the indicator dialog ends above the status bar, one-line names of one height, the change fades under the remove button', () => {
  const js = rd('assets/charts-pro.js'), css = rd('assets/charts-pro.css');
  assert.match(js, /function placePop\(\)[\s\S]{0,400}const st = \$\('\.cp-st'\)[^\n]*floor = sr && sr\.top > r\.bottom \? sr\.top - 4 : innerHeight;\n\s*const below = floor - r\.bottom - 14/, 'a menu stops above the status bar and scrolls inside');
  assert.ok(js.includes('<button type="button" data-add="${k}" title="${esc(C.IND[k].name)}"><span>${esc(C.IND[k].name)}</span>'), 'each name whole in its title');
  assert.ok(css.includes('.cp-pop.indp .add button { display: flex; align-items: center; min-width: 0; height: 36px;'), 'one height');
  assert.ok(css.includes('.cp-pop.indp .add button span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }'), 'one line');
  assert.ok(css.includes('@media (min-width: 701px) { .cp-pop.indp { width: 520px;'), 'room for the long names');
  assert.ok(css.includes('.cp-pop.indp .add { grid-template-columns: minmax(0, 1fr); }'), 'a phone: one list with whole names');
  assert.ok(css.includes('.cp-wl li:hover .chg, .cp-wl li:has(.rm:focus-visible) .chg { opacity: 0; }'), 'the change fades out under the remove button');
});

test('round 5 (6 Dec 2026): the indicator search on top and pinned, groups that fold on a phone, the tools menu in two lines', () => {
  const js = rd('assets/charts-pro.js'), css = rd('assets/charts-pro.css');
  assert.match(js, /pop\.innerHTML = `<h3>Indicators<\/h3><input type="search" class="find"[^`]*<div class="iw">\$\{nav\(\)\}<div class="ib"><div class="cur"\$\{lib \? ' hidden' : ''\}>/, 'the search comes first, the groups on the left; what is on the charts steps aside while it holds text');
  assert.ok(js.includes("pop.querySelector('.cur').hidden = lib;"), 'typing filters at once');
  assert.match(js, /<details class="grp" data-g="\$\{on\}"\$\{m \|\| !\(PHONE\.matches \|\| UP\(\)\) \|\| cat !== 'all' \|\| gOpen\.has\(on\) \? ' open' : ''\}><summary>\$\{h\} <small>\$\{g\.length\}<\/small><\/summary>/, 'groups fold on a phone, open on a desktop and while searching');
  assert.ok(js.includes("if (pop.tg) pop.removeEventListener('toggle', pop.tg, true);"), 'one toggle listener, not one per opening');
  assert.match(css, /#cp-pop\.indp \.find \{ position: sticky; top: -8px;[^}]*background: var\(--au-solid/, 'pinned, on a solid ground');
  assert.ok(css.includes('#cp-pop.indp .find { top: -22px;'), '… under the phone sheet\'s own padding');
  assert.match(css, /details\.grp > summary \{ min-height: 44px;/, 'a 44 px group heading on a phone');
  assert.ok(css.includes('.cp-pop.tools > button:has(> small) { display: block;') && css.includes('.cp-pop.tools > button > small { display: block;'), 'a tool\'s line sits under its name');
  assert.ok(css.includes('.cp-pop.tools > button.lk::after { position: absolute;'), 'a guest\'s lock beside the name');
});

test('round 6 (6 Dec 2026): indicators fold to one row, the Markup in two columns, live while off, and on a phone\'s More sheet', () => {
  const js = rd('assets/charts-pro.js'), css = rd('assets/charts-pro.css');
  assert.ok(js.includes('<button type="button" class="hd" data-open="${j}" aria-expanded="${op}"'), 'each indicator on the charts is one row that opens');
  assert.ok(js.includes('const gOpen = new Set(), openJ = new Set();') && js.includes('if (openJ.has(j)) openJ.delete(j); else openJ.add(j); paint();'), 'a tap opens or folds it');
  assert.ok(js.includes('S.ind.splice(+d.dataset.del, 1); openJ.clear();'), 'a removal forgets which rows were open (the places move)');
  assert.ok(js.includes('const sumOf = (x) =>'), 'the folded row says its settings in short');
  assert.ok(css.includes('.cp-pop.indp li:not(.open) .set { display: none; }'), 'a folded row hides its fields');
  assert.ok(css.includes('@media (pointer: coarse) { .cp-pop.indp .hd { min-height: 44px; } }'), '44 px to tap on a phone');
  assert.ok(js.includes('<div class="mk-cols"><div class="mk-c">') && js.includes('<div class="mk-c"><h4>Other layers</h4>'), 'the Markup menu in two columns');
  assert.ok(css.includes('@media (min-width: 701px) { .cp-pop.menu.mk { width: 640px;') && css.includes('.cp-pop.mk .mk-cols { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);'), '… on a desktop only');
  assert.ok(!js.includes("${S.mk.on ? '' : 'disabled'}"), 'with the markup off the layers are not disabled');
  assert.ok(js.includes("if (!S.mk.on) { S.mk.on = true; e.target.checked = true; pop.querySelector('[data-mk=\"on\"]').checked = true; }"), 'ticking a layer switches the markup on');
  assert.ok(js.includes('<p class="mk-hint" aria-live="polite">${hint()}</p>'), 'a line under the switch says what it does');
  assert.ok(js.includes("{ k: 'mk', cls: 'mkm', phone: () => MK && `Markup: breaks, zones, the market cycle") && js.includes('run: (a) => openMk(a) }'), 'a phone reaches the Markup from More (guests get the sign-in prompt in openMk)');
  assert.ok(css.includes('.cp-pop.mk label input { flex: none; }'), 'a two-line layer keeps a full-size box');
});

test('round 7 (6 Dec 2026): the phone Markup sheet pins its switch and folds the Meridian layers; an empty chart waits in a card', () => {
  const js = rd('assets/charts-pro.js'), css = rd('assets/charts-pro.css');
  assert.ok(js.includes('<div class="mk-top"><label class="mk-on">'), 'the switch and its line in one block');
  assert.ok(css.includes('#cp-pop.mk .mk-top { position: sticky; top: -22px;'), '… pinned on top of the phone sheet');
  assert.ok(js.includes(`<details class="mk-g"\${PHONE.matches || UP() ? '' : ' open'}><summary>Meridian layers <small class="mk-n">\${cnt()}</small></summary>`), 'the Meridian layers fold on a phone, open on a desktop');
  assert.ok(js.includes("pop.querySelector('.mk-n').textContent = cnt();"), 'the count follows each tick');
  assert.ok(css.includes('@media (min-width: 701px) { .cp-pop.mk details.mk-g > summary { pointer-events: none;'), 'a desktop does not fold them');
  assert.ok(js.includes("else say(c, c.bars.length ? '' : `Loading ${mk(c).label} ${tfOf(c).l}…`, 'wait');"), 'a load waits in a card');
  assert.ok(js.includes("'Still waiting for the price feed. A slow connection can take a few seconds.'"), '… that says so when the feed is slow');
  assert.ok(js.includes("$('.cp-retry', m).onclick = () => { clearTimeout(c.retryT); load(c); };") && js.includes('c.retryT = setTimeout('), 'a failed read offers Try now beside the retry');
  assert.ok(!/cp-msg card\b/.test(js) && js.includes("m.className = 'cp-msg mcard ' + kind;"), 'not the shared .card class: its button rule would wash the button out');
  assert.ok(js.includes('<i class="cp-prog" aria-hidden="true"><b></b></i>') && css.includes('animation: cp-prog 10s cubic-bezier(.1, .7, .2, 1) forwards;'), 'a bar that fills once (nothing loops on the page)');
});

test('round 8 (6 Dec 2026): the time axis names the day, and a phone\'s level tags sit in the plot, off the price scale', async () => {
  const js = rd('assets/charts-pro.js'), css = rd('assets/charts-pro.css');
  const core = rd('assets/cp-core.js');
  const t = Date.UTC(2026, 11, 4, 14, 5, 9) / 1000;   // Fri 4 Dec 2026 14:05:09, already on the viewer's clock
  const run = new Function('t', 'type', core.slice(core.indexOf('  const DOW = '), core.indexOf('  const TICK_CHARS')) + 'return tickLabel(t, type);');
  assert.equal(run(t, 2), 'Fri 4 Dec'); assert.equal(run(t, 1), 'Dec 2026'); assert.equal(run(t, 0), '2026'); assert.equal(run(t, 3), '14:05'); assert.equal(run(t, 4), '14:05:09');
  assert.equal(run('2026-12-04', 2), null, 'a time the chart does not hand as a number keeps its own label'); assert.equal(run(t, 9), null);
  for (let d = 0; d < 7; d++) assert.ok(run(Date.UTC(2026, 11, 14 + d) / 1000, 2).length <= 10, 'every day label fits the spacing the axis is told');
  assert.ok(core.includes('const TICK_CHARS = 10;') && /const api = \{ noStream, tickLabel, [^}]*TICK_CHARS,/.test(core), 'exported');
  assert.ok(js.includes('tickMarkFormatter: (t, type) => C.tickLabel(c && type > 2 ? trueT(c, t) : t, type), tickMarkMaxCharacterLength: C.TICK_CHARS'), 'the axis uses it and spaces its labels for it');
  assert.ok(js.includes('axisLabelVisible: !ph') && js.includes("title: '' })); c.lvT.push({ price, t: ph ? short : title });"), 'on a phone the level line keeps no scale label');
  assert.ok(js.includes("add(d.prevHigh, 'Prev day high', 'Prev high'); add(d.prevLow, 'Prev day low', 'Prev low'); add(d.open, 'Day open', 'Open');"), 'short words, not letters');
  assert.ok(js.includes('function tagPaint(c)') && js.includes('`right:${ps + 4}px`') && js.includes('if (top < last) top = r.y + 2;'), 'the tag sits left of the scale, above its line or below when two would touch');
  assert.ok(js.includes('<div class="cp-lvt" aria-hidden="true"></div>') && css.includes('.cp-lvt { grid-area: 1 / 1; position: relative; z-index: 2; pointer-events: none;'), 'a layer over the chart that never takes a touch');
  assert.ok(/if \(c\.lvT[^)]*\) tagPaint\(c\);/.test(js) && /if \(c\.plus \|\| c\.idea \|\| c\.fills \|\| c\.lvT[^)]*\) sessSoon\(c\);/.test(js), 'the tags follow a tick and a drag of the scale');
  assert.ok(js.includes("CELLS.forEach((c) => { if (c && c.bars.length) levels(c); });"), 'turning a tablet or resizing across 700 px redraws the levels the right way');
});

test('round 9 (6 Dec 2026): the last price never half-hides a scale number on a phone, the crosshair says the day, the toolbar fits from 701 px', () => {
  const js = rd('assets/charts-pro.js'), css = rd('assets/charts-pro.css'), core = rd('assets/cp-core.js');
  const fns = core.slice(core.indexOf('  const DOW = '), core.indexOf('  const TICK_CHARS'));
  const run = new Function(fns + 'return { tickLabel, crossLabel, scaleTicks };')();
  const t = Date.UTC(2026, 11, 4, 18, 0, 30) / 1000;
  assert.equal(run.crossLabel(t, 3600), 'Fri 4 Dec 18:00'); assert.equal(run.crossLabel(t, 86400), 'Fri 4 Dec 2026'); assert.equal(run.crossLabel(t, 30), 'Fri 4 Dec 18:00:30'); assert.equal(run.crossLabel('x', 60), '');
  assert.deepEqual(run.scaleTicks(3765, 3812, 150), [3770, 3780, 3790, 3800, 3810], '10 a step where 30 px is 9.4');
  assert.deepEqual(run.scaleTicks(3300, 3920, 372), [3300, 3350, 3400, 3450, 3500, 3550, 3600, 3650, 3700, 3750, 3800, 3850, 3900], '50 a step');
  assert.deepEqual(run.scaleTicks(26640, 26960, 400), [26650, 26675, 26700, 26725, 26750, 26775, 26800, 26825, 26850, 26875, 26900, 26925, 26950], '2.5 times ten');
  for (const [lo, hi, px] of [[1.08, 1.09, 600], [0.5, 120000, 700], [3600, 3601, 640]]) { const k = run.scaleTicks(lo, hi, px); assert.ok(k.length && k.length <= px / 30 + 1, 'never closer than 30 px'); }
  assert.deepEqual(run.scaleTicks(5, 5, 100), []);
  assert.ok(core.includes('const api = { noStream, tickLabel, crossLabel, scaleTicks, TICK_CHARS,'), 'exported');
  assert.ok(js.includes('localization: { timeFormatter: (x) => C.crossLabel(trueT(c, x), t.sec) }'), 'the crosshair uses it for the timeframe in use');
  assert.ok(js.includes("const lpOwn = (c) => !c.shooting && (TIGHT.matches || UP()) && !S.pct && !S.log && !c.over && !c.cmpS && ty(c) !== 'heikin' && !c.replay;"), 'a phone (either way up since round 13), candles on a plain price scale');
  assert.ok(js.includes("c.chart.priceScale('right').applyOptions({ textColor: own ? 'rgba(0, 0, 0, 0)' : LK.faint });") && js.includes('lastValueVisible: own ? false : candleOpts().lastValueVisible'), 'the chart\'s own numbers and label give way, and come back on a wider screen');
  assert.ok(js.includes('(ly != null && Math.abs(y - ly) < 18 * z) || (c.chY != null && Math.abs(y - c.chY) < 18 * z)) continue;'), 'a number the last price or the crosshair would touch is left out whole');
  assert.ok(js.includes('chart.subscribeCrosshairMove((q) => { if (!c.lpOwn) return;'), 'the numbers follow the crosshair');
  assert.ok(css.includes('@media (min-width: 701px) and (max-width: 1279px) { .cp-bar #ms-sa-btn .sa-bl, .cp-bar .cp-acct-b .cp-acct-n, .cp-bar .cp-acct-b svg { display: none; }'), 'a toolbar that fits from 701 px');
});

test('round 10 (6 Dec 2026): the crosshair price label wins on a phone, the toolbar fits a tablet', () => {
  const js = rd('assets/charts-pro.js'), css = rd('assets/charts-pro.css'), html = rd('charts-pro.html');
  assert.ok(js.includes('!(c.chY != null && Math.abs(c.chY - ly) < 22 * z)'), 'the last-price tag is left out whole while the crosshair label meets it');
  assert.ok(html.includes('id="cp-b-more"') && html.includes('aria-label="More" aria-haspopup="menu"'), 'a More button on the toolbar');
  assert.ok(js.includes("$('#cp-b-more').addEventListener('click', (e) => openBarMore(e.currentTarget));") && js.includes('openBarMore = (anchor) => moreMenu(anchor, true)'), 'it opens the menu');
  assert.ok(js.includes("getComputedStyle(e).display === 'none'"), 'the menu lists only the buttons hidden at that width');
  for (const id of ['#cp-b-rp', '#cp-b-shot', '#cp-b-look', '#cp-b-theme', '#cp-b-pop', '#cp-b-focus', '#cp-b-fs', '#cp-b-help']) assert.ok(js.includes(`tb: '${id}'`), id + ' can be reached from More');
  assert.ok(css.includes('#cp-b-more { display: none; }'), 'hidden on a phone and a wide screen');
  assert.ok(css.includes('@media (min-width: 701px) and (max-width: 1279px) {\n  .cp-bar #cp-b-more { display: inline-flex; }'), '701 to 1279 px');
  assert.ok(css.includes('@media (min-width: 701px) and (max-width: 1100px) { .cp-bar :is(#cp-b-sync, #cp-b-rp, #cp-b-shot, #cp-b-look) { display: none; } }'), 'to 1100 px');
  assert.ok(css.includes('@media (min-width: 701px) and (max-width: 900px) { .cp-bar .cp-lay { display: none; } }'), 'to 900 px the layouts');
  assert.ok(css.includes('@media (pointer: coarse) and (min-width: 1280px) and (max-width: 1439px)'), 'a large tablet on its side');
  const tiers = css.slice(css.indexOf('#cp-b-more { display: none; }'), css.indexOf('/* round 16 (6 Dec 2026)'));   // round 16's hidden words (1 px) and checkboxes are no buttons
  assert.ok(!/min-height:\s*(?:[0-2]?\d|3[01])px|height:\s*(?:[0-2]?\d|3[01])px/.test(tiers), 'no button made smaller than 32 px');
});

test('round 11 (6 Dec 2026): the phone More sheet and the tablet More menu are one list, a handler and a label for every action', () => {
  const js = rd('assets/charts-pro.js'), css = rd('assets/charts-pro.css'), html = rd('charts-pro.html');
  const a = js.indexOf('  const MORE_ACTS = ['), z = js.indexOf('\n  ];\n', a);
  assert.ok(a > 0 && z > a, 'the list is in the page script');
  const acts = new Function('tapBar', 'return [' + js.slice(a + '  const MORE_ACTS = ['.length, z) + '];')((sel) => () => sel);
  const keys = acts.map((x) => x.k);
  assert.equal(new Set(keys).size, keys.length, 'one entry an action');
  for (const x of acts) {
    assert.ok(typeof x.k === 'string' && x.k, 'a key');
    assert.ok(typeof x.run === 'function' || typeof x.change === 'function', x.k + ' has a handler');
    const lab = (v) => (typeof v === 'string' && v.trim().length > 0) || typeof v === 'function';
    assert.ok(lab(x.phone) || lab(x.tbLabel), x.k + ' has a label');
    if (x.tb) assert.ok(lab(x.tbLabel || x.phone), x.k + ' has a label on a tablet');
    if (x.kind === 'row') assert.ok(typeof x.opts === 'function' && x.opts(false).length && x.opts(true).length && x.head, x.k + ' lists its choices under a heading');
    if (x.kind === 'check') assert.ok(typeof x.on === 'function' && typeof x.change === 'function', x.k + ' says whether it is on and reacts to a tick');
    if (x.tb) assert.ok(html.includes(`id="${x.tb.slice(1)}"`), x.tb + ' is a toolbar button');
  }
  for (const id of ['#cp-b-pop', '#cp-b-focus', '#cp-b-fs', '#cp-b-help', '#cp-b-theme', '#cp-b-sync', '#cp-b-rp', '#cp-b-shot', '#cp-b-look', '#cp-lay'])
    assert.ok(acts.some((x) => x.tb === id), id + ', hidden on a tablet, is in the list');
  const openCalls = [];
  const pine = new Function('tapBar', 'window', 'openInd', 'return [' + js.slice(a + '  const MORE_ACTS = ['.length, z) + '];')(
    (sel) => () => sel, {CPS:{}}, (...args) => openCalls.push(args)
  ).find(x => x.k === 'mobile-pine');
  assert.equal(pine.phone(), 'Pine Editor');
  const trigger = {};
  pine.run(trigger);
  assert.deepEqual(openCalls, [[trigger, null, true]], 'More opens the existing editor from its trigger');
  assert.deepEqual(acts.filter((x) => x.phone).map((x) => x.k), ['mobile-market', 'mobile-pine', 'mobile-replay', 'phone-canvas', 'range', 'lay', 'mk', 'ideas', 'type', 'look', 'auto', 'shot', 'link', 'alerts', 'strat', 'sync', 'tz', 'tools', 'twin', 'updates', 'log', 'say', 'wake', 'install', 'help', 'desk'], 'the phone keeps its lines, in their order (round 19 adds say; 15 Dec 2026 adds alerts and the strategy tester; 24 Dec 2026 the switch of views)');
  assert.ok(js.includes('const openMore = (anchor) => moreMenu(anchor, false), openBarMore = (anchor) => moreMenu(anchor, true);'), 'both menus draw from it');
  assert.ok(js.includes('x.run(anchor, b);') && js.includes('x.change(e.target);'), 'each action runs its own handler');
  assert.ok(!/\/\/[^\n]*else if \(m === '/.test(js), 'no handler left behind a comment (Colours, Tools and Fit did nothing on a phone)');
  assert.ok(css.includes('@media (min-width: 701px) and (max-width: 1279px) and (pointer: fine) {\n  .cp-bar :is(.cp-b, .cp-lay button) { height: 32px; } .cp-bar .cp-b.ic, .cp-bar .cp-lay button { width: 32px; }'), 'with a mouse the buttons are 32 px from 701 px (to 1279 px since round 12)');
});

test('round 12 (6 Dec 2026): the dates of rounds 7 to 11, the brand link on a tablet, 32 px to 1279 px with a mouse, a solid phone legend', () => {
  const js = rd('assets/charts-pro.js'), css = rd('assets/charts-pro.css'), core = rd('assets/cp-core.js'), me = rd('tests/charts-pro.test.mjs'), notes = rd('docs/notes/charts.md');
  for (const [f, s] of [['charts-pro.js', js], ['charts-pro.css', css], ['cp-core.js', core]]) assert.ok(!s.includes('7 Dec 2026'), f + ': these rounds were made on 6 Dec 2026');
  for (const r of [7, 8, 9, 10, 11]) assert.ok(me.includes(`test('round ${r} (6 Dec 2026)`), `round ${r} is dated 6 Dec`);
  const pro = notes.slice(notes.indexOf('## Charts Pro: the phone Markup sheet'));
  assert.ok(pro.length > 100 && !/^## .*\(7 Dec 2026\)$/m.test(pro), 'no Charts Pro heading from round 7 on says 7 Dec');
  assert.ok(css.includes('@media (min-width: 701px) and (pointer: coarse) { .cp-bar .cp-brand { min-height: 44px; min-width: 44px; justify-content: center; } }'), 'the brand link is a 44 px target on a tablet');
  assert.ok(css.includes('@media (min-width: 701px) and (max-width: 1279px) and (pointer: fine) {'), 'with a mouse the 32 px buttons reach 1279 px, where More still shows');
  assert.ok(css.includes('@media (max-width: 700px) { .cp-lg span, .cp-il div { background: color-mix(in srgb, var(--au-bg) 90%, transparent); } }'), 'a line on the chart does not run through the legend on a phone');
});

test('round 13 (6 Dec 2026): one price format a market, 32 px buttons with a mouse from 1280 px, a phone on its side', () => {
  const js = rd('assets/charts-pro.js'), css = rd('assets/charts-pro.css');
  const a = js.indexOf('  function pxFmt(c) {'), line = js.slice(a, js.indexOf('\n', a));
  assert.ok(line.includes("type: 'custom'") && line.includes('formatter: (v) => scalePrice(v, d)') && js.includes("const scalePrice = (v,d) => C.fmtPx(v,d).replace(/,/g,'')") && line.includes('const d = mk(c).dec;'), 'the scale keeps market precision and drops only grouping commas');
  assert.ok(!/px >= 1000/.test(line), 'no decimals dropped above 1,000');
  assert.ok(js.includes('c.series.applyOptions({ priceFormat: pxFmt(c) });'), 'a new market takes the format at once');
  assert.ok(js.includes('dec = mk(c).dec, f = (v) => C.fmtPx(v, dec)') && !js.includes('toFixed(dec)}</'), 'the page-drawn scale numbers, last price and level tags too');
  for (const [v, d, want] of [[3794.59, 3, '3,794.590'], [1.0827, 5, '1.08270'], [160.726, 3, '160.726'], [26887.1, 1, '26,887.1']]) assert.equal(C.fmtPx(v, d), want);
  assert.equal(C.BY.xau.dec, 3); assert.equal(C.BY.eurusd.dec, 5); assert.equal(C.BY.usdjpy.dec, 3); assert.equal(C.BY.nas100.dec, 1);
  assert.ok(css.includes('@media (min-width: 1280px) and (pointer: fine) {\n  .cp-bar :is(.cp-b, .cp-lay button) { height: 32px; } .cp-bar .cp-b.ic, .cp-bar .cp-lay button { width: 32px; }'), 'a mouse from 1280 px: 32 px buttons');
  assert.ok(js.includes("const TIGHT = matchMedia(handset?'all':'(max-width: 700px), (max-height: 500px) and (pointer: coarse)');"), 'a short touch screen counts as a phone for the scale');
  assert.ok(js.includes('const ph = TIGHT.matches || UP(); c.lvT = [];'), 'the levels tag in the plot there');
  assert.ok(js.includes("TIGHT.addEventListener('change',"), 'turning the phone redraws the levels');
});

test('round 14 (6 Dec 2026): a phone on its side, a 40 px toolbar, the watchlist beside the chart, a solid legend', () => {
  const css = rd('assets/charts-pro.css');
  const q = '@media (min-width: 701px) and (max-height: 520px) and (orientation: landscape) and (pointer: coarse) {';
  const a = css.indexOf(q); assert.ok(a > 0, 'a block for a phone on its side');   // round 14's own block (round 20 adds a later one)
  const blk = css.slice(a, css.indexOf('\n}', a));
  assert.ok(blk.includes('gap: 0 6px;'), 'no gap for the rows left empty');
  assert.ok(blk.includes('body.cp .cp-bar :is(.cp-b, .cp-lay button, .cp-brand, .cp-acct-b, #ms-sa-btn) { height: 40px; min-height: 40px; }'), 'one 40 px toolbar row');
  assert.ok(blk.includes('body.cp .cp-bar :is(.cp-b.ic, .cp-lay button, .cp-brand, .cp-acct-b) { width: 40px; min-width: 40px; }') && blk.includes(':is(#cp-b-tf, #ms-sa-btn) { min-width: 40px;'), '40 x 40 px targets');
  assert.ok(!/(?:min-)?(?:height|width):\s*(?:[0-3]?\d)px/.test(blk.replace(/248px|276px/g, '')), 'nothing under 40 px');
  assert.ok(blk.includes('body.cp .cp-wl { position: static; inset: auto; width: 276px;'), 'the watchlist is a side sheet beside the chart, the price scale in view (round 20 lays it over the chart instead)');
  assert.ok(blk.includes('body.cp .cp-wl-n { display: none; }'), 'no footer note there');
  assert.ok(css.includes('@media (max-height: 520px) and (orientation: landscape) and (pointer: coarse) { .cp-lg span, .cp-il div { background: color-mix(in srgb, var(--au-bg) 90%, transparent); } }'), 'the legend is near solid there');
});

test('round 15 (6 Dec 2026): the drawing rail says it has more, the selected timeframe in the accent, the day change on a narrow phone', () => {
  const js = rd('assets/charts-pro.js'), css = rd('assets/charts-pro.css');
  assert.ok(js.includes('function railCues() {') && js.includes('tips(); railCues();'), 'the rail gets its arrows when the page is wired');
  assert.ok(js.includes("'More tools above'") && js.includes("'More tools below'"), 'each arrow says what it does');
  assert.ok(js.includes("getComputedStyle(list).flexDirection === 'column'"), 'a rail that runs across shows none');
  assert.ok(js.includes("rail.scrollBy({ top: dir * Math.max(80, rail.clientHeight - 96)"), 'an arrow scrolls a page');
  assert.ok(js.includes(`list.querySelector('[data-dt][aria-pressed="true"]:not([data-dt=""])')`), 'the tool in use is kept in view');
  assert.ok(css.includes('.cp-rs { position: sticky;') && css.includes('height: 40px;') && css.includes('.cp-rs.up { top: -6px; margin: -6px 0 -34px;') && css.includes('.cp-rs.dn { bottom: -6px; margin: -34px 0 -6px;'), '40 px arrows that take no room in the list');
  assert.ok(css.includes('html:root:root:root:root:root:root:root:root:root:root:root body #cp-tfs > button[aria-pressed="true"]:not(#hz-a):not(#hz-b) {'), 'the timeframe row outranks the white pill');
  const soft = rd('assets/soft.css'), haze = soft.slice(soft.indexOf('html:root:root:root:root:root:root:root:root:root:root body:not([data-astraea-native]) :is([role="tablist"]'));
  assert.ok(haze.length > 0 && haze.includes('[role="group"] > button[aria-pressed="true"]'), 'the site-wide pill it outranks is still there for the other groups');
  const tf = css.slice(css.indexOf('body #cp-tfs > button[aria-pressed="true"]'));
  assert.ok(tf.includes('color: var(--au-accent) !important; box-shadow: inset 0 0 0 1.5px var(--au-accent) !important;'), 'an accent ring and ink');
  // the ring against the row, both looks: the accents the site uses (soft.css) against the darkest and lightest row backgrounds measured
  const L = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const cr = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  assert.ok(cr('#96b0ec', '#0d1321') >= 3 && cr('#0d2a6e', '#e6e9f2') >= 3, 'over 3:1');
  assert.ok(css.includes('@media (max-width: 430px) { .cp-bar > .cp-px { flex-direction: column;') && !css.includes('@media (max-width: 430px) { .cp-bar > .cp-px i { display: none; } }'), 'the day change sits under the price on a narrow phone');
});

test('round 16 (6 Dec 2026): the market name whole on a narrow phone, the rail\'s names on touch, the popovers by keyboard', () => {
  const js = rd('assets/charts-pro.js'), css = rd('assets/charts-pro.css'), html = rd('charts-pro.html');
  // 1. the guest's Sign in: a person mark with the words kept for a screen reader; up to 360 px a 44 px round button; the name never shrinks
  assert.ok(/id="cp-b-in"[^>]*><svg class="cp-in-i"[^>]*aria-hidden="true"[\s\S]*?<span class="cp-in-t">Sign in<\/span><\/a>/.test(html), 'the button keeps its words');
  assert.ok(css.includes('.cp-bar .cp-in-b .cp-in-i { display: none; }') && css.includes('@media (max-width: 700px) { .cp-bar > #cp-b-sym { flex-shrink: 0; } }'), 'the mark only when narrow; the name keeps its width');
  const n360 = css.slice(css.indexOf('@media (max-width: 360px) {'));
  assert.ok(n360.includes('.cp-bar > #cp-b-in:not([hidden]) { width: 44px; height: 44px;') && n360.includes('.cp-bar .cp-in-b .cp-in-t { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0);'), 'a 44 px button, the words hidden only from sight');
  assert.ok(css.includes('@media (max-width: 340px) {\n  .cp-bar > #cp-b-sym { font-size: 15px;'), 'a size smaller at 320 px');
  // 2. the rail's names on touch, in charts-pro.js (ms-draw.js untouched): a tap shows the name, a held press shows it and picks nothing
  const tips = js.slice(js.indexOf('  function tips() {'), js.indexOf('  // the More list (6 Dec 2026, round 11)'));
  assert.ok(tips.includes("hold = setTimeout(() => { if (show(b, true)) held = true; }, 450);"), 'a press held for 450 ms');
  assert.ok(tips.includes("rail.addEventListener('click', (e) => { if (held) { held = false; e.preventDefault(); e.stopPropagation(); } }, true);"), 'the held press picks no tool');
  assert.ok(tips.includes('show(b, true)) later(1400);') && tips.includes("tip.classList.toggle('touch', !!touch);"), 'a tap shows the name for a moment');
  assert.ok(!rd('assets/ms-draw.js').includes('cp-tip'), 'the shared strip is not edited');
  assert.ok(css.includes('#cp-rail #ms-dr-bar button { -webkit-touch-callout: none;'), 'no callout of the phone\'s own');
  // 3. the popovers: a labelled dialog that takes the focus, keeps Tab inside, keeps the focus when drawn again, gives it back on close
  assert.ok(html.includes('<div class="cp-pop" id="cp-pop" role="dialog" tabindex="-1" hidden></div>'), 'a dialog that can hold the focus');
  assert.ok(js.includes("kb = (!!anchor && anchor.matches && anchor.matches(':focus-visible'))") && js.includes('const first = kb && popFocusables()[0]; (first || pop).focus({ preventScroll: true });'), 'focus moves in on open');
  assert.ok(js.includes("pop.setAttribute('aria-label', (h && h.textContent.trim())"), 'named by its title');
  assert.ok(js.includes("pop.addEventListener('keydown', (e) => { if (e.key !== 'Tab' || pop.hidden) return;"), 'Tab stays inside');
  assert.ok(js.includes('if (back && back.isConnected && back.getClientRects().length) back.focus({ preventScroll: true }); };') && js.includes('closePop(true); }, true);'), 'the focus goes back to its button, but not after a press elsewhere');
  assert.ok(js.includes('const paint = () => keepFocus(() => { const K = S.col') && js.includes("const paint = () => keepFocus(() => { const f = pop.querySelector('.find')"), 'Colours and Indicators keep the focus when drawn again');
  assert.ok(css.includes('#cp-pop.indp:not(.scr) .find { box-shadow: none; }') && js.includes("pop.onscroll = () => pop.classList.toggle('scr', pop.scrollTop > 0);"), 'the search\'s cover no longer hides the sheet\'s title');
  assert.ok(css.includes('body #cp-pop.lookp .pre > button[aria-pressed="true"]:not(#hz-a):not(#hz-b) {'), 'the chosen look is no white pill');
});

test('round 17 (6 Dec 2026): the other pressed choices in the accent, the market search by keyboard, a narrow phone on its side', () => {
  const js = rd('assets/charts-pro.js'), css = rd('assets/charts-pro.css'), html = rd('charts-pro.html');
  // 1. the white pill gone from the number of charts, the script editor's language and the More sheet's rows (soft.css untouched)
  assert.ok(css.includes('html:root:root:root:root:root:root:root:root:root:root:root body :is(#cp-lay, #cp-ranges, .cp-sc .lang, #cp-pop .row) > button[aria-pressed="true"]:not(#hz-a):not(#hz-b) {'), 'outranks the white pill (round 18 adds the ranges)');
  assert.ok(rd('assets/cp-scripts.js').includes('<div class="lang" role="group" aria-label="Language">') && html.includes('id="cp-lay" role="group"'), 'the two groups it covers');
  assert.ok(js.includes('<div class="row" role="group" aria-label="${x.head}">'), 'the More sheet\'s rows are named groups');
  // 2. a sheet opened from a line of another by the keyboard starts on its first control
  assert.ok(js.includes("(!pop.hidden && pop.contains(ae) && ae !== pop && ae.matches(':focus-visible'))"), 'More, then Markup, by keyboard');
  // 3. the market search: a modal combobox and its listbox, the focus back to its opener, Tab kept, Escape stops there, arrows wrap
  assert.ok(html.includes('role="dialog" aria-modal="true" aria-labelledby="cp-pal-h"') && html.includes('role="combobox" aria-autocomplete="list" aria-controls="cp-pal-list" aria-expanded="false"') && html.includes('<ul id="cp-pal-list" role="listbox" aria-label="Results"></ul>'), 'combobox and listbox');
  assert.ok(js.includes('<li role="option" id="cp-pal-o${j}" data-j="${j}"') && js.includes("palIn.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' });"), 'the selected row is read out and kept in view');
  assert.ok(js.includes("palBack = a && a !== document.body && !pal.contains(a) ? a : null;") && js.includes('const b = palBack; palBack = null; if (b && b.isConnected && b.getClientRects().length) b.focus({ preventScroll: true }); };'), 'the focus goes back');
  assert.ok(js.includes("else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePal(); } else if (e.key === 'Tab') e.preventDefault();"), 'Escape closes the search only; Tab stays');
  assert.ok(js.includes('palSel = st === 1 ? (palSel + d + n) % n : Math.max(0, Math.min(n - 1, palSel + d));'), 'the arrows wrap, a page moves five');
  // 4. a phone on its side under 701 px: no timeframe row, a 44 px tab bar
  const side = css.slice(css.indexOf('@media (max-width: 700px) and (max-height: 500px) and (orientation: landscape) and (pointer: coarse) {'));
  assert.ok(side.includes('.cp-app .cp-tfs { display: none; }') && side.includes('.cp-tabs button { display: flex; align-items: center; justify-content: center; gap: 6px; min-height: 44px;'), 'the chart gets the room');
});

test('round 18 (6 Dec 2026): the range in use, the script editor on a phone, arrow keys in the menus', () => {
  const js = rd('assets/charts-pro.js'), css = rd('assets/charts-pro.css'), html = rd('charts-pro.html'), sc = rd('assets/cp-scripts.js');
  // 1. the range in use is pressed (accent), let go when the chart is moved or loads another market or timeframe
  for (const d of [1, 5, 30, 90, 180, 365, 0]) assert.ok(html.includes(`<button type="button" data-d="${d}" aria-pressed="false">`), 'range ' + d + ' is a toggle');
  assert.ok(js.includes('const c = act(), B = shown(c); if (!B.length) return; c.rng = days; rngMark();') && js.includes("rngMark();\n") || js.includes('=== S.lay))); rngMark();'), 'set by range() and drawn with the bar');
  assert.ok(js.includes("el.addEventListener('wheel', () => { lead = i; rngOff(i); }") && js.includes('Math.hypot(e.clientX - x0, e.clientY - y0) > 6) { x0 = null; rngOff(i); }'), 'a wheel or a drag lets it go');
  assert.ok((js.match(/CELLS\[i\]\.rng = null; load\(CELLS\[i\]\)/g) || []).length === 2, 'another market or timeframe lets it go');
  assert.ok(js.includes("on: (n) => !!act() && act().rng === n,"), 'the More sheet marks it too');
  assert.ok(css.includes(':is(#cp-lay, #cp-ranges, .cp-sc .lang, #cp-pop .row) > button[aria-pressed="true"]'), 'in the accent, not the white pill');
  // 2. One chart / Two charts on one line
  assert.ok(css.includes('.cp-pop .row button { white-space: nowrap; }') && css.includes('.cp-pop.more .row[aria-label="Charts"] { grid-template-columns: repeat(2, minmax(0, 1fr)); }'), 'two a line, unwrapped');
  // 3. the script editor on a phone: above the keyboard, the code takes the rest, Check and Save at its foot
  assert.ok(sc.includes("dlg.style.setProperty('--cp-vvh', Math.round(vv.height) + 'px')") && sc.includes("dlg.classList.toggle('kb', vv.height < innerHeight * 0.8 && document.activeElement === dlg.querySelector('#cp-sc-code'));"), 'sized by the visual viewport');
  assert.ok(sc.includes("if (!matchMedia('(pointer: coarse)').matches) textarea.focus();"), 'no keyboard raised on open by touch');
  assert.ok(sc.includes('spellcheck="false" autocapitalize="off" autocorrect="off" autocomplete="off" aria-label="Code"'), 'a phone does not correct the code');
  const ph = css.slice(css.indexOf('@media (max-width: 700px), (max-height: 500px) and (pointer: coarse) {\n  dialog.cp-sc {'));
  assert.ok(ph.includes('height: var(--cp-vvh, 100dvh);') && ph.includes('dialog.cp-sc textarea { flex: 1 1 auto;') && ph.includes('dialog.cp-sc .acts { flex: none; position: sticky; bottom: 0;') && ph.includes('dialog.cp-sc.kb :is(.nm, .lrow) { display: none; }'), 'the code fills, the buttons stay');
  // 4. arrow keys in a menu; a field keeps its own
  assert.ok(js.includes("if (pop.hidden || !pop.classList.contains('menu') || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;") && js.includes("t.matches('select, textarea, input:not([type=\"checkbox\"]):not([type=\"radio\"])')"), 'Up, Down, Home, End');
});

test('round 19 (6 Dec 2026): the editor\'s example and Save, a compact draw strip, synced ranges, the chart for a screen reader', async () => {
  const js = rd('assets/charts-pro.js'), css = rd('assets/charts-pro.css'), html = rd('charts-pro.html'), sc = rd('assets/cp-scripts.js');
  // 1. the example left the Language group; 6. it asks before replacing code of one's own
  assert.ok(sc.includes('<div class="lang" role="group" aria-label="Language"><button type="button" data-lang="pine" aria-pressed="true">Pine</button>') && /id="cp-sc-more" hidden><button type="button" data-sc="ex">Load an example<\/button><button type="button" data-sc="exs">Strategy example<\/button>/.test(sc), 'the examples are in the More menu, not a language (25 Dec 2026)');
  assert.ok(sc.includes("if (!cur || cur === PY_EX.trim() || Object.values(ex).some((x) => String(x).trim() === cur)) { put(); return; }") && sc.includes("'Replace your code with the example? Your code is not kept.'"), 'own code is not wiped without asking');
  // 2. Save in the accent
  assert.ok(css.includes('html:root:root:root body dialog.cp-sc .acts .pri:not(#hz-a):not(#hz-b):not(:disabled) {') && css.includes('background: var(--au-accent) !important;'), 'no white pill');
  // 3. the draw sheet on a narrow phone on its side is a strip at the foot, nine tools a row; full width upright
  const side = css.slice(css.indexOf('html body #cp-pop.drawp { left: 0 !important;'));
  assert.ok(side.includes('#cp-pop.drawp .g { grid-template-columns: repeat(9, minmax(0, 1fr));') && side.includes('#cp-pop.drawp .how { display: none; }'), 'a compact strip');
  assert.ok(css.includes('@media (max-width: 700px) { .cp-pop.drawp { width: auto; } }'), 'full width upright');
  // 4. synced charts share the range mark
  assert.ok(js.includes('if (S.syn.range) CELLS.forEach((x) => { if (x.i < S.n) x.rng = days; }); rngMark();') && js.includes('const L = S.syn.range ? CELLS.filter((x) => x.i < S.n) : [CELLS[i]];'), 'set and let go together');
  // 5. each chart a named region; the price read only when asked
  assert.ok(js.includes("el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Chart ' + (i + 1));") && js.includes('chart${B ? \', last price \' + C.fmtPx(B[B.length - 1].close, m.dec)'), 'market, timeframe, last price');
  assert.ok(js.includes('setInterval(() => CELLS.forEach((c) => { if (c.i < S.n) ariaCell(c); }), 4000); setInterval(sayPrice, 60000);'), 'kept current, spoken each minute');
  assert.ok(js.includes("if (!el || !S.say || !c") && html.includes('<p class="cp-sr" id="cp-say" aria-live="polite" aria-atomic="true"></p>'), 'silent unless asked');
  assert.ok(js.includes(`<label><input type="checkbox" data-sw="say"`) && js.includes("{ k: 'say', kind: 'check',"), 'asked for in Candles and More');
  assert.equal(C.normState({ say: true }).say, true, 'kept'); assert.equal(C.normState({}).say, false, 'off by default');
  // the phone's chart switch in the accent
  assert.ok(css.includes('body #cp-csw .tabs > [role="tab"][aria-selected="true"]:not(#hz-a):not(#hz-b) {'), 'no white tab pill');
});

test('round 20 (6 Dec 2026): the Keys card for a screen reader, replay and the watchlist on a phone on its side, line numbers in the editor', async () => {
  const js = rd('assets/charts-pro.js'), css = rd('assets/charts-pro.css'), sc = rd('assets/cp-scripts.js');
  const r20 = css.slice(css.indexOf('/* round 20 (6 Dec 2026)'));
  // 1. the Keys card names the read-aloud switch, carries it, and says how a reader reaches the charts; a chart is a Tab stop
  assert.ok(js.includes('<h3>With a screen reader</h3>') && js.includes('<b>Read the price aloud each minute</b>') && js.includes('<dt>Tab</dt><dd>to a chart: it becomes the chart in use'), 'named and explained');
  assert.ok(js.includes("'help'); pop.onchange = (ev) => { const t = ev.target; if (t.dataset.sw !== 'say') return; S.say = t.checked; save();"), 'the switch works from the card');
  assert.ok(js.includes("el.tabIndex = 0;\n    el.addEventListener('focus', () => { if (S.act !== i && i < S.n) setAct(i); ariaCell(CELLS[i]); });") && r20.includes('.cp-cell:focus-visible { outline: 2px solid var(--au-accent);'), 'Tab reaches a chart, with a ring');
  // 2. replay on its side: from the chart's left edge, Exit a ✕ that keeps its name, 44 px buttons, a touch note without keys
  const rp = r20.slice(r20.indexOf('@media (max-height: 520px) and (orientation: landscape) and (pointer: coarse) {\n  .cp-rp'));
  assert.ok(rp.includes('.cp-rp { left: 8px; transform: none; max-width: calc(100% - 96px); }') && rp.includes('.cp-rp button { min-width: 44px;') && rp.includes('.cp-rp [data-rp="exit"] span { display: none; }'), 'clear of the price scale');
  assert.ok(!/\[data-rp="speed"\][^{]*\{[^}]*display: none/.test(r20), 'the speed stays in view');
  assert.ok(js.includes('<button type="button" data-rp="exit" aria-label="Exit replay"><i aria-hidden="true">✕</i><span>Exit replay</span></button>') && js.includes("'Replay: ▶| one candle forward, ◀ back, ▶ plays, 1× sets the pace, ✕ leaves.'"), 'named, and told in buttons on touch');
  // 3. the watchlist on its side lies over the chart and a pick (or a tap beside it) closes it; it opens on the chart
  assert.ok(js.includes("const SIDE = matchMedia(handset?'not all':'(min-width: 701px) and (max-height: 520px) and (orientation: landscape) and (pointer: coarse)');") && js.includes('if (PHONE.matches || SIDE.matches || FULLV()) { S.wl = false; save(); bar(); }') && js.includes('|| PHONE.matches || SIDE.matches || FULLV()) S.wl = false;'), 'closes on a pick');
  assert.ok(r20.includes('body.cp .cp-wl { position: fixed;') && r20.includes('width: min(276px, 46vw);') && r20.includes('body.cp[data-wl="1"] .cp-shade { display: block;'), 'an overlay, not a column');
  // 4. line numbers beside the code, scrolled with it; "Go to line N" and a tap on a number select the line
  assert.ok(sc.includes('<div class="code"><pre class="gut" aria-hidden="true"></pre><textarea id="cp-sc-code" rows="14" wrap="off"'), 'a gutter, hidden from a reader');
  assert.ok(sc.includes("$('#cp-sc-code').addEventListener('scroll', gut); $('#cp-sc-code').addEventListener('input', gut);") && /\bg\.scrollTop\s*=\s*ta\.scrollTop;/.test(sc), 'scrolls with the code');
  assert.ok(sc.includes("b.dataset.sc = 'go'; b.dataset.ln = line; b.textContent = 'Go to line ' + line;") && sc.includes("if (a === 'go') { toLine(+t.dataset.ln); return; }") && /true, e && e\.line, e\); stop = \{ line: e && e\.line \}; if \(e && e\.line && !stay\) toLine\(e\.line\);/.test(sc), 'an error line is one tap away (Save leaves the caret, 25 Dec 2026)');
  assert.ok(/g\.style\.fontSize\s*=\s*cs\.fontSize;\s*g\.style\.lineHeight\s*=\s*cs\.lineHeight;/.test(sc), 'numbers in step with the code\'s own type');
  assert.ok(r20.includes('.cp-sc .code textarea { display: block;') && r20.includes('white-space: pre;') && r20.includes('dialog.cp-sc .code { flex: 1 1 auto; min-height: 96px; }'), 'no wrapped lines; the phone layout keeps its room');
  for (const m of r20.matchAll(/font-size:\s*([\d.]+)px/g)) assert.ok(+m[1] >= 12, 'no text under 12 px: ' + m[0]);
});

test('the strategy tester panel: a setup that folds to one line, a verdict, six figures, sections, and a Run button kept at the foot (15 Dec 2026)', () => {
  const js = rd('assets/charts-pro.js'), css = rd('assets/charts-pro.css');
  for (const k of ['st-setup', 'st-foot', 'class="vd ', 'class="tiles"', 'class="tl2 ', 'details class="sec"', 'setupLine', 'UI.setupOpen = false', 'class="seg2"', 'data-step', 'class="cmpb"', 'class="eqd '])
    assert.ok(js.includes(k), 'the page script has ' + k);
  assert.match(js, /\['warn', '!', 'Too few trades to say anything'\]/, 'the verdict names a case with few trades');
  assert.match(js, /\['neutral', '≈', 'Cannot be told from luck'\]/); assert.match(js, /\['bad', '✕', 'Loses after costs'\]/);
  assert.match(js, /data-run>Run the test<\/button>/, 'the hook the click handler reads is still there');
  for (const k of ['.strat .tiles', '.strat .vd.warn', '.strat .st-foot', 'position: sticky'])
    assert.ok(css.includes(k), 'the style sheet has ' + k);
});

test('X Charts prepares account Pine strategies on the chart timeframe without guessing point value', () => {
  const M = require('../assets/ms-script.js'), H = require('../assets/astraea-htf.js');
  const candles = Array.from({length: 48}, (_, i) => ({time: i * 900, open: 100 + i, high: 102 + i, low: 99 + i, close: 101 + i}));
  const code = [
    '//@version=6', 'strategy("HTF fixture")', 'if timeframe.period != "15"', '    runtime.error("15m only")',
    '[a, b] = request.security(syminfo.tickerid, "60", [close[1], open[1]], lookahead=barmerge.lookahead_on)',
    'plot(a)', 'plot(b)', 'plot(syminfo.pointvalue)',
  ].join('\n');
  const sc = {lang:'pine', code};
  assert.throws(() => C.runChartStrategy(M, H, sc, candles, 900, {}), /contract point value/);
  const r = C.runChartStrategy(M, H, sc, candles, 900, {pointValue: 20});
  assert.deepEqual(r.plots.slice(0, 3).map(p => p.v.slice(0, 5)), [[null,null,null,null,104], [null,null,null,null,100], [20,20,20,20,20]]);
  assert.equal(sc.code, code);
  const mql = {lang:'mql',code:'fixture'}, opts={mintick:0.01};
  assert.deepEqual(C.runChartStrategy({run: (...args) => args}, null, mql, candles, 900, opts), ['mql','fixture',candles,opts]);
  assert.match(rd('charts-pro.html'), /astraea-htf\.js[\s\S]*charts-pro\.js/);
  assert.match(rd('assets/charts-pro.js'), /C\.runChartStrategy\(window\.MS_SCRIPT, window\.AstraeaHTF/);
});

test('X Charts Pine overlays run confirmed requests and isolate market candle caches', () => {
  const {runInNewContext}=require('node:vm');
  const code='//@version=6\nindicator("Private fixture", overlay=true)\nplot(request.security(syminfo.tickerid, "60", close[1], lookahead=barmerge.lookahead_on))';
  const w={CPC:C, MS_SCRIPT:require('../assets/ms-script.js'), AstraeaHTF:require('../assets/astraea-htf.js')};
  const items=[{id:'p',code,lang:'pine',at:1},{id:'bad',code:code.replace('close[1]','close'),lang:'pine',at:1}];
  runInNewContext(rd('assets/cp-scripts.js'), {window:w,localStorage:{getItem:()=>JSON.stringify(items)}});
  const bars=Array.from({length:48},(_,i)=>({time:i*900,open:100+i,high:102+i,low:99+i,close:101+i}));
  const second=bars.map((b,i)=>i===bars.length-1 ? b : {...b,open:b.open+10,high:b.high+10,low:b.low+10,close:b.close+10});
  assert.equal(w.CPS.calc(bars,'p',null,900)[0].v[3],null);
  { // a slow script's kept answer belongs to its own candles: another market with the same times is worked out again
    let clock=0;const s={CPC:C,MS_SCRIPT:w.MS_SCRIPT,AstraeaHTF:w.AstraeaHTF};runInNewContext(rd('assets/cp-scripts.js'),{window:s,Date:{now:()=>clock+=40},localStorage:{getItem:()=>JSON.stringify(items)}});
    assert.equal(s.CPS.calc(bars,'p',null,900)[0].v[4],104);assert.equal(s.CPS.calc(second,'p',null,900)[0].v[4],114);
    const tick=bars.map((b,i)=>i===bars.length-1?{...b,close:b.close+.5}:b);s.CPS.calc(bars,'p',null,900);assert.equal(s.CPS.calc(tick,'p',null,900)[0].v[4],104);
  }
  assert.equal(w.CPS.calc(bars,'p',null,900)[0].v[4],104);
  assert.equal(w.CPS.calc(second,'p',null,900)[0].v[4],114);
  assert.ok(!w.CPS.error(bars,'bad',null,900),'a request that would show the future runs on closed candles instead');
  assert.equal(w.CPS.calc(bars,'bad',null,900)[0].v[4],104);
  assert.match(rd('assets/charts-pro.js'),/const res = C\.runChartStrategy\(/);
  assert.match(rd('assets/cp-scripts.js'),/run\(\{lang: ED\.lang, code:/);
});

test('22 Dec 2026, layouts and sync: a grid of up to nine charts, six mixed layouts, a switch for each thing the charts share', () => {
  assert.deepEqual([C.layOf('3x3').n, C.layOf('4x2').n, C.layOf('l13').n, C.layOf('b21').n], [9, 8, 4, 3]);
  for (const bad of ['4x4', '4x3', '0x1', '5x1', 'toString', '', null, 3]) assert.equal(C.layOf(bad), null, String(bad));
  for (const [id, L] of Object.entries(C.MIXED)) { assert.equal(L.a.length, L.n, id); const seen = new Set();   // every place of the grid taken once
    const rows = L.r.split(' ').length, cols = L.c.split(' ').length; for (const a of L.a) { const [r0, c0, r1, c1] = a.split('/').map(Number); for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) { assert.ok(!seen.has(r + ',' + c), id); seen.add(r + ',' + c); } }
    assert.equal(seen.size, rows * cols, id + ' leaves no hole'); }
  const old = C.normState({ n: 3, sync: false }); assert.deepEqual([old.n, old.lay], [3, 'l12'], 'a layout saved before keeps its look');
  assert.deepEqual([old.syn.cross, old.syn.time, old.syn.range, old.syn.k, old.syn.type], [false, false, false, false, true], '… and its Sync off');
  const s = C.normState({ n: 9, lay: '3x3', act: 8, syn: { k: true, tf: 'yes', type: false }, cells: [{ k: 'xau', tf: '1h', type: 'line' }, { k: 'xau', tf: '1h', type: 'pie' }] });
  assert.deepEqual([s.n, s.act, s.cells.length, s.syn.k, s.syn.tf, s.syn.type, s.cells[0].type, s.cells[1].type], [9, 8, 9, true, false, false, 'line', undefined]);
  assert.deepEqual([C.normState({ n: 2, lay: '3x3' }).lay, C.normState({ n: 16, lay: '4x4' }).lay], ['2x1', '1x1']);
});

test('22 Dec 2026, time zone: summer and winter offsets of the zone chosen, an unknown one falls back', () => {
  const jul = Date.UTC(2026, 6, 1) / 1000, dec = Date.UTC(2026, 11, 1) / 1000, h = 3600;
  assert.deepEqual([C.zoneOffset('America/New_York', jul), C.zoneOffset('America/New_York', dec), C.zoneOffset('Europe/London', jul), C.zoneOffset('UTC', jul), C.zoneOffset('Asia/Kolkata', dec)], [-4 * h, -5 * h, h, 0, 5.5 * h]);
  const sw = Date.UTC(2026, 2, 8, 7) / 1000; assert.deepEqual([C.zoneOffset('America/New_York', sw - 1), C.zoneOffset('America/New_York', sw)], [-5 * h, -4 * h], 'to the minute the clocks change');
  assert.deepEqual([C.offLabel(0), C.offLabel(-4 * h), C.offLabel(5.5 * h)], ['UTC', 'UTC−4', 'UTC+5:30']);
  assert.equal(C.normState({ tz: 'Asia/Tokyo' }).tz, 'Asia/Tokyo'); assert.equal(C.normState({ tz: 'Mars/Base' }).tz, '');
  const js = rd('assets/charts-pro.js'); assert.ok(js.includes('tfOf(c).sec >= 86400 ? 0 : TZ'), 'a daily candle keeps its date in every zone');
  assert.ok(js.includes('get TZ() { return tzOf(c); }'), 'the drawings follow the zone in use');
});

test('22 Dec 2026, the indicators window: every indicator has a group and a line, a legend line opens its own settings only', () => {
  const js = rd('assets/charts-pro.js'), G = new Set(C.IND_CATS.map(([k]) => k));
  for (const k of [...Object.keys(C.IND).filter((x) => !C.IND[x].mine), ...C.DESK_ADD]) { const I = C.IND_INFO[k]; assert.ok(I && G.has(I[0]) && I[1].length > 8, k); }
  assert.ok(js.includes("openInd($('.cp-ch', el), +r.dataset.ind)") && js.includes('const one = !editor && at != null && !!S.ind[at];'), 'the legend names the indicator');
  assert.ok(js.includes('if (one) { if (!S.ind[at]) { closePop(); return; } pop.innerHTML ='), 'one indicator, no list');
  assert.deepEqual(C.normState({ favInd: ['rsi', 'rsi', 'nope', 'custom'] }).favInd, ['rsi']);
});

test('22 Dec 2026, replay: the side it hides is shaded while a start is chosen, and an earlier candle can be chosen again', () => {
  const js = rd('assets/charts-pro.js'), css = rd('assets/charts-pro.css');
  assert.ok(js.includes('function shadePaint(c)') && js.includes('data-rp="pick"') && js.includes("j > R.at"), 'going back never shows a later candle');
  assert.match(css, /\.cp-rps \{[^}]*pointer-events: none/, 'the shade takes no click from the chart');
});
test('the second set of indicators (24 Dec 2026): hand-worked values', () => {
  const mk = (L, v = 1) => L.map((c, i) => ({ time: i * 3600, open: c - 1, high: c + 1, low: c - 1, close: c, volume: v })), out = (k, b, p) => C.IND[k].out(b, { ...Object.fromEntries(C.IND[k].p.map(([a, , d]) => [a, d])), ...p }).map((o) => o.v), up = mk(Array.from({ length: 200 }, (_, i) => 100 + i)), z = 199;
  // on a straight line an average without delay sits on the price
  for (const k of ['dema', 'tema', 'lsma']) near(out(k, up)[0][z], 299, 1e-6); near(out('smma', mk([1, 2, 3, 7]), { n: 3 })[0][3], (2 * 2 + 7) / 3); near(out('vwma', [{ ...mk([10])[0], volume: 1 }, { ...mk([10, 20])[1], volume: 3 }], { n: 2 })[0][1], 17.5);
  near(out('lsma', mk([1, 2, 6]), { n: 3 })[0][2], 5.5); near(out('roc', up, { n: 100 })[0][z], 100 * 100 / 199); near(out('mom', up)[0][z], 10); near(out('cmo', up)[0][z], 100); near(out('cmo', mk([5, 6, 5, 6, 5]), { n: 4 })[0][4], 0); near(out('uo', up)[0][z], 50, 1e-6);
  near(out('tsi', up)[0][z], 100); near(out('env', mk([100, 100]), { n: 2, k: 2 })[1][1], 102); near(out('bbp', mk([1, 1, 4]), { n: 3, k: 1 })[0][2], (4 - (2 - Math.SQRT2)) / (2 * Math.SQRT2)); near(out('bbw', mk([1, 1, 4]), { n: 3, k: 1 })[0][2], 100 * 2 * Math.SQRT2 / 2); near(out('mass', up)[0][z], 25);
  const v = out('vortex', up); near(v[0][z], 1.5); near(v[1][z], 0.5); near(out('rvgi', up)[0][z], 0.5); near(out('elder', up)[0][z] - out('elder', up)[1][z], 2); near(out('force', up)[0][z], 1); near(out('eom', up)[0][z], 20000);
  assert.deepEqual(out('ad', [{ time: 0, open: 1, high: 4, low: 0, close: 3, volume: 10 }])[0], [5]); near(out('pvt', mk([10, 11, 11], 10))[0][2], 1); near(out('cho', mk([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]))[0][10], 0);
  const c = out('crsi', up)[0][z]; near(c, 200 / 3, 0.01); near(out('gator', up)[2][z], out('smma', up, { n: 5 })[0][z - 3], 1e-6);
  // yesterday high 12, low 8, close 10: pivot 10, R1 12, S1 8, R2 14, S2 6; nothing on the first day
  const d = [{ time: 0, open: 9, high: 12, low: 8, close: 10, volume: 1 }, { time: 86400 * 2, open: 10, high: 30, low: 10, close: 20, volume: 1 }], P = out('piv', d); assert.deepEqual(P.map((x) => x[1]), [10, 12, 8, 14, 6]); assert.equal(P[0][0], null);
});

test('the four chart downloads contain the exact ordered deferred sources', () => {
  const built = rd('out/charts-pro.html');
  const source = rd('charts-pro.html');
  const hash = s => createHash('sha256').update(s).digest('hex');
  let previous = -1;
  for (const [label, first, last] of [
    ['drawing', 'ms-dialog', 'push'], ['studies', 'ms-script', 'cp-scripts'],
    ['workspace', 'cp-core', 'cp-picture'], ['canvas', 'charts-pro', 'ms-struct-assistant']
  ]) {
    const section = source.slice(source.indexOf('/assets/'+first+'.js"'),source.indexOf('/assets/'+last+'.js"')+last.length+22);
    const names = [...section.matchAll(/\/assets\/([\w-]+\.js)" defer/g)].map(m=>m[1]);
    assert.equal(names[0],first+'.js');
    assert.equal(names.at(-1),last+'.js');
    if (label === 'drawing') for (const file of ['ms-draw.js','backtest-engine.js']) assert.ok(names.includes(file));
    if (label === 'canvas') assert.deepEqual(names,['charts-pro.js','ms-paper.js','ms-phase.js','ms-struct-assistant.js']);
    const files = names.map(name=>rd('out/assets/'+name).replace(/\r\n/g,'\n'));
    const code = rd('out/assets/xc-'+label+'.js').replace(/\r\n/g,'\n');
    assert.ok(code.startsWith('/* xc-v1 '+hash(JSON.stringify(files))+' */'));
    const url = '/assets/xc-'+label+'.js?v='+hash(code).slice(0,10);
    const pos = built.indexOf('<script src="'+url+'" defer>');
    assert.ok(pos>previous && built.includes('rel="preload" as="script" href="'+url+'"'));
    previous = pos;
  }
});
