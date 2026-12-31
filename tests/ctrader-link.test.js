// node --test tests/ctrader-link.test.js — per-user cTrader link (view only) against a fake cTrader and a fake store
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { handle, _t } = require('../api/ctrader-link.js');
const ENV = { CTRADER_CLIENT_ID: 'cid-fake', CTRADER_CLIENT_SECRET: 'csecret-fake', CTRADER_LINK_KEY: 'link-key-fake-0123456789', BLOB_READ_WRITE_TOKEN: 'blob-fake' };
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const OWNER_HASH = '49c5624f2625ed8b42b6e1bf2819a3a41ddb9743aeca36ea34ea7eb96c252ca8';   // the owner's hash, public in the page
const USERS = { users: { maria: { name: 'Maria', hash: sha('maria-pw'), role: 'viewer' }, gone: { name: 'Gone', hash: sha('gone-pw'), role: 'viewer', disabled: true } } };

function memStore() { const m = new Map(); return { m, get: async (u) => m.get(u) || null, set: async (u, r) => { m.set(u, JSON.parse(JSON.stringify(r))); }, del: async (u) => { m.delete(u); } }; }
function res() { const r = { code: 0, body: null, headers: {}, loc: null };
  r.setHeader = (k, v) => { r.headers[k.toLowerCase()] = v; }; r.status = (c) => { r.code = c; return r; }; r.json = (b) => { r.body = b; return r; };
  r.redirect = (c, l) => { r.code = c; r.loc = l; return r; }; return r; }
const post = (body, opts) => { const r = res(); return handle({ method: 'POST', headers: { host: 'x.test' }, body }, r, opts).then(() => r); };

function fakeCtrader({ live = false, repeatDeals = false, capped = false, missingPnl = false } = {}) {
  const sent = [];
  class WS { constructor(url) { this.url = url; setTimeout(() => this.onopen(), 0); }
    send(text) { const m = JSON.parse(text); sent.push({ url: this.url, ...m }); const P = _t.PT, p = m.payload;
      const r = (t, pl) => setTimeout(() => this.onmessage({ data: JSON.stringify({ clientMsgId: m.clientMsgId, payloadType: t, payload: pl }) }), 0);
      switch (m.payloadType) {
        case P.ACCOUNTS_BY_TOKEN_REQ: if (!this.app) return r(P.OA_ERROR_RES, { errorCode: 'CH_CLIENT_NOT_AUTHENTICATED' });   // like the real server
          return r(P.ACCOUNTS_BY_TOKEN_RES, { ctidTraderAccount: [{ ctidTraderAccountId: 77, traderLogin: 1001, isLive: live, brokerTitleShort: 'Fake FX' }] });
        case P.APP_AUTH_REQ: this.app = true; return r(P.APP_AUTH_RES, {});
        case P.ACCOUNT_AUTH_REQ: return r(P.ACCOUNT_AUTH_RES, {});
        case P.TRADER_REQ: return r(P.TRADER_RES, { trader: { balance: 123456, moneyDigits: 2, depositAssetId: 9, leverageInCents: 50000 } });
        case P.ASSET_LIST_REQ: return r(P.ASSET_LIST_RES, { asset: [{ assetId: 9, name: 'USD' }] });
        case P.SYMBOLS_LIST_REQ: return r(P.SYMBOLS_LIST_RES, { symbol: [{ symbolId: 1, symbolName: 'EURUSD' }, { symbolId: 41, symbolName: 'XAUUSD' }] });
        case P.RECONCILE_REQ: return r(P.RECONCILE_RES, { position: [{ positionId: 5, price: 1.1, stopLoss: 1.09, tradeData: { symbolId: 1, volume: 1000000, tradeSide: 1, openTimestamp: 1794000000000 }, swap: -12, commission: -30, moneyDigits: 2 }], order: [] });
        case P.DEAL_LIST_REQ: return r(P.DEAL_LIST_RES, (repeatDeals || p.toTimestamp === 1794600000000) ? { hasMore:capped, deal: [{ dealId: 9, positionId: 4, symbolId: 41, tradeSide: 2, filledVolume: 100, executionPrice: 2400, executionTimestamp: 1794500000000,
          closePositionDetail: { entryPrice: 2380, grossProfit: 2000, swap: 0, commission: -70, closedVolume: 100, moneyDigits: 2 } }] } : { deal: [] });
        case P.UNREALIZED_PNL_REQ: return r(P.UNREALIZED_PNL_RES, { positionUnrealizedPnL: missingPnl ? [] : [{ positionId: 5, grossUnrealizedPnL: 2500, netUnrealizedPnL: 2458 }], moneyDigits: 2 });
        case P.SUBSCRIBE_SPOTS_REQ: (WS.all = WS.all || []).push(this); r(P.SUBSCRIBE_SPOTS_RES, {});   // the first price follows the answer
          return setTimeout(() => this.onmessage({ data: JSON.stringify({ payloadType: P.SPOT_EVENT, payload: { ctidTraderAccountId: 77, symbolId: 1, bid: 110250, ask: 110260 } }) }), 0);
        case P.SYMBOL_BY_ID_REQ: return r(P.SYMBOL_BY_ID_RES, { symbol: p.symbolId.map((id) => ({ symbolId: id, lotSize: id === 1 ? 10000000 : 10000, digits: id === 1 ? 5 : 2 })) });
        default: return r(P.ERROR_RES, { errorCode: 'X' }); } }
    close() {} }
  return { WS, sent };
}

test('built-in users live on the server (not in the page); disabled Blob users are refused; the owner is recognised', async () => {
  assert.deepEqual(Object.keys(_t.builtInUsers()).sort(), ['carlos', 'fred', 'luxus', 'orlando']);
  const page = require('fs').readFileSync(require('path').join(__dirname, '..', 'market-structure.html'), 'utf8');
  assert.doesNotMatch(page, /[0-9a-f]{64}/, 'no password hash in the page');
  const deps = { blobUsers: async () => USERS };
  assert.equal((await _t.identify(deps, 'maria', 'maria-pw')).u, 'maria');
  assert.equal(await _t.identify(deps, 'maria', 'wrong'), null);
  assert.equal(await _t.identify(deps, 'gone', 'gone-pw'), null);
  assert.equal(await _t.identify(deps, 'maria', sha('maria-pw')), null);   // knowing the (public) hash is not enough
});

test('session -> start -> callback stores encrypted tokens for that user only', async () => {
  const store = memStore(), fetchFn = async (url) => { assert.match(url, /grant_type=authorization_code/); assert.match(url, /code=abc/); return { ok: true, json: async () => ({ accessToken: 'AT-1', refreshToken: 'RT-1', expiresIn: 2592000 }) }; };
  const opts = { env: ENV, deps: { store, blobUsers: async () => USERS, fetch: fetchFn, who: async () => ({ u: 'maria' }) } };
  const bad = await post({ action: 'session', user: 'maria', pw: 'nope' }, opts); assert.equal(bad.code, 403);
  const s = await post({ action: 'session', user: 'maria', pw: 'maria-pw' }, opts); assert.equal(s.code, 200);
  const st = await post({ action: 'start', session: s.body.session }, opts);
  assert.match(st.body.url, /^https:\/\/id\.ctrader\.com\/.*scope=accounts/); assert.doesNotMatch(st.body.url, /csecret/);
  const cookie = st.headers['set-cookie'].split(';')[0];
  const state = new URL(st.body.url).searchParams.get('state'); assert.match(state, /^[A-Za-z0-9_-]{32}$/);
  for (const q of [{ code: 'abc' }, { code: 'abc', state: 'x'.repeat(32) }, { code: 'abc', state: [state] }]) { const no = res(); await handle({ method: 'GET', headers: { host: 'x.test', cookie }, query: q }, no, opts); assert.match(no.loc, /ct=expired/, 'a return address without this visit\'s own state links nothing'); }
  assert.equal(store.m.size, 0);
  const cb = res(); await handle({ method: 'GET', headers: { host: 'x.test', cookie }, query: { code: 'abc', state } }, cb, opts);
  assert.equal(cb.code, 302); assert.match(cb.loc, /ct=linked/); assert.equal(store.m.get('maria').accessToken, 'AT-1'); assert.equal(store.m.size, 1);
  const nocookie = res(); await handle({ method: 'GET', headers: { host: 'x.test' }, query: { code: 'abc' } }, nocookie, opts); assert.match(nocookie.loc, /ct=expired/);
  const forged = await post({ action: 'summary', session: s.body.session.replace(/.$/, 'x') }, opts); assert.equal(forged.code, 401);
});

test('summary: balance, floating P&L, open trades in lots, closed history with net P&L; read messages only', async () => {
  const store = memStore(); await store.set('maria', { accessToken: 'AT-1', refreshToken: 'RT-1', exp: Date.now() + 20 * 86400e3 });
  const ct = fakeCtrader();
  const sess = _t.sign(ENV, { k: 'sess', u: 'maria', f: _t.fpOf(ENV, sha('maria-pw')), exp: 1794600000000 + 1e6 });
  const realNow = Date.now; Date.now = () => 1794600000000;
  try {
    const r = await post({ action: 'summary', session: sess }, { env: ENV, WS: ct.WS, deps: { store, blobUsers: async () => USERS } });
    assert.equal(r.code, 200, JSON.stringify(r.body));
    const b = r.body;
    assert.equal(b.balance, 1234.56); assert.equal(b.floating, 24.58); assert.equal(b.equity, 1259.14); assert.equal(b.account.currency, 'USD');
    assert.deepEqual([b.open[0].symbol, b.open[0].side, b.open[0].lots, b.open[0].pnl], ['EURUSD', 'buy', 0.1, 24.58]);
    assert.deepEqual([b.history[0].symbol, b.history[0].side, b.history[0].lots, b.history[0].net], ['XAUUSD', 'buy', 0.01, 19.3]);
    assert.ok(ct.sent.every((m) => _t.READ_ONLY.has(m.payloadType)));
    assert.ok(ct.sent.every((m) => m.url === _t.HOSTS.demo));
  } finally { Date.now = realNow; }
});

test('live accounts are read on the live host (view only); a session never sends a trading message', async () => {
  const store = memStore(); await store.set('owner', { accessToken: 'AT-2', exp: Date.now() + 20 * 86400e3 });
  const ct = fakeCtrader({ live: true });
  const r = await post({ action: 'summary', session: _t.sign(ENV, { k: 'sess', u: 'owner', f: _t.fpOf(ENV, OWNER_HASH), exp: Date.now() + 1e6 }) }, { env: ENV, WS: ct.WS, deps: { store, blobUsers: async () => USERS } });
  assert.equal(r.code, 200); assert.equal(r.body.account.live, true);
  assert.ok(ct.sent.some((m) => m.url === _t.HOSTS.live));
  const s = _t.session(ct.WS, _t.HOSTS.demo);
  for (const pt of [2106, 2108, 2110, 2111]) await assert.rejects(s.send(pt, {}), /not a read/);
  s.close();
  assert.throws(() => _t.session(ct.WS, 'wss://evil.example:5036'), /unknown cTrader host/);
});

test('not linked yet, unlink, missing setup, and secrets never echoed', async () => {
  const store = memStore(), sess = _t.sign(ENV, { k: 'sess', u: 'maria', f: _t.fpOf(ENV, sha('maria-pw')), exp: Date.now() + 1e6 });
  const r = await post({ action: 'summary', session: sess }, { env: ENV, deps: { store, blobUsers: async () => USERS } }); assert.deepEqual(r.body, { linked: false });
  await store.set('maria', { accessToken: 'x' }); await post({ action: 'unlink', session: sess }, { env: ENV, deps: { store, blobUsers: async () => USERS } }); assert.equal(store.m.size, 0);
  const off = await post({ action: 'session' }, { env: { ...ENV, CTRADER_LINK_KEY: '' } }); assert.equal(off.code, 503);
  const box = _t.seal(ENV, { accessToken: 'AT-secret' }); assert.doesNotMatch(JSON.stringify(box), /AT-secret/); assert.equal(_t.unseal(ENV, box).accessToken, 'AT-secret');
  const err = await post({ action: 'summary', session: sess }, { env: ENV, deps: { store: { get: async () => { throw new Error('boom csecret-fake'); } }, blobUsers: async () => USERS } });
  assert.equal(err.code, 502); assert.doesNotMatch(err.body.error, /csecret-fake/);
});

test('balances: balance, floating, equity and open count per shared account, no deal history, read messages only', async () => {
  const store = memStore(); await store.set('maria', { accessToken: 'AT-1', refreshToken: 'RT-1', exp: Date.now() + 20 * 86400e3 });
  const ct = fakeCtrader();
  const sess = _t.sign(ENV, { k: 'sess', u: 'maria', f: _t.fpOf(ENV, sha('maria-pw')), exp: Date.now() + 1e6 });
  const r = await post({ action: 'balances', session: sess }, { env: ENV, WS: ct.WS, deps: { store, blobUsers: async () => USERS } });
  assert.equal(r.code, 200, JSON.stringify(r.body));
  assert.equal(r.body.linked, true); assert.equal(r.body.more, 0); assert.equal(r.body.accounts.length, 1);
  const a = r.body.accounts[0];
  assert.deepEqual([a.id, a.login, a.live, a.broker, a.currency, a.balance, a.floating, a.equity, a.open], ['77', '1001', false, 'Fake FX', 'USD', 1234.56, 24.58, 1259.14, 1]);
  assert.ok(ct.sent.every((m) => _t.READ_ONLY.has(m.payloadType)));
  assert.ok(!ct.sent.some((m) => m.payloadType === _t.PT.DEAL_LIST_REQ), 'no history read for the chips');
  // no link: nothing read; a forged session: refused
  const none = await post({ action: 'balances', session: _t.sign(ENV, { k: 'sess', u: 'maria', f: _t.fpOf(ENV, sha('maria-pw')), exp: Date.now() + 1e6 }) }, { env: ENV, WS: ct.WS, deps: { store: memStore(), blobUsers: async () => USERS } });
  assert.deepEqual(none.body, { linked: false });
  const forged = await post({ action: 'balances', session: sess.replace(/.$/, 'x') }, { env: ENV, WS: ct.WS, deps: { store, blobUsers: async () => USERS } }); assert.equal(forged.code, 401);
});

test('live P&L: one position moves with its price between two broker readings, by the broker’s own money per point', () => {
  const L = require('../api/_ct-live.js');
  const spot = L.mergeSpot(null, { bid: 110250, ask: 110260 });
  assert.deepEqual(spot, { bid: 1.1025, ask: 1.1026 });
  assert.deepEqual(L.mergeSpot(spot, { ask: 110300 }), { bid: 1.1025, ask: 1.103 }, 'a spot with one side keeps the other');
  const buy = L.calibrate({ id: '5', symbolId: '1', dir: 1, entry: 1.1, units: 10000 }, { gross: 25, net: 24.58 }, spot);
  assert.equal(Math.round(buy.k), 10000);
  assert.equal(L.positionPnl(buy, spot), 24.58);
  assert.equal(+L.positionPnl(buy, { bid: 1.105, ask: 1.1051 }).toFixed(2), 49.58, 'the buy closes at the bid');
  const sell = L.calibrate({ id: '6', symbolId: '1', dir: -1, entry: 1.105, units: 10000 }, { gross: 24, net: 24 }, spot);   // closes at the ask 1.1026
  assert.equal(+L.positionPnl(sell, { bid: 1.1, ask: 1.1016 }).toFixed(2), 34);
  // no reading yet: unknown; a position at its entry keeps its reading; an empty book floats 0
  assert.equal(L.floatingOf([{ id: 'x', symbolId: '1', dir: 1, entry: 1.1 }], new Map(), 2), null);
  const flat = L.calibrate({ id: '7', symbolId: '1', dir: 1, entry: 1.1025, units: 1 }, { gross: 0, net: -0.5 }, spot);
  assert.equal(flat.k, null); assert.equal(L.positionPnl(flat, { bid: 1.2, ask: 1.2 }), -0.5);
  assert.equal(L.floatingOf([], new Map(), 2), 0);
  assert.equal(L.floatingOf([buy, sell], new Map([['1', { bid: 1.105, ask: 1.1051 }]]), 2), 48.58);
});

test('live: the stream sends the broker figures, then moves the floating with each new price; read messages only', async () => {
  const ct = fakeCtrader(), got = [], ac = new AbortController();
  const run = _t.liveStream({ env: ENV, WS: ct.WS, accessToken: 'AT-1', accounts: [{ id: '77', login: '1001', live: false, broker: 'Fake FX' }], signal: ac.signal,
    write: (o) => got.push(o), emitMs: 5, pnlMs: 60e3, life: 5e3 });
  const until = async (f) => { for (let i = 0; i < 200 && !f(); i++) await new Promise((r) => setTimeout(r, 5)); assert.ok(f()); };
  await until(() => got.length >= 1);
  const a = got[0].accounts[0];
  assert.deepEqual([a.id, a.currency, a.balance, a.floating, a.equity, a.open], ['77', 'USD', 1234.56, 24.58, 1259.14, 1]);
  ct.WS.all[0].onmessage({ data: JSON.stringify({ payloadType: _t.PT.SPOT_EVENT, payload: { ctidTraderAccountId: 77, symbolId: 1, bid: 110500 } }) });
  await until(() => got.some((o) => o.accounts[0].floating === 49.58));
  assert.equal(got.at(-1).accounts[0].equity, 1284.14);
  ac.abort(); await run;
  assert.ok(ct.sent.some((m) => m.payloadType === _t.PT.SUBSCRIBE_SPOTS_REQ && m.payload.symbolId.includes(1)));
  assert.ok(ct.sent.every((m) => _t.READ_ONLY.has(m.payloadType)), 'only read messages');
  assert.ok(!ct.sent.some((m) => m.payloadType === _t.PT.DEAL_LIST_REQ));
});

test('live action: server-sent events over the POST answer, after the session check', async () => {
  const store = memStore(); await store.set('maria', { accessToken: 'AT-1', refreshToken: 'RT-1', exp: Date.now() + 20 * 86400e3 });
  const ct = fakeCtrader(), sess = _t.sign(ENV, { k: 'sess', u: 'maria', f: _t.fpOf(ENV, sha('maria-pw')), exp: Date.now() + 1e6 });
  const r = res(); let disconnect, text = '', head = null, ended = false;
  r.writeHead = (c, h) => { head = { c, h }; return r; }; r.write = (t) => { text += t; if (t.startsWith('data: {')) disconnect(); }; r.end = () => { ended = true; };
  await handle({ method: 'POST', headers: { host: 'x.test' }, body: { action: 'live', session: sess }, on: (name, fn) => { if (name === 'close') disconnect = fn; } }, r,
    { env: ENV, WS: ct.WS, deps: { store, blobUsers: async () => USERS, liveLife: 5000, liveEmit: 5, livePnl: 60e3 } });
  assert.equal(head.c, 200); assert.match(head.h['Content-Type'], /text\/event-stream/); assert.ok(ended);
  const first = JSON.parse(text.split('\n').find((l) => l.startsWith('data: {')).slice(6));
  assert.equal(first.linked, true); assert.equal(first.accounts[0].floating, 24.58); assert.equal(first.more, 0);
  assert.doesNotMatch(text, /AT-1|RT-1|csecret/);
  const forged = await post({ action: 'live', session: sess.replace(/.$/, 'x') }, { env: ENV, WS: ct.WS, deps: { store, blobUsers: async () => USERS } }); assert.equal(forged.code, 401);
});

test('Obsidian V3 Live connection check is owner-only, read-only and returns counts without account details', async () => {
  const ct = fakeCtrader({ live: true }), store = memStore();
  await store.set('trade-owner', { box: { accessToken: 'do-not-use' } });
  const check = (who, origin = 'https://x.test', deps = {}) => {
    const r = res();
    return handle({ method: 'POST', headers: { host: 'x.test', origin }, body: { action: 'obsidian-v3-check' } }, r,
      { env: ENV, WS: ct.WS, deps: { store, who: async () => who && { u: who }, ...deps } }).then(() => r);
  };
  assert.equal((await check(null)).code, 401);
  assert.equal((await check('maria')).code, 403);
  assert.equal((await check('owner', 'https://not-x.test')).code, 403);
  assert.deepEqual((await check('owner')).body, { state: 'not-linked' });
  await store.set('owner', { accessToken: 'expired', exp: 1 });
  assert.deepEqual((await check('owner')).body, { state: 'reconnect' });
  assert.equal(ct.sent.length, 0);
  await store.set('owner', { accessToken: 'standalone-read-token', exp: Date.now() + 60000 });
  const good = await check('owner');
  assert.equal(good.code, 200); assert.equal(good.headers['cache-control'], 'no-store');
  assert.equal(good.body.state, 'verified'); assert.equal(good.body.live, 1); assert.equal(good.body.demo, 0);
  assert.deepEqual(good.body.accounts.map(a=>[a.kind,a.tail]), [['live','1001']]);
  assert.match(good.body.accounts[0].key,/^[A-Za-z0-9_-]{43}$/);
  assert.deepEqual(ct.sent.map(m => m.payloadType), [_t.PT.APP_AUTH_REQ, _t.PT.ACCOUNTS_BY_TOKEN_REQ]);
  assert.equal(ct.sent[1].payload.accessToken, 'standalone-read-token');
  const unavailable = await check('owner', 'https://x.test', { readAccounts: async () => { throw new Error('private broker diagnostics'); } });
  assert.equal(unavailable.code, 502);
  assert.doesNotMatch(JSON.stringify(unavailable.body), /diagnostics|token/);
  assert.equal(store.m.get('owner').accessToken, 'standalone-read-token');
});

test('owner Live requests trading permission and stores only broker-verified grants without arming any account', async () => {
  const store = memStore(); let exchanges = 0, scope = 'view', user = 'owner', calls = 0, accountRows = [];
  const opts = { env: ENV, deps: { who: async () => user ? { u: user } : null, store,
    ownerHash: async () => null, tradeCheck: async () => ({ scope }), readAccounts: async () => accountRows,
    claimDemoTest: async () => { calls++; return true; },
    placeDemoTest: async () => { throw Error('connection and review must not submit an order'); },
    fetch: async () => { exchanges++; return { ok: true, json: async () => ({ accessToken: 'write-fake', refreshToken: 'refresh-fake', expiresIn: 100 }) }; } } };
  const act = async (action, data = {}, origin = 'https://x.test') => { const r = res(); await handle({ method:'POST',headers:{host:'x.test',origin},body:{action,...data}},r,opts); return r; };
  assert.equal((await act('obsidian-v3-connect', {}, '')).code, 403);
  assert.equal((await act('obsidian-v3-connect', {}, 'https://evil.test')).code, 403);
  user = 'maria'; assert.equal((await act('obsidian-v3-connect')).code,403);
  user = 'owner';
  await store.set('owner',{accessToken:'profile-view',exp:Date.now()+100000});
  const callback = async (change = state => state) => {
    const r = res(), approved = await act('obsidian-v3-connect');
    const url = new URL(approved.body.url); assert.equal(url.origin, 'https://id.ctrader.com'); assert.equal(url.searchParams.get('scope'), 'trading');
    const state = url.searchParams.get('state'); assert.match(state, /^[A-Za-z0-9_-]{32}$/);
    await handle({method:'GET',headers:{host:'x.test',cookie:approved.headers['set-cookie'].split(';')[0]},query:{code:'fake',state:change(state)}},r,opts);
    return r;
  };
  assert.equal((await callback(()=>'wrong')).loc, '/live?v3ct=expired#v3-live');
  assert.equal(exchanges,0);
  assert.equal((await callback()).loc, '/live?v3ct=trade-required#v3-live');
  scope = undefined; assert.equal((await callback()).loc, '/live?v3ct=trade-required#v3-live');
  scope = 'trade'; assert.equal((await callback()).loc, '/live?v3ct=noaccount#v3-live');
  accountRows = [{id:'77',login:'10001234',live:false,demoEligible:true},{id:'88',login:'10005678',live:true}];
  assert.equal((await callback()).loc, '/live?v3ct=trade-linked#v3-live');
  assert.equal(store.m.get('owner').accessToken, 'profile-view');
  assert.ok(!store.m.has('trade-owner'));
  assert.doesNotMatch(JSON.stringify([...store.m]), /write-fake|refresh-fake/);
  let status = await act('obsidian-v3-check');
  assert.equal(status.body.permission,'trade');
  assert.equal(status.body.live,1);
  assert.equal(status.body.demo,1);
  let [demo,live] = status.body.accounts;
  assert.equal((await act('obsidian-demo-prepare',{account:live.key,symbol:'BTCUSD',side:'buy'})).code,403);
  assert.equal((await act('obsidian-demo-prepare',{account:demo.key,symbol:'BTCUSD',side:'buy'})).body.state,'unlinked');
  accountRows = accountRows.slice(0,1);
  assert.equal((await callback()).loc, '/live?v3ct=trade-linked#v3-live');
  assert.equal((await act('obsidian-demo-prepare',{account:demo.key,symbol:'BTCUSD',side:'buy'})).body.state,'review');
  assert.equal(calls,0);
});

test('demo connector has a separate owner-only OAuth grant, and order submission must follow a signed review and claim', async () => {
  const store = memStore(), calls = []; let claims = 0, allowed = true, user = 'owner', grantId = 77;
  const opts = { env: ENV, deps: { store, who: async () => user && { u: user },
    claimDemoTest: async () => ++claims === 1,
    readAccounts: async () => [{id:'77',login:'10001234',live:false,demoEligible:true},{id:'88',login:'10005678',live:true}],
    ownerHash: async () => null, readDemoGrant: async () => { if (!allowed) throw Error('mixed grant'); return { demoId: grantId, tail: '1234' }; },
    fetch: async () => ({ ok: true, json: async () => ({ accessToken: 'demo-token', refreshToken: 'demo-refresh', expiresIn: 100 }) }),
    placeDemoTest: async (_WS, _env, record, symbol, side) => { calls.push([record.demoId, symbol, side]); return { state: 'open', symbol, side }; }
  } };
  const act = async (action, data = {}) => { const r = res(); await handle({ method: 'POST', headers: { host: 'x.test', origin: 'https://x.test' }, body: { action, ...data } }, r, opts); return r; };
  user = 'maria'; assert.equal((await act('obsidian-demo-connect')).code, 403); user = 'owner';
  assert.equal((await act('obsidian-demo-status')).code, 400);
  await store.set('owner',{accessToken:'existing-view-grant',exp:Date.now()+1000000});
  const status = await act('obsidian-v3-check');
  assert.deepEqual(status.body.accounts.map(a=>[a.kind,a.tail]),[['demo','1234'],['live','5678']]);
  const [selected,real]=status.body.accounts;
  const account=selected.key;
  assert.equal((await act('obsidian-demo-connect',{account:real.key})).code,403);
  assert.deepEqual((await act('obsidian-demo-status',{account})).body,{state:'unlinked'});
  const start = await act('obsidian-demo-connect',{account}), url = new URL(start.body.url);
  assert.equal(url.searchParams.get('scope'), 'trading');
  const callback = async () => { const r = res(); await handle({ method: 'GET', headers: { host: 'x.test', cookie: start.headers['set-cookie'].split(';')[0] },
    query: { code: 'fake', state: url.searchParams.get('state') } }, r, opts); return r; };
  allowed = false; assert.equal((await callback()).loc, '/live?v3ct=demo-refused#v3-live'); assert.equal(store.m.size, 1);
  allowed = true; grantId=123; assert.equal((await callback()).loc, '/live?v3ct=demo-mismatch#v3-live'); assert.equal(store.m.size,1);
  grantId=77; assert.equal((await callback()).loc, '/live?v3ct=demo-linked#v3-live'); assert.equal(store.m.get('owner').accessToken,'existing-view-grant'); assert.ok(!store.m.has('trade-owner'));
  assert.equal((await act('obsidian-demo-prepare', { account, symbol: 'XAUUSD', side: 'buy' })).code, 400);
  assert.equal((await act('obsidian-demo-submit', { account, ticket: 'not-a-ticket' })).code, 400);
  const review = await act('obsidian-demo-prepare', { account, symbol: 'BTCUSD', side: 'sell' });
  assert.equal(review.body.state, 'review'); assert.equal(calls.length, 0); assert.equal(claims, 0);
  const opened = await act('obsidian-demo-submit', { account, ticket: review.body.ticket, symbol: 'EURUSD', side: 'buy' });
  assert.deepEqual(opened.body, { state: 'open', symbol: 'BTCUSD', side: 'sell' });
  assert.deepEqual(calls, [[77, 'BTCUSD', 'sell']]);
  assert.equal((await act('obsidian-demo-submit', { account, ticket: review.body.ticket })).code, 429);
  assert.equal(calls.length, 1);
});

test('demo wire path refuses live or ambiguous grants, uses only the demo host, and attaches and verifies a stop', async () => {
  const demo = ({ accounts = [{ ctidTraderAccountId: 77, isLive: false }], stop = 1.08, min = 100000, authorizeUnknown = false, scope = '1' } = {}) => {
    const sent = []; let placed = false;
    class WS {
      constructor(url) { assert.equal(url, _t.HOSTS.demo); queueMicrotask(() => this.onopen()); }
      send(raw) {
        const m = JSON.parse(raw); sent.push(m);
        const P = _t.PT, send = (payloadType, payload, correlate = true) => queueMicrotask(() => this.onmessage({ data: JSON.stringify({ ...(correlate ? { clientMsgId: m.clientMsgId } : {}), payloadType, payload }) }));
        if (m.payloadType === P.ACCOUNTS_BY_TOKEN_REQ) send(P.ACCOUNTS_BY_TOKEN_RES, { permissionScope: scope, ctidTraderAccount: accounts });
        else if (m.payloadType === P.ACCOUNT_AUTH_REQ) send(P.ACCOUNT_AUTH_RES, authorizeUnknown ? {ctidTraderAccountId:m.payload.ctidTraderAccountId} : {});
        else if (m.payloadType === P.SYMBOLS_LIST_REQ) send(P.SYMBOLS_LIST_RES, { symbol: [{ symbolName: 'EURUSD', symbolId: 5 }, { symbolName: 'BTCUSD', symbolId: 6 }] });
        else if (m.payloadType === P.SYMBOL_BY_ID_REQ) send(P.SYMBOL_BY_ID_RES, { symbol: [{ symbolId: m.payload.symbolId[0], lotSize: 10000000, minVolume: min, stepVolume: 100, tradingMode: 0 }] });
        else if (m.payloadType === P.SUBSCRIBE_SPOTS_REQ) {
          send(P.SUBSCRIBE_SPOTS_RES, {});
          send(P.SPOT_EVENT, { ctidTraderAccountId: 77, symbolId: m.payload.symbolId[0], bid: 109900, ask: 110000 }, false);
        } else if (m.payloadType === 2106) {
          placed = m.payload.symbolId;
          send(P.EXECUTION_EVENT, { executionType: 2 });
          send(P.EXECUTION_EVENT, { executionType: 3, position: { positionId: 99 } });
        } else if (m.payloadType === 2111) send(P.EXECUTION_EVENT, { executionType: 3 });
        else if (m.payloadType === P.RECONCILE_REQ) send(P.RECONCILE_RES, { position: placed ? [{ positionId: 99, stopLoss: stop, tradeData: { symbolId: placed, volume: min } }] : [] });
        else send(P.APP_AUTH_RES, {});
      }
      close() {}
    }
    return { sent, WS };
  };
  const record = { demoId: 77, accessToken: 'fake' };
  for (const accounts of [
    [{ ctidTraderAccountId: 77, isLive: true }],
    [{ ctidTraderAccountId: 77 }],
    [{ ctidTraderAccountId: 77, isLive: false }, { ctidTraderAccountId: 90, isLive: true }]
  ]) {
    const d = demo({ accounts });
    assert.equal((await _t.placeDemoTest(d.WS, ENV, record, 'BTCUSD', 'buy')).state, 'not-sent');
    assert.ok(!d.sent.some(m => m.payloadType === 2106 || m.payloadType === 2111));
  }
  for (const [symbol, side, id] of [['EURUSD', 'buy', 5], ['BTCUSD', 'sell', 6]]) {
    const d = demo(); assert.deepEqual(await _t.placeDemoTest(d.WS, ENV, record, symbol, side), { state: 'open', symbol, side, lots: 0.01 });
    const o = d.sent.find(m => m.payloadType === 2106).payload;
    assert.equal(o.symbolId, id); assert.equal(o.tradeSide, side === 'buy' ? 1 : 2);
    assert.ok(o.relativeStopLoss > 0); assert.equal(o.timeInForce, 4);
  }
  const absentFlag = demo({ accounts:[{ctidTraderAccountId:77}], authorizeUnknown:true });
  assert.equal((await _t.placeDemoTest(absentFlag.WS, ENV, record, 'EURUSD', 'buy')).state, 'open');
  assert.equal(absentFlag.sent.filter(m=>m.payloadType===_t.PT.ACCOUNT_AUTH_REQ).length,1,'a verified account does not authenticate twice');
  const several = demo({ accounts:[{ctidTraderAccountId:77,isLive:false},{ctidTraderAccountId:88,isLive:false}] });
  assert.equal((await _t.placeDemoTest(several.WS, ENV, record, 'EURUSD', 'buy')).state, 'open');
  assert.equal(several.sent.filter(m=>m.payloadType===2106)[0].payload.ctidTraderAccountId,77);
  const readOnly = demo({ scope:'0' });
  assert.equal((await _t.placeDemoTest(readOnly.WS, ENV, record, 'EURUSD', 'buy')).state, 'not-sent');
  assert.ok(!readOnly.sent.some(m=>m.payloadType===2106));
  const large = demo({ min: 200000 }); assert.equal((await _t.placeDemoTest(large.WS, ENV, record, 'EURUSD', 'buy')).state, 'size-unavailable');
  assert.ok(!large.sent.some(m => m.payloadType === 2106));
  const nostop = demo({ stop: null }); assert.equal((await _t.placeDemoTest(nostop.WS, ENV, record, 'EURUSD', 'buy')).state, 'closed-no-stop');
  assert.equal(nostop.sent.filter(m => m.payloadType === 2111).length, 1);
});

test('Live account stats verify one selected linked account and never use a trading token or expose broker IDs',async()=>{
  const store=memStore();
  await store.set('owner',{accessToken:'read-only-fixture',exp:Date.now()+60000});
  await store.set('obsidian-demo-test-owner-v1:77',{accessToken:'trading-fixture'});
  const broker=fakeCtrader(), choices=[{id:'77',login:'10001234',live:false,demoEligible:true},{id:'88',login:'10005678',live:true}];
  let who='owner', reads=0, partial=false;
  const opts={env:ENV,WS:broker.WS,deps:{store,who:async()=>who?{u:who}:null,readAccounts:async(_w,key)=>{
    assert.equal(key,'read-only-fixture');return choices;
  },readAccount:async(_env,_w,key,acc,s)=>{
    reads++;assert.equal(key,'read-only-fixture');assert.deepEqual(s,{days:30,reportCoverage:true});
    return {account:{id:acc.id,login:acc.login,currency:acc.live?'GBP':'USD'},balance:acc.live?1000:300,
      floating:0,equity:acc.live?1000:300,open:[{id:'private-position',symbol:'XAUUSD',side:'buy',pnl:0,label:'private-label'}],
      orders:[],history:[{id:'private-deal',positionId:'private-position',symbol:'EURUSD',net:8},
        {id:'private-deal-2',symbol:'XAUUSD',net:-2}],historyComplete:!partial};
  }}};
  async function hit(action,account,origin='https://x.test'){
    const r=res();await handle({method:'POST',headers:{host:'x.test',origin},body:{action,account}},r,opts);return r;
  }
  const list=(await hit('obsidian-v3-check')).body.accounts;
  assert.equal((await hit('obsidian-v3-account','77')).code,400);
  assert.equal((await hit('obsidian-v3-account','F'.repeat(43))).code,404);
  assert.equal((await hit('obsidian-v3-account',list[0].key,'https://elsewhere.test')).code,403);
  who='maria';assert.equal((await hit('obsidian-v3-account',list[0].key)).code,403);
  who=null;assert.equal((await hit('obsidian-v3-account',list[0].key)).code,401);who='owner';
  assert.equal(reads,0);
  const demo=(await hit('obsidian-v3-account',list[0].key)).body;
  assert.deepEqual(demo.account,{kind:'demo',tail:'1234',currency:'USD'});
  assert.deepEqual([demo.balance,demo.netClosed,demo.profitable,demo.closedCount,demo.openCount],[300,6,50,2,1]);
  assert.doesNotMatch(JSON.stringify(demo),/private-|read-only-fixture|trading-fixture|10001234|"id"/);
  const live=(await hit('obsidian-v3-account',list[1].key)).body;
  assert.deepEqual(live.account,{kind:'live',tail:'5678',currency:'GBP'});assert.equal(live.balance,1000);
  partial=true;
  const trimmed=(await hit('obsidian-v3-account',list[1].key)).body;
  assert.equal(trimmed.historyComplete,false);assert.equal(trimmed.netClosed,null);assert.equal(trimmed.closedCount,null);
  assert.equal(reads,3);
});


test('Live history coverage deduplicates closing deal pages and does not fabricate missing broker figures', async()=>{
  const original=Date.now;Date.now=()=>1794600000000;
  try {
    for(const capped of [false,true]) {
      const ct=fakeCtrader({repeatDeals:true,capped,missingPnl:true});
      const store=memStore();await store.set('owner',{accessToken:'read-only-fixture',exp:Date.now()+60000});
      const opts={env:ENV,WS:ct.WS,deps:{store,who:async()=>({u:'owner'})}};
      async function hit(action,account){
        const r=res();await handle({method:'POST',headers:{host:'x.test',origin:'https://x.test'},body:{action,account}},r,opts);return r;
      }
      const list=await hit('obsidian-v3-check');const r=await hit('obsidian-v3-account',list.body.accounts[0].key);
      assert.equal(r.code,200);assert.equal(r.body.closes.length,1);assert.equal(r.body.closedCount,capped?null:1);
      assert.equal(r.body.netClosed,capped?null:19.3);assert.equal(r.body.historyComplete,!capped);
      assert.equal(r.body.closedCurve.length,capped?0:31);if(!capped)assert.equal(r.body.closedCurve.at(-1),19.3);
      assert.equal(r.body.floating,null);assert.equal(r.body.equity,null);
      assert.ok(ct.sent.every(m=>_t.READ_ONLY.has(m.payloadType)&&m.url===_t.HOSTS.demo));
    }
  } finally { Date.now=original; }
});

test('owner Journal reads exact linked positions and retains only the existing note-merge identifiers', async()=>{
  const store=memStore();
  await store.set('owner',{accessToken:'view-private',exp:Date.now()+60000});
  let who='owner', reads=0;
  const choices=[{id:'77',login:'10001234',live:false,demoEligible:true},{id:'88',login:'10005678',live:true}];
  const opts={env:ENV,deps:{store,who:async()=>({u:who}),readAccounts:async()=>choices,readAccount:async(_env,_ws,token,account,params)=>{
    assert.equal(token,'view-private'); assert.equal(account.id,'88'); assert.deepEqual(params,{days:90,reportCoverage:true}); reads++;
    return {account:{currency:'GBP'},historyComplete:false,open:[{id:'private-position'}],
      history:[{id:'private-deal',positionId:'101',symbol:'XAUUSD',side:'buy',closedAt:'2026-12-20T18:00:00Z',net:12.2}]};
  }}};
  async function hit(action,account,origin='https://x.test'){
    const r=res();await handle({method:'POST',headers:{host:'x.test',origin},body:{action,account}},r,opts);return r;
  }
  const live=(await hit('obsidian-v3-check')).body.accounts.find(x=>x.kind==='live');
  who='maria'; assert.equal((await hit('obsidian-v3-journal',live.key)).code,403);
  who='owner'; assert.equal((await hit('obsidian-v3-journal',live.key,'https://other.test')).code,403);
  assert.equal((await hit('obsidian-v3-journal','F'.repeat(43))).code,404);
  const r=await hit('obsidian-v3-journal',live.key);
  assert.equal(reads,1); assert.equal(r.code,200);
  assert.equal(r.body.historyComplete,false);
  assert.deepEqual(r.body.account,{id:'88',login:'5678',live:true,currency:'GBP'});
  assert.equal(r.body.history[0].positionId,'101');
  assert.doesNotMatch(JSON.stringify(r.body),/private-|10005678|view-private|"open"/);
});

test('V3 server preflight reads the exact encrypted demo owner grant and does not enable or send orders',async()=>{
  const store=memStore(),{seal}=require('../api/ctrader-link.js')._t;
  const rec={scope:'trade',demoOnly:true,exp:Date.now()+60000,accessToken:'server-held-credential'};
  await store.set('obsidian-owner-execution-link-v1',{box:seal(ENV,rec)});
  let who='owner',probes=0;
  const opts={env:ENV,deps:{store,who:async()=>who?{u:who}:null,
    readAccounts:async()=>[{id:'77',login:'1234',live:false,demoEligible:true}],
    readOwnerDemoProbe:async(_w,_e,g)=>{probes++;assert.equal(g.accessToken,rec.accessToken);assert.equal(g.accountId,'77');
      return {verified:true,usd:true,flat:true,markets:{gold:true,nasdaq:false},privateField:'do not send',
        contractMetadata:{gold:'compatible-metadata',nasdaq:'redact-me-provider-detail',marketRangeVerified:true,
          protectedFillVerified:true,economicsVerified:true,volumes:[123456],accountId:'77'}};},
    placeDemoTest:()=>assert.fail('preflight must not send orders'),claimDemoTest:()=>assert.fail('preflight must not claim orders')}};
  const action=async (action,account,origin='https://x.test')=>{const r=res();
    await handle({method:'POST',headers:{host:'x.test',origin},body:{action,account}},r,opts);return r;};
  const key=(await action('obsidian-v3-check')).body.accounts[0].key;
  const hit=()=>action('obsidian-v3-demo-preflight',key);
  assert.equal((await action('obsidian-v3-demo-preflight',key,'https://bad.test')).code,403);
  who='maria';assert.equal((await hit()).code,403);who='owner';
  assert.equal((await action('obsidian-v3-demo-preflight','B'.repeat(43))).code,404);
  await store.set('obsidian-owner-execution-link-v1',{box:seal(ENV,{...rec,scope:'trade',demoOnly:false})});
  assert.equal((await hit()).body.state,'verified-demo');   // live accounts beside it are allowed (22 Dec 2026)
  await store.set('obsidian-owner-execution-link-v1',{box:seal(ENV,rec)});
  const r=await hit();assert.equal(r.code,200);assert.equal(probes,2);
  assert.deepEqual(r.body,{state:'verified-demo',usd:true,flat:true,markets:{gold:true,nasdaq:false},
    contractMetadata:{gold:'compatible-metadata',nasdaq:'metadata-unavailable',marketRangeVerified:false,
      protectedFillVerified:false,economicsVerified:false},ordersSent:0,automaticRouting:false});
  assert.doesNotMatch(JSON.stringify(r.body),/server-held-credential|privateField|redact-me-provider-detail|123456|accountId/);
  const read=require('../api/ctrader-link.js').readOwnerV3DemoGrant;
  assert.equal(await read({env:ENV,backend:store,key,accountId:'88',kind:'demo'}),null);
  assert.equal(await read({env:ENV,backend:store,key,accountId:'77',kind:'live'}),null);
  assert.equal(await read({env:ENV,backend:store,key,accountId:'77',kind:'demo',now:rec.exp}),null);
});

const contractFixture={digits:2,tradingMode:0,stepVolume:100,minVolume:'100',maxVolume:'10000',
  lotSize:'100',distanceSetIn:1,slDistance:0,tpDistance:'0',enableShortSelling:true,guaranteedStopLoss:false};
function demoContractWS(sent,{details,trader,assets,names,transport}={}) {
  return class WS {
    constructor(host){assert.equal(host,_t.HOSTS.demo);queueMicrotask(()=>this.onopen?.());}
    send(raw){
      const {clientMsgId,payloadType,payload}=JSON.parse(raw);sent.push(payloadType);
      const a={ctidTraderAccountId:77};
      const messages={
        2100:[2101,{}],2149:[2150,{permissionScope:1,ctidTraderAccount:[{...a,isLive:false}]}],
        2102:[2103,a],2121:[2122,{...a,trader:{...a,depositAssetId:1,moneyDigits:2,...trader}}],
        2112:[2113,{...a,asset:assets??[{assetId:1,name:'USD'}]}],
        2114:[2115,{...a,symbol:names??[{symbolId:7,symbolName:'XAU/USD',quoteAssetId:1},{symbolId:8,symbolName:'NAS100',quoteAssetId:1}]}],
        2124:[2125,a],
        2116:[2117,details??{...a,symbol:[7,8].map(symbolId=>({symbolId,...contractFixture}))}]
      };
      const [code,x]=messages[payloadType];
      if(payloadType===2102 || payloadType===2116)assert.equal(payload.ctidTraderAccountId,77);
      if(payloadType===2116)assert.deepEqual(payload.symbolId,[7,8]);
      queueMicrotask(()=>this.onmessage?.({data:JSON.stringify({clientMsgId,payloadType:transport?.[payloadType]??code,payload:x})}));
    }
    close(){}
  };
}
const probe=(WS)=>_t.readOwnerDemoProbe(WS,ENV,{accountId:'77',accessToken:'demo-test'});
test('preflight verifies actual demo contract metadata with one read, but never certifies execution',async()=>{
  const sent=[],x=await probe(demoContractWS(sent));
  assert.deepEqual(x,{verified:true,usd:true,flat:true,markets:{gold:true,nasdaq:true},
    contractMetadata:{gold:'compatible-metadata',nasdaq:'compatible-metadata',marketRangeVerified:false,
      protectedFillVerified:false,economicsVerified:false},tooSmall:{gold:null,nasdaq:null}});
  assert.equal(sent.filter(p=>p===2116).length,1);
  assert.ok(sent.every(p=>[2100,2149,2102,2121,2112,2114,2124,2116].includes(p)));
});
test('an account too small for V3 is named with the balance it needs; an unknown or other currency is not guessed',async()=>{
  assert.equal(_t.v3BalanceNeeded('gold',contractFixture),18000);
  assert.equal(_t.v3BalanceNeeded('nasdaq',{...contractFixture,minVolume:10,stepVolume:10}),4000);
  assert.equal(_t.v3BalanceNeeded('gold',{}),null);
  const at=async(trader,assets)=>(await probe(demoContractWS([],{trader,assets}))).tooSmall;
  assert.deepEqual(await at({balance:500000}),{gold:18000,nasdaq:37000});
  assert.deepEqual(await at({balance:'2000000'}),{gold:null,nasdaq:37000});
  assert.deepEqual(await at({balance:5000000}),{gold:null,nasdaq:null});
  assert.deepEqual(await at({balance:100},[{assetId:1,name:'EUR'}]),{gold:null,nasdaq:null});
});
test('demo metadata needs explicit points, a usable volume grid, and correct broker account/type',async()=>{
  for(const [first,status] of [
    [{distanceSetIn:2},'unsupported-protection'],
    [{guaranteedStopLoss:true},'unsupported-protection'],
    [{tpDistance:undefined},'metadata-incomplete'],
    [{stepVolume:0},'metadata-incomplete'],
    [{minVolume:10,maxVolume:30,stepVolume:100},'metadata-incomplete'],
    [{enableShortSelling:undefined},'metadata-incomplete'],
    [{tradingMode:2},'not-tradable']
  ]){
    const details={ctidTraderAccountId:'77',symbol:[{symbolId:7,...contractFixture,...first}]};
    const x=await probe(demoContractWS([],{details}));
    assert.equal(x.contractMetadata.gold,status);
    assert.equal(x.contractMetadata.nasdaq,'metadata-unavailable');
    assert.equal(x.contractMetadata.marketRangeVerified,false);
  }
  for(const details of [
    {ctidTraderAccountId:78,symbol:[{symbolId:7,...contractFixture}]},
    {ctidTraderAccountId:77,symbol:[{symbolId:7},{symbolId:'7'}]},
    {ctidTraderAccountId:77,symbol:[{symbolId:6}]}
  ]) await assert.rejects(probe(demoContractWS([],{details})),/snapshot mismatch/);
  await assert.rejects(probe(demoContractWS([],{transport:{2121:2117}})),/unexpected cTrader response/);
  const mismatched=await probe(demoContractWS([],{transport:{2116:2115}}));
  assert.equal(mismatched.contractMetadata.gold,'metadata-unavailable');
  const limited=await probe(demoContractWS([],{trader:{isLimitedRisk:true}}));
  assert.equal(limited.contractMetadata.gold,'incompatible-account');
  const denied=await probe(demoContractWS([],{trader:{accessRights:'CLOSE_ONLY'}}));
  assert.equal(denied.contractMetadata.nasdaq,'incompatible-account');
});

test('all accounts at once: owner only, live figures by page key, the result at the stop, read messages only', async () => {
  const ct = fakeCtrader({ live: true }), store = memStore(); let who = 'owner';
  await store.set('owner', { accessToken: 'AT-1', exp: Date.now() + 60e3 });
  const go = async (origin = 'https://x.test') => { const r = res(); let disconnect, text = ''; r.writeHead = (c) => { r.code = c; return r; }; r.write = (x) => { text += x; if (x.startsWith('data: {') && JSON.parse(x.slice(6)).accounts[0]?.positions[0]?.atStop != null) disconnect(); }; r.end = () => {};
    await handle({ method: 'POST', headers: { host: 'x.test', origin }, body: { action: 'obsidian-v3-all' }, on: (name, fn) => { if (name === 'close') disconnect = fn; } }, r, { env: ENV, WS: ct.WS, deps: { store, who: async () => who && { u: who }, liveLife: 5000, liveEmit: 5, livePnl: 20 } }); return { code: r.code, body: r.body, text }; };
  who = 'maria'; assert.equal((await go()).code, 403); who = null; assert.equal((await go()).code, 401); who = 'owner'; assert.equal((await go('https://no.test')).code, 403); assert.equal(ct.sent.length, 0);
  const got = await go(), last = JSON.parse(got.text.split('\n').filter((l) => l.startsWith('data: {')).at(-1).slice(6)), a = last.accounts[0], p = a.positions[0];
  assert.equal(got.code, 200); assert.equal(a.key.length, 43); assert.deepEqual([a.kind, a.tail, a.currency, a.balance, a.today.n], ['live', '1001', 'USD', 1234.56, 0]);
  assert.deepEqual([p.symbol, p.side, p.entry, p.sl, p.price], ['EURUSD', 'buy', 1.1, 1.09, 1.1025]);
  assert.equal(p.atStop, -100.42, 'the broker\'s net now, moved from today\'s price to the stop');
  assert.equal(p.id, undefined); assert.match(p.ref, /^[\w-]{16}$/, 'the position goes out under a page reference, not the broker\'s number');
  assert.doesNotMatch(got.text, /AT-1|csecret|"77"/); assert.ok(ct.sent.every((m) => _t.READ_ONLY.has(m.payloadType)));
});

test('today\'s closed result: only closing deals, unknown when the answer is missing or cut short', () => {
  const L = require('../api/_ct-live.js'), deal = (g, c) => ({ closePositionDetail: { grossProfit: g, commission: c, swap: 0, moneyDigits: 2 } });
  assert.deepEqual(L.closedToday({ deal: [deal(5000, -70), {}, deal(-2000, -70)] }, 2), { net: 28.6, n: 2 }); assert.deepEqual(L.closedToday({ deal: [] }, 2), { net: 0, n: 0 });
  assert.equal(L.closedToday(null, 2), null); assert.equal(L.closedToday({ hasMore: true, deal: [] }, 2), null);
});

test('fallback and live totals require a valuation for every position', async () => {
  const account = {id:'77',live:false};
  const {WS} = fakeCtrader({missingPnl:true});
  const result = await _t.readBalance(ENV,WS,'AT-1',account);
  assert.deepEqual([result.open,result.floating,result.equity],[1,null,null]);
  const L = require('../api/_ct-live');
  assert.equal(L.floatingOf([{netRef:10},{netRef:null}],new Map()),null);
  assert.equal(L.floatingOf([{netRef:0},{netRef:0}],new Map()),0);
  assert.equal(L.calibrate({netRef:42},null,null).netRef,null);
});

test('stream clears missing P&L, recovers, and drops prior UTC day before refreshing', async () => {
  const ct = fakeCtrader(), ac = new AbortController(), seen = [];
  let phase = 'ok', time = Date.UTC(2026,11,28,23,59);
  class Broker extends ct.WS {
    send(raw) {
      const m = JSON.parse(raw);
      if (phase === 'missing' && m.payloadType === _t.PT.UNREALIZED_PNL_REQ) {
        setTimeout(() => this.onmessage({data:JSON.stringify({clientMsgId:m.clientMsgId,
          payloadType:_t.PT.UNREALIZED_PNL_RES,payload:{positionUnrealizedPnL:[]}})}),0);
        return;
      }
      super.send(raw);
    }
  }
  const run = _t.liveStream({env:ENV, WS:Broker, accessToken:'AT-1', accounts:[{id:'77',live:false}],
    signal:ac.signal,detail:true,now:()=>time,life:5000,emitMs:5,pnlMs:30,write:o=>seen.push(o.accounts[0])});
  async function until(f) {
    for(let i=0;i<300 && !f(seen.at(-1));i++) await new Promise(resolve=>setTimeout(resolve,5));
    assert.ok(f(seen.at(-1)));
  }
  try {
    await until(a=>a?.floating===24.58 && a.today);
    phase = 'missing';
    await until(a=>a.floating===null && a.equity===null && a.positions[0].pnl===null);
    phase = 'ok';
    await until(a=>a.floating===24.58);
    time += 120000;
    await until(a=>a.today===null);
    await until(a=>a.today!==null);
  } finally { ac.abort(); await run; }
});

test('a disconnect while opening or waiting for the first broker reply releases the stream', async () => {
  for (const opens of [false,true]) {
    const ac = new AbortController();
    let closed = 0, requests = 0, writes = 0;
    class Stalled {
      constructor() { if (opens) queueMicrotask(() => this.onopen()); }
      send() { requests++; }
      close() { closed++; }
    }
    const run = _t.liveStream({env:ENV, WS:Stalled, accessToken:'stub', accounts:[{id:'77',live:false}],
      signal:ac.signal, life:5000, write:()=>writes++});
    await new Promise(resolve=>setImmediate(resolve));
    ac.abort();
    await run;
    assert.deepEqual([requests,closed,writes],[Number(opens),1,0]);
  }
});
