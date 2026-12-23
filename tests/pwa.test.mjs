// node --test tests/pwa.test.mjs — installable app: sw.js routing (never caches pages, API answers or /cdata), the build step
// scripts/pwa.mjs (head tags, worker version, kill switch) and the manifest / icons.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { injectHead, siteVersion, buildWorker, run } from '../scripts/pwa.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ORIGIN = 'https://aureumdesk.co.uk';
const SRC = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');

// A fake worker global: Cache Storage in memory, fetch from the test, events captured.
function loadSw(src = SRC, net = async () => ok('net')) {
  const on = {}, store = new Map(), fetched = [];
  const key = (r) => typeof r === 'string' ? new URL(r, ORIGIN).href : r.url;
  const open = async (n) => {
    if (!store.has(n)) store.set(n, new Map());
    const m = store.get(n);
    return {
      match: async (r) => m.get(key(r)),
      put: async (r, res) => { m.set(key(r), res); },
      add: async (r) => { const res = await ctx.fetch(r); if (!res.ok) throw new TypeError('bad'); m.set(key(r), res); },
      keys: async () => [...m.keys()].map((url) => ({ url })),
      delete: async (r) => m.delete(key(r)),
    };
  };
  class Req { constructor(u, o = {}) { this.url = new URL(u, ORIGIN).href; this.method = 'GET'; this.mode = 'cors'; this.headers = new Headers(); Object.assign(this, o); } }
  const self = { location: new URL(ORIGIN + '/sw.js'), addEventListener: (t, f) => { on[t] = f; }, skipWaiting: async () => {}, clients: { claim: async () => {}, matchAll: async () => [] }, registration: {} };
  const ctx = vm.createContext({ self, location: self.location, caches: { open, has: async (n) => store.has(n), keys: async () => [...store.keys()], delete: async (n) => store.delete(n),
      match: async (r) => { for (const m of store.values()) if (m.has(key(r))) return m.get(key(r)); } },
    fetch: async (r) => { fetched.push(key(r)); return net(r); }, Request: Req, Response, Headers, URL, console });
  vm.runInContext(src, ctx);
  return { ctx, on, store, fetched, Req };
}
function ok(body, { status = 200, headers = {} } = {}) {
  const r = new Response(body, { status, headers });
  Object.defineProperty(r, 'type', { value: 'basic' });
  r.clone = function () { return ok(body, { status, headers }); };
  return r;
}
const req = (u, o = {}) => ({ url: new URL(u, ORIGIN).href, method: o.method || 'GET', mode: o.mode || 'no-cors', headers: new Headers(o.headers || {}) });
const nav = (u) => req(u, { mode: 'navigate' });
async function fire(w, r) {
  const waits = []; let answer = null;
  w.on.fetch({ request: r, respondWith: (p) => { answer = p; }, waitUntil: (p) => waits.push(p) });
  const res = answer ? await answer : null; await Promise.all(waits); return res;
}
const allKeys = (w) => [...w.store.values()].flatMap((m) => [...m.keys()]);

test('routing: pages network-first, versioned assets cached, everything private or live untouched', () => {
  const { ctx } = loadSw();
  const r = (x) => ctx.route(x, ORIGIN);
  assert.equal(r(nav('/')), 'page');
  assert.equal(r(nav('/gold')), 'page');
  assert.equal(r(nav('/macro-desk.html?x=1')), 'page');
  assert.equal(r(req('/assets/bt-fx.js?v=0123456789')), 'asset');
  assert.equal(r(req('/macro-dashboard/assets/mx-page.css?v=abcdef0123')), 'asset');
  for (const x of [
    req('/assets/bt-fx.js'),                      // unversioned: HTTP revalidation only (the old stop-out sound bug)
    req('/assets/sounds/sl.mp3'),
    req('/assets/bt-fx.js?v=notahash'),
    req('/assets/x.js?v=0123456789', { headers: { range: 'bytes=0-' } }),
    req('/cdata/trades.json'), req('/cdata/ict/state.json'), nav('/cdata/users.json'),
    req('/macro-dashboard/cdata/macro/forecast.json'),
    req('/api/me'), nav('/api/bridge?f=mq5'), req('/api/notify', { method: 'POST' }),
    req('/md/bars?sym=xauusd&tf=1m'), req('/md/stream?sym=xauusd'), req('/_vercel/insights/script.js'),
    req('/app.webmanifest'), req('/icons/icon-192.png'), req('/sw.js'),
    req('https://fonts.googleapis.com/css2?family=Figtree'), nav('https://example.com/'),
    req('/assets/x.js?v=0123456789', { method: 'POST' }),
  ]) assert.equal(r(x), 'network', x.url);
});

test('/cdata, /api and /md are never answered or stored by the worker', async () => {
  const w = loadSw(SRC, async () => ok('{"secret":1}', { headers: { 'Cache-Control': 'private, no-store' } }));
  for (const u of ['/cdata/ict/state.json', '/api/me', '/md/bars?sym=xauusd']) {
    assert.equal(await fire(w, req(u)), null, u + ' answered by the worker');
    assert.equal(await fire(w, nav(u)), null, u + ' navigation answered by the worker');
  }
  assert.deepEqual(allKeys(w), []);
  assert.deepEqual(w.fetched, []);
});

test('pages: the network answer, never cached; offline -> the offline page', async () => {
  let up = true;
  const w = loadSw(SRC, async (r) => { if (!up) throw new TypeError('Failed to fetch'); return ok(r.url.endsWith('/offline.html') ? 'OFFLINE PAGE' : 'live page'); });
  await new Promise((done) => w.on.install({ waitUntil: (p) => p.then(done) }));
  assert.deepEqual(allKeys(w), [ORIGIN + '/offline.html']);
  assert.equal(await (await fire(w, nav('/gold'))).text(), 'live page');
  assert.deepEqual(allKeys(w), [ORIGIN + '/offline.html'], 'the page was not cached');
  up = false;
  assert.equal(await (await fire(w, nav('/gold'))).text(), 'OFFLINE PAGE');
  const err = ok('server error', { status: 500 });
  const w2 = loadSw(SRC, async () => err);
  assert.equal(await fire(w2, nav('/')), err, 'an HTTP error is passed through, not replaced');
});

test('offline with no precached page: the built-in message', async () => {
  const w = loadSw(SRC, async () => { throw new TypeError('Failed to fetch'); });
  await new Promise((done) => w.on.install({ waitUntil: (p) => p.then(done) }));   // precache fails, install still completes
  const r = await fire(w, nav('/'));
  assert.equal(r.status, 503);
  assert.match(await r.text(), /You\\?'re offline — prices and trades need a connection/);
});

test('offline.html says what the owner asked for', () => {
  const s = fs.readFileSync(path.join(ROOT, 'offline.html'), 'utf8');
  assert.match(s, /You're offline — prices and trades need a connection/);
  assert.doesNotMatch(s, /<(?:script|link)\b[^>]*\b(?:src|href)=["'](?!data:)/i, 'self-contained');
  // the way back (6 Dec 2026): the main places, as on the 404 page
  const go = s.slice(s.indexOf('<nav class="go"'), s.indexOf('</nav>', s.indexOf('<nav class="go"')));
  for (const h of ['href="/"', 'href="/pro"', 'href="/macro-desk"']) assert.ok(go.includes(h), h);
});

test('404.html names the address that led nowhere, as text', () => {
  const s = fs.readFileSync(path.join(ROOT, '404.html'), 'utf8');
  assert.match(s, /<p class="addr" id="addr" hidden>/);
  assert.match(s, /querySelector\('code'\)\.textContent = /);
  assert.doesNotMatch(s, /innerHTML/);
});

test('versioned assets: stale-while-revalidate, one version per file, only storable answers kept', async () => {
  let n = 0, cc = '';
  const w = loadSw(SRC, async (r) => { if (r.url.endsWith('/offline.html')) throw new TypeError('down'); return ok('v' + (++n), { headers: cc ? { 'Cache-Control': cc } : {} }); });
  await new Promise((done) => w.on.install({ waitUntil: (p) => p.then(done) }));
  assert.equal(await (await fire(w, req('/assets/a.js?v=aaaaaaaaaa'))).text(), 'v1');
  assert.equal(await (await fire(w, req('/assets/a.js?v=aaaaaaaaaa'))).text(), 'v1', 'served from the cache');
  assert.equal(n, 2, 'and revalidated in the background');
  await fire(w, req('/assets/a.js?v=bbbbbbbbbb'));
  assert.deepEqual(allKeys(w), [ORIGIN + '/assets/a.js?v=bbbbbbbbbb'], 'the superseded version is dropped');
  cc = 'no-store';
  await fire(w, req('/assets/b.js?v=cccccccccc'));
  assert.ok(!allKeys(w).some((k) => k.includes('/b.js')), 'no-store is never cached');
  const w404 = loadSw(SRC, async () => ok('missing', { status: 404 }));
  await new Promise((done) => w404.on.install({ waitUntil: (p) => p.then(done) }));
  await fire(w404, req('/assets/c.js?v=dddddddddd'));
  assert.deepEqual(allKeys(w404), []);
});

test('a superseded worker (its cache deleted by a newer one) does not re-create its cache', async () => {
  const w = loadSw(SRC, async () => ok('x'));
  const r = await fire(w, req('/assets/a.js?v=aaaaaaaaaa'));   // never installed / cache already deleted
  assert.equal(await r.text(), 'x');
  assert.deepEqual([...w.store.keys()], []);
});

test('activate: caches of older versions go, the current ones and foreign caches stay', async () => {
  const w = loadSw(buildWorker(SRC, 'abc123', false));
  for (const n of ['meridian-v3', 'gold-terminal-v2', 'mx-assets-old', 'mx-shell-old', 'mx-shell-abc123', 'mx-assets-abc123', 'someone-else']) await w.ctx.caches.open(n);
  await new Promise((done) => w.on.activate({ waitUntil: (p) => p.then(done) }));
  assert.deepEqual([...w.store.keys()].sort(), ['mx-assets-abc123', 'mx-shell-abc123', 'someone-else']);
});

test('kill switch: no fetch handling, every cache of ours deleted', async () => {
  const w = loadSw(buildWorker(SRC, 'abc123', true));
  assert.equal(await fire(w, nav('/')), null);
  assert.equal(await fire(w, req('/assets/a.js?v=aaaaaaaaaa')), null);
  for (const n of ['mx-assets-abc123', 'mx-shell-abc123', 'meridian-v3']) await w.ctx.caches.open(n);
  await new Promise((done) => w.on.install({ waitUntil: (p) => p.then(done) }));
  await new Promise((done) => w.on.activate({ waitUntil: (p) => p.then(done) }));
  assert.deepEqual([...w.store.keys()], []);
  // 17 Nov 2026: price-alert push was removed; the worker has no push or notification handler
  assert.equal(w.on.push, undefined); assert.equal(w.on.notificationclick, undefined);
});

test('buildWorker stamps VERSION and KILL and refuses a worker without them', () => {
  const s = buildWorker(SRC, 'feedbeef0001', false);
  assert.match(s, /^const VERSION = 'feedbeef0001';$/m);
  assert.match(s, /^const KILL = false;$/m);
  assert.match(buildWorker(SRC, 'x', true), /^const KILL = true;$/m);
  assert.throws(() => buildWorker('self.addEventListener("fetch", () => {})', 'x', false));
});

test('injectHead: adds the missing app tags once, normalises manifest and Apple icon links', () => {
  const page = '<!doctype html><html><head><meta charset="utf-8"><link rel="manifest" href="manifest.json"><meta name="theme-color" content="#030607"><link rel="apple-touch-icon" href="icon-192.png"></head><body><script>var s = "<link rel=\\"manifest\\">";</script></body></html>';
  const t = injectHead(page);
  assert.equal(injectHead(t), t, 'idempotent');
  assert.match(t, /<link rel="manifest" href="\/app\.webmanifest">/);
  assert.doesNotMatch(t, /manifest\.json/);
  assert.match(t, /<meta name="theme-color" content="#030607">/, 'a page keeps its own theme colour');
  assert.equal((t.match(/theme-color/g) || []).length, 1);
  assert.match(t, /<link rel="apple-touch-icon" href="\/icons\/apple-touch-icon\.png">/);
  for (const re of [/apple-mobile-web-app-capable" content="yes"/, /name="mobile-web-app-capable" content="yes"/, /apple-mobile-web-app-title" content="Aureum Desk"/,
    /apple-mobile-web-app-status-bar-style" content="black"/, /<script src="\/assets\/pwa\.js" defer><\/script>/]) assert.match(t, re);
  assert.ok(t.indexOf('pwa.js') < t.indexOf('</head>'));
  assert.ok(t.endsWith('<body><script>var s = "<link rel=\\"manifest\\">";</script></body></html>'), 'the body is untouched');
  assert.equal(injectHead('<p>no head</p>'), '<p>no head</p>');
  const stamped = t.replace('/assets/pwa.js', '/assets/pwa.js?v=0123456789');
  assert.equal(injectHead(stamped), stamped, 'a stamped pwa.js counts as present');
});

test('build step: worker version follows the site content, kill switch from the environment', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'pwa-'));
  fs.mkdirSync(path.join(out, 'assets'));
  fs.writeFileSync(path.join(out, 'index.html'), '<html><head></head><body></body></html>');
  fs.writeFileSync(path.join(out, 'assets', 'a.js'), 'one');
  fs.mkdirSync(path.join(out, 'research'));
  fs.writeFileSync(path.join(out, 'research', 'index.json'), '{"generated":1}');
  const a = run(out, {});
  assert.equal(a.pages, 1);
  assert.match(fs.readFileSync(path.join(out, 'index.html'), 'utf8'), /pwa\.js/);
  assert.equal(run(out, {}).version, a.version, 'deterministic');
  fs.writeFileSync(path.join(out, 'research', 'index.json'), '{"generated":2}');
  assert.equal(run(out, {}).version, a.version, 'data timestamps do not make a new worker');
  fs.writeFileSync(path.join(out, 'assets', 'a.js'), 'two');
  const b = run(out, {});
  assert.notEqual(b.version, a.version, 'a changed asset is a new worker');
  assert.match(fs.readFileSync(path.join(out, 'sw.js'), 'utf8'), new RegExp(`^const VERSION = '${b.version}';$`, 'm'));
  assert.equal(run(out, { MX_SW_KILL: '1' }).kill, true);
  assert.match(fs.readFileSync(path.join(out, 'sw.js'), 'utf8'), /^const KILL = true;$/m);
  assert.equal(siteVersion(out, SRC), siteVersion(out, SRC));
  fs.rmSync(out, { recursive: true, force: true });
});

test('built site: every page carries the app tags; the worker is stamped and not killed', () => {
  const out = path.join(ROOT, 'out');
  const pages = ['index.html', 'market-structure.html', 'edge-lab.html', 'macro-desk.html', 'backtest.html', 'veteran/index.html'];
  for (const p of pages) {
    const head = fs.readFileSync(path.join(out, p), 'utf8').split(/<\/head>/i)[0];
    assert.match(head, /<link rel="manifest" href="\/app\.webmanifest">/, p);
    assert.match(head, /<script src="\/assets\/pwa\.js\?v=[0-9a-f]{10}" defer><\/script>/, p);
    assert.match(head, /apple-touch-icon" href="\/icons\/apple-touch-icon\.png"/, p);
  }
  const sw = fs.readFileSync(path.join(out, 'sw.js'), 'utf8');
  assert.match(sw, /^const VERSION = '[0-9a-f]{12}';$/m);
  assert.match(sw, /^const KILL = false;$/m);
  assert.ok(fs.existsSync(path.join(out, 'offline.html')));
});

const pngSize = (f) => { const b = fs.readFileSync(f); assert.equal(b.toString('latin1', 1, 4), 'PNG', f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test('manifest: installable (name, standalone, start_url in scope, 192 + 512 + maskable icons that exist at their sizes)', () => {
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.webmanifest'), 'utf8'));
  assert.equal(m.name, 'Aureum Desk');
  assert.ok(m.short_name && m.short_name.length <= 12);
  assert.equal(m.display, 'standalone');
  assert.equal(m.id, '/');
  assert.ok(m.start_url.startsWith(m.scope));
  assert.equal(m.theme_color, '#121315'); assert.equal(m.background_color, '#121315');   // the graphite theme's dark --au-bg (docs/design/aureum-theme.md)
  for (const i of m.icons) {
    const [w, h] = pngSize(path.join(ROOT, i.src));
    assert.equal(`${w}x${h}`, i.sizes, i.src);
  }
  const has = (size, purpose) => m.icons.some((i) => i.sizes === size && i.purpose.split(' ').includes(purpose));
  assert.ok(has('192x192', 'any') && has('512x512', 'any') && has('192x192', 'maskable') && has('512x512', 'maskable'));
  assert.deepEqual(pngSize(path.join(ROOT, 'icons/apple-touch-icon.png')), [180, 180]);
  const rewrites = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')).rewrites.map((r) => r.source);
  for (const s of m.shortcuts) assert.ok(rewrites.includes(s.url), s.url);
});

test('caching headers: the worker and manifest revalidate, only ?v= assets are immutable, the build runs pwa.mjs before stamping', () => {
  const v = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  const cc = (src) => ((v.headers.find((h) => h.source === src) || {}).headers || []).find((h) => h.key === 'Cache-Control');
  assert.equal(cc('/sw.js').value, 'no-cache');
  assert.equal(cc('/app.webmanifest').value, 'no-cache');
  // immutable only on content-stamped (?v=) asset URLs (delivery layer, tests/delivery.test.mjs); never on the worker, manifest, pages or unstamped files
  for (const h of v.headers) {
    const c = (h.headers || []).find((x) => x.key === 'Cache-Control');
    if (c && /immutable/.test(c.value)) assert.ok((h.has || []).some((q) => q.type === 'query' && q.key === 'v'), 'immutable without a ?v= condition: ' + h.source);
  }
  const b = fs.readFileSync(path.join(ROOT, 'scripts/build.sh'), 'utf8');
  assert.ok(b.indexOf('scripts/pwa.mjs') > 0 && b.indexOf('scripts/pwa.mjs') < b.indexOf('scripts/stamp-assets.mjs'));
  assert.match(b, /\boffline\.html\b/); assert.match(b, /\bicons\b/);
});

// ---- 11 Nov 2026: what the browser audit (scripts/audit/pwa.cjs) showed, pinned offline ----

test('after ?sw-reset with another window open: the worker in charge sets its caches up again and takes the page', async () => {
  const w = loadSw(buildWorker(SRC, 'abc123', false), async () => ok('<h1>offline page</h1>'));
  let claimed = 0; w.ctx.self.clients.claim = async () => { claimed++; };
  const msg = async (data, state) => { w.ctx.self.serviceWorker = state ? { state } : undefined; const waits = []; w.on.message({ data, waitUntil: (p) => waits.push(p) }); await Promise.all(waits); };
  await msg('mx-prime', 'activated');
  assert.deepEqual([...w.store.keys()].sort(), ['mx-assets-abc123', 'mx-shell-abc123']);
  assert.deepEqual(allKeys(w), [ORIGIN + '/offline.html']);
  assert.equal(claimed, 1);
  // a worker that is not (or no longer) the one in charge does nothing; neither does anything else a page may post
  const old = loadSw(buildWorker(SRC, 'old', false));
  await msg('anything else', 'activated'); assert.equal(claimed, 1);
  for (const st of ['redundant', 'installing', 'installed', 'activating']) { old.ctx.self.serviceWorker = { state: st }; const waits = []; old.on.message({ data: 'mx-prime', waitUntil: (p) => waits.push(p) }); await Promise.all(waits); }
  assert.deepEqual([...old.store.keys()], []);
  const killed = loadSw(buildWorker(SRC, 'abc123', true));
  killed.ctx.self.serviceWorker = { state: 'activated' };
  { const waits = []; killed.on.message({ data: 'mx-prime', waitUntil: (p) => waits.push(p) }); await Promise.all(waits); }
  assert.deepEqual([...killed.store.keys()], [], 'the kill switch keeps the caches away');
});

// assets/pwa.js in a fake page: what the test can turn is the clock, the visibility, the open dialogs, the focus and the text boxes
function loadPage({ search = '', controller = {}, session = {}, waiting = null, installing = null } = {}) {
  const on = { doc: {}, sw: {}, win: {}, reg: {} }, s = { now: 1e12, vis: 'visible', modal: false, anyDialog: false, noModalSelector: false, active: null, areas: [], reloads: 0, replaced: null, registered: 0, updates: 0, posted: [], timers: [], frames: [], unregistered: 0, cachesDeleted: [], session };
  const reg = { waiting, installing, addEventListener: (t, f) => { on.reg[t] = f; }, active: { postMessage: (m) => s.posted.push(m) }, update: async () => { s.updates++; }, unregister: async () => { s.unregistered++; } };
  const sw = { controller, addEventListener: (t, f) => { on.sw[t] = f; }, register: async () => { s.registered++; return reg; }, getRegistrations: async () => [reg], ready: Promise.resolve(reg) };
  const document = { readyState: 'complete', createElement: (t) => { assert.equal(t, 'iframe'); return { setAttribute() {}, remove() { this.there = false; } }; }, body: { appendChild: (f) => { f.there = true; s.frames.push(f); } }, get visibilityState() { return s.vis; }, get activeElement() { return s.active; }, addEventListener: (t, f) => { on.doc[t] = f; },
    querySelector: (q) => { if (q === 'dialog:modal') { if (s.noModalSelector) throw new SyntaxError('unknown selector'); return s.modal ? {} : null; } if (q === 'dialog[open]') return s.anyDialog || s.modal ? {} : null; throw new Error('unexpected selector ' + q); },
    querySelectorAll: (q) => { assert.equal(q, 'textarea'); return s.areas; } };
  const caches = { keys: async () => ['mx-shell-x', 'other'], delete: async (k) => { s.cachesDeleted.push(k); } };
  const location = { search, href: ORIGIN + '/edge-lab.html' + search + '#top', reload: () => { s.reloads++; }, replace: (u) => { s.replaced = u; } };
  const sessionStorage = { getItem: (k) => k in s.session ? s.session[k] : null, setItem: (k, v) => { s.session[k] = String(v); }, removeItem: (k) => { delete s.session[k]; } };
  const window = { isSecureContext: true, caches };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'assets/pwa.js'), 'utf8'), { navigator: { serviceWorker: sw }, window, document, location, caches, sessionStorage, URL, Promise, Date: { now: () => s.now }, setInterval: () => 0, setTimeout: (f, ms) => { s.timers.push([f, ms]); return s.timers.length; }, addEventListener: (t, f) => { on.win[t] = f; } });
  const away = (min) => { s.vis = 'hidden'; on.doc.visibilitychange(); s.now += min * 60e3; s.vis = 'visible'; on.doc.visibilitychange(); return s.reloads; };
  return { s, on, away, reg };
}
const tick = () => new Promise((r) => setTimeout(r, 5));

test('an open page reloads into a new deploy only at a quiet moment', async () => {
  const p = loadPage(); await tick();
  assert.equal(p.s.registered, 1);
  assert.equal(p.away(60), 0, 'no update: never reloads');
  p.on.sw.controllerchange();
  assert.equal(p.away(5), 0, 'under 10 minutes away');
  p.s.modal = true; assert.equal(p.away(11), 0, 'a dialog that blocks the page is open'); p.s.modal = false;
  p.s.active = { tagName: 'TEXTAREA' }; assert.equal(p.away(11), 0, 'the cursor is in a text box');
  p.s.active = { tagName: 'INPUT', type: 'text' }; assert.equal(p.away(11), 0, 'the cursor is in a field');
  p.s.active = { tagName: 'DIV', isContentEditable: true }; assert.equal(p.away(11), 0);
  p.s.active = { tagName: 'BODY' };
  p.s.areas = [{ value: 'half a note', defaultValue: '', getClientRects: () => [1] }]; assert.equal(p.away(11), 0, 'text typed and not sent');
  p.s.areas = [{ value: 'half a note', defaultValue: '', getClientRects: () => [] }, { value: 'same', defaultValue: 'same', getClientRects: () => [1] }, { value: '', defaultValue: 'x', getClientRects: () => [1] }];
  // ChronosTrade's first-steps card is a dialog that blocks nothing and stays up until dismissed: it does not hold the update back
  p.s.anyDialog = true; p.s.active = { tagName: 'BUTTON' };
  assert.equal(p.away(11), 1, 'quiet: a hidden box, an unchanged one, a button in focus, a non-modal card');
  // a browser without :modal falls back to any open dialog
  const q = loadPage(); await tick(); q.on.sw.controllerchange(); q.s.noModalSelector = true; q.s.anyDialog = true;
  assert.equal(q.away(11), 0); q.s.anyDialog = false; assert.equal(q.away(11), 1);
  // a first visit (no worker before): the worker taking the page is not an update
  const f = loadPage({ controller: null }); await tick(); f.on.sw.controllerchange(); assert.equal(f.away(11), 0);
  f.on.sw.controllerchange(); assert.equal(f.away(11), 1, 'the next one is');
});

test('?sw-reset: unregisters, deletes every cache, drops the flag from the address; the reloaded page asks the worker for its caches', async () => {
  const p = loadPage({ search: '?sw-reset&x=1' }); await tick(); await tick();
  assert.equal(p.s.unregistered, 1);
  assert.deepEqual(p.s.cachesDeleted, ['mx-shell-x', 'other']);
  assert.equal(p.s.replaced, ORIGIN + '/edge-lab.html?x=1#top');
  assert.equal(p.s.registered, 0, 'nothing is registered on the page that resets');
  assert.equal(p.s.session['mx-sw-reset'], '1');
  const next = loadPage({ controller: null, session: p.s.session }); await tick(); await tick();
  assert.equal(next.s.registered, 1);
  assert.deepEqual(next.s.posted, ['mx-prime']);
  assert.equal('mx-sw-reset' in next.s.session, false, 'asked once');
  const later = loadPage({ session: next.s.session }); await tick(); await tick();
  assert.deepEqual(later.s.posted, [], 'an ordinary load posts nothing');
});

// Chromium can restart the old worker for a request that arrives while it is being stopped, and then leaves the new one waiting (30 s on
// a quiet page, 5 minutes on one that keeps asking for data). Loading a small file of ours in a hidden frame ends that at once.
test('a new worker left waiting: the page loads a small file in a hidden frame until the hand-over is done', async () => {
  const p = loadPage(); await tick();
  const heard = {}, w = { state: 'installing', addEventListener: (t, f) => { heard[t] = f; } };
  const run = (q) => { const t = q.s.timers.splice(0); t.forEach(([f]) => f()); return t.length; };
  p.reg.installing = w; p.on.reg.updatefound();
  assert.equal(p.s.timers.length, 0, 'nothing while it installs');
  p.reg.installing = null; p.reg.waiting = w; w.state = 'installed'; heard.statechange();
  assert.equal(p.s.frames.length, 0, 'the ordinary hand-over gets its moment first');
  assert.ok(p.s.timers[0][1] >= 1000 && p.s.timers[0][1] <= 5000);
  run(p);
  assert.equal(p.s.frames.length, 1); assert.equal(p.s.frames[0].src, '/robots.txt'); assert.equal(p.s.frames[0].hidden, true); assert.equal(p.s.frames[0].there, true);
  run(p);
  assert.equal(p.s.frames.length, 2, 'again while it still waits'); assert.equal(p.s.frames[0].there, false, 'one frame at a time');
  p.reg.waiting = null; w.state = 'activating'; heard.statechange(); run(p);
  assert.equal(p.s.frames.length, 2); assert.equal(p.s.frames[1].there, false, 'no frame left behind'); assert.equal(run(p), 0, 'and no timer');
  // the ordinary hand-over loads no frame at all
  const q = loadPage(); await tick();
  q.reg.installing = w; q.on.reg.updatefound(); w.state = 'installed'; heard.statechange(); run(q); assert.equal(run(q), 0);
  assert.equal(q.s.frames.length, 0);
  // a worker already waiting when the page opens counts too, and the trying ends by itself
  const z = loadPage({ waiting: w }); await tick(); let n = 0;
  while (z.s.timers.length && n < 1000) { n++; run(z); }
  assert.ok(z.s.frames.length >= 5 && z.s.frames.length <= 20, 'frames: ' + z.s.frames.length); assert.ok(z.s.frames.every((f) => !f.there));
  // so does one that is still installing when the page registers (its updatefound is already past)
  const y = loadPage({ installing: w }); w.state = 'installing'; await tick(); y.reg.waiting = w; w.state = 'installed'; heard.statechange(); run(y);
  assert.equal(y.s.frames.length, 1);
  // several open pages must not try in the same moment: one page's request would start the old worker again while another's stops it
  const waits = []; for (let i = 0; i < 20; i++) { const x = loadPage({ waiting: w }); await tick(); waits.push(x.s.timers[0][1]); }
  assert.ok(Math.max(...waits) - Math.min(...waits) > 1000 && waits.every((ms) => ms >= 1000 && ms <= 5000), waits.join(' '));
  // the frame's file is really served, and the site's own headers let the site frame it
  assert.ok(fs.existsSync(path.join(ROOT, 'out', 'robots.txt')));
  const h = JSON.stringify(JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')).headers);
  assert.match(h, /frame-src 'self'/); assert.match(h, /frame-ancestors 'self'/); assert.match(h, /"X-Frame-Options","value":"SAMEORIGIN"/);
});

test('built site: every page has each app tag exactly once, and every manifest shortcut and icon is a built file', () => {
  const out = path.join(ROOT, 'out');
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? (e.name === 'assets' ? [] : walk(path.join(d, e.name))) : /\.html$/.test(e.name) ? [path.join(d, e.name)] : []);
  const pages = walk(out).filter((f) => !/^(offline|404)\.html$/.test(path.relative(out, f)));   // self-contained: no app tags (6 Dec 2026: the not-found page too)
  assert.ok(pages.length >= 8, 'pages found: ' + pages.length);   // 8 since the /macro landing went (17 Nov 2026)
  const once = [/<link\b[^>]*\brel=["']manifest["'][^>]*>/gi, /<link\b[^>]*\brel=["']apple-touch-icon["'][^>]*>/gi, /<meta\b[^>]*\bname=["']apple-mobile-web-app-capable["'][^>]*>/gi, /<meta\b[^>]*\bname=["']mobile-web-app-capable["'][^>]*>/gi,
    /<meta\b[^>]*\bname=["']apple-mobile-web-app-title["'][^>]*>/gi, /<meta\b[^>]*\bname=["']apple-mobile-web-app-status-bar-style["'][^>]*>/gi, /<script\b[^>]*\bsrc=["'][^"']*\/assets\/pwa\.js[^"']*["'][^>]*>/gi];
  for (const f of pages) {
    const rel = path.relative(out, f), head = fs.readFileSync(f, 'utf8').split(/<\/head>/i)[0];
    for (const re of once) assert.equal((head.match(re) || []).length, 1, `${rel}: ${re.source}`);
    assert.match(head, rel === 'charts-pro.html' ? /<link rel="manifest" href="\/pro\.webmanifest">/ : /<link rel="manifest" href="\/app\.webmanifest">/, rel);   // /pro installs as an app of its own
    assert.match(head, /<link rel="apple-touch-icon" href="\/icons\/apple-touch-icon\.png">/, rel);
    // one theme colour, or one per colour scheme
    const themes = head.match(/<meta\b[^>]*\bname=["']theme-color["'][^>]*>/gi) || [];
    assert.ok(themes.length === 1 || (themes.length === 2 && themes.every((t) => /\bmedia=/.test(t))), `${rel}: theme-color x${themes.length}`);
  }
  const m = JSON.parse(fs.readFileSync(path.join(out, 'app.webmanifest'), 'utf8'));
  assert.deepEqual(m, JSON.parse(fs.readFileSync(path.join(ROOT, 'app.webmanifest'), 'utf8')));
  const rewrites = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')).rewrites;
  const file = (url) => { const r = rewrites.find((x) => x.source === url); const p = (r ? r.destination : url).replace(/^\//, ''); return path.join(out, p === '' ? 'index.html' : p); };
  for (const s of m.shortcuts) { assert.ok(fs.existsSync(file(s.url)), s.url); for (const i of s.icons) assert.ok(fs.existsSync(file(i.src)), i.src); }
  assert.ok(fs.existsSync(file(m.start_url)));
  for (const i of m.icons) assert.equal(pngSize(file(i.src)).join('x'), i.sizes, i.src);
  assert.deepEqual(pngSize(path.join(out, 'apple-touch-icon.png')), [180, 180], 'iOS asks for the root file by itself');
});

test('the browser audit exists and is the documented manual / CI check', () => {
  const a = fs.readFileSync(path.join(ROOT, 'scripts/audit/pwa.cjs'), 'utf8');
  assert.match(a, /serviceWorkers: 'allow'/);
  assert.doesNotThrow(() => new vm.Script('(function (require, module, exports, __dirname, __filename) {' + a + '\n})', { filename: 'scripts/audit/pwa.cjs' }), 'the audit parses');
  assert.match(a, /u\.origin !== H, \(r\) => \{[^}]*r\.abort\(/, 'hermetic: every other host is cut');
  assert.match(fs.readFileSync(path.join(ROOT, '.github/workflows/ci.yml'), 'utf8'), /node scripts\/audit\/pwa\.cjs > "\$AUDIT_OUT\/pwa-1\.log"/);
  assert.match(a, /process\.exit\(failed\.length \? 1 : 0\)/);
});

test('static routes (23 Dec 2026): only pages and versioned assets reach the worker; a browser without them, or one that refuses, still installs', async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'), m = /const ROUTES = (\[[\s\S]*?\n\]);/.exec(sw); assert.ok(m);
  const R = vm.runInNewContext(m[1]);
  const at = (url, mode) => (R.find(({ condition: c }) => (c.requestMode ? c.requestMode === mode : new URLPattern({ ...c.urlPattern, ...(c.urlPattern.hostname ? {} : { baseURL: ORIGIN + '/sw.js' }) }).test(url))) || {}).source;
  const has = typeof URLPattern === 'function';
  assert.equal(at(ORIGIN + '/pro', 'navigate'), 'fetch-event');
  if (has) for (const [u, want] of [['/assets/a.js?v=0123456789', 'fetch-event'], ['/assets/a.js', 'network'], ['/cdata/macro/events.json', 'network'], ['/api/me', 'network'], ['/md/bars?sym=xau', 'network'], ['/icons/icon-192.png', 'network']]) assert.equal(at(ORIGIN + u, 'cors'), want, u);
  if (has) assert.equal(at('https://example.com/x.js', 'no-cors'), 'network');
  assert.match(sw, /addEventListener\('install', \(e\) => \{\n  direct\(e\);/); assert.match(sw, /if \(KILL \|\| typeof e\.addRoutes !== 'function'\) return;/);
});
