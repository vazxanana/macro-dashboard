// Aureum Desk service worker: installable app and offline page. Notifications (24 Dec 2026): it shows what api/_push.js sends and opens its page.
// Safe by design (tests/pwa.test.mjs, CLAUDE.md "Installable app"):
// - Pages (navigations): network only; when the network fails, the offline page. Pages are never cached, so a deploy shows at once.
// - /api, /cdata, /md, other origins, non-GET, Range requests: not touched at all (the browser goes to the network as if
//   there were no service worker). Private data and API answers never enter Cache Storage.
// - /assets/*?v=<hash> (stamped by scripts/stamp-assets.mjs, the URL changes with the content): stale-while-revalidate.
//   Unversioned files (sounds, icons, the manifest) go to the network and its HTTP revalidation.
// - The build (scripts/pwa.mjs) writes VERSION (hash of everything served), so every deploy is a new worker; it takes over at once
//   (skipWaiting + clients.claim) and deletes the caches of older versions. KILL (build env MX_SW_KILL=1) turns every fetch
//   rule off and deletes the caches.
const VERSION = '5c1b166ac1b6';
const KILL = false;
const SHELL = 'mx-shell-' + VERSION;
const ASSETS = 'mx-assets-' + VERSION;
const OWN = /^(?:mx-|meridian-|gold-terminal-)/;   // caches this site's workers ever made (older names included)
const OFFLINE = '/offline.html';
const BYPASS = /^\/(?:macro-dashboard\/)?(?:api|cdata|md)(?:\/|$)/;
const ASSET = /^\/(?:macro-dashboard\/)?assets\//;
const VER = /[?&]v=[0-9a-f]{6,64}(?:&|$)/;
// (6 Dec 2026) the device's own light or dark (Canvas / CanvasText), as the site starts in light; it was dark only
const FALLBACK = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><title>Offline · Aureum Desk</title>'
  + '<body style="margin:0;display:grid;place-items:center;min-height:100vh;box-sizing:border-box;background:Canvas;color:CanvasText;font:16px system-ui,sans-serif;text-align:center;padding:16px">'
  + '<p>You\'re offline — prices and trades need a connection.<br><button onclick="location.reload()" style="margin-top:16px;font:inherit;padding:10px 20px">Try again</button></p>';

// 'page' | 'asset' | 'network' — 'network' means the worker does not answer and the request is not cached.
function route(req, origin) {
  if (KILL || req.method !== 'GET') return 'network';
  let u; try { u = new URL(req.url); } catch (err) { return 'network'; }
  if (u.origin !== origin) return 'network';
  if (BYPASS.test(u.pathname)) return 'network';
  if (req.headers && req.headers.get && req.headers.get('range')) return 'network';
  if (req.mode === 'navigate') return 'page';
  if (ASSET.test(u.pathname) && VER.test(u.search)) return 'asset';
  return 'network';
}

// Only a plain 200 from this origin that the server allows to be stored.
function storable(r) {
  return !!r && r.status === 200 && r.type === 'basic' && !/no-store|private/i.test(r.headers.get('Cache-Control') || '');
}

async function page(e) {
  try {
    return await fetch(e.request);
  } catch (err) {
    const hit = await caches.match(OFFLINE).catch(() => null);   // caches.match never creates a cache
    return hit || new Response(FALLBACK, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
}

async function asset(e) {
  // a newer worker deleted this version's cache: go to the network rather than re-create an orphan cache
  if (!(await caches.has(ASSETS))) return fetch(e.request);
  const cache = await caches.open(ASSETS);
  const hit = await cache.match(e.request);
  const fresh = fetch(e.request).then(async (r) => {
    if (storable(r)) {
      await cache.put(e.request, r.clone());
      // keep one version per file: drop the superseded ?v= entries of the same path
      const path = new URL(e.request.url).pathname;
      for (const k of await cache.keys()) if (k.url !== e.request.url && new URL(k.url).pathname === path) await cache.delete(k);
    }
    return r;
  });
  if (hit) { e.waitUntil(fresh.catch(() => {})); return hit; }
  return fresh;
}

// The caches of this version: the asset cache and the offline page.
async function prime() {
  await caches.open(ASSETS);
  try { await (await caches.open(SHELL)).add(new Request(OFFLINE, { cache: 'reload' })); } catch (err) { /* the inline FALLBACK covers it */ }
}

// (23 Dec 2026) What route() leaves to the network goes there without a fetch event at all. Each of those requests still woke the
// worker, and one that came while a new version was taking over (a data request, a late script) kept the old worker in charge
// until it was idle again, up to minutes. The first rule that matches decides, so pages and versioned
// assets keep their handler. A browser without static routes keeps the fetch handler's way for all of it.
const ROUTES = [
  { condition: { requestMode: 'navigate' }, source: 'fetch-event' },
  { condition: { urlPattern: { pathname: '/assets/*', search: '*v=*' } }, source: 'fetch-event' },
  { condition: { urlPattern: { protocol: '*', hostname: '*', port: '*', pathname: '*', search: '*' } }, source: 'network' },
];
function direct(e) {
  if (KILL || typeof e.addRoutes !== 'function') return;
  try { const r = e.addRoutes(ROUTES); if (r && r.catch) r.catch(() => {}); } catch (err) { /* the fetch handler covers it */ }
}

self.addEventListener('install', (e) => {
  direct(e);
  e.waitUntil((async () => {
    if (!KILL) await prime();
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keep = KILL ? [] : [SHELL, ASSETS];
    const names = await caches.keys();
    await Promise.all(names.filter((k) => OWN.test(k) && !keep.includes(k)).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const how = route(e.request, self.location.origin);
  if (how === 'page') e.respondWith(page(e));
  else if (how === 'asset') e.respondWith(asset(e));
});

// A notification for this device: plain text and an address of this site, nothing else is read from it.
self.addEventListener('push', (e) => {
  let n = {}; try { n = (e.data && e.data.json()) || {}; } catch (err) { /* shown without words rather than not at all */ }
  const s = (v, d, k) => (typeof v === 'string' && v ? v.slice(0, k) : d);
  e.waitUntil(self.registration.showNotification(s(n.title, 'Aureum Desk', 120), { body: s(n.body, '', 400), tag: s(n.tag, 'aureum', 80), icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', data: { url: s(n.url, '/', 200) } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const raw = (e.notification.data && e.notification.data.url) || '/';
  let u; try { u = new URL(raw, self.location.origin); } catch (err) { u = null; }
  const to = u && u.origin === self.location.origin ? u.href : self.location.origin + '/';
  e.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }), same = open.find((c) => c.url === to);
    if (same) return same.focus();
    return self.clients.openWindow(to);
  })());
});

self.addEventListener('message', (e) => {
  if (e.data === 'mx-version' && e.source) e.source.postMessage({ mxVersion: VERSION, kill: KILL });
  // After ?sw-reset with another window still open the browser keeps this same worker (no install runs again), so the page
  // that was reset (assets/pwa.js) asks for the caches back and for the worker to take it. Only the worker in charge answers.
  if (e.data === 'mx-prime' && !KILL && (!self.serviceWorker || self.serviceWorker.state === 'activated')) {
    e.waitUntil(prime().then(() => self.clients.claim()).catch(() => {}));
  }
});
