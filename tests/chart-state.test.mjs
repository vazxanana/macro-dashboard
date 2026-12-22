// node --test tests/chart-state.test.mjs: the charts kept on the account and the links to one view (api/chart-state.js,
// assets/cp-sync.js; 22 Dec 2026). Offline: a store in memory.
import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module'; import fs from 'node:fs';
const require = createRequire(import.meta.url), A = require('../api/chart-state.js'), Y = require('../assets/cp-sync.js');
const mem = () => { const m = new Map(); return { m, get: async (p) => (m.has(p) ? JSON.parse(m.get(p)) : null), put: async (p, v) => { m.set(p, JSON.stringify(v)); }, del: async (p) => { m.delete(p); } }; };
const call = async (store, u, { method = 'POST', body, query = {}, origin = true, now } = {}) => { const r = { h: {}, setHeader(k, v) { this.h[k.toLowerCase()] = v; }, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  await A.handle({ method, headers: {}, body, query }, r, { env: {}, store, now, who: async () => (u ? { u } : null), sameOrigin: () => origin }); return r; };
const set = (o) => ({ set: Object.fromEntries(Object.entries(o).map(([k, [n, v]]) => [k, { n, v: JSON.stringify(v) }])) });

test('each account reads and writes only its own charts; no session, no charts', async () => {
  A._reset(); const s = mem();
  assert.equal((await call(s, null, { method: 'GET' })).code, 401); assert.equal((await call(s, null, { body: set({ fav: [0, []] }) })).code, 401);
  assert.equal((await call(s, 'ann', { body: set({ fav: [0, []] }), origin: false })).code, 403, 'another site cannot write');
  assert.deepEqual((await call(s, 'ann', { body: set({ state: [0, { n: 1 }], 'd:xau': [0, [{ type: 'h', price: 5 }]] }) })).body.saved, { state: 1, 'd:xau': 1 });
  assert.deepEqual((await call(s, 'bob', { method: 'GET' })).body, { items: {}, shares: [] });
  assert.equal((await call(s, '../ann', { method: 'GET' })).code, 403); assert.equal([...s.m.keys()].join(), 'chart-state/ann.json');
});
test('a value moved by another device is never overwritten: the page gets it back to merge', async () => {
  A._reset(); const s = mem(); await call(s, 'ann', { body: set({ 'd:xau': [0, [{ a: 1 }]], fav: [0, ['h']] }) });
  const r = await call(s, 'ann', { body: set({ 'd:xau': [0, [{ b: 2 }]], fav: [1, ['h', 't']] }) });
  assert.deepEqual(r.body, { saved: { fav: 2 }, clash: { 'd:xau': { n: 1, v: '[{"a":1}]' } } });
  assert.equal((await call(s, 'ann', { method: 'GET' })).body.items['d:xau'].v, '[{"a":1}]');
});
test('only the charts\' own keys, of their own shape and size', async () => {
  A._reset(); const s = mem();
  for (const [k, v] of [['paper', '{}'], ['scripts', '[]'], ['d:../x', '[]'], ['__proto__', '{}'], ['state', '[]'], ['fav', '{}'], ['fav', 'no'], ['fav', 5], ['d:xau', JSON.stringify(['x'.repeat(A.LIM.value)])]]) {
    const set0 = JSON.parse(`{${JSON.stringify(k)}:{"n":0,"v":${JSON.stringify(v)}}}`); assert.equal((await call(s, 'ann', { body: { set: set0 } })).code, 400, k + ' ' + String(v).slice(0, 12)); }
  assert.equal(s.m.size, 0); const big = JSON.stringify(['x'.repeat(A.LIM.value - 100)]);
  const many = Object.fromEntries(['a', 'b', 'c', 'd'].map((k) => ['d:' + k, { n: 0, v: big }])); assert.equal((await call(s, 'ann', { body: { set: many } })).code, 413); assert.equal(s.m.size, 0, 'nothing saved in part');
  for (const b of ['{bad', [], 5, {}, { set: [] }, { share: 5 }, { share: { v: { state: 'x' } } }]) assert.equal((await call(s, 'ann', { body: b })).code, 400);
});
test('a link: read by anyone who holds it, says no name, dies when its owner deletes it', async () => {
  A._reset(); const s = mem(), v = { state: { n: 1 }, draws: { xau: [{ type: 'h', price: 5 }] }, view: null, extra: 'secret' };
  const t = (await call(s, 'ann', { body: { share: { name: '<b>Gold</b>\n 1h', v } } })).body.t; assert.match(t, /^[A-Za-z0-9_-]{24}$/);
  const g = await call(s, null, { method: 'GET', query: { v: t } }); assert.equal(g.code, 200); assert.equal(g.body.name, 'b Gold /b 1h'); assert.ok(!/ann|secret/.test(JSON.stringify(g.body))); assert.match(g.h['x-robots-tag'], /noindex/); assert.match(g.h['cache-control'], /no-store/);
  for (const bad of ['x', '../chart-state/ann', t.slice(0, -1) + '!', ['a']]) assert.equal((await call(s, null, { method: 'GET', query: { v: bad } })).code, 404);
  assert.equal((await call(s, 'bob', { body: { unshare: t } })).code, 404, 'another account cannot delete it');
  assert.equal((await call(s, 'ann', { method: 'GET' })).body.shares.length, 1); assert.equal((await call(s, 'ann', { body: { unshare: t } })).code, 200);
  assert.equal((await call(s, null, { method: 'GET', query: { v: t } })).code, 404); assert.deepEqual((await call(s, 'ann', { method: 'GET' })).body.shares, []);
});
test('the sync rules: send, take, merge; both devices\' drawings stay', () => {
  const j = JSON.stringify, a = j([{ type: 'h', price: 1 }]), b = j([{ type: 'h', price: 2 }]), at = (n, v) => ({ n, h: Y.sum(v) });
  assert.equal(Y.decide(a, undefined, undefined), 'send'); assert.equal(Y.decide('[]', undefined, undefined), 'none'); assert.equal(Y.decide(null, { n: 3, v: a }, undefined), 'take');
  assert.equal(Y.decide(a, { n: 3, v: a }, undefined), 'same'); assert.equal(Y.decide('{"b":1,"a":2}', { n: 1, v: '{"a":2,"b":1}' }, undefined), 'same', 'the order of the keys is not a change');
  assert.equal(Y.decide(a, { n: 4, v: b }, at(3, a)), 'take'); assert.equal(Y.decide(b, { n: 3, v: a }, at(3, a)), 'send'); assert.equal(Y.decide('[]', { n: 3, v: a }, at(3, a)), 'send', 'deleting is a change too');
  assert.equal(Y.decide(b, { n: 4, v: '[]' }, at(3, a)), 'merge'); assert.deepEqual(JSON.parse(Y.merge('d:xau', b, a)).map((x) => x.price), [1, 2]); assert.equal(JSON.parse(Y.merge('d:xau', a, a)).length, 1);
  assert.deepEqual(JSON.parse(Y.merge('lays', j([{ id: 'x', at: 5, name: 'new' }]), j([{ id: 'x', at: 3, name: 'old' }, { id: 'y', at: 1 }]))).map((x) => x.name || x.id), ['new', 'y']);
  assert.deepEqual(JSON.parse(Y.merge('tpl', j([{ n: 'A', s: 2 }]), j([{ n: 'A', s: 1 }, { n: 'B' }]))).map((x) => x.n), ['A', 'B']);
});
test('scripts stay on the device, a shared position carries no account, the endpoint is registered', () => {
  const p = fs.readFileSync('assets/charts-pro.js', 'utf8'), y = fs.readFileSync('assets/cp-sync.js', 'utf8');
  assert.ok(!/ms-scripts-/.test(y)); assert.ok(p.includes("/^pos/.test(k) && k !== 'posStyle') delete o[k]; delete o.alert")); assert.ok(p.includes('s.ind = s.ind.filter((x) => !x.sid)'));
  assert.ok(p.includes('if (!POP && !VT)'), 'a shared view never writes over the reader\'s charts');
  assert.match(fs.readFileSync('cloudflare/src/worker.mjs', 'utf8'), /'chart-state': chartState/);
});
