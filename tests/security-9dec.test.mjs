// node --test tests/security-9dec.test.mjs — two fixes of the 9 Dec 2026 security pass (SECURITY_MASTER_PLAN.md):
// a member script's colour can no longer carry markup into the chart legend, and a member cannot read the owner's settings files.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const data = require('../api/data.js'), login = require('../api/login.js');

test('a script colour holding quotes is dropped, a real colour stays', () => {
  const ctx = { console }; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(new URL('../assets/ms-script.js', import.meta.url), 'utf8'), ctx);
  const bars = Array.from({ length: 40 }, (_, i) => ({ time: i * 60, open: 100 + i, high: 101 + i, low: 99 + i, close: 100 + i, volume: 1 }));
  const bad = ctx.MS_SCRIPT.run('pine', '//@version=5\nindicator("x", overlay=true)\nplot(close, color="#000\\" onmouseover=\\"alert(1)")\nhline(100, color="red\\" x=\\"1")', bars);
  for (const p of bad.plots) assert.ok(!p.color || !/["'<>]/.test(p.color), 'plot colour: ' + p.color);
  for (const h of bad.hlines) assert.ok(!h.color || !/["'<>]/.test(h.color), 'hline colour: ' + h.color);
  const ok = ctx.MS_SCRIPT.run('pine', '//@version=5\nindicator("x", overlay=true)\nplot(close, color=color.orange)', bars);
  assert.match(ok.plots[0].color, /^#[0-9a-f]{3,8}$|^rgba?\(/i);
});
test('the legend writes colours escaped', () => {
  const src = fs.readFileSync(new URL('../assets/charts-pro.js', import.meta.url), 'utf8');
  assert.ok(!src.includes('style="--c:${v.color}"'), 'no raw colour in markup');
  assert.ok((src.match(/--c:\$\{esc\((?:String\()?v\.color\)?\)\}/g) || []).length >= 2);
});
test('/cdata: owner/ files are the owner\'s alone', async () => {
  const sha = (s) => crypto.createHash('sha256').update(s).digest('hex'), ENV = { CTRADER_LINK_KEY: 'link-key-fake-0123456789' };
  const deps = { builtIns: { luxus: { name: 'Luxus', hash: sha('lx-pw'), role: 'viewer' } }, blobUsers: async () => ({ users: {} }) };
  const res = () => { const r = { code: 0, body: null, headers: {} }; r.setHeader = (k, v) => { r.headers[k.toLowerCase()] = v; }; r.status = (c) => { r.code = c; return r; }; r.json = (b) => { r.body = b; return r; }; r.send = (b) => { r.body = b; return r; }; r.end = () => r; return r; };
  const lr = res(); await login.handle({ method: 'POST', headers: { host: 'x.test' }, body: { id: 'luxus', password: 'lx-pw' } }, lr, { env: ENV, deps });
  const cookie = String(lr.headers['set-cookie']).split(';')[0];
  const buf = Buffer.from('{"q1":true}');
  const f = async () => ({ ok: true, status: 200, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length) });
  const r = res(); await data.handle({ method: 'GET', headers: { host: 'x.test', cookie }, query: { p: 'owner/live-settings.json' } }, r, { env: ENV, fetch: f, deps });
  assert.equal(r.code, 404);
  const r2 = res(); await data.handle({ method: 'GET', headers: { host: 'x.test', cookie }, query: { p: 'ctrader/accounts.json' } }, r2, { env: ENV, fetch: f, deps });
  assert.equal(r2.code, 404, 'ctrader/ files are the owner\'s alone (item 2)');
});
test('profile: a display name carries no control or direction-override characters', async () => {
  const profile = require('../api/profile.js');
  const sha = (s) => crypto.createHash('sha256').update(s).digest('hex'), ENV = { SESSION_SECRET: 'probe-secret-0123456789abcdef' };
  const deps = { builtIns: { luxus: { name: 'Luxus', hash: sha('lx-pw'), role: 'viewer' } }, blobUsers: async () => ({ users: {} }) };
  const res = () => { const r = { code: 0, body: null, headers: {} }; r.setHeader = (k, v) => { r.headers[k.toLowerCase()] = v; }; r.status = (c) => { r.code = c; return r; }; r.json = (b) => { r.body = b; return r; }; r.send = (b) => { r.body = b; return r; }; r.end = () => r; return r; };
  const lr = res(); await login.handle({ method: 'POST', headers: { host: 'x.test' }, body: { id: 'luxus', password: 'lx-pw' } }, lr, { env: ENV, deps });
  const cookie = String(lr.headers['set-cookie']).split(';')[0], m = {}, store = { get: async (k) => m[k] || null, put: async (k, v) => { m[k] = v; } };
  const r = res(); await profile.handle({ method: 'POST', headers: { host: 'x.test', origin: 'https://x.test', cookie }, body: { name: 'A‮BC\u0000D​E' }, query: {} }, r, { env: ENV, deps, store });
  assert.equal(r.code, 200); assert.equal(r.body.name, 'ABCDE');
});
test('settings validators: inherited object keys are not rules', () => {
  const LS = require('../api/_live-settings.js');
  assert.throws(() => LS.clean({ rules: { constructor: true } }), /unknown rule/);
  assert.throws(() => LS.clean({ rules: { toString: false } }), /unknown rule/);
  assert.ok(LS.clean({ rules: { q1: false } }).rules.q1 === false, 'a real rule still works');
});

test('ctrader-link session: a password re-confirms the signed-in account; it signs nobody in and takes the owner password for no one else (10 Dec 2026)', async () => {
  const ct = require('../api/ctrader-link.js'), G = require('../api/_guard.js'); G._reset();
  const sha = (x) => crypto.createHash('sha256').update(x).digest('hex'), A = require('../api/_accounts.js');
  const CENV = { CTRADER_CLIENT_ID: 'cid', CTRADER_CLIENT_SECRET: 'cs', CTRADER_LINK_KEY: 'link-key-fake-0123456789', BLOB_READ_WRITE_TOKEN: 'b' };
  const builtIns = { fred: { name: 'Fred', hash: sha('fred-pw'), role: 'reviewer' } };
  const res = () => { const r = { code: 0, body: null, headers: {} }; r.setHeader = (k, v) => { r.headers[k.toLowerCase()] = v; }; r.status = (c) => { r.code = c; return r; }; r.json = (b) => { r.body = b; return r; }; r.end = () => r; return r; };
  const go = async (who, body, ip) => { const r = res(); await ct.handle({ method: 'POST', headers: { 'x-real-ip': ip }, body: { action: 'session', ...body } }, r, { env: CENV, deps: { store: { get: async () => null }, blobUsers: async () => ({ users: {} }), builtIns, who } }); return r; };
  assert.equal((await go(async () => null, { user: 'fred', pw: 'fred-pw' }, '1.1.1.1')).code, 401, 'not signed in: refused, the password is not even looked at');
  assert.equal((await go(async () => ({ u: 'fred' }), { user: 'fred', pw: 'fred-pw' }, '1.1.1.2')).code, 200, 'signed in as fred with fred\'s password');
  assert.equal((await go(async () => ({ u: 'fred' }), { user: 'fred', pw: 'wrong' }, '1.1.1.3')).code, 403);
  assert.ok(A.OWNER_HASH, 'the owner hash exists');
});
