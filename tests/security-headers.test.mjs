// Security headers and security.txt (10 Dec 2026, after the owner's outside scan report): docs/notes/platform.md
// "Security headers: CSP, COOP and security.txt".
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { rewrite, headersFor } from '../cloudflare/src/routes.mjs';

const vercel = JSON.parse(fs.readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
const h = (p) => headersFor(vercel.headers, new URL('https://aureumdesk.co.uk' + p));

test('every address gets a content security policy and the opener isolation', () => {
  for (const p of ['/', '/markets', '/pro', '/api/me', '/assets/markets.js?v=1', '/security.txt']) {
    const c = h(p)['Content-Security-Policy']; assert.ok(c, p);
    for (const d of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "frame-ancestors 'self'", "form-action 'self'", 'upgrade-insecure-requests']) assert.ok(c.includes(d), p + ': ' + d);
    assert.equal(h(p)['Cross-Origin-Opener-Policy'], 'same-origin', p);
  }
});

test('the policy names only the script sources the pages use', () => {
  const c = h('/')['Content-Security-Policy'], d = Object.fromEntries(c.split('; ').map((x) => { const [k, ...v] = x.split(' '); return [k, v.join(' ')]; }));
  assert.equal(d['script-src'], "'self' 'unsafe-inline' https://cdn.jsdelivr.net", 'the chart library\'s fallback copy is the one outside script');
  assert.ok(!/unsafe-eval/.test(c), 'no eval');
  assert.equal(d['font-src'], "'self' data:", 'fonts are self-hosted at build');
  // every outside script the built pages name must be allowed
  const pages = fs.readdirSync(new URL('../out/', import.meta.url)).filter((f) => f.endsWith('.html'));
  for (const f of pages) {
    const html = fs.readFileSync(new URL('../out/' + f, import.meta.url), 'utf8');
    for (const m of html.matchAll(/<script[^>]+src=["'](https?:\/\/[^"'/]+)/g)) assert.ok(d['script-src'].includes(m[1]), f + ': ' + m[1]);
    for (const m of html.matchAll(/<link[^>]+rel=["']stylesheet["'][^>]+href=["'](https?:\/\/[^"'/]+)/g)) assert.fail(f + ' loads an outside stylesheet ' + m[1]);
  }
});

test('security.txt: served at the well-known address, with a contact and an expiry', () => {
  assert.equal(rewrite(vercel.rewrites, new URL('https://aureumdesk.co.uk/.well-known/security.txt')).pathname, '/security.txt');
  const t = fs.readFileSync(new URL('../out/security.txt', import.meta.url), 'utf8');
  assert.match(t, /^Contact: https:\/\/github\.com\/vazxanana\/macro-dashboard\/security\/advisories\/new$/m, 'no personal address: the repository is public');
  assert.match(t, /^Expires: \d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/m);
  assert.match(t, /^Canonical: https:\/\/aureumdesk\.co\.uk\/\.well-known\/security\.txt$/m);
  assert.match(fs.readFileSync(new URL('../scripts/build.sh', import.meta.url), 'utf8'), /^cp security\.txt out\//m);
});
