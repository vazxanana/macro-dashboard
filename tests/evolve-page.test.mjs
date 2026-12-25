// node --test tests/evolve-page.test.mjs: the Evolution tab on the Desk (22 Dec 2026, owner: "build the Evolution page on the Desk")
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fresh, turn } from '../council/evolve.mjs';
import { readConfig } from '../council/owner-config.mjs';
const require = createRequire(import.meta.url), API = require('../api/evolve.js'), P = require('../assets/ms-evolve.js');
const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const NOW = Date.UTC(2026, 11, 28, 12), skip = { rule: 'g1', dim: 'side', val: 'sell', since: NOW / 1000 - 86400 };

async function call(method, body, { u = 'owner', same = true, file, status = 200 } = {}) {
  const wrote = []; let out; const res = { setHeader() {}, status(s) { return { json: (j) => { out = { s, j }; } }; } };
  await API.handle({ method, body, headers: {} }, res, { env: { GH_TOKEN: 'x' }, now: NOW, who: async () => (u ? { u } : null), sameOrigin: () => same, write: async (env, b, f, p) => { wrote.push([p, b]); },
    fetch: async () => new Response(file === undefined ? 'no' : file, { status: file === undefined ? 404 : status }) });
  return { ...out, wrote };
}
test('the controls: the owner alone, same origin, and only pause or go back', async () => {
  assert.equal((await call('POST', { on: false }, { u: null })).s, 401); assert.equal((await call('GET', null, { u: 'fred' })).s, 404); assert.equal((await call('POST', { on: false }, { u: 'fred' })).s, 404);
  assert.equal((await call('POST', { on: false }, { same: false })).s, 403); assert.equal((await call('DELETE')).s, 405);
  for (const b of [{}, { back: '1.0' }, { back: '../x' }, { back: 3 }, { on: 'no' }, { champion: { v: '9' } }, 'x{']) { const r = await call('POST', b); assert.equal(r.s, 400, JSON.stringify(b)); assert.equal(r.wrote.length, 0); }
  const p = await call('POST', { on: false }, { file: '{"v":1,"on":true,"back":"1.2"}' }); assert.deepEqual(p.wrote, [['owner/evolve.json', { v: 1, on: false, back: '1.2', at: new Date(NOW).toISOString() }]], 'pausing keeps the other setting');
  const g = await call('POST', { back: '1.3' }, { file: '{"v":1,"on":false}' }); assert.equal(g.wrote[0][1].on, false); assert.equal(g.wrote[0][1].back, '1.3');
  for (const o of [{ file: '{broken' }, { file: 'x', status: 500 }]) { const r = await call('POST', { on: true }, o); assert.ok(r.s >= 500); assert.equal(r.wrote.length, 0, 'an unreadable file is never written over'); }
  assert.match(rd('cloudflare/src/worker.mjs'), /'live-settings': liveSettings, evolve,/);
});
test('the bot and the engine read the controls; the owner’s "go back" takes out the newest change and buries it', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'evp-')); fs.mkdirSync(path.join(dir, 'owner')); assert.equal(readConfig(dir).evolve, undefined);
  fs.writeFileSync(path.join(dir, 'owner', 'evolve.json'), '{"on":false,"back":"1.1"}'); assert.deepEqual(readConfig(dir).evolve, { on: false, back: '1.1' });
  fs.writeFileSync(path.join(dir, 'owner', 'evolve.json'), '{oops'); assert.equal(readConfig(dir).evolve, undefined);
  const S = fresh(NOW / 1000 - 1e6); S.champion = { v: '1.1', skips: [skip] }; S.versions.push({ v: '1.1', at: 'x', change: 'c', state: 'in force' });
  turn(S, [], NOW / 1000, '1.0'); assert.equal(S.champion.v, '1.1', 'an old "go back" does nothing');
  turn(S, [], NOW / 1000, '1.1'); assert.equal(S.champion.v, '1.2'); assert.equal(S.champion.skips.length, 0); assert.equal(S.graveyard.at(-1).from, 'owner');
  turn(S, [], NOW / 1000, '1.1'); assert.equal(S.champion.v, '1.2', 'once');
  assert.match(rd('council/live-obsidian.mjs'), /cfg\.evolve\.back === version\.v\) version = null/);
});
const S0 = () => ({ ...fresh(NOW / 1000 - 1e6), at: new Date(NOW - 600e3).toISOString(), on: true, limits: { need: 60, days: 20, t: 3, slots: 3 }, read: { all: { n: 40 }, slices: [{ market: 'xau', by: 'side', value: 'sell', n: 20, mean: -0.4 }, { market: 'xau', by: 'side', value: 'buy', n: 20, mean: 0.2 }, { market: 'xau', by: 'cost', value: 'cheap', n: 40, mean: -0.1 }] } });
test('the page: figures in words, names escaped, no empty promise of a verdict', () => {
  const S = S0(), html = P.page({ S, T: [], logged: 40, C: { canWrite: true, on: true } }, {}, NOW);
  assert.match(html, /The desk trades every rule as it is\. No idea is being tested\. Checked 10 min ago\./); assert.match(html, /Nothing to go back to yet/); assert.match(html, /−0\.40R/); assert.doesNotMatch(html, /Cost 5% of risk or less/);
  assert.doesNotMatch(html, /undefined|NaN|null/);
  S.running = [{ ...skip, idea: '<img src=x>', start: NOW / 1000, at: new Date(NOW).toISOString(), suggestedBy: { n: 20, mean: -0.4 } }]; S.champion = { v: '1.1', skips: [skip] };
  const h2 = P.page({ S, T: [{ t: NOW / 1000, market: 'xau', side: 'buy', rule: '<b>', session: 'asia' }], logged: 1, C: { canWrite: true, on: true } }, {}, NOW);
  assert.doesNotMatch(h2, /<img|<b>,/); assert.match(h2, /data-ev="back"/); assert.match(h2, /No verdict before 17 Jan/); assert.doesNotMatch(h2, /undefined|NaN/);
  assert.match(P.page({ S, T: [], logged: 1, C: { canWrite: true, on: true, back: '1.1' } }, {}, NOW), /Going back\. The history updates at the next check/);
  assert.match(P.status({ ...S0(), on: false }, NOW), /^Paused\./); assert.match(P.status({ ...S0(), at: new Date(NOW - 9 * 3600e3).toISOString() }, NOW), /something is holding it up/);
  assert.deepEqual(P.months(Date.UTC(2027, 0, 5)), ['2027-01', '2026-12']);
});
test('the tab is the owner’s, loads late, and no rule is named in a page file', () => {
  const t = rd('assets/desk-trades.js'), js = rd('assets/ms-evolve.js'); assert.match(t, /dataset\.role === 'owner' && \$\('ms-evolve-src'\)/);
  assert.match(rd('market-structure.html'), /<template id="ms-evolve-src"><link rel="stylesheet" href="\/assets\/ms-evolve\.css"><script src="\/assets\/ms-evolve\.js"><\/script><\/template>/);
  assert.doesNotMatch(js + rd('assets/ms-evolve.css'), /['"](g1|g2|g3|f1|f2|l8|l9|q1|q2|n2|c1|c2)['"]/);
});
