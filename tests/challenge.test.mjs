// node --test tests/challenge.test.mjs: Chart of the Day (/challenge) and the gold chart for other websites (/embed/gold), 23 Dec 2026.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { createRequire } from 'node:module'; import { FRAMED, framed } from '../cloudflare/src/page-policy.mjs'; import { rewrite, headersFor } from '../cloudflare/src/routes.mjs';
const D = createRequire(import.meta.url)('../assets/challenge.js'), V = JSON.parse(fs.readFileSync('vercel.json', 'utf8')), at = (p) => rewrite(V.rewrites, new URL('https://x.test' + p)).pathname;
test('everybody has the same chart on a day, another one the next day, always midweek and in the past', () => {
  assert.equal(D.no(Date.UTC(2026, 11, 23, 23, 59)), 1); assert.equal(D.no(Date.UTC(2026, 11, 24)), 2); const seen = new Set(), mk = new Set();
  for (let n = 1; n < 800; n++) { const p = D.pick(n), d = new Date(p.t * 1000); assert.deepEqual(p, D.pick(n)); assert.ok([2, 3, 4].includes(d.getUTCDay())); assert.ok(d.getUTCHours() >= 7 && d.getUTCHours() <= 16); assert.ok(p.t > Date.UTC(2020, 2, 1) / 1000 && p.t < Date.UTC(2026, 7, 1) / 1000); assert.notEqual(p.t, D.pick(n, 1).t); seen.add(p.k + p.t); mk.add(p.k); } assert.ok(seen.size > 780); assert.equal(mk.size, D.MK.length);
});
test('the result: stop first, target 1.5, time out at the last price; nothing from after the question is used to ask it', () => {
  const b = (i, o, h, l, c) => ({ time: i * 3600, open: o, high: h, low: l, close: c }), B = Array.from({ length: 200 }, (_, i) => b(i, 100, 101, 99, 100)), x = D.cut(B, 150 * 3600); assert.equal(x.before.length, D.SEE); assert.equal(x.after.length, D.PLAY); assert.ok(x.before.at(-1).time < x.after[0].time); assert.equal(D.plan(x.before).risk, 3);
  const A = (h, l, c = 100) => [b(0, 100, h, l, c), ...x.after.slice(1)]; assert.equal(D.settle(x.before, A(110, 90), 1).r, -1); assert.equal(D.settle(x.before, A(105, 99), 1).r, 1.5); assert.equal(D.settle(x.before, A(101, 95), -1).r, 1.5); const t = x.after.slice(); t[23] = b(23, 100, 102, 99, 101.5); assert.equal(D.settle(x.before, t, 1).r, .5); assert.equal(D.settle(x.before, t, -1).r, -.5); assert.equal(D.cut(B, 50 * 3600), null); assert.equal(D.cut(B, 190 * 3600), null);
});
test('streak and shared words give nothing away', () => {
  const r = { 3: [1, 1.5], 4: [0, 0], 5: [-1, -1], 1: [1, -1] }, s = D.stats(r, 5); assert.equal(s.streak, 3); assert.equal(s.trades, 3); assert.equal(s.won, 1); assert.equal(D.stats(r, 6).streak, 3, 'today is still open'); assert.equal(D.stats(r, 7).streak, 0); const t = D.share(5, r[5], s); assert.match(t, /Chart of the Day 5\n🟥 Sell −1.00R, 3 days in a row/); assert.doesNotMatch(t, /gold|nasdaq|20\d\d/i);
});
test('pages: addresses, no inline handlers, and only the embed page may be framed elsewhere', () => {
  assert.equal(at('/challenge'), '/challenge.html'); assert.equal(at('/embed/gold'), FRAMED); for (const f of ['challenge.html', 'embed.html']) assert.doesNotMatch(fs.readFileSync(f, 'utf8'), / on\w+="/);
  const h = new Headers(headersFor(V.headers, new URL('https://x.test/embed/gold'))); framed(h); assert.equal(h.get('x-frame-options'), null); assert.match(h.get('content-security-policy'), /frame-ancestors \*/); assert.match(h.get('content-security-policy'), /connect-src 'self';/); assert.match(headersFor(V.headers, new URL('https://x.test/pro'))['Content-Security-Policy'], /frame-ancestors 'self'/);
  const e = fs.readFileSync('assets/embed.js', 'utf8'); assert.doesNotMatch(e, /localStorage|\/api\/|cookie/); assert.match(e, /credentials: 'omit'/); const w = fs.readFileSync('cloudflare/src/worker.mjs', 'utf8'); assert.equal((w.match(/framed\(res\.headers\)/g) || []).length, 1); assert.match(w, /url\.pathname === FRAMED/);
  assert.match(headersFor(V.headers, new URL('https://x.test/pro'))['Permissions-Policy'], /microphone=\(self\)/); for (const p of ['/', '/markets']) assert.match(headersFor(V.headers, new URL('https://x.test' + p))['Permissions-Policy'], /microphone=\(self\)/, p);   // the companion takes a spoken question on every page (25 Dec 2026)
  assert.match(headersFor(V.headers, new URL('https://x.test/embed/gold'))['Permissions-Policy'], /microphone=\(\)/, 'the page other websites may frame never asks for it');
});

test('the framed chart carries no app parts; a chart that cannot be read has a Try again button', async () => {
  const { NO_APP } = await import('../scripts/pwa.mjs'); assert.ok(NO_APP.test('embed.html')); assert.ok(!NO_APP.test('challenge.html'));
  const o = fs.readFileSync('out/embed.html', 'utf8'); assert.doesNotMatch(o, /companion|desk-chat|pet-|pwa\.js|manifest/); assert.match(o, /assets\/embed\.js/);
  assert.match(fs.readFileSync('assets/challenge.js', 'utf8'), /again\('The chart could not be read\.'\)/); assert.doesNotMatch(fs.readFileSync('assets/markets.js', 'utf8'), /did not load \(' \+ e\.message/);
});
test('the Chart of the Day books a jumped stop at the open (23 Dec 2026)', async () => {
  const { createRequire } = await import('node:module'); const C = createRequire(import.meta.url)('../assets/challenge.js');
  const k = (open, high, low, close) => ({ open, high, low, close }), before = Array.from({ length: 20 }, () => k(100, 101, 99, 100));   // risk = 1.5 × 2 = 3
  assert.equal(C.settle(before, [k(100, 101, 99, 100), k(94, 95, 93, 94)], 1).r, -2); assert.equal(C.settle(before, [k(100, 101, 99, 100), k(106, 107, 105, 106)], -1).r, -2);
  assert.equal(C.settle(before, [k(100, 101, 99, 100), k(98, 99, 96, 97)], 1).r, -1);
});
