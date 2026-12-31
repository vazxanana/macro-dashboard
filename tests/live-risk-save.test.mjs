// node --test tests/live-risk-save.test.mjs: settings saved on the site reach the council, and each demo account has its own risk
// (owner, 22 Dec 2026: "Live i need to be able to save settings of the risk")
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { pull, pullKey } from '../council/owner-pull.mjs';
import { readConfig } from '../council/owner-config.mjs';
import { fetchOriginal } from '../council/live.mjs';
import { originalConfig } from '../council/live-obsidian.mjs';
const require = createRequire(import.meta.url), CT = require('../api/ctrader-link.js'), OS = require('../api/_owner-store.js'), RK = require('../api/_obsidian-risk.js'), XY = require('../api/_xy-demo.js'), OR = require('../api/_obsidian-original-switches.js');
const NOW = Date.UTC(2026, 11, 22, 22), ENV = { CTRADER_CLIENT_ID: 'cid', CTRADER_CLIENT_SECRET: 'secret', CTRADER_LINK_KEY: '32-test-character-ctrader-link-key', BLOB_READ_WRITE_TOKEN: 'b', SITE_ORIGIN: 'https://x.test' };
const D = 'D'.repeat(43), E = 'E'.repeat(43);
function d1() { const q = new DatabaseSync(':memory:'); return { prepare(sql) { const s = q.prepare(sql), run = (...x) => ({ meta: { changes: Number(s.run(...x).changes) } }); return { run, all: () => ({ results: s.all() }), first: () => s.get() ?? null, bind: (...x) => ({ run: () => run(...x), all: () => ({ results: s.all(...x) }), first: () => s.get(...x) ?? null }) }; } }; }
const reply = () => { const r = { headers: {} }; r.setHeader = (k, v) => { r.headers[k] = v; }; r.status = (n) => { r.code = n; return r; }; r.json = (b) => { r.body = b; return r; }; return r; };
const files = (F) => async (u) => { const p = decodeURIComponent(String(u)).split('council-data/')[1].split('?')[0]; return new Response(F[p] ?? 'no', { status: F[p] ? 200 : 404 }); };
async function page(name, method, body, { db, F = {}, u = 'owner' }) { const r = reply(); await require(`../api/${name}.js`).handle({ method, body, headers: {} }, r, { env: {}, db, now: NOW, sameOrigin: () => true, who: async () => ({ u, perms: {} }), fetch: files(F) }); return r; }
const ct = async (db, req) => { const r = reply(); await CT.handle({ headers: { host: 'x.test', origin: 'https://x.test', ...(req.headers || {}) }, ...req }, r, { env: ENV, demoDb: db, deps: { who: async () => (req.u === null ? null : { u: req.u || 'owner' }), store: { get: async () => null } } }); return r; };
const site = (db) => async (url, o) => { const q = Object.fromEntries(new URL(url).searchParams), r = await ct(db, { method: 'GET', query: q, headers: o.headers, origin: undefined }); return new Response(JSON.stringify(r.body), { status: r.code }); };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'lrs-'));

test('a risk saved on the Live page reaches the bot’s own settings, with no GitHub token', async () => {
  const db = d1(), dir = tmp(); fs.writeFileSync(path.join(dir, 'config.json'), '{"live":{"on":true,"risk":0.01,"riskBy":{"nas100":0.03}}}');
  const old = '{"v":1,"riskBy":{"nas100":0.005},"rules":{"q1":false},"at":"2026-12-02T19:09:13Z"}'; fs.mkdirSync(path.join(dir, 'owner')); fs.writeFileSync(path.join(dir, 'owner/live-settings.json'), old);
  const F = { 'owner/live-settings.json': old, 'config.json': '{"live":{}}' };
  let g = await page('live-settings', 'GET', null, { db, F }); assert.equal(g.body.settings.riskBy.nas100, 0.005); assert.equal(g.body.canWrite, true);
  const s = await page('live-settings', 'POST', { settings: { riskBy: { nas100: 0.0075 }, rules: { q1: false }, dayStop: 0.1 } }, { db, F }); assert.equal(s.code, 200, JSON.stringify(s.body));
  g = await page('live-settings', 'GET', null, { db, F }); assert.equal(g.body.settings.riskBy.nas100, 0.0075, 'the page shows what was saved, before the council has it');
  assert.equal(readConfig(dir).live.riskBy.nas100, 0.005);
  assert.deepEqual(await pull(dir, { env: ENV, get: site(db), now: NOW }), { wrote: ['owner/live-settings.json'] });
  const L = readConfig(dir).live; assert.equal(L.riskBy.nas100, 0.0075); assert.equal(L.dayStop, 0.1); assert.deepEqual(L.rulesOff, ['q1']);
  assert.deepEqual(await pull(dir, { env: ENV, get: site(db), now: NOW }), { wrote: [] }, 'nothing new, nothing written');
  fs.writeFileSync(path.join(dir, 'owner/live-settings.json'), '{"v":1,"paused":true,"at":"2026-12-23T00:00:00Z"}'); await pull(dir, { env: ENV, get: site(db), now: NOW }); assert.equal(readConfig(dir).live.paused, true, 'a newer change made by hand is not undone');
});
test('the other three pages save the same way; a member can only reach their own file', async () => {
  const db = d1(), dir = tmp(); assert.equal((await page('evolve', 'POST', { on: false }, { db })).code, 200); assert.equal((await page('evolve', 'GET', null, { db })).body.settings.on, false);
  assert.equal((await page('evolve', 'POST', { back: '1.1' }, { db })).body.settings.on, false, 'the second control keeps the first');
  const m = await page('member-settings', 'POST', { settings: { risk: 0.002 } }, { db, u: 'alice' }); assert.equal(m.code, 200, JSON.stringify(m.body));
  assert.equal((await page('member-settings', 'GET', null, { db, u: 'bob' })).body.settings.risk, undefined); assert.equal((await page('live-settings', 'POST', { settings: {} }, { db, u: 'alice' })).code, 403);
  const r = await pull(dir, { env: ENV, get: site(db), now: NOW }); assert.deepEqual(r.wrote.sort(), ['owner/evolve.json', 'owner/member-settings/alice.json']); assert.deepEqual(readConfig(dir).evolve, { on: false, back: '1.1' });
});
test('a site that is down, refuses or answers nonsense changes nothing; no path outside the settings is ever written', async () => {
  const dir = tmp(), at = new Date(NOW).toISOString(), go = (body, status = 200) => pull(dir, { env: ENV, now: NOW, get: async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }) });
  assert.ok((await go('x', 500)).why); assert.ok((await go('<html>')).why); assert.ok((await go({})).why); assert.ok((await pull(dir, { env: ENV, get: async () => { throw Error('net'); } })).why); assert.ok((await pull(dir, { env: {} })).why);
  const bad = ['config.json', 'owner/../config.json', 'owner/member-settings/../x.json', 'live/halt.json', '/etc/x.json', 'owner/other.json'].map((p) => ({ path: p, body: { at } }));
  assert.deepEqual((await go({ settings: [...bad, { path: 'owner/evolve.json', body: [] }, { path: 'owner/evolve.json', body: { at: 'x' } }, { path: 'owner/evolve.json', body: { at: '2030-01-01' } }] })).wrote, []); assert.deepEqual(fs.readdirSync(dir), []);
  await assert.rejects(OS.save(d1(), 'config.json', { at })); await assert.rejects(OS.save({ prepare() { throw Error('down'); } }, 'owner/evolve.json', { at }), { status: 503 });
  const k = await ct(d1(), { method: 'GET', query: { 'owner-settings': '1' }, headers: { 'x-box-key': 'nope' } }); assert.equal(k.code, 403); assert.notEqual(pullKey(ENV), CT._t.originalKey(ENV)); assert.equal(pullKey(ENV), CT._t.settingsKey(ENV));
});
test('risk per demo account: X, Y and Original apart, inside the limit, and an account that is on stays on', async () => {
  const db = d1(), set = (b, x = {}) => ct(db, { method: 'POST', body: { action: 'obsidian-risk-set', account: D, kind: 'demo', ...b }, ...x });
  assert.equal((await set({ x: 10 }, { u: 'fred' })).code, 403); assert.equal((await set({ x: 10 }, { u: null })).code, 401);
  for (const b of [{}, { v3: 10 }, { x: 4 }, { y: 51 }, { original: 0.5 }, { x: '10' }, { x: 10, original: 99 }, { x: 10, kind: 'live' }, { x: 10, account: 'x' }]) assert.equal((await set(b)).code, 400, JSON.stringify(b));
  assert.deepEqual(await RK.all(db), {}, 'half of a refused change is never saved');
  let now = await XY.setAccount(db, { key: D, kind: 'demo', accountId: '77', plan: 'x', enabled: true, epoch: 0, riskBps: 25, now: NOW });
  now = await XY.setAccount(db, { key: D, kind: 'demo', accountId: '77', plan: 'y', enabled: true, epoch: now.epoch, riskBps: 25, now: NOW });
  assert.equal((await set({ x: 10, epoch: now.epoch - 1 })).code, 409, 'a page that is behind changes nothing');
  const r = await set({ x: 10, original: 30, epoch: now.epoch }); assert.equal(r.code, 200, JSON.stringify(r.body)); assert.deepEqual(r.body.risk, { [D]: { x: 10, original: 30, y: 25 } }); assert.equal(r.body.epoch, now.epoch + 1);
  const arm = (plan) => XY.readArm(db, { key: D, kind: 'demo', accountId: '77' }, plan), x = await arm('x'); assert.equal(x.armed, true); assert.equal(x.riskBps, 10); assert.equal(x.armedAt, NOW, 'on since the same moment'); assert.equal((await arm('y')).riskBps, 25, 'the other plan keeps its own');
  now = await XY.stopAll(db); assert.equal((await set({ x: 20, epoch: now.epoch })).code, 200); assert.equal((await XY.state(db)).stopped, true, 'saving a risk never turns anything on');
});
test('the Original runner trades an account at its own risk; a value over the limit falls back to the usual one', async () => {
  const db = d1(); await OR.set(db, { key: D, accountId: '77', enabled: true, now: NOW }); await OR.set(db, { key: E, accountId: '78', enabled: true, now: NOW }); await RK.set(db, { key: D, strategy: 'original', bps: 20, now: NOW });
  const L = await fetchOriginal(ENV, site(db)), a = L.find((x) => x.id === '77'), b = L.find((x) => x.id === '78');
  assert.equal(originalConfig({}, a).risk, 0.002); assert.equal(originalConfig({}, a).goldRisk, 0.002); assert.equal(originalConfig({}, b).risk, 0.005);
  const over = await fetchOriginal(ENV, async () => new Response(JSON.stringify({ accounts: [{ ref: 'original-0123456789ab', id: '9', on: true, at: NOW, risk: 0.2 }] }))); assert.equal(originalConfig({}, over[0]).risk, 0.005);
});
test('the smallest balance V3 needs follows the chosen risk', () => { const g = { minVolume: 100, stepVolume: 100 }, n = CT._t.v3BalanceNeeded; assert.ok(n('gold', g, 0.005) < n('gold', g)); assert.equal(n('gold', g), n('gold', g, 0.0025)); });
test('wired: the Worker hands the database over and the loop collects', () => {
  const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  assert.match(rd('cloudflare/src/worker.mjs'), /\['live-settings', 'demo-settings', 'member-settings', 'evolve'(?:, '[a-z-]+')*\]\.includes\(name\)\) return run\(\(req, res\) => h\.handle\(req, res, \{ db: env\.STORE_DB \}\)/);
  assert.match(rd('.github/workflows/council.yml'), /timeout 25 node council\/owner-pull\.mjs data/);
});
