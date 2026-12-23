// node --test tests/data-timeout.test.mjs: a data read that never answers fails after its time limit, on every page (23 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { NET, injectHead } from '../scripts/pwa.mjs';
const js = NET.replace(/^<script[^>]*>|<\/script>$/g, '');
function page() { const timers = [], calls = [];
  const window = { AbortController, fetch: (u, o) => { calls.push({ u, o }); return new Promise((ok, no) => { calls.at(-1).ok = ok; if (o && o.signal) o.signal.addEventListener('abort', () => no(new Error('stopped'))); }); } };
  const setT = (f, ms) => { timers.push({ f, ms, on: true }); return timers.length - 1; };
  new Function('window', 'location', 'AbortController', 'setTimeout', 'clearTimeout', js)(window, new URL('https://desk.test/x'), AbortController, setT, (i) => { timers[i].on = false; });
  return { window, timers, calls }; }
test('a read of the site\'s data is stopped when nothing answers, and its caller is told', async () => {
  const p = page(), r = p.window.fetch('/cdata/trades.json?v=1', { cache: 'no-store' }); assert.equal(p.calls[0].o.cache, 'no-store'); assert.equal(p.timers[0].ms, 30000); p.timers[0].f(); await assert.rejects(r, /stopped/);
});
test('an answer in time clears the first limit and gives the rest its own', async () => {
  const p = page(), r = p.window.fetch('https://desk.test/md/bars?sym=xau'); p.calls[0].ok({ ok: true }); assert.deepEqual(await r, { ok: true }); assert.equal(p.timers[0].on, false); assert.equal(p.timers[1].ms, 90000);
});
test('saves, streams, other sites and requests with their own signal pass as they are', () => {
  const p = page(), s = new AbortController().signal, o = [['/api/profile', { method: 'POST', body: '{}' }], ['/md/stream?sym=xau', undefined], ['/api/ctrader-link?live=1', {}], ['https://other.test/cdata/x', {}], ['/cdata/a.json', { signal: s }]];
  for (const [u, i] of o) p.window.fetch(u, i); assert.equal(p.timers.length, 0); p.calls.forEach((c, k) => assert.equal(c.o, o[k][1]));
});
test('it stands before every other script of the page, once', () => {
  const h = injectHead('<html><head><meta charset="UTF-8"><script>first()</script></head><body></body></html>'); assert.ok(h.indexOf('id="mx-net"') < h.indexOf('first()')); assert.ok(h.indexOf('charset') < h.indexOf('mx-net')); assert.equal(injectHead(h), h);
});
