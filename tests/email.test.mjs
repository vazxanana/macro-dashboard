// The owner's email (api/email.js, 24 Dec 2026). Made-up addresses; nothing is sent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), E = require('../api/email.js'), G = require('../api/_guard.js'), FROM = 'xvaz@aureumdesk.co.uk';
const res = () => { const r = { code: 0, body: null, headers: {} }; r.setHeader = (k, v) => { r.headers[k] = v; }; r.status = (c) => { r.code = c; return r; }; r.json = (b) => { r.body = b; return r; }; return r; };
const ask = async (body, more = {}, method = 'POST') => { const sent = [], r = res(); await E.handle({ method, headers: {}, body }, r, { env: {}, who: async () => ({ u: 'owner' }), sameOrigin: () => true, binding: { send: async (m) => { sent.push(m); } }, ...more }); return { ...r, sent }; };
const OK = { to: 'ann@example.com', subject: 'Hello', text: 'One\nTwo' };
test('the owner alone, from this site alone; nothing is sent for anyone else', async () => {
  for (const [who, code] of [[null, 401], [{ u: 'ana', role: 'owner' }, 403], [{ u: 'luxus' }, 403], [{ u: 'constructor' }, 403], [{ u: 'Fred' }, 403]]) for (const m of ['GET', 'POST']) { const r = await ask(OK, { who: async () => who }, m); assert.equal(r.code, code); assert.equal(r.sent.length, 0); assert.ok(!JSON.stringify(r.body).includes('@')); }
  const x = await ask(OK, { sameOrigin: () => false }); assert.equal(x.code, 403); assert.equal(x.sent.length, 0); assert.deepEqual((await ask(null, {}, 'GET')).body, { from: FROM, ready: true }); assert.equal((await ask(OK, { binding: null })).code, 503); assert.equal((await ask(OK, {}, 'DELETE')).code, 405);
});
test('one email and one copy, from the fixed address whatever is asked', async () => {
  const r = await ask({ ...OK, name: 'Sam <b@d.com>', from: 'x@y.com' }); assert.equal(r.code, 200); assert.deepEqual(r.body, { ok: true, to: ['ann@example.com'], copied: true }); assert.equal(r.sent.length, 2); assert.ok(r.sent.every((m) => m.from.email === FROM && !/[<>@]/.test(m.from.name)));
  assert.equal(r.sent[0].to, 'ann@example.com'); assert.equal(r.sent[0].text, 'One\nTwo'); assert.match(r.sent[0].html, /One<br>Two/); assert.equal(r.sent[1].to, FROM); assert.match(r.sent[1].text, /^Sent to: ann@example\.com\n\nOne/); assert.equal((await ask({ ...OK, copy: false })).sent.length, 1); assert.equal((await ask(OK)).sent[0].from.name, 'Aureum Desk');
});
test('Fred writes as Fred, with the copy to Fred, and cannot write as the owner', async () => {
  const who = async () => ({ u: 'fred', role: 'reviewer' }), F = 'fred@aureumdesk.co.uk'; assert.equal((await ask(null, { who }, 'GET')).body.from, F); const r = await ask({ ...OK, from: FROM, name: FROM }, { who }); assert.equal(r.sent.length, 2); assert.ok(r.sent.every((m) => m.from.email === F)); assert.equal(r.sent[1].to, F); assert.ok(!JSON.stringify(r).includes(FROM));
  G._reset(); for (let i = 0; i < 30; i++) await ask({ ...OK, copy: false }, { who }); assert.equal((await ask(OK, { who })).code, 429); assert.equal((await ask(OK)).code, 200, 'the owner has their own thirty'); G._reset();
});
test('no line break reaches a header, no markup the message', async () => {
  const r = await ask({ ...OK, subject: 'Hi\r\nBcc: z@z.com', text: '<img src=x> & "q"\u0000', name: 'A\nB' }); assert.equal(r.sent[0].subject, 'Hi Bcc: z@z.com'); assert.equal(r.sent[0].from.name, 'A B'); assert.ok(!r.sent[0].html.includes('<img')); assert.ok(!r.sent[0].text.includes('\u0000'));
});
test('addresses: several, each once; a wrong one stops all of it', async () => {
  const r = await ask({ ...OK, to: 'ann@example.com; <bob@example.com>, ANN@example.com' }); assert.deepEqual(r.sent[0].to, ['ann@example.com', 'bob@example.com']);
  for (const [b, f] of [[{ ...OK, to: 'ann@example.com, bob@' }, 'to'], [{ ...OK, to: '' }, 'to'], [{ ...OK, to: { a: 1 } }, 'to'], [{ ...OK, to: Array.from({ length: 11 }, (_, i) => `a${i}@example.com`).join(',') }, 'to'], [{ ...OK, subject: ' \n ' }, 'subject'], [{ ...OK, text: '  ' }, 'text'], [{ ...OK, text: 'x'.repeat(20001) }, 'text']]) { const x = await ask(b); assert.equal(x.code, 400); assert.equal(x.body.field, f); assert.equal(x.sent.length, 0); }
});
test('a refusal is told, tried once, and never repeats what the service said; a lost copy is not a lost email', async () => {
  let n = 0; const r = await ask(OK, { binding: { send: async () => { n++; throw Object.assign(new Error('bad ann@example.com'), { code: 'E_RECIPIENT_SUPPRESSED' }); } } }); assert.equal(r.code, 502); assert.equal(n, 1); assert.match(r.body.error, /E_RECIPIENT_SUPPRESSED/); assert.ok(!r.body.error.includes('@'));
  n = 0; const c = await ask(OK, { binding: { send: async () => { if (++n > 1) throw new Error('x'); } } }); assert.equal(c.code, 200); assert.equal(c.body.copied, false);
});
test('thirty an hour', async () => { G._reset(); for (let i = 0; i < 30; i++) assert.equal((await ask(OK)).code, 200); const r = await ask(OK); assert.equal(r.code, 429); assert.equal(r.sent.length, 0); G._reset(); });
test('the page has its address, its sign-in return, no inline handler, and tells nobody the address', () => {
  const h = fs.readFileSync('email.html', 'utf8'), j = fs.readFileSync('assets/email.js', 'utf8'); assert.doesNotMatch(h, / on\w+="/); assert.ok(!(h + j).includes(FROM)); assert.ok(JSON.parse(fs.readFileSync('vercel.json', 'utf8')).rewrites.some((r) => r.source === '/email' && r.destination === '/email.html')); assert.match(fs.readFileSync('scripts/build.sh', 'utf8'), /email\.html/);
  assert.match(fs.readFileSync('market-structure.html', 'utf8'), /email: '\/email'/);
});

test('the Profile has the same form as the page, for accounts with an address', () => {
  const p = fs.readFileSync('email.html', 'utf8'), h = fs.readFileSync('market-structure.html', 'utf8'), ids = (s) => [...new Set(s.match(/id="em-\w+"/g))].sort();
  assert.deepEqual(ids(h), ids(p)); for (const s of [p, h]) assert.match(s, /assets\/email\.css/); assert.ok(!h.includes('macro@aureumdesk'));
  assert.match(h, /id="ms-pf-mail"[^>]* hidden>/); assert.match(fs.readFileSync('assets/profile-more.js', 'utf8'), /a\.role === 'owner' \|\| a\.u === 'fred'/);
});
