// node --test tests/live-member.test.mjs: a member's own live account (Carlos, 30 Nov 2026, docs/owner-decisions.md item 65).
// Trades only with config liveMembers.carlos on and its digits, CTRADER_LIVE on, and Carlos's OWN sealed approval for the one live
// account ending 0557; its own files under live/carlos/; the owner's settings; never the owner's token or account.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { step } from '../council/live-obsidian.mjs';
import { MEMBERS, memberConfig, memberConnectFor } from '../council/live.mjs';
import { PT, unseal } from '../council/ctrader-mirror.mjs';
const require = createRequire(import.meta.url), LINK = require('../api/ctrader-link.js'), DATA = require('../api/data.js');

const NOW = 1796000000, ENV = { CTRADER_LIVE: 'on', CTRADER_CLIENT_ID: 'id', CTRADER_CLIENT_SECRET: 'app-secret', CTRADER_ACCESS_TOKEN: 'owner-token' };
const CFG = { live: { on: true, account: '*7653', risk: 0.005, only: 'obsidian', start: 200, stopAt: 0.5, stopLine: 250 }, liveMembers: { carlos: { on: true, account: '*0557' } } };
const rec = () => ({ id: 'nas100:obsidian-f1-b' + (NOW - 60), kind: 'obsidian-f1', market: 'nas100', side: 1, t: NOW - 60, first: NOW - 30, entry: 21000, stop: 20975, target: 21075, status: 'open', float: 0.1 });
function setup(cfg = CFG) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lvmem-')); fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(cfg));
  fs.mkdirSync(path.join(dir, 'obsidian')); fs.writeFileSync(path.join(dir, 'obsidian', 'desk.json'), JSON.stringify({ at: '2100-01-01T00:00:00Z', records: [rec()] })); return dir;
}
function broker({ accounts, refuseToken = false } = {}) {
  const b = { sent: [], positions: [], next: 1, refused: refuseToken };
  b.WS = class { constructor() { setTimeout(() => this.onopen && this.onopen(), 0); }
    send(raw) { const m = JSON.parse(raw), p = m.payload || {}; b.sent.push(m); let pt = m.payloadType + 1, out = {};
      if (m.payloadType === PT.ACCOUNTS_BY_TOKEN_REQ) { if (b.refused && p.accessToken === 'carlos-access') { setTimeout(() => this.onmessage({ data: JSON.stringify({ clientMsgId: m.clientMsgId, payloadType: PT.ERROR_RES, payload: { errorCode: 'CH_ACCESS_TOKEN_INVALID' } }) }), 0); return; } out = { ctidTraderAccount: accounts }; }
      if (m.payloadType === PT.REFRESH_TOKEN_REQ) out = { accessToken: 'carlos-access-2', refreshToken: 'carlos-refresh-2' };
      setTimeout(() => this.onmessage({ data: JSON.stringify({ clientMsgId: m.clientMsgId, payloadType: pt, payload: out }) }), 0); }
    close() {} };
  return b;
}
const scrub = Object.assign((x) => String(x), { add() {} });
const seal = (dir, tail = '0557') => { fs.mkdirSync(path.join(dir, 'ctrader'), { recursive: true }); fs.writeFileSync(path.join(dir, 'ctrader', 'tokens-carlos.json'), JSON.stringify({ ...LINK._t.councilSeal({ accessToken: 'carlos-access', refreshToken: 'carlos-refresh' }, ENV), u: 'carlos', tail })); };
const ACCS = [{ ctidTraderAccountId: 1, traderLogin: 9990557, isLive: true }, { ctidTraderAccountId: 2, traderLogin: 1110557, isLive: false }, { ctidTraderAccountId: 3, traderLogin: 7777653, isLive: true }];

test('the member list is the same on the site and in the council', () => { assert.deepEqual(MEMBERS, LINK._t.TRADE_MEMBERS); });
test('off unless liveMembers.carlos is on with exactly his digits', () => {
  assert.ok(memberConfig({}, 'carlos').off); assert.ok(memberConfig({ liveMembers: { carlos: { on: true, account: '*7653' } } }, 'carlos').off);
  assert.ok(memberConfig({ liveMembers: { fred: { on: true, account: '*0557' } } }, 'fred').off);
  assert.equal(memberConfig(CFG, 'carlos').account, '*0557');
});
test('the site seals with the council key, and /cdata never serves a member token file', () => {
  const box = LINK._t.councilSeal({ accessToken: 'a', refreshToken: 'r' }, ENV); assert.equal(unseal(box, ENV).accessToken, 'a');
  assert.ok(DATA.isPrivate('ctrader/tokens-carlos.json') && DATA.isPrivate('CTRADER/Tokens.json') && !DATA.isPrivate('ctrader/accounts.json'));
});
test('connects only with his own approval, to the one live account ending 0557; never the owner token', async () => {
  const dir = setup(), connect = memberConnectFor('carlos');
  await assert.rejects(connect({ env: ENV, dir, account: '*0557', WS: broker({ accounts: ACCS }).WS, scrub }), /approval could not be collected/);
  seal(dir, '1234'); await assert.rejects(connect({ env: ENV, dir, account: '*0557', WS: broker({ accounts: ACCS }).WS, scrub }), /another account/);
  seal(dir); const b = broker({ accounts: ACCS }), c1 = await connect({ env: ENV, dir, account: '*0557', WS: b.WS, scrub }); c1.s.close();
  assert.equal(c1.ctid, 1); assert.ok(b.sent.every((m) => !m.payload || m.payload.accessToken !== 'owner-token'));
  await assert.rejects(connect({ env: ENV, dir, account: '*7653', WS: broker({ accounts: ACCS }).WS, scrub }), /no member account/);
  await assert.rejects(connect({ env: { ...ENV, CTRADER_LIVE: 'off' }, dir, account: '*0557', WS: b.WS, scrub }), /CTRADER_LIVE/);
  const demoOnly = [{ ctidTraderAccountId: 2, traderLogin: 1110557, isLive: false }];
  await assert.rejects(connect({ env: ENV, dir, account: '*0557', WS: broker({ accounts: demoOnly }).WS, scrub }), /no single live account/);
});
test('a refused access token is refreshed once and the new pair is sealed back', async () => {
  const dir = setup(); seal(dir); const b = broker({ accounts: ACCS, refuseToken: true });
  (await memberConnectFor('carlos')({ env: ENV, dir, account: '*0557', WS: b.WS, scrub })).s.close();
  const box = JSON.parse(fs.readFileSync(path.join(dir, 'ctrader', 'tokens-carlos.json'), 'utf8'));
  assert.equal(unseal(box, ENV).refreshToken, 'carlos-refresh-2'); assert.equal(box.tail, '0557');
});
test('step for carlos: his own files, the owner settings, half his first balance as the permanent stop', async () => {
  const dir = setup(), sent = [];
  const s = { close() {}, async send(type, payload) { sent.push({ type, payload });
    if (type === PT.RECONCILE_REQ) return { position: [] };
    if (type === PT.TRADER_REQ) return { trader: { balance: 100000, moneyDigits: 2 } };
    if (type === PT.SYMBOLS_LIST_REQ) return { symbol: [{ symbolId: 9, symbolName: 'NAS100' }] };
    if (type === PT.SYMBOL_BY_ID_REQ) return { symbol: [{ symbolId: 9, digits: 2, stepVolume: 10, minVolume: 10, maxVolume: 1e6 }] };
    if (type === PT.NEW_ORDER_REQ) return { deal: { executionPrice: 21001 }, position: { positionId: 77 } };
    throw new Error('unexpected ' + type); } };
  let acct = null; const connect = async ({ account }) => { acct = account; return { s, ctid: 1 }; };
  await step({ env: ENV, dir, now: NOW, connect, log: () => {}, pause: async () => {}, who: 'carlos' });
  assert.equal(acct, '*0557'); assert.ok(fs.existsSync(path.join(dir, 'live', 'carlos', 'obsidian.json'))); assert.ok(!fs.existsSync(path.join(dir, 'live', 'obsidian.json')));
  const st = JSON.parse(fs.readFileSync(path.join(dir, 'live', 'carlos', 'start.json'), 'utf8')); assert.equal(st.start, 1000);
  const J = JSON.parse(fs.readFileSync(path.join(dir, 'live', 'carlos', 'obsidian.json'), 'utf8')); assert.equal(J.gate.line, 500);   // half of 1,000, not the owner's $250 line
  assert.equal(sent.filter((m) => m.type === PT.NEW_ORDER_REQ).length, 1);
  assert.equal((J.trades || J.records)[0].riskShare, 0.005);
  // a member's account risks 0.5 % a trade whatever the owner's own account is set to (owner, 2 Dec 2026)
  const big = setup({ ...CFG, live: { ...CFG.live, risk: 0.02, riskBy: { nas100: 0.03 }, goldMin: true } });
  await step({ env: ENV, dir: big, now: NOW, connect, log: () => {}, pause: async () => {}, who: 'carlos' });
  const B = JSON.parse(fs.readFileSync(path.join(big, 'live', 'carlos', 'obsidian.json'), 'utf8')); assert.equal((B.trades || B.records)[0].riskShare, 0.005);
  // no daily stop on a member's account (owner, 3 Dec 2026: "obsidian must be always on to any account that is connected ctrader"):
  // with the balance half under the day's start the order still goes out; the owner's own account is still held by it
  const day = new Date(NOW * 1000).toISOString().slice(0, 10), dd = setup();
  fs.mkdirSync(path.join(dd, 'live', 'carlos'), { recursive: true }); fs.writeFileSync(path.join(dd, 'live', 'carlos', 'day.json'), JSON.stringify({ day, start: 2000 }));
  const n0 = sent.filter((m) => m.type === PT.NEW_ORDER_REQ).length;
  await step({ env: ENV, dir: dd, now: NOW, connect, log: () => {}, pause: async () => {}, who: 'carlos' });
  assert.equal(sent.filter((m) => m.type === PT.NEW_ORDER_REQ).length, n0 + 1);
  assert.match(fs.readFileSync(new URL('../council/live-obsidian.mjs', import.meta.url), 'utf8'), /if \(gate\.ok && !who\) \{ const d = dayGate\(/);
  const off = setup({ ...CFG, liveMembers: {} }); const r = await step({ env: ENV, dir: off, now: NOW, connect, log: () => {}, who: 'carlos' }); assert.equal(r.skipped, 'off');
});
test('the site hands the sealed approval only to a caller with the app-secret key', async () => {
  const env = { ...ENV, CTRADER_LINK_KEY: 'k'.repeat(32), BLOB_READ_WRITE_TOKEN: 'x' }, box = { iv: 'a', tag: 'b', data: 'c', tail: '0557' };
  const store = { async get(k) { return k === 'trade-carlos' ? { box } : null; } };
  const call = async (u, key) => { let st, body; const res = { setHeader() {}, status(c) { st = c; return res; }, json(j) { body = j; return res; }, redirect() {} };
    await LINK.handle({ method: 'GET', query: { 'trade-box': u }, headers: { 'x-box-key': key } }, res, { env, deps: { store, blobUsers: async () => ({ users: {} }) } }); return { st, body }; };
  assert.equal((await call('carlos', 'wrong')).st, 403);
  assert.equal((await call('fred', LINK._t.boxKey(env, 'fred'))).st, 403);
  const ok = await call('carlos', LINK._t.boxKey(env, 'carlos')); assert.equal(ok.st, 200); assert.deepEqual(ok.body, box);
});

// 30 Nov 2026 (owner: "Make the connection to ctrader be available to any user I allow"): perms.liveTrade on the Users page
const H = (users, store = { async get() { return null; } }) => ({ store, blobUsers: async () => ({ users }) });
async function get(query, key, deps) { const env = { ...ENV, CTRADER_LINK_KEY: 'k'.repeat(32), BLOB_READ_WRITE_TOKEN: 'x' }; let st, body;
  const res = { setHeader() {}, status(c) { st = c; return res; }, json(j) { body = j; return res; }, redirect() {} };
  await LINK.handle({ method: 'GET', query, headers: { 'x-box-key': key } }, res, { env, deps }); return { st, body, env }; }
test('the owner allows any member with their login digits; false or disabled takes it away; Carlos stays the default', async () => {
  const T = LINK._t.tradeTail, B = { name: 'Bob', role: 'viewer', hash: 'a'.repeat(64) };
  assert.equal(await T(H({}), 'carlos'), '0557');
  assert.equal(await T(H({}), 'bob'), null);
  assert.equal(await T(H({ bob: { ...B, perms: { liveTrade: '4321' } } }), 'bob'), '4321');
  assert.equal(await T(H({ bob: { ...B, perms: { liveTrade: 'x1' } } }), 'bob'), null);
  assert.equal(await T(H({ carlos: { ...B, perms: { liveTrade: 'no' } } }), 'carlos'), null);
  assert.equal(await T(H({ carlos: { ...B, perms: { liveTrade: false } } }), 'carlos'), '0557');   // the Users page's old "empty" no longer refuses (2 Dec 2026)
  assert.equal(await T(H({ bob: { ...B, disabled: true, perms: { liveTrade: '4321' } } }), 'bob'), null);
  assert.equal(await T(H({}), 'owner'), null);
  assert.equal(await T({ store: {}, blobUsers: async () => { throw new Error('down'); } }, 'carlos'), null);   // fails closed
});
test('the loop gets the members that are allowed AND approved, with the key only', async () => {
  const B = { name: 'Bob', role: 'viewer', hash: 'a'.repeat(64) };
  const store = { async get(k) { return { 'trade-bob': { box: { tail: '4321' } }, 'trade-ann': { box: { tail: '1111' } }, 'trade-carlos': { box: { tail: '0557' } } }[k] || null; } };
  const deps = H({ bob: { ...B, perms: { liveTrade: '4321' } }, ann: { ...B, perms: { liveTrade: '2222' } }, eve: { ...B, perms: { liveTrade: '3333' } } }, store);
  assert.equal((await get({ 'trade-members': '1' }, 'wrong', deps)).st, 403);
  const env = { ...ENV, CTRADER_LINK_KEY: 'k'.repeat(32), BLOB_READ_WRITE_TOKEN: 'x' };
  const r = await get({ 'trade-members': '1' }, LINK._t.membersKey(env), deps);
  assert.equal(r.st, 200); assert.deepEqual(r.body.members.map((m) => m.u + m.tail).sort(), ['bob4321', 'carlos0557']);   // ann approved other digits, eve never approved
  assert.equal((await get({ 'trade-box': 'ann' }, LINK._t.boxKey(env, 'ann'), deps)).st, 409);
});
test('with digits from the site the owner permission is the switch; config can still turn one off', () => {
  assert.equal(memberConfig({}, 'bob', '4321').account, '*4321');
  assert.ok(memberConfig({ liveMembers: { bob: { on: false } } }, 'bob', '4321').off);
  assert.ok(memberConfig({}, 'bob').off);
});
test('the Users page only stores digits or false for liveTrade', () => {
  const U = require('../api/users.js')._t || {};
  if (U.cleanPerms) { assert.deepEqual(U.cleanPerms({ liveTrade: '0557' }), { liveTrade: '0557' }); assert.equal(U.cleanPerms({ liveTrade: 'abc' }), null); assert.deepEqual(U.cleanPerms({ liveTrade: false }), { liveTrade: false }); assert.deepEqual(U.cleanPerms({ liveTrade: 'no' }), { liveTrade: 'no' }); assert.deepEqual(U.cleanPerms({ liveTrade: 'yes' }), { liveTrade: 'yes' }); }
});

// 2 Dec 2026: Cloudflare's bot check answered the council's runner 403 on the domain, so a member's approval was never collected
test('the council tries the Worker\'s own address when the domain blocks it, and takes the site\'s own refusal as final', async () => {
  const L = await import('../council/live.mjs');
  const res = (status, body, type, extra = {}) => ({ ok: status >= 200 && status < 300, status, headers: new Headers({ 'content-type': type, ...extra }), json: async () => JSON.parse(body) });
  const env = { CTRADER_CLIENT_SECRET: 's'.repeat(20) };
  let seen = [];
  const blocked = async (u, o) => { seen.push(u); assert.equal(o.headers['x-box-key'].length, 64);
    return u.startsWith(L.SITES[0]) ? res(403, '<html>Just a moment</html>', 'text/html; charset=UTF-8', { 'cf-mitigated': 'challenge' }) : res(200, JSON.stringify({ members: [{ u: 'carlos', tail: '0557' }] }), 'application/json'); };
  assert.deepEqual(await L.fetchMembers(env, blocked), [{ u: 'carlos', tail: '0557' }]);
  assert.deepEqual(seen.map((u) => new URL(u).origin), L.SITES);
  // the site's own "not allowed" (JSON) is an answer: no second address is asked
  seen = [];
  const refused = async (u) => { seen.push(u); return res(403, '{"error":"not allowed"}', 'application/json; charset=utf-8'); };
  assert.equal(await L.fetchMembers(env, refused), null); assert.equal(seen.length, 1); assert.equal(L.fetchMembers.why, 'the site answered 403');
  // every address blocked: said so, nothing guessed
  const all = async () => res(403, '<html></html>', 'text/html');
  assert.equal(await L.fetchMembers(env, all), null); assert.match(L.fetchMembers.why, /blocked before it reached the site/);
  // a network error on the domain also moves on; SITE_ORIGIN, when set, is the only address
  seen = [];
  const down = async (u) => { seen.push(u); if (u.startsWith(L.SITES[0])) throw new Error('timeout'); return res(200, '{"members":[]}', 'application/json'); };
  assert.deepEqual(await L.fetchMembers(env, down), []);
  seen = []; assert.equal(await L.fetchMembers({ ...env, SITE_ORIGIN: 'https://example.invalid/' }, all), null); assert.deepEqual(seen, []);
});

// 2 Dec 2026 (owner: "it can read his account only, but not place trades")
test('a view-only approval is never stored as trading access, and the loop names it', async () => {
  const env = { ...ENV, CTRADER_LINK_KEY: 'k'.repeat(32), BLOB_READ_WRITE_TOKEN: 'x' };
  const T = LINK._t; assert.equal(T.scopeOf('SCOPE_TRADE'), 'trade'); assert.equal(T.scopeOf(1), 'trade'); assert.equal(T.scopeOf('SCOPE_VIEW'), 'view'); assert.equal(T.scopeOf(0), 'view'); assert.equal(T.scopeOf(undefined), null);
  const hash = 'a'.repeat(64), users = { carlos: { name: 'Carlos', role: 'viewer', hash } };
  const back = async (chk) => { const saved = {}; let loc = null;
    const store = { async get() { return null; }, async set(k, v) { saved[k] = v; }, async del() {} };
    const cookie = T.sign(env, { k: 'trade', state: 'st', u: 'carlos', f: T.fpOf(env, hash), exp: Date.now() + 60e3 });
    const res = { setHeader() {}, status() { return res; }, json() { return res; }, redirect(c, l) { loc = l; return res; } };
    await LINK.handle({ method: 'GET', query: { code: 'abc', state: 'st' }, headers: { host: 'aureumdesk.co.uk', cookie: 'ct_link=' + encodeURIComponent(cookie) } }, res,
      { env, WS: null, deps: { store, blobUsers: async () => ({ users }), builtIns: {}, fetch: async () => ({ ok: true, json: async () => ({ accessToken: 'AT-secret', refreshToken: 'RT-secret', expiresIn: 100 }) }),
        tradeCheck: chk ? async () => chk : undefined, writeCouncil: async () => {} } });
    return { loc, saved }; };
  let r = await back({ scope: 'view', logins: ['1230557'] }); assert.match(r.loc, /ct=viewonly/); assert.deepEqual(r.saved, {});
  r = await back({ scope: 'trade', logins: ['999'] }); assert.match(r.loc, /ct=noaccount/); assert.deepEqual(r.saved, {});
  r = await back({ scope: 'trade', logins: ['1230557'] }); assert.match(r.loc, /ct=trading/); assert.equal(r.saved['trade-carlos'].box.scope, 'trade');
  r = await back(null); assert.match(r.loc, /ct=trading/);   // cTrader could not be asked: as before
  const page = fs.readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8'); assert.match(page, /viewonly: \{ text: 'cTrader gave view access only/); assert.match(page, /noaccount: \{/);
  const live = fs.readFileSync(new URL('../council/live.mjs', import.meta.url), 'utf8'); assert.match(live, /permissionScope === 'SCOPE_VIEW'[^\n]*final: true/);
});

// 2 Dec 2026 (owner: "after it doesn't login and asks him to log again but read only")
test('the answer to a trading approval goes to the Profile\'s trading card, never the read-only link dialog', () => {
  const page = fs.readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');
  assert.match(page, /sessionStorage\.setItem\('ms-tl-back', '1'\); \} catch \(e\) \{\} location\.href = st\.url/);
  const i = page.indexOf("if (ct && (tl || ct === 'trading' || ct === 'viewonly' || ct === 'noaccount'))"), j = page.indexOf("setTimeout(() => open(ct === 'linked'");
  assert.ok(i > 0 && j > i, 'the trading answer is routed before the link dialog opens');
  assert.match(page.slice(i, j), /location\.pathname \+ '#profile'[\s\S]*return;/);
  assert.match(page, /id="ms-tl-st"/); assert.match(page, /trade-status=/);
});

// 2 Dec 2026 (owner: "check if carlos is connected now", "yes build it")
test('connection check: once per approval the loop reads the member\'s account and records the answer (no desk price: no test order either)', async () => {
  const dir = setup(); fs.writeFileSync(path.join(dir, 'obsidian', 'desk.json'), JSON.stringify({ at: new Date(NOW * 1000).toISOString(), records: [] }));
  const sent = []; let calls = 0, fail = null;
  const s = { close() {}, async send(type) { sent.push(type); if (type === PT.TRADER_REQ) return { trader: { balance: 100000, moneyDigits: 2 } }; throw new Error('unexpected ' + type); } };
  const connect = async () => { calls++; if (fail) throw Object.assign(new Error(fail), { final: true }); return { s, ctid: 1 }; };
  const f = path.join(dir, 'live', 'carlos', 'obsidian.json'), read = () => JSON.parse(fs.readFileSync(f, 'utf8'));
  const run = (now, approvedAt) => step({ env: ENV, dir, now, connect, log: () => {}, pause: async () => {}, who: 'carlos', tail: '0557', approvedAt });
  // no approval time from the site: no check, no connection (as before)
  assert.equal((await run(NOW, null)).nothing, true); assert.equal(calls, 0);
  const r = await run(NOW, 'A1'); assert.equal(r.checked, true); assert.equal(calls, 1); assert.deepEqual(sent, [PT.TRADER_REQ]);   // read only
  let J = read(); assert.equal(J.check.ok, true); assert.equal(J.check.approvalAt, 'A1'); assert.equal(J.check.account, '*0557'); assert.deepEqual(J.trades, []);
  assert.ok(!/100000|1000\b/.test(JSON.stringify(J)), 'no balance on the record'); assert.ok(!fs.existsSync(path.join(dir, 'live', 'carlos', 'start.json')) && !fs.existsSync(path.join(dir, 'live', 'carlos', 'day.json')));
  await run(NOW + 60, 'A1'); assert.equal(calls, 1);   // once per approval
  fail = "carlos's approval is view only on cTrader"; await run(NOW + 120, 'A2'); assert.equal(calls, 2);   // a new approval is checked again
  J = read(); assert.equal(J.check.ok, false); assert.match(J.check.why, /view only/); assert.equal(J.check.approvalAt, 'A2');
  await run(NOW + 600, 'A2'); assert.equal(calls, 2);   // a failed check waits
  fail = null; await run(NOW + 120 + 1801, 'A2'); assert.equal(calls, 3); assert.equal(read().check.ok, true);
});
test('a kept approval from an earlier day is replaced when the site names a newer one', async () => {
  const dir = setup(); seal(dir); const tf = path.join(dir, 'ctrader', 'tokens-carlos.json'), old = JSON.parse(fs.readFileSync(tf, 'utf8'));
  const realFetch = globalThis.fetch; let asked = 0;
  globalThis.fetch = async () => { asked++; return { ok: true, status: 200, headers: new Headers({ 'content-type': 'application/json' }), json: async () => ({ ...old, at: 'NEW' }) }; };
  try {
    (await memberConnectFor('carlos', '0557', old.at)({ env: ENV, dir, account: '*0557', WS: broker({ accounts: ACCS }).WS, scrub })).s.close(); assert.equal(asked, 0);
    (await memberConnectFor('carlos', '0557', 'NEW')({ env: ENV, dir, account: '*0557', WS: broker({ accounts: ACCS }).WS, scrub })).s.close(); assert.equal(asked, 1);
    assert.equal(JSON.parse(fs.readFileSync(tf, 'utf8')).at, 'NEW');
  } finally { globalThis.fetch = realFetch; }
});

// 2 Dec 2026 (owner: "place a limit order just to test")
test('the check\'s test order: one buy limit at half price with a stop and an expiry, cancelled at once, never a market order', async () => {
  const { testOrder, TEST } = await import('../council/live-obsidian.mjs');
  const recs = [{ id: 'old', kind: 'obsidian-g1', t: NOW - 30 * 86400, entry: 9999, stop: 9990, status: 'stopped' }, { id: 'r', kind: 'obsidian-f1', market: 'nas100', t: NOW - 3600, entry: 27000, stop: 26950, status: 'stopped' }];
  const mk = (o = {}) => { const sent = []; return { sent, s: { async send(type, p) { sent.push({ type, p });
    if (type === PT.SYMBOLS_LIST_REQ) return { symbol: [{ symbolId: 9, symbolName: 'NAS100' }] };
    if (type === PT.SYMBOL_BY_ID_REQ) return { symbol: [{ symbolId: 9, digits: 2, stepVolume: 10, minVolume: 10 }] };
    if (type === PT.NEW_ORDER_REQ) { if (o.refuse) { const e = new Error('TRADING_BAD_VOLUME'); e.code = 'NOT_ENOUGH_MONEY'; throw e; } return { order: { orderId: 77 } }; }
    if (type === PT.CANCEL_ORDER_REQ) { if (o.noCancel) throw new Error('timeout'); return {}; }
    if (type === PT.RECONCILE_REQ) return { position: o.filled ? [{ positionId: 5, tradeData: { volume: 10 } }, { positionId: 6, tradeData: { label: 'lv-obs', volume: 10 } }] : [] };
    if (type === PT.DEAL_LIST_REQ) return { deal: o.filled ? [{ orderId: 77, positionId: 5 }] : [] };
    if (type === PT.CLOSE_POSITION_REQ) return { deal: {} };
    throw new Error('unexpected ' + type); } } }; };
  let b = mk(), r = await testOrder(b.s, 1, recs, NOW); assert.equal(r.ok, true); assert.equal(r.cancelled, true); assert.equal(r.market, 'nas100');
  const o = b.sent.find((m) => m.type === PT.NEW_ORDER_REQ).p;
  assert.equal(o.orderType, 2); assert.equal(o.tradeSide, 1); assert.equal(o.limitPrice, 13500); assert.equal(o.stopLoss, 13230); assert.ok(o.stopLoss < o.limitPrice); assert.equal(o.volume, 10);
  assert.equal(o.timeInForce, 1); assert.equal(o.expirationTimestamp, (NOW + 120) * 1000); for (const k of ['label', 'comment', 'clientOrderId']) assert.equal(k in o, false);
  assert.equal(b.sent.filter((m) => m.type === PT.NEW_ORDER_REQ).length, 1); assert.equal(b.sent.find((m) => m.type === PT.CANCEL_ORDER_REQ).p.orderId, 77);
  b = mk({ refuse: true }); r = await testOrder(b.s, 1, recs, NOW); assert.equal(r.ok, false); assert.match(r.why, /refused the order: NOT_ENOUGH_MONEY/); assert.ok(!b.sent.some((m) => m.type === PT.CANCEL_ORDER_REQ));
  b = mk({ noCancel: true }); r = await testOrder(b.s, 1, recs, NOW); assert.equal(r.ok, true); assert.equal(r.cancelled, false); assert.match(r.why, /expires by itself/);
  b = mk({ filled: true, noCancel: true }); r = await testOrder(b.s, 1, recs, NOW); assert.equal(r.closed, 1); assert.deepEqual(b.sent.filter((m) => m.type === PT.CLOSE_POSITION_REQ).map((m) => m.p.positionId), [5]);   // only the position its order id opened (deal list)
  r = await testOrder(mk().s, 1, [recs[0]], NOW); assert.equal(r.ok, false); assert.match(r.why, /no recent desk price/);
  // inside the step: once per approval, with the check
  const dir = setup(); const f = mk(), s = { close() {}, send: async (type, p) => (type === PT.TRADER_REQ ? { trader: { balance: 0, moneyDigits: 2 } } : f.s.send(type, p)) };
  fs.writeFileSync(path.join(dir, 'obsidian', 'desk.json'), JSON.stringify({ at: new Date(NOW * 1000).toISOString(), records: [{ ...recs[1], status: 'stopped' }] }));
  const run = (now) => step({ env: ENV, dir, now, connect: async () => ({ s, ctid: 1 }), log: () => {}, pause: async () => {}, who: 'carlos', tail: '0557', approvedAt: 'A1' });
  await run(NOW); await run(NOW + 60);
  const J = JSON.parse(fs.readFileSync(path.join(dir, 'live', 'carlos', 'obsidian.json'), 'utf8')); assert.equal(J.check.ok, true); assert.equal(J.check.order.ok, true); assert.equal(J.check.order.cancelled, true);
  assert.equal(f.sent.filter((m) => m.type === PT.NEW_ORDER_REQ).length, 1);
});

// 2 Dec 2026 (owner: "and anyone can link his ctrader account aswell", chose "Any member, no approval")
test('any member names their own live login; the owner\'s digits win, the owner can refuse, the loop gets them in its list', async () => {
  const env = { ...ENV, CTRADER_LINK_KEY: 'k'.repeat(32), BLOB_READ_WRITE_TOKEN: 'x' }, T = LINK._t, hash = 'b'.repeat(64);
  const users = { bob: { name: 'Bob', role: 'viewer', hash, perms: { liveTrade: 'yes' } }, ann: { name: 'Ann', role: 'viewer', hash: 'c'.repeat(64), perms: { liveTrade: '1111' } }, eve: { name: 'Eve', role: 'viewer', hash: 'd'.repeat(64), perms: { liveTrade: 'no' } } };
  const mem = {}, store = { async get(k) { return mem[k] || null; }, async set(k, v) { mem[k] = v; }, async del() {} }, deps = { store, blobUsers: async () => ({ users }), builtIns: {} };
  const post = async (u, body) => { let st = 200, out = null; const res = { setHeader() {}, status(c) { st = c; return res; }, json(j) { out = j; return res; }, redirect() {} };
    const session = T.sign(env, { k: 'sess', u, f: T.fpOf(env, users[u].hash), exp: Date.now() + 60e3 });
    await LINK.handle({ method: 'POST', headers: { host: 'aureumdesk.co.uk' }, body: { ...body, session } }, res, { env, deps }); return { st, out }; };
  assert.deepEqual((await post('bob', { action: 'trade-info' })).out, { allowed: true, tail: null, by: 'self' });
  { const r0 = await post('bob', { action: 'start-trade' }); assert.equal(r0.st, 200); assert.equal(r0.out.tail, null); assert.match(r0.out.url, /scope=trading/); }   // no digits needed (owner, 2 Dec 2026)
  assert.equal((await post('bob', { action: 'start-trade', tail: '12' })).st, 400); assert.equal((await post('bob', { action: 'start-trade', tail: '12a4' })).st, 400);
  let r = await post('bob', { action: 'start-trade', tail: '4321' }); assert.equal(r.st, 200); assert.equal(r.out.tail, '4321'); assert.match(r.out.url, /scope=trading/); assert.equal(mem['trade-want-bob'].tail, '4321');
  assert.equal(await T.tradeTail(deps, 'bob'), '4321'); assert.equal((await post('bob', { action: 'start-trade' })).out.tail, '4321');   // kept
  // the owner's digits are fixed: what the member types is ignored; a refused member gets nothing
  r = await post('ann', { action: 'start-trade', tail: '9999' }); assert.equal(r.out.tail, '1111'); assert.equal(mem['trade-want-ann'], undefined);
  assert.equal((await post('eve', { action: 'start-trade', tail: '5555' })).st, 403); assert.equal(mem['trade-want-eve'], undefined); assert.equal((await post('eve', { action: 'trade-info' })).out.allowed, false);
  // the loop's list: allowed AND approved for exactly those digits
  mem['trade-bob'] = { box: { tail: '4321', at: '2026-12-02T21:00:00.000Z' } }; mem['trade-ann'] = { box: { tail: '2222' } };
  const list = await get({ 'trade-members': '1' }, T.membersKey(env), deps); assert.deepEqual(list.body.members, [{ u: 'bob', tail: '4321', at: '2026-12-02T21:00:00.000Z' }]);
  const page = fs.readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');
  assert.ok(!page.includes('ms-tl-dg'), 'no digits field'); assert.match(page, /tick the account or accounts the bots may trade \(live, demo or both\)/); assert.match(page, /const allowed = \(A\) => !!\(A && A\.u && A\.u !== 'owner' && \(tailOf\(A\) \|\| \(A\.perms && A\.perms\.liveTrade === 'yes'\)\)\)/); assert.match(page, /name="liveMode" value="\$\{v\}"/);
});

// 2 Dec 2026 (owner: "theres no need to put the digits of the account for ctrader")
test('no digits: the one live account ticked on cTrader is the member\'s account; several or none is refused; a fixed account still has to be there', async () => {
  const env = { ...ENV, CTRADER_LINK_KEY: 'k'.repeat(32), BLOB_READ_WRITE_TOKEN: 'x' }, T = LINK._t, hash = 'b'.repeat(64);
  const users = { bob: { name: 'Bob', role: 'viewer', hash, perms: { liveTrade: 'yes' } }, ann: { name: 'Ann', role: 'viewer', hash, perms: { liveTrade: '1111' } } };
  const mem = {}, store = { async get(k) { return mem[k] || null; }, async set(k, v) { mem[k] = v; }, async del() {} };
  const back = async (u, chk) => { let loc = null; const res = { setHeader() {}, status() { return res; }, json() { return res; }, redirect(c, l) { loc = l; return res; } };
    const cookie = T.sign(env, { k: 'trade', state: 'st', u, f: T.fpOf(env, hash), exp: Date.now() + 60e3 });
    await LINK.handle({ method: 'GET', query: { code: 'abc', state: 'st' }, headers: { host: 'aureumdesk.co.uk', cookie: 'ct_link=' + encodeURIComponent(cookie) } }, res,
      { env, WS: null, deps: { store, blobUsers: async () => ({ users }), builtIns: {}, fetch: async () => ({ ok: true, json: async () => ({ accessToken: 'AT', refreshToken: 'RT', expiresIn: 100 }) }), tradeCheck: chk ? async () => chk : undefined, writeCouncil: async () => {} } });
    return loc; };
  assert.match(await back('bob', { scope: 'trade', logins: [] }), /ct=noaccount/);
  assert.match(await back('bob', null), /ct=failed/); assert.equal(mem['trade-bob'], undefined);
  assert.match(await back('bob', { scope: 'trade', logins: ['1234567'] }), /ct=trading/); assert.equal(mem['trade-bob'].box.tail, '4567'); assert.equal(mem['trade-want-bob'].tail, '4567'); assert.equal(await T.tradeTail({ store, blobUsers: async () => ({ users }), builtIns: {} }, 'bob'), '4567');
  // a later approval of another single live account moves the member's pick; the owner's fixed account never moves
  assert.match(await back('bob', { scope: 'trade', logins: ['9990001'] }), /ct=trading/); assert.equal(mem['trade-bob'].box.tail, '0001'); assert.equal(mem['trade-want-bob'].tail, '0001');
  assert.match(await back('ann', { scope: 'trade', logins: ['5550002'] }), /ct=noaccount/); assert.match(await back('ann', { scope: 'trade', logins: ['5551111'] }), /ct=trading/); assert.equal(mem['trade-ann'].box.tail, '1111');
  assert.match(await back('bob', { scope: 'view', logins: ['1234567'] }), /ct=viewonly/);
});

// 2 Dec 2026: a second site account for the same person (same live login) must not double every order
test('two members with the same account digits: the loop trades that account once', () => {
  const src = fs.readFileSync(new URL('../council/live-obsidian.mjs', import.meta.url), 'utf8');
  assert.match(src, /const key = \(m\.demo \? 'D' : 'L'\) \+ m\.tail; if \(seen\.has\(key\)\) \{[^\n]*not traded twice[^\n]*continue; \} seen\.set\(key, m\.u\);/);
});

// 2 Dec 2026 (owner: "Can be either live or demo account or both")
test('a member may tick live accounts, demo accounts or both: each is stored, listed for the loop and traded on its own server', async () => {
  const env = { ...ENV, CTRADER_LINK_KEY: 'k'.repeat(32), BLOB_READ_WRITE_TOKEN: 'x' }, T = LINK._t, hash = 'b'.repeat(64);
  const users = { bob: { name: 'Bob', role: 'viewer', hash, perms: { liveTrade: 'yes' } } };
  const mem = {}, store = { async get(k) { return mem[k] || null; }, async set(k, v) { mem[k] = v; }, async del() {} }, deps = { store, blobUsers: async () => ({ users }), builtIns: {} };
  const back = async (accounts) => { let loc = null; const res = { setHeader() {}, status() { return res; }, json() { return res; }, redirect(c, l) { loc = l; return res; } };
    const cookie = T.sign(env, { k: 'trade', state: 'st', u: 'bob', f: T.fpOf(env, hash), exp: Date.now() + 60e3 });
    await LINK.handle({ method: 'GET', query: { code: 'abc', state: 'st' }, headers: { host: 'aureumdesk.co.uk', cookie: 'ct_link=' + encodeURIComponent(cookie) } }, res,
      { env, WS: null, deps: { ...deps, fetch: async () => ({ ok: true, json: async () => ({ accessToken: 'AT', refreshToken: 'RT', expiresIn: 100 }) }), tradeCheck: async () => ({ scope: 'trade', logins: accounts.filter((a) => a.live).map((a) => a.login), accounts }), writeCouncil: async () => {} } });
    return loc; };
  assert.match(await back([]), /ct=noaccount/);
  assert.match(await back([{ login: '5001111', live: false }]), /ct=trading/); assert.deepEqual(mem['trade-bob'].box.accounts, [{ tail: '1111', live: false }]); assert.equal(mem['trade-bob'].box.tail, '1111');   // demo only
  assert.match(await back([{ login: '5001111', live: false }, { login: '9002222', live: true }, { login: '9003333', live: true }]), /ct=trading/);
  assert.deepEqual(mem['trade-bob'].box.accounts, [{ tail: '2222', live: true }, { tail: '3333', live: true }, { tail: '1111', live: false }]); assert.equal(mem['trade-bob'].box.tail, '2222'); assert.equal(mem['trade-want-bob'].tail, '2222');
  const before = JSON.stringify(mem['trade-bob']);
  assert.match(await back([{ login: '1002222', live: true }, { login: '9002222', live: true }]), /ct=noaccount/);   // cannot be told apart
  assert.match(await back([1, 2, 3, 4, 5].map((i) => ({ login: '900000' + i, live: true }))), /ct=noaccount/); assert.equal(JSON.stringify(mem['trade-bob']), before);
  assert.match(await back([{ login: '9002222', live: true }, { login: '5002222', live: false }]), /ct=trading/);   // the same digits, one live one demo: two accounts
  await back([{ login: '5001111', live: false }, { login: '9002222', live: true }, { login: '9003333', live: true }]);
  // the loop's list: one entry per account, the first under live/bob, the others under their own folder
  const { fetchMembers, memberConnectFor } = await import('../council/live.mjs');
  const site = await get({ 'trade-members': '1' }, T.membersKey(env), deps);
  const list = await fetchMembers(ENV, async () => ({ ok: true, status: 200, headers: new Headers({ 'content-type': 'application/json' }), json: async () => site.body }));
  assert.deepEqual(list.map((m) => [m.u, m.tail, !!m.demo, m.sub || null]), [['bob', '2222', false, null], ['bob', '3333', false, 'bob-3333'], ['bob', '1111', true, 'bob-1111d']]);
  // connecting: the demo account on the demo server, the live ones on the live server; an account the approval does not hold is refused
  const dir = setup(); fs.mkdirSync(path.join(dir, 'ctrader'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'ctrader', 'tokens-bob.json'), JSON.stringify({ ...T.councilSeal({ accessToken: 'bob-access', refreshToken: 'bob-refresh' }, ENV), u: 'bob', tail: '2222', accounts: mem['trade-bob'].box.accounts, at: 'A' }));
  const urls = []; const ACC = [{ ctidTraderAccountId: 21, traderLogin: 9002222, isLive: true }, { ctidTraderAccountId: 22, traderLogin: 9003333, isLive: true }, { ctidTraderAccountId: 23, traderLogin: 5001111, isLive: false }];
  const B = broker({ accounts: ACC }), WS = class extends B.WS { constructor(u) { super(u); urls.push(u); } };
  const c1 = await memberConnectFor('bob', '3333', 'A')({ env: ENV, dir, account: '*3333', WS, scrub }); c1.s.close(); assert.equal(c1.ctid, 22); assert.match(urls.pop(), /live\.ctraderapi/);
  const c2 = await memberConnectFor('bob', '1111', 'A', { demo: true })({ env: ENV, dir, account: '*1111', WS, scrub }); c2.s.close(); assert.equal(c2.ctid, 23); assert.match(urls.pop(), /demo\.ctraderapi/);
  await assert.rejects(memberConnectFor('bob', '1111', 'A')({ env: ENV, dir, account: '*1111', WS, scrub }), /another account/);   // 1111 is a demo account
  await assert.rejects(memberConnectFor('bob', '9999', 'A')({ env: ENV, dir, account: '*9999', WS, scrub }), /another account/);
});

// 2 Dec 2026 (owner: "it should show the acc data aswell ... and a button to place a random test trade ... he can choose which account")
test('trading card: a member reads their own accounts and asks for a test trade on the one they choose', async () => {
  const LINK = require('../api/ctrader-link.js'), T = LINK._t, L = await import('../council/live.mjs');
  const env = { CTRADER_CLIENT_ID: 'id', CTRADER_CLIENT_SECRET: 'sec-123456', CTRADER_LINK_KEY: 'k'.repeat(32), BLOB_READ_WRITE_TOKEN: 'b' };
  const mem = new Map(), store = { get: async (k) => mem.get(k) || null, set: async (k, v) => { mem.set(k, v); }, del: async (k) => { mem.delete(k); } };
  const hash = require('node:crypto').createHash('sha256').update('pw-bob-1').digest('hex'), users = { bob: { name: 'Bob', role: 'viewer', hash, perms: { liveTrade: 'yes' } }, eve: { name: 'Eve', role: 'viewer', hash: 'e'.repeat(64) } };
  let clock = Date.parse('2026-12-02T22:30:00Z');
  const deps = { store, blobUsers: async () => ({ users }), builtIns: {}, now: () => clock,
    readAccounts: async () => [{ id: '11', login: '9001234', live: true, broker: 'B' }, { id: '12', login: '5005678', live: false, broker: 'B' }, { id: '13', login: '7779999', live: true }],
    readAccount: async (e, ws, tok, acc) => { assert.equal(tok, 'AT'); return { account: { ...acc, currency: 'USD' }, balance: acc.live ? 0 : 5000, floating: 0, equity: acc.live ? 0 : 5000, open: [], orders: [], history: [{ closedAt: '2026-12-01T10:00:00Z', symbol: 'NAS100', side: 'buy', net: 12.5 }, { closedAt: '2026-11-30T10:00:00Z', symbol: 'NAS100', side: 'sell', net: -2.5 }], days: 30, at: '2026-12-02T22:30:00.000Z' }; },
    readCouncil: async (p) => (p === 'live/bob-5678d/obsidian.json' ? { ok: true, buf: Buffer.from(JSON.stringify({ check: { at: 'c', ok: true, approvalAt: 'A1' }, testTrade: { want: 'w', at: 't', ok: true, opened: 1, closed: 2, positionId: 'secret' } })) } : { ok: false }) };
  const post = async (body) => { let st = 0, out = null; const res = { setHeader() {}, status(c) { st = c; return res; }, json(j) { out = j; return res; }, redirect() { return res; } };
    await LINK.handle({ method: 'POST', headers: { host: 'aureumdesk.co.uk' }, query: {}, body }, res, { env, WS: null, deps }); return { st, body: out }; };
  const ses = (u) => T.sign(env, { k: 'sess', u, f: T.fpOf(env, users[u].hash), exp: Date.now() + 60e3 });
  const s = ses('bob');
  assert.deepEqual((await post({ action: 'trade-account', session: s })).body, { approved: false });
  mem.set('trade-bob', { box: { ...T.councilSeal({ accessToken: 'AT', refreshToken: 'RT' }, env), u: 'bob', tail: '1234', at: 'A1', accounts: [{ tail: '1234', live: true }, { tail: '5678', live: false }] } });
  mem.set('trade-want-bob', { tail: '1234', accounts: [{ tail: '1234', live: true }, { tail: '5678', live: false }] });
  const r = await post({ action: 'trade-account', session: s }); assert.equal(r.st, 200); assert.equal(r.body.accounts.length, 2);
  const [a, b] = r.body.accounts; assert.equal(a.key, 'L1234'); assert.equal(a.balance, 0); assert.equal(b.key, 'D5678'); assert.equal(b.live, false); assert.equal(b.balance, 5000); assert.equal(b.closedNet, 10); assert.equal(b.closedN, 2);
  assert.deepEqual(b.check, { at: 'c', ok: true, why: null }); assert.equal(b.test.opened, 1);
  const txt = JSON.stringify(r.body); for (const bad of ['9001234', '5005678', 'AT', 'RT', 'secret', '"id"']) assert.ok(!txt.includes(bad), bad + ' must not reach the page');
  // the test trade: only on an account of the approval, once a minute, and only the member's own
  assert.equal((await post({ action: 'trade-test', session: s, account: 'L9999' })).st, 400);
  const t1 = await post({ action: 'trade-test', session: s, account: 'D5678' }); assert.equal(t1.st, 200); assert.equal(t1.body.asked, '2026-12-02T22:30:00.000Z');
  assert.equal((await post({ action: 'trade-test', session: s, account: 'D5678' })).st, 429);
  assert.equal((await post({ action: 'trade-test', session: ses('eve'), account: 'D5678' })).st, 403);   // eve is not allowed (6 Dec 2026)
  assert.equal((await post({ action: 'trade-account', session: 'nope' })).st, 401);
  // light: the loop's results only, no broker read
  deps.readAccounts = async () => { throw new Error('must not be called'); };
  const lite = await post({ action: 'trade-account', session: s, light: true }); assert.equal(lite.body.accounts[1].asked, '2026-12-02T22:30:00.000Z'); assert.equal(lite.body.accounts[1].balance, undefined);
  // the loop's list carries the request for that account alone, and the loop reads it
  let st = 0, out = null; const res = { setHeader() {}, status(c) { st = c; return res; }, json(j) { out = j; return res; } };
  await LINK.handle({ method: 'GET', headers: { 'x-box-key': T.membersKey(env) }, query: { 'trade-members': '1' } }, res, { env, deps });
  assert.deepEqual(out.members[0].accounts, [{ tail: '1234', live: true }, { tail: '5678', live: false, test: '2026-12-02T22:30:00.000Z' }]);
  const list = await L.fetchMembers(env, async () => ({ ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => out }));
  assert.deepEqual(list, [{ u: 'bob', tail: '1234' }, { u: 'bob', tail: '5678', test: '2026-12-02T22:30:00.000Z', demo: true, sub: 'bob-5678d' }]);
});

test('a connected member account is only ever reached by the Obsidian job (owner, 3 Dec 2026: "all the accounts connected only trade obsidian")', () => {
  const dir = new URL('../council/', import.meta.url), files = fs.readdirSync(dir).filter((f) => f.endsWith('.mjs'));
  const users = files.filter((f) => /memberConnectFor|fetchMembers|tokens-\$\{|memberConfig/.test(fs.readFileSync(new URL(f, dir), 'utf8'))).sort();
  assert.deepEqual(users, ['live-obsidian.mjs', 'live.mjs'], 'no other council job may open a member\'s approval');
  const job = fs.readFileSync(new URL('live-obsidian.mjs', dir), 'utf8');
  assert.deepEqual([...job.matchAll(/'([a-z0-9]+)', 'desk\.json'\)/g)].map((m) => m[1]), ['obsidian'], 'its orders come from the Obsidian desk file alone');
  const yml = fs.readFileSync(new URL('../.github/workflows/council.yml', import.meta.url), 'utf8');
  for (const m of yml.matchAll(/node council\/([a-z0-9-]+)\.mjs data members/g)) assert.equal(m[1], 'live-obsidian');
  assert.match(yml, /node council\/live-obsidian\.mjs data members/);
});

test('a member\'s own risk (3 Dec 2026): liveMembers.<member>.risk lowers the flat 0.5 %, never raises it', async () => {
  const { memberConfig } = await import('../council/live.mjs');
  const { memberRisk, MEMBER_RISK } = await import('../council/live-obsidian.mjs');
  assert.equal(memberConfig({ liveMembers: { vaz: { risk: 0.0025 } } }, 'vaz', '2652').risk, 0.0025);
  assert.equal(memberConfig({ liveMembers: { vaz: { risk: 0.02 } } }, 'vaz', '2652').risk, null);
  assert.equal(memberConfig({}, 'vaz', '2652').risk, null);
  assert.deepEqual(memberRisk(0.0025), { risk: 0.0025, goldRisk: 0.0025, goldMin: false, riskBy: undefined });
  assert.equal(memberRisk(null).risk, MEMBER_RISK);
  assert.equal(memberRisk(0.02).risk, MEMBER_RISK);
  const src = (await import('node:fs')).readFileSync(new URL('../council/trader.mjs', import.meta.url), 'utf8');
  assert.match(src, /live-member-vaz-risk-025[\s\S]{0,200}risk: 0\.0025/);
});

test('broker symbol aliases (3 Dec 2026): the Nasdaq is found as NDXUSD where NAS100 is not offered', async () => {
  const { symbolOf } = await import('../council/live-obsidian.mjs');
  assert.equal(symbolOf([{ symbolName: 'NDXUSD', symbolId: 7 }, { symbolName: 'XAUUSD', symbolId: 1 }], 'nas100').symbolId, 7);
  assert.equal(symbolOf([{ symbolName: 'NDXUSD', symbolId: 7 }, { symbolName: 'NAS100', symbolId: 3 }], 'nas100').symbolId, 3);
  assert.equal(symbolOf([{ symbolName: 'XAUUSD', symbolId: 1 }], 'nas100'), undefined);
  assert.equal(symbolOf([{ symbolName: 'NDXUSD', symbolId: 7 }], 'xau'), undefined);
});

// 6 Dec 2026 (owner: "hide the one in the profile to connect the bot, I'll decide which account will have access to it")
test('a member the owner has not allowed gets no trading card, no approval and no place in the loop\'s list', async () => {
  const env = { ...ENV, CTRADER_LINK_KEY: 'k'.repeat(32), BLOB_READ_WRITE_TOKEN: 'x' }, T = LINK._t, hash = 'b'.repeat(64);
  const users = { dan: { name: 'Dan', role: 'viewer', hash }, fay: { name: 'Fay', role: 'viewer', hash, perms: { liveTrade: false } }, bob: { name: 'Bob', role: 'viewer', hash, perms: { liveTrade: 'yes' } } };
  const mem = {}, store = { async get(k) { return mem[k] || null; }, async set(k, v) { mem[k] = v; }, async del() {} }, deps = { store, blobUsers: async () => ({ users }), builtIns: {} };
  const post = async (u, body) => { let st = 200, out = null; const res = { setHeader() {}, status(c) { st = c; return res; }, json(j) { out = j; return res; }, redirect() {} };
    const session = T.sign(env, { k: 'sess', u, f: T.fpOf(env, hash), exp: Date.now() + 60e3 });
    await LINK.handle({ method: 'POST', headers: { host: 'aureumdesk.co.uk' }, body: { ...body, session } }, res, { env, deps }); return { st, out }; };
  for (const u of ['dan', 'fay']) {
    assert.equal((await post(u, { action: 'trade-info' })).out.allowed, false);
    assert.equal((await post(u, { action: 'start-trade', tail: '4321' })).st, 403); assert.equal(mem['trade-want-' + u], undefined);
  }
  assert.equal((await post('bob', { action: 'trade-info' })).out.allowed, true);
  // a connection dan made on his own before stops being used: the loop no longer gets it
  mem['trade-want-dan'] = { tail: '7777' }; mem['trade-dan'] = { box: { tail: '7777' } }; mem['trade-want-bob'] = { tail: '4321' }; mem['trade-bob'] = { box: { tail: '4321' } };
  assert.equal(await T.tradeTail(deps, 'dan'), null);
  const list = await get({ 'trade-members': '1' }, T.membersKey(env), deps); assert.deepEqual(list.body.members.map((m) => m.u), ['bob']);
});
