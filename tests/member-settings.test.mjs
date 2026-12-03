// A connected member's own Obsidian settings (3 Dec 2026): risk, rules and news, within the owner's limits.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const MS = require('../api/_member-settings.js');
const EP = require('../api/member-settings.js');
const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const res = () => ({ code: 0, body: null, setHeader() {}, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } });

test('clean: risk inside the ceiling, known rules only, a known news mode', () => {
  assert.deepEqual(MS.clean({ risk: 0.0025, rules: { f1: false, g1: true, zz: false }, news: 'close' }), { v: 1, risk: 0.0025, rules: { f1: false, g1: true }, news: 'close' });
  assert.throws(() => MS.clean({ risk: 0.01 }), /risk/);
  assert.throws(() => MS.clean({ risk: 0.005 }, 0.0025), /0.25 %/);
  assert.throws(() => MS.clean({ news: 'always' }), /news/);
  assert.throws(() => MS.clean({ rules: { f1: 'no' } }), /rule/);
  assert.throws(() => MS.pathOf('owner')); assert.throws(() => MS.pathOf('../x'));
  assert.equal(MS.pathOf('vaz'), 'owner/member-settings/vaz.json');
});

test('apply: a member only narrows what the owner allows', () => {
  const L = { risk: 0.0025, goldRisk: 0.0025, rulesOff: ['q1'], paused: false };
  const a = MS.apply(L, { risk: 0.005, rules: { f1: false, q1: true }, news: 'pause' });
  assert.equal(a.risk, 0.0025); assert.equal(a.goldRisk, 0.0025);          // never over the ceiling
  assert.deepEqual(a.rulesOff, ['q1']); assert.deepEqual(a.memberOff, ['f1']);   // the owner's off rule stays off
  assert.equal(a.news, 'pause');
  assert.equal(MS.apply(L, { risk: 0.001 }).risk, 0.001);
  assert.equal(MS.apply(L, null), L); assert.equal(MS.apply(L, { news: 'off' }).news, undefined);
  assert.equal(MS.apply(L, { risk: 'x', news: 'close' }).news, 'close');     // one bad field never drops the others
});

test('newsAt: the pause window and the close window', () => {
  const ev = [{ t: 10000, title: 'CPI' }];
  assert.equal(MS.newsAt(ev, 10000 - 1801, 'pause'), null);
  assert.deepEqual(MS.newsAt(ev, 10000 - 1800, 'pause'), { title: 'CPI', t: 10000, close: false });
  assert.equal(MS.newsAt(ev, 10000 - 301, 'close').close, false);
  assert.equal(MS.newsAt(ev, 10000 - 300, 'close').close, true);
  assert.equal(MS.newsAt(ev, 10000 + 1800, 'close').close, true);
  assert.equal(MS.newsAt(ev, 10000 + 1801, 'close'), null);
  assert.equal(MS.newsAt(ev, 10000, 'off'), null);
  assert.deepEqual(MS.calEvents([{ title: 'Core CPI m/m', country: 'USD', impact: 'High', at: 5 }, { title: 'CPI m/m', country: 'CAD', impact: 'High', at: 6 }, { title: 'Unemployment Claims', country: 'USD', impact: 'High', at: 7 }, { title: 'FOMC Statement', country: 'USD', impact: 'High', at: 8 }]).map((e) => e.t), [5, 8]);
});

test('the endpoint: a member reads and writes only their own file, inside the owner\'s ceiling', async () => {
  const files = { 'config.json': { liveMembers: { vaz: { risk: 0.0025 } } }, 'owner/live-settings.json': { rules: { q1: false }, paused: false } };
  const d = (u, extra = {}) => ({ env: { GH_TOKEN: 'x' }, who: async () => (u ? { u } : null), sameOrigin: () => true, read: async (p) => files[p] || null, now: 1000, ...extra });
  let r = res(); await EP.handle({ method: 'GET' }, r, d(null)); assert.equal(r.code, 401);
  r = res(); await EP.handle({ method: 'GET' }, r, d('owner')); assert.equal(r.code, 403);
  r = res(); await EP.handle({ method: 'GET' }, r, { ...d('carlos'), who: async () => ({ u: 'carlos', perms: { liveTrade: 'no' } }) }); assert.equal(r.code, 403);
  r = res(); await EP.handle({ method: 'GET' }, r, d('vaz')); assert.equal(r.code, 200); assert.equal(r.body.maxRisk, 0.0025);
  assert.equal(r.body.rules.find((x) => x.id === 'q1').deskOff, true); assert.equal(r.body.rules.find((x) => x.id === 'f1').deskOff, false);
  r = res(); await EP.handle({ method: 'GET' }, r, d('carlos')); assert.equal(r.body.maxRisk, 0.005);
  r = res(); await EP.handle({ method: 'POST', body: { settings: { risk: 0.005 } } }, r, d('vaz', { write: async () => { throw new Error('must not write'); } })); assert.equal(r.code, 400);
  r = res(); await EP.handle({ method: 'POST', body: { settings: { news: 'close' } } }, r, d('vaz', { sameOrigin: () => false })); assert.equal(r.code, 403);
  let wrote = null; r = res();
  await EP.handle({ method: 'POST', body: { settings: { risk: 0.001, rules: { f1: false }, news: 'close', account: '*1', paused: false } } }, r, d('vaz', { write: async (env, b, file) => { wrote = { b, file }; } }));
  assert.equal(r.code, 200); assert.equal(wrote.file, 'owner/member-settings/vaz.json');
  assert.deepEqual(wrote.b, { v: 1, risk: 0.001, rules: { f1: false }, news: 'close', at: '1970-01-01T00:00:01.000Z' });
});

test('the bot: a member\'s rule off and the news pause are recorded as skips, never sent later; the owner is untouched', async () => {
  const { step, memberSettings, newsEvents } = await import('../council/live-obsidian.mjs');
  const { eventsBetween } = await import('../council/events.mjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-')), w = (f, o) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), JSON.stringify(o)); };
  const cpi = eventsBetween(Date.parse('2026-12-01') / 1000, Date.parse('2026-12-31') / 1000, { type: 'CPI' })[0]; assert.ok(cpi);
  const now = cpi.t - 600;
  w('config.json', { live: { on: true, account: '*7653', only: 'obsidian', risk: 0.005 } });
  const rec = (id, kind) => ({ id, kind, market: 'nas100', side: 1, status: 'open', t: now - 30, first: now - 20, entry: 20000, stop: 19950, target: 20100, last: 20000 });
  w('obsidian/desk.json', { at: new Date(now * 1000).toISOString(), records: [rec('a', 'obsidian-f1'), rec('b', 'obsidian-l8')] });
  w('owner/member-settings/vaz.json', { v: 1, rules: { f1: false }, news: 'pause' });
  assert.equal(memberSettings(dir, 'vaz').news, 'pause'); assert.equal(memberSettings(dir, 'nobody'), null);
  assert.ok(newsEvents(dir, now).some((e) => e.t === cpi.t));
  const connect = async () => { throw new Error('must not connect'); };
  const r = await step({ env: { CTRADER_LIVE: 'on', CTRADER_CLIENT_ID: 'a', CTRADER_CLIENT_SECRET: 'b', CTRADER_ACCESS_TOKEN: 'c' }, dir, now, connect, who: 'vaz', tail: '2652', log() {} });
  assert.ok(r.nothing, JSON.stringify(r));
  const J = JSON.parse(fs.readFileSync(path.join(dir, 'live/vaz/obsidian.json'), 'utf8'));
  assert.match(J.trades.find((t) => t.id === 'a').why, /your own account settings/);
  assert.match(J.trades.find((t) => t.id === 'b').why, /^news: no new trade around/);
  assert.ok(J.trades.every((t) => t.status === 'skip'));
});

test('wiring: routed on the Worker, on the Profile card, nothing kept in the browser', () => {
  assert.match(read('cloudflare/src/worker.mjs'), /'member-settings': memberSettings/);
  assert.match(read('vercel.json'), /api\/member-settings\.js/);
  const page = read('market-structure.html'), js = page.slice(page.indexOf('<script id="ms-ms-js">'), page.indexOf('</script>', page.indexOf('<script id="ms-ms-js">')));
  assert.ok(page.includes('id="ms-tl-set"')); assert.ok(js.includes('/api/member-settings'));
  assert.ok(!/localStorage|sessionStorage/.test(js));
  const bot = read('council/live-obsidian.mjs');
  assert.match(bot, /closed before news/); assert.match(bot, /MS\.apply\(L, memberSettings\(dir, who\)\)/);
});
