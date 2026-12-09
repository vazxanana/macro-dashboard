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
  assert.ok((src.match(/--c:\$\{esc\(String\(v\.color\)\)\}/g) || []).length >= 2);
});
test('/cdata: owner/ files are the owner\'s alone', async () => {
  const sha = (s) => crypto.createHash('sha256').update(s).digest('hex'), ENV = { CTRADER_LINK_KEY: 'link-key-fake-0123456789' };
  const deps = { builtIns: { luxus: { name: 'Luxus', hash: sha('lx-pw'), role: 'viewer' } }, blobUsers: async () => ({ users: {} }) };
  const res = () => { const r = { code: 0, body: null, headers: {} }; r.setHeader = (k, v) => { r.headers[k.toLowerCase()] = v; }; r.status = (c) => { r.code = c; return r; }; r.json = (b) => { r.body = b; return r; }; r.send = (b) => { r.body = b; return r; }; r.end = () => r; return r; };
  const lr = res(); await login.handle({ method: 'POST', headers: { host: 'x.test' }, body: { password: 'lx-pw' } }, lr, { env: ENV, deps });
  const cookie = String(lr.headers['set-cookie']).split(';')[0];
  const buf = Buffer.from('{"q1":true}');
  const f = async () => ({ ok: true, status: 200, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length) });
  const r = res(); await data.handle({ method: 'GET', headers: { host: 'x.test', cookie }, query: { p: 'owner/live-settings.json' } }, r, { env: ENV, fetch: f, deps });
  assert.equal(r.code, 404);
});
