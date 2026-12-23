// 23 Dec 2026: settings that could not be read are never shown as empty (and so never saved over); a member's own "off" survives a
// strategy being off for everyone
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), LIVE = require('../api/live-settings.js'), DEMO = require('../api/demo-settings.js'), MEM = require('../api/member-settings.js'), OS = require('../api/_owner-store.js');
const res = () => ({ code: 0, body: null, setHeader() {}, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } });
const file = (o) => ({ ok: true, status: 200, arrayBuffer: async () => Buffer.from(JSON.stringify(o)) }), no = (status) => ({ ok: false, status });
const web = (F) => async (u) => { const k = Object.keys(F).find((x) => String(u).includes(x)); return k ? F[k] : no(404); };
const get = async (E, u, F, more = {}) => { const r = res(); await E.handle({ method: 'GET', headers: {} }, r, { env: { GH_TOKEN: 'x' }, fetch: web(F), who: async () => ({ u, role: 'member' }), ...more }); return r; };
const dbOf = (path, body) => ({ prepare: (q) => ({ bind(p) { this.p = p; return this; }, async run() { return {}; }, async first() { return /SELECT/.test(q) && this.p === path ? { body: JSON.stringify(body) } : null; } }) });
test('the owner\'s live and demo settings, and a member\'s: a failed read says so', async () => {
  for (const [E, u] of [[LIVE, 'owner'], [DEMO, 'owner'], [MEM, 'vaz']]) {
    assert.equal((await get(E, u, { 'config.json': file({}) })).code, 200, 'nothing saved yet is fine');
    const r = await get(E, u, { 'config.json': file({}), 'owner/': no(500) }); assert.equal(r.code, 502); assert.match(r.body.error, /could not be read/);
    assert.equal((await get(E, u, { 'config.json': no(503) })).code, 502);
  }
});
test('the site\'s own copy stands in when the file does not answer', async () => {
  const r = await get(LIVE, 'owner', { 'config.json': file({}), 'owner/': no(500) }, { db: dbOf('owner/live-settings.json', { v: 1, paused: true, at: '2026-12-23T00:00:00Z' }) });
  assert.equal(r.code, 200); assert.equal(r.body.settings.paused, true);
  await assert.rejects(OS.strict(null, 'config.json', async () => { throw new Error('down'); }), { status: 502 });
});
test('a member\'s own "off" is kept when the page cannot send it', async () => {
  const was = { v: 1, rules: { f1: false, q1: false, zz: 'x' } }; let wrote; const r = res();
  await MEM.handle({ method: 'POST', body: { settings: { risk: 0.001, rules: { q1: true } } } }, r, { env: {}, who: async () => ({ u: 'vaz' }), sameOrigin: () => true, read: async (p) => (p.startsWith('owner/member') ? was : null), write: async (e, b) => { wrote = b; }, now: 0 });
  assert.equal(r.code, 200); assert.deepEqual(wrote.rules, { f1: false, q1: true });
  let n = 0; const f = res(); await MEM.handle({ method: 'POST', body: { settings: { risk: 0.001 } } }, f, { env: { GH_TOKEN: 'x' }, fetch: async () => no(500), who: async () => ({ u: 'vaz' }), sameOrigin: () => true, write: async () => { n++; } });
  assert.equal(f.code, 502); assert.equal(n, 0, 'never saved over what could not be read');
  assert.match(fs.readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8'), /What you saved is still in force/);
});
