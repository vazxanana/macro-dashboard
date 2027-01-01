// Each user's own cTrader account in their profile (owner, 7 Nov 2026: "in the profile should be able to see the cTrader
// account: live P&L, open trades, history, linked to each account; they will have their own").
// Profile statistics use a view-only grant. The owner Live console has a separate, encrypted trading grant.
// Only the separately reviewed demo test is allowed to send order messages in this module.
//
//   POST /api/ctrader-link { action: 'session', user, pw }   -> { session }      proves the password once; session lasts 30 days
//   POST /api/ctrader-link { action: 'start', session }      -> { url } + cookie  where to send the browser to grant access
//   GET  /api/ctrader-link?code=…                            <- cTrader's redirect: swaps the code for tokens, stores them, back to the page
//   POST /api/ctrader-link { action: 'summary', session, account?, days? } -> accounts, balance, equity, open trades, history
//   POST /api/ctrader-link { action: 'unlink', session }     -> removes the stored tokens
//
// Env (Vercel, server only, never sent to the browser): CTRADER_CLIENT_ID, CTRADER_CLIENT_SECRET, CTRADER_LINK_KEY (any long
// random string: signs sessions and encrypts the stored tokens), BLOB_READ_WRITE_TOKEN; optional CTRADER_REDIRECT_URI (default
// https://<host>/api/ctrader-link; it must be listed under the cTrader app's redirect URIs).
// Tokens are stored encrypted (AES-256-GCM) in the private Blob store at ctlink/<user>/…json. Secrets are never logged.
// Security review (7 Nov): a session (and the link cookie) carries a fingerprint of the user's password hash and is checked
// against the current user list on every request, so removing a user, changing a password or re-using a user key ends it at
// once; the user list fails closed (a Blob error never lets a disabled built-in user back in); the key "owner" is reserved;
// every token in play is scrubbed from errors.
const crypto = require('node:crypto');

const ACC = require('./_accounts');
const G = require('./_guard');
const SES = require('./_session');
const HOSTS = { demo: 'wss://demo.ctraderapi.com:5036', live: 'wss://live.ctraderapi.com:5036' };
const PT = { APP_AUTH_REQ: 2100, APP_AUTH_RES: 2101, ACCOUNT_AUTH_REQ: 2102, ACCOUNT_AUTH_RES: 2103, ASSET_LIST_REQ: 2112, ASSET_LIST_RES: 2113,
  SYMBOLS_LIST_REQ: 2114, SYMBOLS_LIST_RES: 2115, SYMBOL_BY_ID_REQ: 2116, SYMBOL_BY_ID_RES: 2117, SYMBOLS_FOR_CONVERSION_REQ: 2118,
  SYMBOLS_FOR_CONVERSION_RES: 2119, TRADER_REQ: 2121, TRADER_RES: 2122, RECONCILE_REQ: 2124, RECONCILE_RES: 2125, DEAL_LIST_REQ: 2133,
  DEAL_LIST_RES: 2134, ORDER_ERROR_EVENT: 2132, EXPECTED_MARGIN_REQ: 2139, EXPECTED_MARGIN_RES: 2140, OA_ERROR_RES: 2142, GET_TICKDATA_REQ: 2145,
  GET_TICKDATA_RES: 2146, ACCOUNTS_BY_TOKEN_REQ: 2149, ACCOUNTS_BY_TOKEN_RES: 2150, GET_DYNAMIC_LEVERAGE_REQ: 2177, GET_DYNAMIC_LEVERAGE_RES: 2178,
  UNREALIZED_PNL_REQ: 2187, UNREALIZED_PNL_RES: 2188, ERROR_RES: 50, HEARTBEAT: 51,
  SUBSCRIBE_SPOTS_REQ: 2127, SUBSCRIBE_SPOTS_RES: 2128, UNSUBSCRIBE_SPOTS_REQ: 2129, UNSUBSCRIBE_SPOTS_RES: 2130, SPOT_EVENT: 2131,
  EXECUTION_EVENT: 2126, TRADER_UPDATE_EVENT: 2123, TOKEN_INVALIDATED_EVENT: 2147, CLIENT_DISCONNECT_EVENT: 2148, ACCOUNT_DISCONNECT_EVENT: 2164 };
// the only messages this file may send: authentication and reads. No order, amend, cancel or close message is in here.
// The symbol-spec dump (council/ctrader-symbols.mjs, 7 Nov) also reads the conversion chain, past ticks (bid / ask), the margin a
// volume would need and the leverage tiers: questions to the broker, none of them places, changes or closes anything.
// The live P&L (6 Dec 2026) asks for the symbols' prices as they change (a spot subscription, and its end): a read too.
const READ_ONLY = new Set([PT.APP_AUTH_REQ, PT.ACCOUNT_AUTH_REQ, PT.ASSET_LIST_REQ, PT.SYMBOLS_LIST_REQ, PT.SYMBOL_BY_ID_REQ, PT.TRADER_REQ,
  PT.RECONCILE_REQ, PT.DEAL_LIST_REQ, PT.ACCOUNTS_BY_TOKEN_REQ, PT.UNREALIZED_PNL_REQ, PT.HEARTBEAT, PT.SUBSCRIBE_SPOTS_REQ, PT.UNSUBSCRIBE_SPOTS_REQ,
  PT.SYMBOLS_FOR_CONVERSION_REQ, PT.EXPECTED_MARGIN_REQ, PT.GET_TICKDATA_REQ, PT.GET_DYNAMIC_LEVERAGE_REQ]);

const sha = ACC.sha, same = ACC.same;   // for the tests' fake lists
const b64u = (b) => Buffer.from(b).toString('base64url');
const keyOf = (env, use) => crypto.createHash('sha256').update(`${use}|${env.CTRADER_LINK_KEY}`).digest();
function sign(env, obj) { const body = b64u(JSON.stringify(obj)); return `${body}.${b64u(crypto.createHmac('sha256', keyOf(env, 'sign')).update(body).digest())}`; }
function verify(env, tok, now = Date.now()) {
  const [body, mac] = String(tok || '').split('.'); if (!body || !mac) return null;
  const want = b64u(crypto.createHmac('sha256', keyOf(env, 'sign')).update(body).digest());
  if (want.length !== mac.length || !crypto.timingSafeEqual(Buffer.from(want), Buffer.from(mac))) return null;
  let o; try { o = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); } catch (e) { return null; }
  return o && o.exp > now ? o : null;
}
function seal(env, obj) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', keyOf(env, 'seal'), iv);
  const data = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return { v: 1, iv: b64u(iv), tag: b64u(c.getAuthTag()), data: b64u(data) };
}
function unseal(env, box) {
  const d = crypto.createDecipheriv('aes-256-gcm', keyOf(env, 'seal'), Buffer.from(box.iv, 'base64url'));
  d.setAuthTag(Buffer.from(box.tag, 'base64url'));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(box.data, 'base64url')), d.final()]).toString('utf8'));
}

// --- who is asking: the owner, a built-in member (api/_accounts.js) or one added on the Users page (Blob); fails closed ---
const builtInUsers = ACC.builtInUsers, userList = ACC.userList;
const KEY_RE = /^[a-z0-9-]{1,24}$/;
async function identify(deps, user, pw) {
  if (!pw || String(pw).length > 200) return null;
  const key = String(user || '').toLowerCase(); if (!key || key === 'owner') { const h = await SES.ownerHash(deps); return ACC.checkPw(String(pw), h) ? { u: 'owner', name: 'Owner', h } : null; }
  if (!KEY_RE.test(key)) return null;
  const R = (await userList(deps))[key];
  if (R && ACC.checkPw(String(pw), R.hash)) return { u: key, name: R.name || key, h: R.hash };
  return null;
}
// a short keyed fingerprint of the password hash: ties a session to the password it was made with (the hash itself stays out)
const fpOf = (env, h) => crypto.createHmac('sha256', keyOf(env, 'fp')).update(String(h)).digest('base64url').slice(0, 22);
// the session's user as the user list stands now: null when removed, disabled, or the password changed since
async function current(env, deps, ses) {
  if (!ses || typeof ses.u !== 'string' || typeof ses.f !== 'string') return null;
  const ok = (h) => { const want = fpOf(env, h); return want.length === ses.f.length && crypto.timingSafeEqual(Buffer.from(want), Buffer.from(ses.f)); };
  if (ses.u === 'owner') return ok(await SES.ownerHash(deps)) ? ses.u : null;
  if (!KEY_RE.test(ses.u)) return null;
  const R = (await userList(deps))[ses.u];
  return R && ACC.isHash(R.hash) && ok(R.hash) ? ses.u : null;
}

// --- token storage (private Blob, one record per user) ---
function store(env) {
  const { put, list, del } = require('@vercel/blob'), token = env.BLOB_READ_WRITE_TOKEN;
  const files = async (u) => { const { blobs } = await list({ prefix: `ctlink/${u}/`, token }); return blobs.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt)); };
  return {
    async get(u) { const b = (await files(u))[0]; if (!b) return null; const r = await fetch(b.url, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(`store ${r.status}`); return unseal(env, await r.json()); },
    async set(u, rec) { const old = await files(u); await put(`ctlink/${u}/${Date.now()}.json`, JSON.stringify(seal(env, rec)), { access: 'private', addRandomSuffix: true, contentType: 'application/json', token }); if (old.length) await del(old.map((x) => x.url), { token }).catch(() => {}); },
    async del(u) { const old = await files(u); if (old.length) await del(old.map((x) => x.url), { token }); },
  };
}
const blobUsers = (env, host, io) => ACC.blobUsers(env, io);   // the stored user list (api/_accounts.js); host is no longer used

// --- cTrader OAuth (HTTP) ---
async function tokenCall(env, params, fetchFn = fetch) {
  const q = new URLSearchParams({ ...params, client_id: env.CTRADER_CLIENT_ID, client_secret: env.CTRADER_CLIENT_SECRET });
  const r = await fetchFn(`https://openapi.ctrader.com/apps/token?${q}`, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(10000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.accessToken) throw new Error(`cTrader token ${r.status}${j.errorCode ? ` ${j.errorCode}` : ''}`);
  return { accessToken: j.accessToken, refreshToken: j.refreshToken, exp: Date.now() + (+j.expiresIn || 2592000) * 1000 };
}
async function freshTokens(env, deps, u) {
  const rec = await deps.store.get(u); if (!rec || !rec.accessToken) return null;
  if (rec.exp && rec.exp - Date.now() < 3 * 86400e3 && rec.refreshToken) {   // refresh a few days early; keep the old pair if it fails
    try { const t = await tokenCall(env, { grant_type: 'refresh_token', refresh_token: rec.refreshToken }, deps.fetch); Object.assign(rec, t); await deps.store.set(u, rec); } catch (e) {}
  }
  return rec;
}

// --- cTrader Open API (JSON over WebSocket), read-only ---
// onEvent (optional) receives the messages that answer nothing: prices, executions, disconnects (the live P&L's stream)
const DEMO_TEST_WRITE = Symbol('demo-test-write');
const NEW_ORDER = 2106, CLOSE_POS = 2111;
function session(WS, url, onEvent, permission) {
  const demoWriter = permission === DEMO_TEST_WRITE && url === HOSTS.demo;
  if (!Object.values(HOSTS).includes(url)) throw new Error('unknown cTrader host');
  const ws = new WS(url), waiting = new Map(); let n = 0, closed = false;
  let cancelOpening;
  const opened = new Promise((ok, fail) => {
    const timer = setTimeout(() => fail(new Error('could not reach cTrader')), demoWriter ? 5000 : 10000);
    // Closing before any permitted read has no promise consumer. Wake waiters
    // normally and let send() check the closed flag before using the socket.
    cancelOpening = () => { clearTimeout(timer); ok(); };
    ws.onopen = () => { clearTimeout(timer); ok(); };
    ws.onerror = () => { clearTimeout(timer); fail(new Error('could not reach cTrader')); };
  });
  if (onEvent) ws.onclose = () => { if (!closed) onEvent({ payloadType: 'closed', payload: {} }); };
  ws.onmessage = (ev) => {
    let m; try { m = JSON.parse(typeof ev.data === 'string' ? ev.data : String(ev.data)); } catch (e) { return; }
    const w = m.clientMsgId && waiting.get(m.clientMsgId);
    if (!w) { if (onEvent && m && m.payloadType) try { onEvent(m); } catch (e) {} return; }
    const p = m.payload || {};
    if (w.order && m.payloadType === PT.EXECUTION_EVENT &&
        [2, 'ORDER_ACCEPTED'].includes(p.executionType)) return;
    waiting.delete(m.clientMsgId); clearTimeout(w.t);
    if ([PT.OA_ERROR_RES, PT.ERROR_RES, PT.ORDER_ERROR_EVENT].includes(m.payloadType)) w.fail(new Error(`${p.errorCode || 'ERROR'}${p.description ? `: ${String(p.description).slice(0, 120)}` : ''}`));
    else if (w.order && (m.payloadType !== PT.EXECUTION_EVENT || ![3, 'ORDER_FILLED'].includes(p.executionType)))
      w.fail(new Error('cTrader did not confirm a full fill'));
    else if (w.expected != null && m.payloadType !== w.expected) w.fail(new Error('unexpected cTrader response'));
    else w.ok(p);
  };
  async function send(payloadType, payload, expected) {
    const order = demoWriter && (payloadType === NEW_ORDER || payloadType === CLOSE_POS);
    if (!READ_ONLY.has(payloadType) && !order) throw new Error(`blocked: message ${payloadType} is not a read`);
    if (closed) throw new Error('session closed');
    await opened;
    if (closed) throw new Error('session closed');
    const clientMsgId = `r${++n}`;
    return new Promise((ok, fail) => {
      const w = { ok, fail, order, expected, t: setTimeout(() => { waiting.delete(clientMsgId); fail(new Error('cTrader did not answer in time')); }, 10000) };
      waiting.set(clientMsgId, w); ws.send(JSON.stringify({ clientMsgId, payloadType, payload }));
    });
  }
  // cTrader answers no heartbeat: it is sent without waiting for one
  const ping = () => { if (!closed) opened.then(() => { if (closed) return; try { ws.send(JSON.stringify({ payloadType: PT.HEARTBEAT, payload: {} })); } catch (e) {} }, () => {}); };
  return { send, ping, close: () => {
    if (closed) return;
    closed = true;
    cancelOpening();
    for (const w of waiting.values()) { clearTimeout(w.t); w.fail(new Error('session closed')); }
    waiting.clear();
    try { ws.close(); } catch (e) {}
  } };
}
const money = (v, d) => (v == null ? null : +(+v / 10 ** d).toFixed(d));
const sideOf = (s) => (s === 2 || s === 'SELL' ? 'sell' : 'buy');

// what the token may do, as cTrader itself says in the account list (2 Dec 2026): 'trade', 'view', or null when it does not say
const scopeOf = (v) => (v === 1 || v === '1' || v === 'SCOPE_TRADE' ? 'trade' : v === 0 || v === '0' || v === 'SCOPE_VIEW' ? 'view' : null);
async function tradeCheck(WS, accessToken, env) {
  const s = session(WS, HOSTS.demo);
  try {
    await s.send(PT.APP_AUTH_REQ, { clientId: String(env.CTRADER_CLIENT_ID).trim(), clientSecret: String(env.CTRADER_CLIENT_SECRET).trim() });
    const list = await s.send(PT.ACCOUNTS_BY_TOKEN_REQ, { accessToken });
    const all = list.ctidTraderAccount || [];
    return { scope: scopeOf(list.permissionScope), logins: all.filter((a) => a.isLive === true).map((a) => String(a.traderLogin)), accounts: all.map((a) => ({ login: String(a.traderLogin), live: a.isLive === true })) };
  } finally { s.close(); }
}
// isLive is optional in the protocol. An omitted flag is never assumed to mean demo:
// require the DEMO proxy to authorize and return this exact account instead.
async function confirmDemoOnProxy(demoSession, accessToken, id) {
  const ctidTraderAccountId = Number(id);
  if (!Number.isSafeInteger(ctidTraderAccountId) || ctidTraderAccountId <= 0) return false;
  try {
    const ack = await demoSession.send(PT.ACCOUNT_AUTH_REQ, { ctidTraderAccountId, accessToken });
    return Number(ack.ctidTraderAccountId) === ctidTraderAccountId;
  } catch { return false; }
}
async function readAccounts(WS, accessToken, env, { resolveUnknown = false } = {}) {   // cTrader answers the account list only after the app has authenticated
  const s = session(WS, HOSTS.demo);
  try {
    await s.send(PT.APP_AUTH_REQ, { clientId: String(env.CTRADER_CLIENT_ID).trim(), clientSecret: String(env.CTRADER_CLIENT_SECRET).trim() });
    const list = await s.send(PT.ACCOUNTS_BY_TOKEN_REQ, { accessToken });
    const rows = list.ctidTraderAccount || [];
    return await Promise.all(rows.map(async (a, i) => ({ id: String(a.ctidTraderAccountId), login: a.traderLogin != null ? String(a.traderLogin) : null,
      live: a.isLive === true, demoEligible: a.isLive === false || (resolveUnknown && i < 8 && a.isLive == null && await confirmDemoOnProxy(s, accessToken, a.ctidTraderAccountId)),
      broker: a.brokerTitleShort || a.brokerName || null })));
  } finally { s.close(); }
}

// everything the profile shows for one account
const DEAL_SPLITS = 16;   // what is read reaches the page whole: a total and the list under it never disagree
async function readAccount(env, WS, accessToken, acc, { days = 30, now = Date.now(), reportCoverage = false } = {}) {
  const s = session(WS, acc.live ? HOSTS.live : HOSTS.demo), ctid = Number(acc.id);
  try {
    await s.send(PT.APP_AUTH_REQ, { clientId: env.CTRADER_CLIENT_ID, clientSecret: env.CTRADER_CLIENT_SECRET });
    await s.send(PT.ACCOUNT_AUTH_REQ, { ctidTraderAccountId: ctid, accessToken });
    const trader = (await s.send(PT.TRADER_REQ, { ctidTraderAccountId: ctid })).trader || {};
    const md = Number.isFinite(+trader.moneyDigits) ? +trader.moneyDigits : 2;
    const [rc, names, assets] = await Promise.all([
      s.send(PT.RECONCILE_REQ, { ctidTraderAccountId: ctid }),
      s.send(PT.SYMBOLS_LIST_REQ, { ctidTraderAccountId: ctid }),
      s.send(PT.ASSET_LIST_REQ, { ctidTraderAccountId: ctid }).catch(() => ({})),
    ]);
    const nameOf = new Map((names.symbol || []).map((x) => [String(x.symbolId), x.symbolName]));
    const ccy = ((assets.asset || []).find((a) => String(a.assetId) === String(trader.depositAssetId)) || {}).name || null;
    // closed trades: the deal list allows one week per request
    const deals = [], from = now - Math.min(Math.max(+days || 30, 1), 90) * 86400e3;
    const seen = new Set(); let historyComplete = true, to = now;
    // a week with more than 500 deals is read again in halves (23 Dec 2026), at most DEAL_SPLITS more requests, spaced for cTrader's
    // limit of five history requests a second; what is still cut after that is said (historyComplete)
    let splits = 0;
    const read = async (a, b) => {
      const r = await s.send(PT.DEAL_LIST_REQ, { ctidTraderAccountId: ctid, fromTimestamp: a, toTimestamp: b, maxRows: 500 });
      const page = r.deal || [];
      if (!reportCoverage || (r.hasMore !== true && page.length < 500)) return page;
      if (splits + 2 > DEAL_SPLITS || b - a < 60e3) { historyComplete = false; return page; }
      splits += 2; const mid = Math.floor((a + b) / 2), out = [];
      for (const [x, y] of [[mid + 1, b], [a, mid]]) { await new Promise((ok) => setTimeout(ok, 210)); out.push(...await read(x, y)); }
      return out;
    };
    for (; to > from && deals.length < 3000; to -= 7 * 86400e3) {
      const page = await read(Math.max(from, to - 7 * 86400e3), to);
      if (!reportCoverage) { deals.push(...page); continue; }
      for (const d of page) {
        const t = +(d.executionTimestamp || d.createTimestamp), id = String(d.dealId || '');
        if (!id || !Number.isSafeInteger(t)) { historyComplete = false; continue; }
        if (t < from || t > now || seen.has(id)) continue;
        seen.add(id); deals.push(d);
      }
    }
    if (to > from) historyComplete = false;
    let pnl = {}; try { const u = await s.send(PT.UNREALIZED_PNL_REQ, { ctidTraderAccountId: ctid }); const d = Number.isFinite(+u.moneyDigits) ? +u.moneyDigits : md;
      for (const x of u.positionUnrealizedPnL || []) pnl[String(x.positionId)] = { gross: money(x.grossUnrealizedPnL, d), net: money(x.netUnrealizedPnL, d) }; } catch (e) { pnl = null; }
    const ids = [...new Set([...(rc.position || []).map((p) => p.tradeData && p.tradeData.symbolId), ...deals.map((d) => d.symbolId)].filter((x) => x != null).map(Number))];
    const lotOf = new Map(); if (ids.length) { const r = await s.send(PT.SYMBOL_BY_ID_REQ, { ctidTraderAccountId: ctid, symbolId: ids }).catch(() => ({})); for (const x of r.symbol || []) lotOf.set(String(x.symbolId), { lot: +x.lotSize || null, digits: +x.digits }); }
    const lots = (vol, sid) => { const l = lotOf.get(String(sid)); return l && l.lot ? +(+vol / l.lot).toFixed(2) : null; };
    const open = (rc.position || []).map((p) => { const t = p.tradeData || {}, id = String(p.positionId), u = pnl && pnl[id];
      return { id, symbol: nameOf.get(String(t.symbolId)) || String(t.symbolId), side: sideOf(t.tradeSide), lots: lots(t.volume, t.symbolId), units: t.volume != null ? +t.volume / 100 : null,
        entry: p.price != null ? +p.price : null, sl: p.stopLoss ?? null, tp: p.takeProfit ?? null, openedAt: t.openTimestamp ? new Date(+t.openTimestamp).toISOString() : null,
        swap: money(p.swap, Number.isFinite(+p.moneyDigits) ? +p.moneyDigits : md), commission: money(p.commission, Number.isFinite(+p.moneyDigits) ? +p.moneyDigits : md),
        pnl: u ? u.net : null, pnlGross: u ? u.gross : null, label: t.label || null }; });
    const orders = (rc.order || []).map((o) => { const t = o.tradeData || {}; return { id: String(o.orderId), symbol: nameOf.get(String(t.symbolId)) || String(t.symbolId), side: sideOf(t.tradeSide),
      type: o.orderType, lots: lots(t.volume, t.symbolId), price: o.limitPrice ?? o.stopPrice ?? null, sl: o.stopLoss ?? null, tp: o.takeProfit ?? null, label: t.label || null }; });
    const openedOf = new Map(); for (const d of deals) if (!d.closePositionDetail) { const k = String(d.positionId), t = +(d.executionTimestamp || d.createTimestamp); if (t > 0 && !(openedOf.get(k) <= t)) openedOf.set(k, t); }
    const history = deals.filter((d) => d.closePositionDetail).map((d) => { const c = d.closePositionDetail, cd = Number.isFinite(+c.moneyDigits) ? +c.moneyDigits : md;
      const gross = money(c.grossProfit, cd), swap = money(c.swap, cd) || 0, comm = money(c.commission, cd) || 0;
      return { id: String(d.dealId), positionId: String(d.positionId), symbol: nameOf.get(String(d.symbolId)) || String(d.symbolId), side: sideOf(d.tradeSide) === 'buy' ? 'sell' : 'buy',   // a closing deal is the opposite side
        lots: lots(c.closedVolume != null ? c.closedVolume : d.filledVolume, d.symbolId), entry: c.entryPrice != null ? +c.entryPrice : null, exit: d.executionPrice != null ? +d.executionPrice : null,
        openedAt: openedOf.has(String(d.positionId)) ? new Date(openedOf.get(String(d.positionId))).toISOString() : null,
        closedAt: new Date(+(d.executionTimestamp || d.createTimestamp)).toISOString(), gross, swap, commission: comm, net: gross == null ? null : +(gross + swap + comm).toFixed(cd) }; })
      .sort((a, b) => (a.closedAt < b.closedAt ? 1 : -1));
    const balance = money(trader.balance, md), floating = (!open.length && reportCoverage) ? 0 : pnl && (!reportCoverage || open.every(p => Number.isFinite(p.pnl))) ? +open.reduce((a, p) => a + (p.pnl || 0), 0).toFixed(md) : null;
    return { account: { ...acc, currency: ccy, leverage: trader.leverageInCents ? trader.leverageInCents / 100 : null }, balance, floating, equity: floating == null || balance == null ? null : +(balance + floating).toFixed(md),
      open, orders, history, days: Math.round((now - from) / 86400e3), at: new Date(now).toISOString(), ...(reportCoverage ? { historyComplete } : {}) };
  } finally { s.close(); }
}

// Home's account chips (6 Dec 2026, owner: "top corner will show the balance of 1 or 2 plus trading accounts they share and
// floating"): balance, floating P&L, equity and the number of open trades of ONE account, without the deal history (the reads
// that made `summary` slow). The same read-only messages as readAccount.
// Match IDs as well as counts. A fill between the book and P&L reads can
// change the set of open positions without changing its size.
function positionReadings(reading, digits, ids) {
  if (!reading) return null;
  const rows = reading.positionUnrealizedPnL || [];
  const expected = new Set(ids.map(String));
  if (rows.length !== ids.length || expected.size !== ids.length) return null;
  const scale = reading.moneyDigits == null ? digits : +reading.moneyDigits;
  if (!Number.isInteger(scale) || scale < 0 || scale > 100) return null;
  const result = new Map();
  for (const row of rows) {
    const id = String(row.positionId), net = money(row.netUnrealizedPnL, scale);
    if (row.positionId == null || !expected.delete(id) || !Number.isFinite(net)) return null;
    result.set(id, { gross: money(row.grossUnrealizedPnL, scale), net });
  }
  return result;
}

async function readBalance(env, WS, accessToken, acc) {
  const s = session(WS, acc.live ? HOSTS.live : HOSTS.demo), ctid = Number(acc.id);
  try {
    await s.send(PT.APP_AUTH_REQ, { clientId: env.CTRADER_CLIENT_ID, clientSecret: env.CTRADER_CLIENT_SECRET });
    await s.send(PT.ACCOUNT_AUTH_REQ, { ctidTraderAccountId: ctid, accessToken });
    const trader = (await s.send(PT.TRADER_REQ, { ctidTraderAccountId: ctid })).trader || {};
    const md = Number.isFinite(+trader.moneyDigits) ? +trader.moneyDigits : 2;
    const [rc, assets] = await Promise.all([s.send(PT.RECONCILE_REQ, { ctidTraderAccountId: ctid }), s.send(PT.ASSET_LIST_REQ, { ctidTraderAccountId: ctid }).catch(() => ({}))]);
    const positions = rc.position || [];
    let floating = positions.length ? null : 0;
    if (positions.length) {
      const reading = await s.send(PT.UNREALIZED_PNL_REQ, { ctidTraderAccountId: ctid }).catch(() => null);
      const values = positionReadings(reading, md, positions.map(p => p.positionId));
      if (values) floating = +Array.from(values.values()).reduce((sum, p) => sum + p.net, 0).toFixed(md);
    }
    const ccy = ((assets.asset || []).find((a) => String(a.assetId) === String(trader.depositAssetId)) || {}).name || null, balance = money(trader.balance, md);
    return { ...acc, currency: ccy, balance, floating, equity: floating == null || balance == null ? null : +(balance + floating).toFixed(md), open: (rc.position || []).length };
  } finally { s.close(); }
}
const ALL_MAX = 12;   // accounts in the Live page's one view: two connections carry them all
const BALANCE_MAX = 6;   // accounts read for the chips, at most (each is one connection)

// The live floating P&L (6 Dec 2026, owner: "the pnl i dont want static i want actual pnl moving smoothly"): the same figures as
// `balances`, streamed while Home or the Journal is open. ONE connection a host (demo, live) carries every account of that kind
// (the Worker opens at most six connections at once). Each account: its balance and open positions (TRADER, RECONCILE), the prices
// of the positions' symbols as they change (a spot subscription), and every 10 s the broker's own unrealized P&L, which resets the
// figure; between two readings each position moves with its price (api/_ct-live.js). An execution or a balance change re-reads
// the account. Read messages only (READ_ONLY): nothing here places, changes or closes a trade.
const L = require('./_ct-live');
const S = require('./_session.js');
// 9 Dec 2026 (security pass): a stream holds up to six broker connections for 270 s, and nothing limited how many one member could open.
// At most LIVE_MAX at once a member (per server instance; a few tabs are normal, a script opening hundreds is not).
const LIVE_OPEN = new Map(), LIVE_MAX = 3;
const reviewedPositions = new Set();
// every linked account of the owner, or of an account with full access, once, for the timer (api/_bot-guard.js): the reading of the Live page's "All accounts",
// closed as soon as each open trade has its figures. Read messages only. null = no usable connection
async function readGuard({ env = process.env, u = 'owner', WS = globalThis.WebSocket, life = 12e3, deps = {} } = {}) {
  const rec = await ownerLiveLink(deps.store || store(env), env, u).catch(() => null); if (!rec?.accessToken || (rec.exp && rec.exp <= Date.now())) return null;
  const pick = selectableAccounts(await (deps.readAccounts || readAccounts)(WS, rec.accessToken, env, { resolveUnknown: true })).slice(0, ALL_MAX), of = new Map(pick.map((a) => [String(a.id), a])), ac = new AbortController(); let got = null;
  await (deps.liveStream || liveStream)({ env, WS, accessToken: rec.accessToken, accounts: pick.map((a) => ({ ...a, id: String(a.id), live: linkedKind(a) === 'live' })), signal: ac.signal, detail: true, life, emitMs: 500, pnlMs: 3000,
    write: (o) => { got = o.accounts; if (got.every((a) => a.error || (a.positions || []).every((p) => p.pnl != null && (p.sl == null || p.atStop != null)))) ac.abort(); } });
  return got && got.map((a) => { const x = of.get(String(a.id)); return { ...a, id: String(a.id), key: linkedKey(env, x, u), kind: linkedKind(x) }; });
}
// the closed trades of the owner's linked demo accounts, for the Sunday message (api/_bot-week.js), one account after another; one that fails is given as { error }
async function readBotHistory({ env = process.env, WS = globalThis.WebSocket, days = 90 } = {}) {
  const rec = await ownerLiveLink(store(env), env); if (!rec?.accessToken || (rec.exp && rec.exp <= Date.now())) return null; const out = [];
  for (const a of selectableAccounts(await readAccounts(WS, rec.accessToken, env, { resolveUnknown: true })).filter((x) => linkedKind(x) === 'demo').slice(0, ALL_MAX)) {
    const r = await readAccount(env, WS, rec.accessToken, { ...a, id: String(a.id), live: false }, { days, reportCoverage: true }).catch(() => null); out.push(r && r.historyComplete !== false ? { currency: r.account.currency, history: r.history } : { error: true }); }
  return out.some((x) => !x.error) ? out : null;
}
function liveSlot(u) {
  const n = LIVE_OPEN.get(u) || 0; if (n >= LIVE_MAX) return null; LIVE_OPEN.set(u, n + 1); let done = false;
  return () => { if (done) return; done = true; const m = (LIVE_OPEN.get(u) || 1) - 1; if (m > 0) LIVE_OPEN.set(u, m); else LIVE_OPEN.delete(u); };
}
const LIVE_LIFE = 270e3, LIVE_EMIT = 250, LIVE_PNL = 10e3, LIVE_PING = 10e3, LIVE_RELOAD = 60e3;
async function liveStream({ env, WS, accessToken, accounts, write, signal, life = LIVE_LIFE, emitMs = LIVE_EMIT, pnlMs = LIVE_PNL, detail = false, now = Date.now }) {
  const timers = [], sessions = [], states = new Map();
  let done, last = '', dirty = true, stopped = false;
  const finished = new Promise((ok) => { done = ok; });
  const stop = () => { stopped = true; done(); };
  if (signal) { if (signal.aborted) return; signal.addEventListener('abort', stop); }
  timers.push(setTimeout(stop, life));
  const snap = () => [...states.values()].map((st) => {
    const floating = st.error ? null : L.floatingOf(st.positions, st.spots, st.md);
    return { ...st.acc, currency: st.ccy, balance: st.balance, floating, equity: floating == null || st.balance == null ? null : +(st.balance + floating).toFixed(st.md), open: st.positions.length, ...(st.error ? { error: st.error } : {}), ...(detail ? L.detailOf(st.day === Math.floor(now()/864e5)*864e5 ? st : { ...st, today:null }) : {}) };
  });
  const emit = (force) => {
    if (detail) {
      const day = Math.floor(now()/864e5)*864e5;
      for (const st of states.values()) if (st.day != null && st.day !== day && !st.refreshing && !st.error) {
        st.day = null; st.today = null; dirty = true; reload(st);
      }
    }
    if (!dirty && !force) return; dirty = false;
    const list = snap(), text = JSON.stringify(list);
    if (text === last && !force) return; last = text;
    write({ accounts: list, at: new Date().toISOString() });
  };
  async function pnl(st) {
    if (!st.positions.length) return;
    const reading = await st.s.send(PT.UNREALIZED_PNL_REQ, { ctidTraderAccountId: st.ctid }).catch(() => null);
    const values = positionReadings(reading, st.md, st.positions.map(p => p.id));
    st.positions = st.positions.map(p => L.calibrate(p, values?.get(p.id), st.spots.get(p.symbolId)));
    dirty = true;
  }
  async function refreshPnl(st) {
    if (st.refreshing || st.valuing || st.error || !st.positions.length) return;
    st.valuing = true;
    const generation = st.generation, next = { ...st };
    try {
      await pnl(next);
      if (st.generation === generation) st.positions = next.positions;
    } catch {
      if (st.generation === generation) st.positions = st.positions.map(p => ({ ...p, netRef: null }));
    } finally { st.valuing = false; dirty = true; }
  }
  async function load(account) {
    if (account.refreshing) { account.again = true; return; }
    account.refreshing = true;
    account.generation++;
    // Publish balance, positions and today's closes together. Never pair a
    // newly closed trade with its previous floating P&L.
    const st = { ...account, today: null };
    try {
      await readSnapshot(st);
      for (const field of ['md','balance','ccy','positions','names','today','day']) account[field] = st[field];
      account.error = null;
    } catch {
      account.error = 'could not be read';
      account.balance = null; account.positions = []; account.today = null;
    } finally {
      account.refreshing = false; dirty = true;
      if (account.again && !stopped) { account.again = false; reload(account); }
    }
  }
  async function readSnapshot(st) {
    const trader = (await st.s.send(PT.TRADER_REQ, { ctidTraderAccountId: st.ctid })).trader || {};
    st.md = Number.isFinite(+trader.moneyDigits) ? +trader.moneyDigits : 2; st.balance = money(trader.balance, st.md);
    if (st.ccy === undefined) { const a = await st.s.send(PT.ASSET_LIST_REQ, { ctidTraderAccountId: st.ctid }).catch(() => ({})); st.ccy = ((a.asset || []).find((x) => String(x.assetId) === String(trader.depositAssetId)) || {}).name || null; }
    const rc = await st.s.send(PT.RECONCILE_REQ, { ctidTraderAccountId: st.ctid }), old = new Map(st.positions.map((p) => [p.id, p]));
    st.positions = (rc.position || []).map((p) => { const t = p.tradeData || {}, id = String(p.positionId), units = t.volume != null ? +t.volume / 100 : null;
      const pos = { id, symbolId: String(t.symbolId), dir: sideOf(t.tradeSide) === 'buy' ? 1 : -1, entry: p.price != null ? +p.price : null, units, ...(detail ? { sl: p.stopLoss ?? null, tp: p.takeProfit ?? null, openedAt: t.openTimestamp ? new Date(+t.openTimestamp).toISOString() : null, bot: !!t.label } : {}) };
      const o = old.get(id); return o && o.units === units ? { ...o, ...pos } : pos; });
    const want = [...new Set(st.positions.map((p) => p.symbolId))].filter((x) => !st.subscribed.has(x));
    if (want.length) { await st.s.send(PT.SUBSCRIBE_SPOTS_REQ, { ctidTraderAccountId: st.ctid, symbolId: want.map(Number) }).then(() => want.forEach((x) => st.subscribed.add(x)), () => {}); }   // one that failed is asked again at the next reading
    if (detail) await more(st).catch(() => {});
    await pnl(st);
  }
  // the Live page's "All accounts": the markets' names, and what closed today (UTC). A reading that fails leaves the figure unknown, never zero.
  async function more(st) {
    if (st.positions.length && !st.names) { const r = await st.s.send(PT.SYMBOLS_LIST_REQ, { ctidTraderAccountId: st.ctid }).catch(() => null); if (r) st.names = new Map((r.symbol || []).map((x) => [String(x.symbolId), x.symbolName])); }
    st.positions = st.positions.map((p) => { const symbol = st.names && st.names.get(p.symbolId) || null; return { ...p, symbol, kUnits: L.unitsK(symbol, st.ccy, p.units) }; });
    const t = now(), from = Math.floor(t / 864e5) * 864e5;
    const r = await st.s.send(PT.DEAL_LIST_REQ, { ctidTraderAccountId: st.ctid, fromTimestamp: from, toTimestamp: t, maxRows: 500 }).catch(() => null);
    st.day = from; st.today = L.closedToday(r, st.md);
  }
  const reload = st => {
    if (st.reT || stopped || !st.authorized) return;
    st.reT = setTimeout(() => { st.reT = null; if (!stopped) load(st); }, 300);
  };
  const onEvent = (m) => {
    const p = m.payload || {}, st = states.get(String(p.ctidTraderAccountId));
    if (m.payloadType === PT.SPOT_EVENT && st) {
      const sid = String(p.symbolId), spot = L.mergeSpot(st.spots.get(sid), p); st.spots.set(sid, spot);
      // a position read before its first price: its price at that reading is this one
      st.positions = st.positions.map((x) => (x.symbolId === sid && x.netRef != null && x.closeRef == null ? { ...x, closeRef: L.closeOf(x.dir, spot) } : x));
      dirty = true;
    } else if ((m.payloadType === PT.EXECUTION_EVENT || m.payloadType === PT.TRADER_UPDATE_EVENT) && st) reload(st);
    else if (m.payloadType === 'closed' || m.payloadType === PT.CLIENT_DISCONNECT_EVENT || m.payloadType === PT.TOKEN_INVALIDATED_EVENT || (m.payloadType === PT.ACCOUNT_DISCONNECT_EVENT && st)) stop();
  };
  try {
    const groups = [accounts.filter((a) => !a.live), accounts.filter((a) => a.live)].filter((g) => g.length);
    const ready = Promise.all(groups.map(async (g) => {
      const s = session(WS, g[0].live ? HOSTS.live : HOSTS.demo, onEvent); sessions.push(s);
      await s.send(PT.APP_AUTH_REQ, { clientId: env.CTRADER_CLIENT_ID, clientSecret: env.CTRADER_CLIENT_SECRET });
      for (const acc of g) {
        if (stopped) return;
        const st = { acc, generation: 0, ctid: Number(acc.id), s, md: 2, balance: null, ccy: undefined, positions: [], spots: new Map(), subscribed: new Set(), error: null };
        states.set(acc.id, st);
        try { await s.send(PT.ACCOUNT_AUTH_REQ, { ctidTraderAccountId: st.ctid, accessToken }); st.authorized = true; await load(st); } catch (e) { st.error = 'could not be read'; }
      }
    }));
    // A disconnected tab must release its sockets even during the first read.
    await Promise.race([ready, finished]);
    if (stopped) return;
    emit(true);
    timers.push(setInterval(() => emit(false), emitMs));
    timers.push(setInterval(() => { for (const st of states.values()) refreshPnl(st); }, pnlMs));
    timers.push(setTimeout(() => { for (const st of states.values()) refreshPnl(st); }, Math.min(1500, pnlMs)));   // k once the first prices are in
    timers.push(setInterval(() => { for (const st of states.values()) reload(st); }, LIVE_RELOAD));
    timers.push(setInterval(() => sessions.forEach((s) => s.ping()), LIVE_PING));
    await finished;
  } finally {
    stopped = true;
    timers.forEach((t) => { clearTimeout(t); clearInterval(t); });
    for (const st of states.values()) clearTimeout(st.reT);
    if (signal) signal.removeEventListener('abort', stop);
    sessions.forEach((s) => s.close());
  }
}

function redirectUri(env, req) { return env.CTRADER_REDIRECT_URI || `https://${req.headers.host}/api/ctrader-link`; }
// Trading access for a member's own LIVE account (30 Nov 2026, owner: "Live money", "Same as me", "Is Carlos";
// docs/owner-decisions.md item 65). Only the members listed here, each with the last digits of the one account the bots may trade.
// The member approves the app on cTrader's own page with the "trading" scope; the tokens are sealed with the council's key
// (council/ctrader-mirror.mjs keyFor: the app secret) and written to council-data ctrader/tokens-<member>.json, which /cdata never
// serves (api/data.js PRIVATE). Nothing here places, changes or closes a trade: council/live-obsidian.mjs does, under its locks.
// Since 30 Nov 2026 (owner: "Make the connection to ctrader be available to any user I allow") the owner allows a member on the
// Users page: perms.liveTrade = the last 3-6 digits of that member's one live login (false = not allowed). TRADE_MEMBERS are the
// built-in defaults (Carlos, item 65); a stored perms.liveTrade, digits or false, wins over them. Disabled or removed = none.
const TRADE_MEMBERS = { carlos: '0557' };
const TAIL_RE = /^\d{3,6}$/;
const MAX_ACCOUNTS = 4;
// Since 2 Dec 2026 (owner: "and anyone can link his ctrader account aswell", chose "Any member, no approval"): every member may
// connect ONE live account of their own. Whose digits count, in order: the owner's on the Users page (perms.liveTrade digits),
// the built-in default (Carlos), then the digits the member typed on their Profile (the site's store, 'trade-want-<member>').
// The owner refuses a member with perms.liveTrade 'no'; a stored false (the Users page's old "empty") no longer refuses.
// NARROWED by the owner on 6 Dec 2026 ("hide the one in the profile to connect the bot, I'll decide which account will have
// access to it"): only a member the owner allows on the Users page may connect one: perms.liveTrade = the account's digits (fixed)
// or 'yes' (the member picks it), or Carlos's built-in digits. Anyone else gets no trading card and no trading approval; a
// connection a member made on their own before stops being used (the loop asks ?trade-members) until the owner allows them.
// Disabled or removed = none; never the owner; a guest has no account. Every other lock is unchanged: the member's own approval
// on cTrader for exactly one live login ending in those digits, the Obsidian desk only, the owner's settings, CTRADER_LIVE=on.
async function tradeRule(deps, u) {
  if (!KEY_RE.test(String(u || '')) || u === 'owner') return { tail: null, by: null };
  let R; try { R = (await userList(deps))[u]; } catch (e) { return { tail: null, by: null }; }   // fails closed
  if (!R || R.disabled) return { tail: null, by: null };
  const p = R.perms && Object.prototype.hasOwnProperty.call(R.perms, 'liveTrade') ? R.perms.liveTrade : undefined;
  if (p === 'no') return { tail: null, by: 'owner', refused: true };
  if (TAIL_RE.test(String(p || ''))) return { tail: String(p), by: 'owner' };
  if (TRADE_MEMBERS[u]) return { tail: TRADE_MEMBERS[u], by: 'builtin' };
  // 6 Dec 2026: the member picks their own account only where the owner said 'yes' on the Users page; nobody else may connect one
  if (p !== 'yes') return { tail: null, by: null };
  try { const w = await deps.store.get('trade-want-' + u); if (w && TAIL_RE.test(String(w.tail || ''))) return { tail: String(w.tail), by: 'self' }; } catch (e) {}
  return { tail: null, by: 'self' };
}
const tradeTail = async (deps, u) => (await tradeRule(deps, u)).tail;
const membersKey = (env) => crypto.createHash('sha256').update(`${env.CTRADER_CLIENT_SECRET}|trade-members`).digest('hex');
const sameKey = (got, want) => got.length === want.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want));
// the loop proves itself with a key both sides derive from the app secret (the box is sealed with the council's key anyway)
const boxKey = (env, u) => crypto.createHash('sha256').update(`${env.CTRADER_CLIENT_SECRET}|trade-box|${u}`).digest('hex');
const settingsKey = (env) => crypto.createHash('sha256').update(`${env.CTRADER_CLIENT_SECRET}|owner-settings`).digest('hex');
const originalKey = (env) => crypto.createHash('sha256').update(`${env.CTRADER_CLIENT_SECRET}|trade-original`).digest('hex');
const xKey = (env) => crypto.createHash('sha256').update(`${env.CTRADER_CLIENT_SECRET}|x-book`).digest('hex');
const councilKey = (env) => crypto.createHash('sha256').update(`${env.CTRADER_CLIENT_SECRET}|meridian-ctrader-tokens-v1`).digest();
function councilSeal(obj, env) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', councilKey(env), iv);
  const data = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return { v: 1, iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), data: data.toString('base64') };
}
function councilOpen(box, env) {
  const d = crypto.createDecipheriv('aes-256-gcm', councilKey(env), Buffer.from(box.iv, 'base64')); d.setAuthTag(Buffer.from(box.tag, 'base64'));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(box.data, 'base64')), d.final()]).toString('utf8'));
}
// The accounts of a member's trading approval, as the loop names them (council/live.mjs fetchMembers): key = kind + last digits,
// sub = the folder under council-data live/ (the first account live/<member>/, the others live/<member>-<digits>[d]/).
function tradeAccounts(u, box) {
  const accs = Array.isArray(box.accounts) && box.accounts.length ? box.accounts.filter((a) => a && TAIL_RE.test(String(a.tail))).slice(0, MAX_ACCOUNTS).map((a) => ({ tail: String(a.tail), live: a.live === true })) : [{ tail: String(box.tail), live: true }];
  return accs.map((a, i) => ({ ...a, key: (a.live ? 'L' : 'D') + a.tail, sub: i ? `${u}-${a.tail}${a.live ? '' : 'd'}` : u }));
}
const TEST_GAP_MS = 60e3;   // one test trade request an account a minute
async function writeCouncil(env, file, body, f = fetch) {
  const tok = env.GH_MCP_TOKEN || env.GH_TOKEN; if (!tok) { const e = new Error('the site has no GitHub token that can write the council\'s data'); e.status = 503; throw e; }
  const u = `https://api.github.com/repos/vazxanana/macro-dashboard/contents/${file.split('/').map(encodeURIComponent).join('/')}`;
  const H = { Authorization: `Bearer ${tok}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'aureum-ctrader-link' };
  for (let i = 0; i < 3; i++) {
    const cur = await f(`${u}?ref=council-data`, { headers: H, signal: AbortSignal.timeout(10000) });
    if (!cur.ok && cur.status !== 404) throw new Error(`GitHub ${cur.status} reading ${file}`);
    const sha = cur.ok ? (await cur.json()).sha : undefined;
    const r = await f(u, { method: 'PUT', headers: { ...H, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(12000),
      body: JSON.stringify({ message: 'cTrader trading access (a member approved it)', branch: 'council-data', content: Buffer.from(JSON.stringify(body)).toString('base64'), ...(sha ? { sha } : {}) }) });
    if (r.ok) return; if (r.status !== 409 && r.status !== 422) throw new Error(`GitHub ${r.status} saving ${file}`);
  }
  throw new Error(`${file} moved while saving`);
}
const DEMO_STORE = 'obsidian-demo-test-owner-v1';
// an account with full access (api/_accounts.js) runs everything on the owner's connection, but only the owner may sign in to cTrader for it:
// anyone else's sign-in would put their accounts in the place of the owner's
// 25 Dec 2026 (owner, of macro: "the demo account should be his not my account , he needs to login ctrader"): an account with full access
// (_accounts.js ownerLevel) signs in to cTrader itself. Its approval, account keys and chart-trading tables are its own; what runs on the
// owner's accounts (V3, Original, the breakouts, their risk, the demo test, the record) answers the owner alone.
const NOT_YOURS = 'These run on the owner\'s own accounts';
const execKey = (u) => (u === 'owner' ? OWNER_EXEC_LINK : OWNER_EXEC_LINK + ':' + u);
const ownTables = (db, u) => (u === 'owner' || !db ? db : { prepare: (sql) => db.prepare(sql.replace(/\b(chart_accounts|chart_orders|copy_master|copy_left)\b/g, '$1_' + u)) });
const OWNER_EXEC_LINK = 'obsidian-owner-execution-link-v1';
async function ownerLiveLink(store, env, u = 'owner') {
  const saved = await store.get(execKey(u));
  if (saved?.box) {
    const grant = unseal(env, saved.box);
    if (!grant?.accessToken || !Number.isSafeInteger(grant.exp) || grant.scope !== 'trade')
      throw new Error('The Live trading link could not be read');
    return grant;
  }
  return store.get(u); // Legacy links still show stats. They never become trade grants.
}
const DEMO_SIDE = new Map([['buy', 1], ['sell', 2]]);
const TEST_SYMBOLS = new Set(['BTCUSD', 'EURUSD']);
const linkedKind = a => a.live === true ? 'live' : a.demoEligible === true ? 'demo' : null;
const linkedKey = (env, a, u = 'owner') => crypto.createHmac('sha256', keyOf(env, 'linked-account')).update(u + ':' + linkedKind(a) + ':' + a.id).digest('base64url');
// a position's name on the page: the same in the snapshot and the stream, never the broker's own number
const positionRef = (env, id) => crypto.createHmac('sha256', keyOf(env, 'linked-account')).update('position:' + id).digest('base64url').slice(0, 16);
function selectableAccounts(accounts) {
  return accounts.filter(a => linkedKind(a) && Number.isSafeInteger(Number(a.id)) && Number(a.id)>0 &&
    accounts.filter(b=>String(b.id)===String(a.id)).length===1);
}

// `any`: the connection may hold live accounts too (Obsidian V3, 22 Dec 2026); only the chosen account must be a demo account.
async function brokerDemoList(s, env, token, selectedId, any = false) {
  await s.send(PT.APP_AUTH_REQ, { clientId: env.CTRADER_CLIENT_ID, clientSecret: env.CTRADER_CLIENT_SECRET });
  const r = await s.send(PT.ACCOUNTS_BY_TOKEN_REQ, { accessToken: token }), accounts = r.ctidTraderAccount;
  if (scopeOf(r.permissionScope) !== 'trade') throw Object.assign(new Error('Demo permission not granted'), { demoCode:'demo-scope' });
  if (!Array.isArray(accounts) || !accounts.length || accounts.length > (any ? 80 : 8) ||
      accounts.some(a=>!Number.isSafeInteger(Number(a.ctidTraderAccountId)) || Number(a.ctidTraderAccountId)<=0 || (a.isLive===true && (!any || Number(a.ctidTraderAccountId)===selectedId))) ||
      new Set(accounts.map(a=>Number(a.ctidTraderAccountId))).size!==accounts.length)
    throw Object.assign(new Error('Mixed or unverifiable account grant'), { demoCode:'demo-refused' });
  const selected = accounts.find(a => Number(a.ctidTraderAccountId) === selectedId);
  if (!selected) throw Object.assign(new Error('Selected demo account not granted'), { demoCode:'demo-mismatch' });
  for (const a of any ? [selected] : accounts) {
    if (a.isLive===false) continue;
    if (a.isLive!=null || !(await confirmDemoOnProxy(s, token, a.ctidTraderAccountId)))
      throw Object.assign(new Error('Account environment could not be verified on demo'), { demoCode:'demo-refused' });
  }
  return { ...selected, authenticatedOnDemo: selected.isLive == null };
}
async function readDemoGrant(WS, env, token, selectedId) {
  const s = session(WS, HOSTS.demo);
  try { const a = await brokerDemoList(s, env, token, selectedId); return { demoId: +a.ctidTraderAccountId, tail: String(a.traderLogin || '').replace(/[^0-9]/g, '').slice(-4) }; }
  finally { s.close(); }
}
// Internal bridge for the automatic demo process. Only the dedicated owner's
// demo-only Live grant can be used; profile, mixed, legacy and real-money grants
// are never a fallback. The transport must recheck broker scope on every connection.
async function readOwnerV3DemoGrant({env=process.env,backend, key,accountId,kind,now=Date.now()}={}) {
  const canonical = typeof accountId === 'string' && /^[1-9][0-9]{0,15}$/.test(accountId) &&
    Number.isSafeInteger(Number(accountId));
  if (kind !== 'demo' || !canonical || !/^[A-Za-z0-9_-]{43}$/.test(typeof key==='string'?key:'') ||
      !Number.isSafeInteger(now) || !sameKey(key,linkedKey(env,{id:accountId,demoEligible:true,live:false}))) return null;
  const record = await (backend || store(env)).get(OWNER_EXEC_LINK);
  if (!record?.box) return null;
  const grant = unseal(env,record.box);
  if (grant.scope !== 'trade' || typeof grant.accessToken !== 'string' ||
      !grant.accessToken || !Number.isSafeInteger(grant.exp) || grant.exp <= now) return null;
  // demoOnly: this grant is handed out for the demo server only, whatever other accounts the connection holds
  return {accountId,kind:'demo',trade:true,demoOnly:true,accessToken:grant.accessToken,exp:grant.exp};
}

// Symbol metadata describes constraints, not execution support. MARKET_RANGE/FOK,
// tick economics and attached protections must not be certified from these fields.
const PROBE_MARKETS = Object.freeze({gold:['XAUUSD','GOLD','GOLDUSD'],nasdaq:['NAS100','NDXUSD','US100','USTEC','USTECH','USTECH100','USTEC100','NASDAQ100','NAS100CASH','US100CASH','UT100']});
const CONTRACT_STATES = new Set(['not-listed','metadata-unavailable','metadata-incomplete','not-tradable',
  'unsupported-protection','incompatible-account','compatible-metadata']);
function safeBrokerInt(value, minimum=0) {
  const n=typeof value==='string' && /^(?:0|[1-9][0-9]*)$/.test(value) ? Number(value) : value;
  return Number.isSafeInteger(n)&&n>=minimum?n:null;
}
function symbolMetadataState(detail, trader, usd) {
  if (!detail) return 'metadata-unavailable';
  if (!usd || trader.isLimitedRisk===true ||
      (trader.accessRights!=null && ![0,'FULL_ACCESS'].includes(trader.accessRights))) return 'incompatible-account';
  if (detail.tradingMode==null) return 'metadata-incomplete';
  if (![0,'ENABLED'].includes(detail.tradingMode)) return 'not-tradable';
  if (detail.distanceSetIn==null || typeof detail.slDistance==='undefined' ||
      typeof detail.tpDistance==='undefined') return 'metadata-incomplete';
  if (![1,'SYMBOL_DISTANCE_IN_POINTS'].includes(detail.distanceSetIn) ||
      detail.guaranteedStopLoss===true) return 'unsupported-protection';
  const d=safeBrokerInt(detail.digits), moneyDigits=safeBrokerInt(trader.moneyDigits);
  const lot=safeBrokerInt(detail.lotSize,1), min=safeBrokerInt(detail.minVolume,1);
  const max=safeBrokerInt(detail.maxVolume,1), step=safeBrokerInt(detail.stepVolume,1);
  if (d===null||d>5||moneyDigits===null||moneyDigits>6||lot===null||min===null||
      max===null||step===null||min>max||Math.ceil(min/step)>Math.floor(max/step)||
      typeof detail.enableShortSelling!=='boolean'||safeBrokerInt(detail.slDistance)===null||
      safeBrokerInt(detail.tpDistance)===null) return 'metadata-incomplete';
  return 'compatible-metadata';
}
function publicContractMetadata(result) {
  const status=k=>CONTRACT_STATES.has(result?.[k])?result[k]:'metadata-unavailable';
  return {gold:status('gold'),nasdaq:status('nasdaq'),
    marketRangeVerified:false,protectedFillVerified:false,economicsVerified:false};
}

// US dollars an account needs for V3 to size nine in ten of its trades (22 Dec 2026): the broker's smallest order, a wide stop of that
// market (the 90th percentile of V3's 2026 trades: $45 gold, 92 points Nasdaq) and the risk of 0.25 % a trade. A guide shown to the
// owner; the order desk does its own exact sizing. Null when the account is not in dollars or a term is missing.
const V3_WIDE_STOP = { gold: 45, nasdaq: 92 }, V3_RISK = 0.0025;
function v3BalanceNeeded(market, detail, risk = V3_RISK) {
  const min=safeBrokerInt(detail?.minVolume,1), step=safeBrokerInt(detail?.stepVolume,1);
  if (min===null||step===null||!Object.hasOwn(V3_WIDE_STOP,market)) return null;
  return Math.ceil(Math.ceil(min/step)*step/100*V3_WIDE_STOP[market]/risk/1000-1e-9)*1000;
}

// Read messages only. It verifies the same grant the automatic runner will use;
// it does not verify fill mechanics or turn the execution switch on.
async function readOwnerDemoProbe(WS,env,grant,riskBps=null) {
  const conn = session(WS,HOSTS.demo);
  const responses=new Map([[PT.APP_AUTH_REQ,PT.APP_AUTH_RES],[PT.ACCOUNTS_BY_TOKEN_REQ,PT.ACCOUNTS_BY_TOKEN_RES],
    [PT.ACCOUNT_AUTH_REQ,PT.ACCOUNT_AUTH_RES],[PT.TRADER_REQ,PT.TRADER_RES],[PT.ASSET_LIST_REQ,PT.ASSET_LIST_RES],
    [PT.SYMBOLS_LIST_REQ,PT.SYMBOLS_LIST_RES],[PT.RECONCILE_REQ,PT.RECONCILE_RES],[PT.SYMBOL_BY_ID_REQ,PT.SYMBOL_BY_ID_RES]]);
  const s={send(type,payload){
    if(!responses.has(type)) throw Error('unexpected demo diagnostic request');
    return conn.send(type,payload,responses.get(type));
  }};
  try {
    const id = safeBrokerInt(grant.accountId,1), field = {ctidTraderAccountId:id};
    if (id===null) throw Error('demo account invalid');
    const a = await brokerDemoList(s,env,grant.accessToken,id,true);
    if (!a.authenticatedOnDemo) {
      const ack = await s.send(PT.ACCOUNT_AUTH_REQ,{...field,accessToken:grant.accessToken});
      if (safeBrokerInt(ack.ctidTraderAccountId,1)!==id) throw Error('demo account authentication mismatch');
    }
    const [trader,assets,names,book] = await Promise.all([
      s.send(PT.TRADER_REQ,field),s.send(PT.ASSET_LIST_REQ,field),
      s.send(PT.SYMBOLS_LIST_REQ,field),s.send(PT.RECONCILE_REQ,field)]);
    const positions=book.position===undefined?[]:book.position, orders=book.order===undefined?[]:book.order;
    if ([trader,assets,names,book].some(r=>safeBrokerInt(r?.ctidTraderAccountId,1)!==id)||
      !Array.isArray(names.symbol)||!Array.isArray(assets.asset)||
      !Array.isArray(positions)||!Array.isArray(orders)||
      safeBrokerInt(trader.trader?.ctidTraderAccountId,1)!==id) throw Error('demo snapshot mismatch');
    const assetName=n=>{
      if(n===null) return null;
      const matches=assets.asset.filter(a=>safeBrokerInt(a?.assetId,1)===n);
      return matches.length===1?matches[0].name:null;
    };
    const usd=assetName(safeBrokerInt(trader.trader.depositAssetId,1))==='USD';
    const ids = Object.fromEntries(Object.entries(PROBE_MARKETS).map(([key,aliases])=>{
      const on = names.symbol.filter(s=>s?.enabled!==false), nameOf = s=>String(s?.symbolName||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
      const matches = on.filter(s=>nameOf(s)===aliases.find(n=>on.some(x=>nameOf(x)===n)));
      const match=matches.length===1?matches[0]:null;
      return [key,match && assetName(safeBrokerInt(match.quoteAssetId,1))==='USD'?safeBrokerInt(match.symbolId,1):null];
    }));
    if(ids.gold!==null && ids.gold===ids.nasdaq) ids.gold=ids.nasdaq=null;
    const available=Object.values(ids).filter(x=>x!==null);
    let details=[];
    if (available.length) {
      const detail = await s.send(PT.SYMBOL_BY_ID_REQ,{...field,symbolId:available}).catch(()=>null);
      if (detail && (safeBrokerInt(detail.ctidTraderAccountId,1)!==id ||
        !Array.isArray(detail.symbol) || detail.symbol.some(x=>!available.includes(safeBrokerInt(x?.symbolId,1))) ||
        new Set(detail.symbol.map(x=>safeBrokerInt(x.symbolId,1))).size!==detail.symbol.length))
        throw Error('demo contract snapshot mismatch');
      details=detail?.symbol??[];
    }
    const markets=Object.fromEntries(Object.entries(ids).map(([key,symbol])=>[key,symbol!==null]));
    const metadata=Object.fromEntries(Object.entries(ids).map(([key,symbol])=>[key,symbol===null?'not-listed':
      symbolMetadataState(details.find(x=>safeBrokerInt(x.symbolId,1)===symbol),trader.trader,true)]));
    const money=safeBrokerInt(trader.trader.moneyDigits), cash=safeBrokerInt(trader.trader.balance);
    const balance=usd&&money!==null&&cash!==null?cash/10**money:null;
    const tooSmall=Object.fromEntries(Object.entries(ids).map(([key,symbol])=>{
      const need=balance===null||symbol===null?null:v3BalanceNeeded(key,details.find(x=>safeBrokerInt(x.symbolId,1)===symbol),riskBps?riskBps/10000:V3_RISK);
      return [key,need!==null&&balance<need?need:null];
    }));
    return {verified:true,usd,flat:!positions.length&&!orders.length,markets,contractMetadata:publicContractMetadata(metadata),tooSmall};
  } finally { conn.close(); }
}
async function claimDemoTest(db, now) {
  if (!db) return false;
  await db.prepare('CREATE TABLE IF NOT EXISTS ctrader_demo_test_gate (id INTEGER PRIMARY KEY, until_ms INTEGER NOT NULL)').run();
  const result = await db.prepare('INSERT INTO ctrader_demo_test_gate (id, until_ms) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET until_ms=excluded.until_ms WHERE ctrader_demo_test_gate.until_ms <= ?')
    .bind(now + 120000, now).run();
  return result?.meta?.changes === 1;
}
async function placeDemoTest(WS, env, record, symbol, side) {
  if (!TEST_SYMBOLS.has(symbol) || !DEMO_SIDE.has(side)) throw new Error('invalid demo test');
  let quoteCheck = null, didSend = false;
  const s = session(WS, HOSTS.demo, m => { if (m.payloadType === PT.SPOT_EVENT && quoteCheck) quoteCheck(m.payload || {}); }, DEMO_TEST_WRITE);
  try {
    const a = await brokerDemoList(s, env, record.accessToken, record.demoId), ctidTraderAccountId = Number(a.ctidTraderAccountId);
    if (ctidTraderAccountId !== record.demoId) return { state: 'relink' };
    const account = { ctidTraderAccountId };
    if (!a.authenticatedOnDemo) await s.send(PT.ACCOUNT_AUTH_REQ, { ...account, accessToken: record.accessToken });
    const names = (await s.send(PT.SYMBOLS_LIST_REQ, account)).symbol || [];
    const exact = names.filter(a => String(a.symbolName).toUpperCase().replace(/[\s/]/g, '') === symbol && a.enabled !== false);
    if (exact.length !== 1 || !Number.isSafeInteger(+exact[0].symbolId) || +exact[0].symbolId <= 0) return { state: 'symbol-unavailable' };
    const symbolId = +exact[0].symbolId, [details, rc] = await Promise.all([
      s.send(PT.SYMBOL_BY_ID_REQ, { ...account, symbolId: [symbolId] }), s.send(PT.RECONCILE_REQ, account)]);
    if ([...(rc.position || []), ...(rc.order || [])].some(x => +x.tradeData?.symbolId === symbolId)) return { state: 'symbol-busy' };
    const spec = (details.symbol || []).find(x => +x.symbolId === symbolId);
    const volume = +spec?.minVolume, lot = +spec?.lotSize, step = +spec?.stepVolume;
    if (spec?.tradingMode != null && ![0, 'ENABLED'].includes(spec.tradingMode)) return { state: 'symbol-unavailable' };
    if (![volume, lot, step].every(x => Number.isSafeInteger(x) && x > 0) || volume > lot / 100 || volume % step !== 0) return { state: 'size-unavailable' };
    let quoteTimer;
    const quoted = new Promise(resolve => {
      quoteCheck = p => {
        if (+p.ctidTraderAccountId !== ctidTraderAccountId || +p.symbolId !== symbolId) return;
        const bid = +p.bid, ask = +p.ask;
        if (Number.isSafeInteger(bid) && bid > 0 && Number.isSafeInteger(ask) && ask >= bid) resolve({ bid, ask });
      };
      quoteTimer = setTimeout(() => resolve(null), 3000);
    });
    let q; try { await s.send(PT.SUBSCRIBE_SPOTS_REQ, { ...account, symbolId: [symbolId] }); q = await quoted; }
    finally { clearTimeout(quoteTimer); quoteCheck = null; }
    if (!q || (q.ask - q.bid) / q.bid > 0.005) return { state: 'quote-unavailable' };
    const stop = Math.ceil((side === 'buy' ? q.ask : q.bid) / 100);
    didSend = true;
    const ev = await s.send(NEW_ORDER, { ...account, symbolId, orderType: 1, timeInForce: 4,
      tradeSide: DEMO_SIDE.get(side), volume, relativeStopLoss: stop });
    const positionId = Number(ev.position?.positionId ?? ev.order?.positionId);
    if (!Number.isSafeInteger(positionId) || positionId <= 0) return { state: 'unconfirmed' };
    const reconciled = await s.send(PT.RECONCILE_REQ, account);
    const p = (reconciled.position || []).find(x => +x.positionId === positionId && +x.tradeData?.symbolId === symbolId);
    if (!p) return { state: 'filled-no-open-position' };
    if (Number(p.stopLoss) > 0) return { state: 'open', symbol, side, lots: volume / lot };
    const closeVolume = Number(p.tradeData?.volume);
    if (!Number.isSafeInteger(closeVolume) || closeVolume <= 0 || closeVolume > volume) return { state: 'unconfirmed' };
    await s.send(CLOSE_POS, { ...account, positionId, volume: closeVolume });
    return { state: 'closed-no-stop' };
  } catch { return { state: didSend ? 'unconfirmed' : 'not-sent' }; }
  finally { s.close(); }
}
const COOKIE = 'ct_link';
function cookieOf(req) { const m = String(req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`)); return m ? decodeURIComponent(m[1]) : null; }

async function handle(req, res, { env = process.env, WS = globalThis.WebSocket, deps: d = {}, demoDb = null } = {}) {
  res.setHeader('Cache-Control', 'no-store');
  const ready = ['CTRADER_CLIENT_ID', 'CTRADER_CLIENT_SECRET', 'CTRADER_LINK_KEY', 'BLOB_READ_WRITE_TOKEN'].every((k) => String(env[k] || '').trim());
  if (!ready) return res.status(503).json({ error: 'cTrader linking is not set up on the server yet' });
  const deps = { store: d.store || store(env), blobUsers: d.blobUsers || (() => blobUsers(env)), fetch: d.fetch || fetch, builtIns: d.builtIns, ownerHash: d.ownerHash || (d.blobUsers ? undefined : SES.defaultDeps(env).ownerHash) };
  let fromLive = false;
  const page = (q) => fromLive ? '/live?v3ct=' + q.slice(3).split('&')[0] + '#v3-live' : '/market-structure.html?' + q + '#ctrader';
  const signedIn = (r) => (d.who || ((req) => SES.fromRequest(req, env, { blobUsers: deps.blobUsers, ownerHash: deps.ownerHash, ...(deps.builtIns ? { builtIns: deps.builtIns } : {}) })))(r).catch(() => null);
  // every secret in play is scrubbed from errors: the app's own and, once read, the user's cTrader tokens and the grant code
  const secrets = [env.CTRADER_CLIENT_SECRET, env.CTRADER_CLIENT_ID, env.CTRADER_LINK_KEY, env.BLOB_READ_WRITE_TOKEN];
  try {
    if (req.method === 'GET' && (req.query || {})['trade-status']) {   // whether a member's trading approval is stored (yes / no and when; nothing else)
      // security pass, 10 Dec 2026: the member's own session (or the owner's) only. It used to answer anyone, so a visitor could
      // learn which usernames exist and which members gave the bots trading access, and when.
      const u = String(req.query['trade-status']).toLowerCase();
      const me = await (d.who || ((r) => SES.fromRequest(r, env, { blobUsers: deps.blobUsers, ownerHash: deps.ownerHash, ...(deps.builtIns ? { builtIns: deps.builtIns } : {}) })))(req).catch(() => null);
      if (!me) return res.status(401).json({ error: 'sign in first' });
      if (me.u !== u && !ACC.ownerLevel(me)) return res.status(404).json({ error: 'unknown' });
      if (!(await tradeTail(deps, u))) return res.status(404).json({ error: 'unknown' });
      const rec = await deps.store.get('trade-' + u); return res.status(200).json({ approved: !!(rec && rec.box), at: rec && rec.box ? rec.box.at : null });
    }
    if (req.method === 'GET' && (req.query || {})['trade-box']) {   // the council loop collects a member's sealed approval
      const u = String(req.query['trade-box']).toLowerCase(), want = boxKey(env, u), got = String(req.headers['x-box-key'] || '');
      if (!sameKey(got, want)) return res.status(403).json({ error: 'not allowed' });
      const tail = await tradeTail(deps, u); if (!tail) return res.status(403).json({ error: 'not allowed' });
      const rec = await deps.store.get('trade-' + u);
      if (!rec || !rec.box) return res.status(404).json({ error: 'no approval yet' });
      if (String(rec.box.tail) !== tail) return res.status(409).json({ error: 'the approval is for other digits than the ones allowed now' });
      return res.status(200).json(rec.box);
    }
    if (req.method === 'GET' && (req.query || {})['trade-members'] != null) {   // the loop asks which members it may trade for: allowed AND approved
      if (!sameKey(String(req.headers['x-box-key'] || ''), membersKey(env))) return res.status(403).json({ error: 'not allowed' });
      const list = await userList(deps), out = [];
      for (const u of Object.keys(list)) { const tail = await tradeTail(deps, u); if (!tail) continue; const rec = await deps.store.get('trade-' + u); if (!(rec && rec.box && String(rec.box.tail) === tail)) continue;
        // a test trade the member asked for on their Profile (action 'trade-test'): the time asked, per account
        let tests = null; try { tests = await deps.store.get('trade-test-' + u); } catch (e) {} tests = tests && typeof tests === 'object' ? tests : {};
        const tOf = (key) => (typeof tests[key] === 'string' && Number.isFinite(Date.parse(tests[key])) ? { test: tests[key] } : {});
        out.push({ u, tail, at: rec.box.at || null, ...(Array.isArray(rec.box.accounts) ? { accounts: rec.box.accounts.map((a) => ({ ...a, ...tOf((a.live === true ? 'L' : 'D') + a.tail) })) } : tOf('L' + tail)) }); }
      return res.status(200).json({ members: out });
    }
    // the loop collects the settings saved on the site (council/owner-pull.mjs)
    if (req.method === 'GET' && (req.query || {})['owner-settings'] != null) {
      if (!sameKey(String(req.headers['x-box-key'] || ''), settingsKey(env))) return res.status(403).json({ error: 'not allowed' });
      if (!demoDb) return res.status(503).json({ error: 'settings unavailable' });
      return res.status(200).json({ settings: await require('./_owner-store').list(demoDb) });
    }
    // the loop collects V3's recent paper trades for the council's demo account, which follows Obsidian X (25 Dec 2026, council/live-obsidian.mjs
    // v3Rows), and the accounts V3 trades by itself, so no trade is sent twice to one account. Reads only.
    if (req.method === 'GET' && (req.query || {})['x-book'] != null) {
      if (!sameKey(String(req.headers['x-box-key'] || ''), xKey(env))) return res.status(403).json({ error: 'not allowed' });
      if (!demoDb) return res.status(503).json({ error: 'trades unavailable' });
      const v3 = require('./_xy-demo'); await v3.ensure(demoDb);
      const all = (await demoDb.prepare('SELECT id,t,doc FROM obsidian_v3_paper').all()).results || [], through = all.find((r) => r.id === 'through')?.t;
      if (!through) return res.status(503).json({ error: 'trades unavailable' });
      const rows = all.filter((r) => r.id !== 'through').map((r) => JSON.parse(r.doc)).filter((r) => r.status === 'open' || r.endT >= through - 7 * 86400)
        .map((r) => Object.fromEntries(['id', 'kind', 'market', 'side', 't', 'until', 'entry', 'stop', 'target', 'status', 'R', 'endT', 'exit', 'float'].filter((k) => r[k] !== undefined).map((k) => [k, r[k]])));
      return res.status(200).json({ through, rows, v3On: (await v3.state(demoDb)).enabled.map((a) => String(a.accountId)), held: (await require('./_bot-guard').held(demoDb)).map((a) => a.id) });   // held: past the daily loss limit
    }
    // the loop asks which of the owner's DEMO accounts trade Obsidian Original (Live page switches). Demo accounts only: a live one is
    // never stored (obsidian-original-set). The approval goes out sealed with the council's key and without its refresh token, so
    // the loop can never spend it.
    if (req.method === 'GET' && (req.query || {})['trade-original'] != null) {
      if (!sameKey(String(req.headers['x-box-key'] || ''), originalKey(env))) return res.status(403).json({ error: 'not allowed' });
      if (!demoDb) return res.status(503).json({ error: 'switches unavailable' });
      const RK = require('./_obsidian-risk'), risks = await RK.all(demoDb), SWO = require('./_obsidian-original-switches'), rows = await SWO.list(demoDb), saved = rows.length || (await SWO.breakouts.list(demoDb)).length ? await deps.store.get(OWNER_EXEC_LINK) : null;
      const grant = saved?.box ? unseal(env, saved.box) : null;
      const good = grant && grant.scope === 'trade' && typeof grant.accessToken === 'string' && grant.accessToken && Number.isSafeInteger(grant.exp) && grant.exp > Date.now();
      // shared: another strategy is (or was) on this account too, so a broker that keeps one net position a market is refused
      const more = await SWO.breakouts.list(demoDb), v3 = require('./_xy-demo'); await v3.ensure(demoDb); const v3on = new Set((await v3.state(demoDb)).enabled.map(a => a.key));
      const held = new Set((await require('./_bot-guard').held(demoDb)).map(a => a.key));   // past the daily loss limit: nothing new today
      const row = (kind, others) => a => ({ ref:a.ref, id:a.accountId, on:a.on, at:a.at, ...(held.has(a.key) ? { held: true } : {}), risk: RK.of(risks, a.key, kind) / 10000, ...(v3on.has(a.key) || others.some(x => x.key === a.key) ? { shared: true } : {}) });
      return res.status(200).json({ accounts: rows.map(row('original', more)), breakouts: more.map(row('breakouts', rows)), box: good ? councilSeal({ accessToken: grant.accessToken }, env) : null });
    }
    if (req.method === 'GET') {   // cTrader sends the browser back here with ?code=… (or ?error=…)
      const q = req.query || {}, st = verify(env, cookieOf(req));
      res.setHeader('Set-Cookie', `${COOKIE}=; Path=/api/ctrader-link; Max-Age=0; HttpOnly; Secure; SameSite=Lax`);
      fromLive = st?.k === 'link' && ['obsidian-live', 'obsidian-execution-link', 'obsidian-demo-test'].includes(st.flow);
      const me = fromLive ? await signedIn(req) : null;
      if (fromLive && (!me || me.u !== st.u || !ACC.ownerLevel(me) || (me.u !== 'owner' && st.flow !== 'obsidian-execution-link') ||
          typeof q.state !== 'string' || !sameKey(q.state, st.state))) return res.redirect(302, page('ct=expired'));
      // 22 Dec 2026: every flow carries its own random `state`, in the cookie and through cTrader's page; the two must match
      if (!st || (st.k !== 'link' && st.k !== 'trade') || typeof st.state !== 'string' || typeof q.state !== 'string' || !sameKey(q.state, st.state) || !(await current(env, deps, st))) return res.redirect(302, page('ct=expired'));
      if (!q.code) return res.redirect(302, page('ct=denied'));
      const code = String(q.code).slice(0, 400); secrets.push(code);
      const t = await tokenCall(env, { grant_type: 'authorization_code', code, redirect_uri: redirectUri(env, req) }, deps.fetch);
      secrets.push(t.accessToken, t.refreshToken);
      if (st.k === 'trade') {   // a member's live account for the bots: sealed with the council's key, kept in council-data only
        // 2 Dec 2026 (owner: "theres no need to put the digits of the account for ctrader"): a member whose digits nobody fixed
        // names the account by ticking exactly ONE live account on cTrader's page; its last four digits are then kept as theirs
        const rule = await tradeRule(deps, st.u); if (rule.refused || !rule.by) return res.redirect(302, page('ct=denied'));
        let tail = rule.tail;
        // 2 Dec 2026 (owner: "it can read his account only, but not place trades"): ask cTrader what this approval allows before
        // calling it trading access. View only, or without the allowed live account, is said on the page and never stored.
        let chk = null; try { if (d.tradeCheck || WS) chk = await (d.tradeCheck || tradeCheck)(WS, t.accessToken, env); } catch (e) { console.log(`[ctrader-link] approval not checked (${String(e.message || e).slice(0, 60)})`); }
        if (chk) console.log(`[ctrader-link] approval by ${st.u}: scope ${chk.scope || 'not said'}, ${chk.logins.length} live account(s), ${tail ? 'the fixed one ' + (chk.logins.filter((x) => x.endsWith(tail)).length === 1 ? 'present' : 'absent') : 'none fixed'}`);
        if (chk && chk.scope === 'view') return res.redirect(302, page('ct=viewonly'));
        if (rule.by === 'self' && chk) tail = null;   // the member's own pick: the account ticked now is the one (a new approval may name another)
        // 2 Dec 2026 (owner: "Can be either live or demo account or both"): a member whose account nobody fixed may tick live
        // accounts, demo accounts or both (MAX_ACCOUNTS at most); the bots trade each one ticked. Each is named by its kind and
        // last four digits; two ticked accounts of one kind with the same last four digits cannot be told apart and are refused.
        let accounts = null;
        if (!tail) {
          if (!chk) return res.redirect(302, page('ct=failed&why=' + encodeURIComponent('the account list could not be read, try again')));
          const all = (chk.accounts || chk.logins.map((login) => ({ login, live: true }))).filter((a) => /^\d{4,}$/.test(a.login)).map((a) => ({ tail: a.login.slice(-4), live: a.live === true }));
          const keys = new Set(all.map((a) => (a.live ? 'L' : 'D') + a.tail));
          if (!all.length || all.length > MAX_ACCOUNTS || keys.size !== all.length) return res.redirect(302, page('ct=noaccount'));
          accounts = [...all.filter((a) => a.live), ...all.filter((a) => !a.live)]; tail = accounts[0].tail;
          await deps.store.set('trade-want-' + st.u, { tail, accounts, at: new Date().toISOString(), by: 'approval' });
        } else if (chk && chk.logins.filter((x) => x.endsWith(tail)).length !== 1) return res.redirect(302, page('ct=noaccount'));
        const box = { ...councilSeal({ accessToken: t.accessToken, refreshToken: t.refreshToken, rotatedAt: new Date().toISOString() }, env), u: st.u, tail, at: new Date().toISOString(), scope: chk ? chk.scope : null, ...(accounts ? { accounts } : {}) };
        // kept in the site's own encrypted store first (the Worker may have no GitHub write key); the loop collects it with
        // ?trade-box (below). The council-data copy is a bonus when a write key exists.
        await deps.store.set('trade-' + st.u, { box });
        try { await (d.writeCouncil || writeCouncil)(env, `ctrader/tokens-${st.u}.json`, box, deps.fetch); } catch (e) { console.log(`[ctrader-link] council copy not written (${String(e.message || e).slice(0, 80)}); the loop collects it from the site`); }
        console.log(`[ctrader-link] trading access given by ${st.u}`);
        return res.redirect(302, page('ct=trading'));
      }
      if (fromLive && st.flow === 'obsidian-demo-test') {
        try {
          const a = await (d.readDemoGrant || readDemoGrant)(WS, env, t.accessToken, st.demoId);
          if (a.demoId !== st.demoId) return res.redirect(302, page('ct=demo-mismatch'));
          await deps.store.set(DEMO_STORE + ':' + st.demoId, { ...t, ...a });
          return res.redirect(302, page('ct=demo-linked'));
        } catch (err) {
          const detail = ['demo-refused','demo-scope','demo-mismatch'].includes(err?.demoCode) ? err.demoCode : 'demo-refused';
          return res.redirect(302, page('ct=' + detail));
        }
      }
      if (fromLive && st.flow === 'obsidian-execution-link') {
        const approval = await (d.tradeCheck || tradeCheck)(WS, t.accessToken, env);
        if (approval?.scope !== 'trade') return res.redirect(302, page('ct=trade-required'));
        const all = await (d.readAccounts || readAccounts)(WS, t.accessToken, env, { resolveUnknown:true });
        const accounts = selectableAccounts(all);
        if (!accounts.length || accounts.length !== all.length) return res.redirect(302, page('ct=noaccount'));
        const grant = { ...t, scope:'trade', demoOnly:accounts.every(a => linkedKind(a) === 'demo') };
        await deps.store.set(execKey(st.u), { box:seal(env, grant) });
        return res.redirect(302, page('ct=trade-linked'));
      }
      if (fromLive) {
        let approval; try { approval = await (d.tradeCheck || tradeCheck)(WS, t.accessToken, env); } catch { return res.redirect(302, page('ct=failed')); }
        if (approval?.scope === 'trade') return res.redirect(302, page('ct=view-required'));
      }
      await deps.store.set(st.u, { ...t, linkedAt: new Date().toISOString() });
      console.log(`[ctrader-link] linked for ${st.u}`);
      return res.redirect(302, page('ct=linked'));
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'GET or POST' });
    let b; try { b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') || {} : req.body || {}; } catch (e) { return res.status(400).json({ error: 'bad JSON' }); }
    if (['obsidian-demo-connect', 'obsidian-demo-status', 'obsidian-demo-prepare', 'obsidian-demo-submit'].includes(b.action)) {
      if (!req.headers.origin || !SES.sameOrigin(req)) return res.status(403).json({ error: 'not allowed' });
      const who = await signedIn(req); if (!who || !ACC.ownerLevel(who)) return res.status(who ? 403 : 401).json({ error: 'owner only' });
      if (who.u !== 'owner') return res.status(403).json({ error: NOT_YOURS });
      if (!demoDb && !d.claimDemoTest) return res.status(503).json({ error: 'Demo testing is unavailable' });
      if (!/^[A-Za-z0-9_-]{43}$/.test(typeof b.account === 'string' ? b.account : ''))
        return res.status(400).json({ error: 'Select a demo account already linked on Live' });
      const linked = await ownerLiveLink(deps.store, env);
      if (!linked?.accessToken || !(linked.exp > Date.now())) return res.status(200).json({ state: 'unlinked' });
      secrets.push(linked.accessToken, linked.refreshToken);
      const slot = liveSlot(who.u); if (!slot) return res.status(429).json({ error: 'Too many cTrader requests' });
      let visible;
      try { visible = selectableAccounts(await (d.readAccounts || readAccounts)(WS, linked.accessToken, env, { resolveUnknown: true })); } finally { slot(); }
      const chosen = visible.find(a => linkedKey(env, a) === b.account && linkedKind(a) === 'demo');
      if (!chosen) return res.status(403).json({ error: 'The selected demo account is not linked on Live' });
      if (b.action === 'obsidian-demo-connect') {
        const state = crypto.randomBytes(24).toString('base64url');
        const flow = sign(env, { k: 'link', flow: 'obsidian-demo-test', state, demoId: Number(chosen.id), u: 'owner', f: fpOf(env, await SES.ownerHash(deps)), exp: Date.now() + 900000 });
        res.setHeader('Set-Cookie', COOKIE + '=' + encodeURIComponent(flow) + '; Path=/api/ctrader-link; Max-Age=900; HttpOnly; Secure; SameSite=Lax');
        const q = new URLSearchParams({ client_id: env.CTRADER_CLIENT_ID, redirect_uri: redirectUri(env, req), scope: 'trading', product: 'web', state });
        return res.status(200).json({ url: 'https://id.ctrader.com/my/settings/openapi/grantingaccess/?' + q });
      }
      let record = await deps.store.get(DEMO_STORE + ':' + chosen.id) || await deps.store.get(DEMO_STORE);
      // A mixed or live grant is never sent to the manual demo execution path.
      if (linked.scope === 'trade' && linked.demoOnly === true && !visible.some(a => linkedKind(a) === 'live')) {
        record = { ...linked, demoId:Number(chosen.id), tail:String(chosen.login||'').replace(/[^0-9]/g,'').slice(-4) };
      }
      if (!record?.accessToken || record.demoId !== Number(chosen.id) || !(record.exp > Date.now()))
        return res.status(200).json({ state: 'unlinked' });
      secrets.push(record.accessToken, record.refreshToken);
      const tail = /^\d{1,4}$/.test(record.tail) ? record.tail : null;
      if (b.action === 'obsidian-demo-status') return res.status(200).json({ state: 'linked', tail });
      if (b.action === 'obsidian-demo-prepare') {
        if (!TEST_SYMBOLS.has(b.symbol) || !DEMO_SIDE.has(b.side)) return res.status(400).json({ error: 'Choose BTC/USD or EUR/USD and Buy or Sell' });
        const ticket = sign(env, { k: 'obsidian-demo-test', u: 'owner', demoId: record.demoId, symbol: b.symbol, side: b.side, exp: Date.now() + 60000 });
        return res.status(200).json({ state: 'review', symbol: b.symbol, side: b.side, tail, ticket });
      }
      const ticket = typeof b.ticket === 'string' && b.ticket.length <= 900 && verify(env, b.ticket);
      if (!ticket || ticket.k !== 'obsidian-demo-test' || ticket.u !== 'owner' || ticket.demoId !== record.demoId ||
          !TEST_SYMBOLS.has(ticket.symbol) || !DEMO_SIDE.has(ticket.side)) return res.status(400).json({ error: 'Review a fresh demo test first' });
      if (!(await (d.claimDemoTest || claimDemoTest)(demoDb, Date.now()))) return res.status(429).json({ error: 'A demo test already ran recently' });
      const result = await (d.placeDemoTest || placeDemoTest)(WS, env, record, ticket.symbol, ticket.side);
      return res.status(200).json(result);
    }
    if (b.action === 'obsidian-v3-connect') {
      if (!req.headers.origin || !SES.sameOrigin(req)) return res.status(403).json({ error: 'not allowed' });
      const who = await signedIn(req); if (!who || !ACC.ownerLevel(who)) return res.status(who ? 403 : 401).json({ error: 'owner only' });
      const h = who.u === 'owner' ? await SES.ownerHash(deps) : ((await userList(deps))[who.u] || {}).hash; if (!h) return res.status(403).json({ error: 'not allowed' });
      const state = crypto.randomBytes(24).toString('base64url');
      const flow = sign(env, { k: 'link', flow: 'obsidian-execution-link', state, u: who.u, f: fpOf(env, h), exp: Date.now() + 15 * 60e3 });
      res.setHeader('Set-Cookie', COOKIE + '=' + encodeURIComponent(flow) + '; Path=/api/ctrader-link; Max-Age=900; HttpOnly; Secure; SameSite=Lax');
      const q = new URLSearchParams({ client_id: env.CTRADER_CLIENT_ID, redirect_uri: redirectUri(env, req), scope: 'trading', product: 'web', state });
      return res.status(200).json({ url: 'https://id.ctrader.com/my/settings/openapi/grantingaccess/?' + q });
    }
    if (b.action === 'obsidian-v3-demo-preflight') {
      if (!req.headers.origin || !SES.sameOrigin(req)) return res.status(403).json({ error:'not allowed' });
      const who = await signedIn(req);
      if (!who || !ACC.ownerLevel(who)) return res.status(who ? 403 : 401).json({ error:'owner only' });
      if (who.u !== 'owner') return res.status(403).json({ error: NOT_YOURS });
      if (typeof b.account !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(b.account)) return res.status(400).json({ error:'Select a linked demo account' });
      const release = liveSlot('owner');
      if (!release) return res.status(429).json({ error:'Too many cTrader requests' });
      try {
        const rec = await ownerLiveLink(deps.store,env);
        if (rec?.scope !== 'trade' || !rec.accessToken || rec.exp<=Date.now())
          return res.status(200).json({ state:'demo-grant-needed' });
        const rows = selectableAccounts(await (d.readAccounts || readAccounts)(WS,rec.accessToken,env,{resolveUnknown:true}));
        const selected = rows.find(a=>linkedKind(a)==='demo' && sameKey(linkedKey(env,a),b.account));
        if (!selected) return res.status(404).json({ error:'The selected demo account is no longer linked' });
        const grant = await readOwnerV3DemoGrant({env,backend:deps.store,key:b.account,accountId:String(selected.id),kind:'demo'});
        if (!grant) return res.status(200).json({ state:'demo-grant-needed' });
        const checked = await (d.readOwnerDemoProbe || readOwnerDemoProbe)(WS,env,grant);
        if (checked?.verified!==true) return res.status(502).json({ error:'Demo verification did not finish' });
        return res.status(200).json({state:'verified-demo', usd:checked.usd===true, flat:checked.flat===true,
          markets:{gold:checked.markets?.gold===true,nasdaq:checked.markets?.nasdaq===true},
          contractMetadata:publicContractMetadata(checked.contractMetadata),ordersSent:0,automaticRouting:false});
      } catch { return res.status(502).json({ error:'Could not verify the selected cTrader demo account' }); }
      finally{release();}
    }
    if (b.action === 'obsidian-v3-check') {
      if (!SES.sameOrigin(req)) return res.status(403).json({ error: 'not allowed' });
      const who = await (d.who || ((r) => SES.fromRequest(r, env, { blobUsers: deps.blobUsers, ownerHash: deps.ownerHash, ...(deps.builtIns ? { builtIns: deps.builtIns } : {}) })))(req).catch(() => null);
      if (!who || !ACC.ownerLevel(who)) return res.status(who ? 403 : 401).json({ error: 'owner only' });
      const release = liveSlot(who.u); if (!release) return res.status(429).json({ error: 'Too many cTrader requests' });
      try {
        // Read-only broker messages, even when the owner granted trading access.
        const rec = await ownerLiveLink(deps.store, env, who.u);
        if (!rec || !rec.accessToken) return res.status(200).json({ state: 'not-linked' });
        if (rec.exp && rec.exp <= Date.now()) return res.status(200).json({ state: 'reconnect' });
        try {
          const accounts = await (d.readAccounts || readAccounts)(WS, rec.accessToken, env, { resolveUnknown: true });
          const selectable = selectableAccounts(accounts);
          return res.status(200).json({ state: 'verified', permission:rec.scope === 'trade' ? 'trade' : 'view', live: selectable.filter((a) => linkedKind(a) === 'live').length,
            demo: selectable.filter((a) => linkedKind(a) === 'demo').length,
            accounts: selectable.map(a => ({ key:linkedKey(env, a, who.u), kind:linkedKind(a), tail:String(a.login||'').replace(/[^0-9]/g,'').slice(-4) || null })) });
        } catch { return res.status(502).json({ error: 'Could not verify the cTrader connection' }); }
      } catch { return res.status(503).json({ error: 'The cTrader connection could not be read' }); }
      finally { release(); }
    }
    if (b.action === 'obsidian-auto-record') {   // what V3 did: trades taken, signals skipped and why, the last check
      if (!req.headers.origin || !SES.sameOrigin(req)) return res.status(403).json({ error:'not allowed' });
      const who = await signedIn(req);
      if (!who || !ACC.ownerLevel(who)) return res.status(who ? 403 : 401).json({ error:'owner only' });
      if (who.u !== 'owner') return res.status(403).json({ error: NOT_YOURS });
      try {
        const record = d.v3Record ? await d.v3Record() : null;
        return record ? res.status(200).json(record) : res.status(503).json({ error:'V3 record is unavailable' });
      } catch { return res.status(503).json({ error:'V3 record is unavailable' }); }
    }
    if (['obsidian-auto-status','obsidian-auto-set','obsidian-auto-stop-all','obsidian-original-set','breakouts-set','obsidian-risk-set'].includes(b.action)) {
      if (!req.headers.origin || !SES.sameOrigin(req)) return res.status(403).json({ error:'not allowed' });
      const who = await signedIn(req);
      if (!who || !ACC.ownerLevel(who)) return res.status(who ? 403 : 401).json({ error:'owner only' });
      if (who.u !== 'owner') return res.status(403).json({ error: NOT_YOURS });
      if (!demoDb) return res.status(503).json({ error:'Demo controls are unavailable' });
      const switches = require('./_xy-demo'), original = require('./_obsidian-original-switches'), breakouts = original.breakouts, RK = require('./_obsidian-risk');
      // an account can be turned on only while the V3 market job is running (cloudflare/src/obsidian-v3-feed.mjs)
      const up = typeof d.verifyV3OrderReadiness === 'function' && (!d.v3JobAlive || await d.v3JobAlive() === true);
      const portfolioRisk=async state=>{
        const risk=await RK.all(demoDb);
        for(const row of Object.values(risk))delete row.v3;
        for(const a of state.enabled)for(const p of ['x','y'])if(a[p])(risk[a.key]??={})[p]=a[p].riskBps;
        return risk;
      };
      const publicState = async x => ({ epoch:x.epoch, stopped:x.stopped,
        enabled:x.enabled.map(a=>({key:a.key,kind:a.kind,x:!!a.x,y:!!a.y})), available:up,
        original:(await original.list(demoDb)).map(a=>({key:a.key,ref:a.ref,on:a.on,at:a.at})), breakouts:(await breakouts.list(demoDb)).map(a=>({key:a.key,ref:a.ref,on:a.on,at:a.at})), risk:await portfolioRisk(x), riskLimits:RK.LIM, riskDefaults:{x:25,y:25,original:50,breakouts:25} });
      try {
        if (b.action === 'obsidian-auto-stop-all') {   // every strategy; one that fails never keeps another on
          const [v3,...rest] = await Promise.allSettled([switches.stopAll(demoDb),original.stopAll(demoDb,Date.now()),breakouts.stopAll(demoDb,Date.now())]);
          if ([v3,...rest].some(x=>x.status!=='fulfilled')) throw Error('Stop All was not saved');
          return res.status(200).json(await publicState(v3.value));
        }
        if (b.action === 'obsidian-auto-status') {
          await switches.ensure(demoDb);
          return res.status(200).json(await publicState(await switches.state(demoDb)));
        }
        if (b.action === 'obsidian-risk-set') {   // the risk a trade of one demo account, for each strategy; one or more
          const want = ['x','y','original','breakouts'].filter(k=>b[k]!=null);
          if (!RK.keyOk(b.account)||b.kind!=='demo'||!want.length||want.some(k=>!RK.ok(b[k])))
            return res.status(400).json({error:`Risk must be between ${RK.LIM.min/100}% and ${RK.LIM.max/100}% a trade, on a demo account`});
          await switches.ensure(demoDb);
          let now=await switches.state(demoDb);
          let epoch=b.epoch;
          for(const k of want){
            if(k==='x'||k==='y'){
              if(epoch!==now.epoch)return res.status(409).json({error:'Settings changed. Refresh first.'});
              now=await switches.setRisk(demoDb,{key:b.account,plan:k,riskBps:b[k],epoch:now.epoch});
              if(!now)break;
              epoch=now.epoch;
            }
            await RK.set(demoDb,{key:b.account,strategy:k,bps:b[k],now:Date.now()});
          }
          if (!now) return res.status(409).json({error:'The switches were changing. Save the risk again.'});
          return res.status(200).json(await publicState(now));
        }
        if (!switches.keyOk(b.account)||!switches.kindOk(b.kind)||typeof b.enabled!=='boolean'||
            !Number.isSafeInteger(b.epoch)||b.epoch<0)
          return res.status(400).json({error:'Select a demo account'});
        if (b.action === 'obsidian-original-set' || b.action === 'breakouts-set') {   // the same steps for both
          const isB = b.action === 'breakouts-set', plan = isB ? breakouts : original;
          if (!b.enabled) { await plan.set(demoDb,{key:b.account,enabled:false,now:Date.now()}); return res.status(200).json(await publicState(await switches.state(demoDb))); }
          if (b.kind!=='demo') return res.status(400).json({error:(isB?'The breakouts':'Original')+' can be turned on for demo accounts only'});
          if (b.confirmation!=='DEMO') return res.status(400).json({error:'Confirm the account type'});
          await switches.ensure(demoDb);
          const now = await switches.state(demoDb);
          if (now.epoch!==b.epoch) return res.status(409).json({error:'Switch state changed. Review it before trying again.'});
          const link = await ownerLiveLink(deps.store,env);
          if (!link?.accessToken||link.scope!=='trade'||!link.exp||link.exp<=Date.now()) return res.status(409).json({error:'Reconnect cTrader with trading access first'});
          secrets.push(link.accessToken,link.refreshToken);
          const release=liveSlot(who.u); if (!release) return res.status(429).json({error:'Too many cTrader requests'});
          let account;
          try { account=selectableAccounts(await (d.readAccounts||readAccounts)(WS,link.accessToken,env,{resolveUnknown:true})).find(a=>linkedKind(a)==='demo'&&sameKey(linkedKey(env,a),b.account)); }
          finally { release(); }
          if (!account) return res.status(404).json({error:'This demo account is not linked'});
          await plan.set(demoDb,{key:b.account,accountId:String(account.id),enabled:true,now:Date.now()});
          // Stop All or a V3 switch pressed while cTrader was asked wins
          const after = await switches.state(demoDb);
          if (after.epoch!==b.epoch) { await plan.set(demoDb,{key:b.account,enabled:false,now:Date.now()}); return res.status(409).json({error:'Switch state changed. Review it before trying again.'}); }
          return res.status(200).json(await publicState(after));
        }
        if(!['x','y'].includes(b.plan)||b.kind!=='demo')return res.status(400).json({error:'Choose X or Y on a demo account.'});
        let riskBps, accountId, tooSmall=null;
        if (b.enabled) {
          // Production must wire a trusted verifier for the specific account's feed, execution and trade grant.
          // The current dashboard can turn accounts off, but cannot switch them on on its own.
          if (typeof d.verifyV3OrderReadiness !== 'function') return res.status(409).json({error:'Demo routing is not connected'});
          if (b.confirmation !== (b.kind==='live'?'LIVE':'DEMO')) return res.status(400).json({error:'Confirm the account type'});
          const ownerView = await ownerLiveLink(deps.store, env);
          if (!ownerView?.accessToken || ownerView.scope!=='trade' || !(ownerView.exp>Date.now()))
            return res.status(409).json({error:'Reconnect the selected account first'});
          secrets.push(ownerView.accessToken,ownerView.refreshToken);
          const release=liveSlot(who.u); if (!release) return res.status(429).json({error:'Too many cTrader requests'});
          try {
            const listed = selectableAccounts(await (d.readAccounts||readAccounts)(WS,ownerView.accessToken,env,{resolveUnknown:true}));
            const account = listed.find(a=>linkedKind(a)===b.kind && sameKey(linkedKey(env,a),b.account));
            if (!account) return res.status(404).json({error:'This account is not linked'});
            const ready = await d.verifyV3OrderReadiness({account,key:b.account,kind:b.kind,owner:who.u,revision:switches.REVISION,riskBps:RK.of(await RK.all(demoDb),b.account,b.plan)});
            if (ready?.ready!==true || !up || ready.riskBps!==b.riskBps || ready.kind!==b.kind || ready.key!==b.account ||
                !Number.isInteger(ready.riskBps)||ready.riskBps<1||ready.riskBps>50)
              return res.status(409).json({error:'Order routing is not ready for this account'});
            riskBps=ready.riskBps; accountId=String(account.id);
            tooSmall=Object.fromEntries(['gold','nasdaq'].map(k=>[k,Number.isSafeInteger(ready.tooSmall?.[k])?ready.tooSmall[k]:null]));
          } finally { release(); }
        }
        const updated = await switches.setAccount(demoDb,{key:b.account,kind:b.kind,enabled:b.enabled,
          epoch:b.epoch,accountId,riskBps,plan:b.plan,now:Date.now()});
        if (!updated) return res.status(409).json({error:'Switch state changed. Review it before trying again.'});
        return res.status(200).json({...await publicState(updated),...(tooSmall?{tooSmall}:{})});
      } catch { return res.status(503).json({error:'Could not verify or save demo controls'}); }
    }
    if (b.action === 'account-prefs') {
      if (!req.headers.origin || !SES.sameOrigin(req)) return res.status(403).json({error:'not allowed'});
      const who = await signedIn(req);
      if (!who || !ACC.ownerLevel(who)) return res.status(who ? 403 : 401).json({error:'owner only'});
      if (!demoDb) return res.status(503).json({error:'Settings unavailable'});
      const CT = require('./_chart-trade'), mine = ownTables(demoDb,who.u);
      const change = b.account !== undefined;
      if (change && (!CT.keyOk(b.account) || typeof b.label !== 'string' || b.label.length > 36 ||
          /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(b.label) ||
          (b.floor != null && (!Number.isFinite(b.floor) || b.floor <= 0 || b.floor > 1e15)) ||
          (b.dayBps != null && (!Number.isInteger(b.dayBps) || b.dayBps < 1 || b.dayBps > 10000))))
        return res.status(400).json({error:'Check the label and limits.'});
      const release = change && liveSlot(who.u);
      if (change && !release) return res.status(429).json({error:'Try saving again shortly.'});
      try {
        await demoDb.prepare('CREATE TABLE IF NOT EXISTS desk_account_prefs (username TEXT NOT NULL, account_key TEXT NOT NULL, label TEXT NOT NULL, floor REAL, day INTEGER, PRIMARY KEY(username,account_key))').run();
        const configs = await CT.list(mine);
        if (change) {
          const rec = await ownerLiveLink(deps.store,env,who.u);
          if (!rec?.accessToken || !(rec.exp > Date.now())) return res.status(403).json({error:'Reconnect cTrader first.'});
          const a = selectableAccounts(await (d.readAccounts || readAccounts)(WS,rec.accessToken,env,{resolveUnknown:true})).find(a=>sameKey(linkedKey(env,a,who.u),b.account));
          if (!a) return res.status(404).json({error:'Account no longer linked.'});
          const demo = linkedKind(a)==='demo';
          const writes = [demoDb.prepare('INSERT INTO desk_account_prefs(username,account_key,label,floor,day) VALUES(?,?,?,?,?) ON CONFLICT(username,account_key) DO UPDATE SET label=excluded.label'+
            (b.floor===undefined?'':',floor=excluded.floor')+(b.dayBps===undefined?'':',day=excluded.day')).bind(who.u,b.account,b.label.trim(),b.floor??null,demo?null:b.dayBps??null)];
          if (demo && b.dayBps !== undefined) {
            if (rec.scope !== 'trade' || !CT.between(b.dayBps,CT.LIM.day)) return res.status(400).json({error:'Demo daily limits require trading access and 0.5% to 10%.'});
            writes.push(mine.prepare('INSERT INTO chart_accounts(account_key,account_id,enabled,risk_bps,day_bps,changed_at) VALUES(?,?,0,?,?,?) ON CONFLICT(account_key) DO UPDATE SET day_bps=excluded.day_bps,changed_at=excluded.changed_at')
              .bind(b.account,String(a.id),CT.LIM.risk.def,b.dayBps,Date.now()));
          }
          await demoDb.batch(writes);
        }
        const rows = (await demoDb.prepare('SELECT account_key,label,floor,day FROM desk_account_prefs WHERE username=?').bind(who.u).all()).results || [];
        const prefs = new Map(rows.map(r=>[r.account_key,{key:r.account_key,label:r.label,floor:r.floor,day:r.day==null?null:r.day/100}]));
        for (const c of change ? await CT.list(mine) : configs) prefs.set(c.key,{...prefs.get(c.key),key:c.key,day:c.dayBps/100,on:c.on});
        return res.status(200).json({accounts:[...prefs.values()]});
      } catch { return res.status(503).json({error:'Could not sync settings. Retry shortly.'}); }
      finally { if (release) release(); }
    }
    if (['chart-accounts', 'chart-set', 'chart-preview', 'chart-send', 'chart-book', 'chart-manage', 'chart-master'].includes(b.action)) {   // trading from X Charts (api/_chart-trade.js): the owner, demo accounts only
      if (!req.headers.origin || !SES.sameOrigin(req)) return res.status(403).json({ error: 'not allowed' });
      const who = await signedIn(req);
      if (!who || !ACC.ownerLevel(who)) return res.status(who ? 403 : 401).json({ error: 'owner only' });
      if (!demoDb) return res.status(503).json({ error: 'Chart trading is unavailable' });
      const CT = require('./_chart-trade'), mine = ownTables(demoDb, who.u), CM = require('./_copy-master'), o = { market: b.market, side: b.side, kind: b.kind, entry: b.entry ?? null, stop: b.stop, target: b.target ?? null, px: b.px, ...(b.lots != null ? { lots: b.lots } : {}) };
      if (b.action === 'chart-preview' && !CT.wordsOk(o)) return res.status(400).json({ error: 'Choose a side and a stop. Every trade needs a stop.' });
      const tk = b.action === 'chart-send' ? typeof b.ticket === 'string' && b.ticket.length <= 4000 && verify(env, b.ticket) : null;
      if (b.action === 'chart-send' && (!tk || tk.k !== 'chart-trade' || tk.u !== who.u || !CT.wordsOk(tk.o))) return res.status(400).json({ error: 'The price check is over a minute old. Check the trade again.' });
      if (b.action === 'chart-manage' && !CT.expectedKeysOk(b.expectedKeys, b.act, b.account, b.expectedLots))
        return res.status(400).json({ error: 'Choose the reviewed copies of one ticket.' });
      if (b.action === 'chart-manage' && (!/^[A-Za-z0-9_-]{16}$/.test(typeof b.trade === 'string' ? b.trade : '') || !['close', 'close-open', 'cancel', 'half', 'breakeven', 'stop', 'edit'].includes(b.act) || (b.act === 'edit' && !CT.editOk(b)) || (b.act === 'stop' && !(typeof b.price === 'number' && Number.isFinite(b.price) && b.price > 0)) || (b.account != null && !CT.keyOk(b.account))))
        return res.status(400).json({ error: 'Choose a trade' });
      if (b.action === 'chart-set' && (!CT.keyOk(b.account) || typeof b.on !== 'boolean' || !CT.between(b.riskBps, CT.LIM.risk) || !CT.between(b.dayBps, CT.LIM.day)))
        return res.status(400).json({ error: `Risk is ${CT.LIM.risk.min / 100}% to ${CT.LIM.risk.max / 100}% a trade, the daily limit ${CT.LIM.day.min / 100}% to ${CT.LIM.day.max / 100}%` });
      if (b.action === 'chart-master' && b.account !== null && !CT.keyOk(b.account)) return res.status(400).json({ error: 'Choose an account' });
      if ((b.action === 'chart-set' || b.action === 'chart-master') && b.expectedSettings !== undefined &&
          (typeof b.expectedSettings !== 'string' || !/^[A-Za-z0-9_-]{22}$/.test(b.expectedSettings)))
        return res.status(400).json({ error: 'Check the demo account settings again.' });
      const release = liveSlot(who.u); if (!release) return res.status(429).json({ error: 'Too many cTrader requests' });
      try {
        const rec = await ownerLiveLink(deps.store, env, who.u);
        if (!rec?.accessToken || !(rec.exp > Date.now()) || rec.scope !== 'trade') return res.status(200).json({ state: 'reconnect' });
        secrets.push(rec.accessToken, rec.refreshToken);
        const head = await CM.get(mine), x = { db: mine, master: head && head.key, WS, env, token: rec.accessToken, timing: d.chartTiming, timeout: d.chartTimeout };
        const listed = async () => {
          const linked = selectableAccounts(await (d.readAccounts || readAccounts)(WS, rec.accessToken, env, { resolveUnknown: true }));
          const saved = new Map((await CT.list(mine)).map(a => [a.key, a]));
          return linked.map(a => { const key = linkedKey(env, a, who.u), s = saved.get(key), demo = linkedKind(a) === 'demo';
            return { id: String(a.id), login: String(a.login || '').replace(/[^0-9]/g, ''), key, kind: linkedKind(a), tail: String(a.login || '').replace(/[^0-9]/g, '').slice(-4) || null, on: demo && !!s && s.on, riskBps: s ? s.riskBps : CT.LIM.risk.def, dayBps: s ? s.dayBps : CT.LIM.day.def }; }); };
        // Cover the whole demo list so the same suffix cannot silently resolve to a different account.
        // Copier heartbeat and broker ordering do not affect a settings review.
        const settingsVersion = (accounts, m) => {
          const rows = accounts.filter(a => a.kind === 'demo').map(a => [a.key, a.tail, a.on, a.riskBps, a.dayBps])
            .sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
          return fpOf(env, JSON.stringify(['chart-settings', who.u, m?.key || null, rows]));
        };
        const reviewedMaster = async accounts => {
          if (b.expectedSettings === undefined) return head;
          const m = await CM.get(mine);
          if (!sameKey(b.expectedSettings, settingsVersion(accounts, m)))
            throw Object.assign(Error('Changed demo settings'), { chartConflict: true, say: 'Demo settings changed. Review the accounts again.' });
          return m;
        };
        // the master (api/_copy-master.js): which account, when the copier last looked, what stops it, and whether a bot is on there
        const open = async (l) => { const m = await CM.get(mine), here = m && l.some(a => a.key === m.key && a.on);
          return { state: 'ok', settingsVersion: settingsVersion(l, m), limits: CT.LIM, accounts: l.map(({ id, login, ...a }) => a), master: here ? { key: m.key, seen: m.seen, note: m.note, since: m.since, bots: (await CM.botKinds(mine, m, env)).size > 0 } : null }; };
        if (b.action === 'chart-accounts') return res.status(200).json(await open(await listed()));
        if (b.action === 'chart-set') {
          const l = await listed(), master = await reviewedMaster(l);
          const a = l.find(y => sameKey(y.key, b.account)); if (!a) return res.status(404).json({ error: 'This account is not linked' });
          if (a.kind !== 'demo') return res.status(403).json({ error: 'Chart trading is for demo accounts only' });
          if (b.on && !a.on) {
            if (l.filter(y => y.on).length >= CT.LIM.accounts) return res.status(409).json({ error: `At most ${CT.LIM.accounts} accounts` });
            await CT.verify(x, a.id);
            if (b.expectedSettings !== undefined) await reviewedMaster(await listed());
          }
          await CT.set(mine, { key: a.key, accountId: a.id, on: b.on, riskBps: b.riskBps, dayBps: b.dayBps, now: Date.now() });
          if (!b.on && master && sameKey(master.key, a.key)) await CM.clear(mine);
          return res.status(200).json(await open(l.map(y => (y.key === a.key ? { ...y, on: b.on, riskBps: b.riskBps, dayBps: b.dayBps } : y))));
        }
        if (b.action === 'chart-master') {   // null = no master
          const l = await listed(); await reviewedMaster(l);
          if (b.account === null) { await CM.clear(mine); return res.status(200).json(await open(l)); }
          const a = l.find(y => sameKey(y.key, b.account)); if (!a) return res.status(404).json({ error: 'This account is not linked' });
          if (a.kind !== 'demo') return res.status(403).json({ error: 'Chart trading is for demo accounts only' });
          if (!a.on) {
            if (l.filter(y => y.on).length >= CT.LIM.accounts) return res.status(409).json({ error: `At most ${CT.LIM.accounts} accounts` });
            await CT.verify(x, a.id);
            if (b.expectedSettings !== undefined) await reviewedMaster(await listed());
            await CT.set(mine, { key: a.key, accountId: a.id, on: true, riskBps: a.riskBps, dayBps: a.dayBps, now: Date.now() });
          }
          await CM.choose(mine, { key: a.key, accountId: a.id, login: a.login, now: Date.now() });
          return res.status(200).json(await open(l.map(y => (y.key === a.key ? { ...y, on: true } : y))));
        }
        // Typed lots apply only to the master when there is one. Bind its role
        // and the sizing settings of each approved copy, without exposing account IDs.
        const sizing = (accounts, keys, master) => {
          const rows = accounts.filter(a => a.on && keys.includes(a.key))
            .map(a => [a.key, a.accountId, a.riskBps, a.dayBps]).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
          return fpOf(env, JSON.stringify(['chart-sizing', master || null, rows]));
        };
        const checkSizing = async (accounts, keys, expected) => {
          const master = (await CM.get(mine))?.key || null;
          if (master !== (x.master || null) || !expected || sizing(accounts, keys, master) !== expected)
            throw Object.assign(Error('Changed trade settings'), { chartConflict: true, say: 'The demo accounts or sizing settings changed. Check the size again.' });
        };
        if (b.action === 'chart-preview') {
          let checked;
          const plans = await CT.preview({ ...x, captureSizing: accounts => { checked = accounts; } }, o);
          const all = plans.filter(p => p.ok).map(p => p.key), keys = !x.master || all.includes(x.master) ? all : [];
          if (!keys.length) return res.status(200).json({ state: 'ok', plans });
          const config = sizing(checked, keys, x.master);
          await checkSizing(await CT.list(mine), keys, config);
          const ticket = sign(env, { k: 'chart-trade', u: who.u, id: crypto.randomBytes(12).toString('base64url'), o, keys, config, exp: Date.now() + CT.LIM.ticketMs });
          return res.status(200).json({ state: 'ok', plans, ticket });
        }
        if (b.action === 'chart-send') {
          const bound = { ...x, checkSizing: accounts => checkSizing(accounts, tk.keys, tk.config) };
          return res.status(200).json({ state: 'ok', results: await CT.submit(bound, tk.o, tk.id, tk.keys) });
        }
        if (b.action === 'chart-manage') {
          // Avoid simultaneous confirmations in this worker. Independent workers
          // still rely on the broker volume checks in CT.manage.
          const review = b.expectedLots && who.u + ':' + b.trade;
          if (review && reviewedPositions.has(review)) return res.status(409).json({ error: 'This ticket is already being updated. Check Open.' });
          if (review) reviewedPositions.add(review);
          try {
            const results = await CT.manage(x, { ticket: b.trade, act: b.act, price: b.price, key: b.account, expectedKeys: b.expectedKeys,
              expectedLots: b.expectedLots, entry: b.entry, stop: b.stop, target: b.target });
            return res.status(200).json({ state: 'ok', results });
          } finally { if (review) reviewedPositions.delete(review); }
        }
        return res.status(200).json({ state: 'ok', ...await CT.book(x), missed: [...await CM.left(mine, Date.now()), ...await CM.skipped(mine, Date.now())].sort((p, q) => q.at - p.at).slice(0, 10) });
      } catch (e) { return res.status(e.chartConflict ? 409 : 502).json({ error: e.say || 'cTrader could not be read' }); }
      finally { release(); }
    }
    if (b.action === 'guard-get' || b.action === 'guard-set') {   // the alert for risky trades, and the owner's daily loss limit for the demo bots (api/_bot-guard.js)
      if (!req.headers.origin || !SES.sameOrigin(req)) return res.status(403).json({ error: 'not allowed' });
      const who = await signedIn(req), G = require('./_bot-guard'); if (!who || !ACC.ownerLevel(who)) return res.status(who ? 403 : 401).json({ error: 'owner only' });
      if (!demoDb) return res.status(503).json({ error: 'Alerts are unavailable' }); const boss = who.u === 'owner', o = { bigBps: b.bigBps, brakeBps: boss ? b.brakeBps : 0 };
      if (b.action === 'guard-set' && !G.setOk(o)) return res.status(400).json({ error: `The alert is ${G.LIM.big.min / 100}% to ${G.LIM.big.max / 100}%, the daily limit ${G.LIM.brake.min / 100}% to ${G.LIM.brake.max / 100}%, or off` });
      try { if (b.action === 'guard-set') await G.set(demoDb, who.u, o); return res.status(200).json({ ...await G.get(demoDb, who.u), brake: boss, limits: G.LIM, held: boss ? (await G.held(demoDb)).map(a => ({ key: a.key, lostBps: a.lostBps })) : [] }); }
      catch (e) { return res.status(503).json({ error: 'Could not be saved. Try again.' }); }
    }
    if (b.action === 'obsidian-v3-all') {   // every linked account at once, as server-sent events (the Live page's "All accounts"); read messages only
      if (!req.headers.origin || !SES.sameOrigin(req)) return res.status(403).json({ error: 'not allowed' });
      const who = await signedIn(req);
      if (!who || !ACC.ownerLevel(who)) return res.status(who ? 403 : 401).json({ error: 'owner only' });
      const release = liveSlot(who.u);
      if (!release) return res.status(429).json({ error: 'Too many live views are open: close another tab' });
      let hb = null;
      try {
        const rec = await ownerLiveLink(deps.store, env, who.u);
        if (!rec?.accessToken) return res.status(200).json({ state:'not-linked' });
        if (rec.exp && rec.exp <= Date.now()) return res.status(200).json({ state:'reconnect' });
        secrets.push(rec.accessToken, rec.refreshToken);
        const listed = selectableAccounts(await (d.readAccounts || readAccounts)(WS, rec.accessToken, env, { resolveUnknown:true })).filter(linkedKind);
        const pick = listed.slice(0, ALL_MAX), of = new Map(pick.map(a => [String(a.id), a]));
        const ac = new AbortController(); req.on && req.on('close', () => ac.abort());
        res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
        const out = (t) => { try { res.write(t); } catch (e) { ac.abort(); } };
        hb = setInterval(() => out('event: hb\ndata: 1\n\n'), 15e3);
        // an account leaves here as its page key: no broker account number, no token
        const clean = (a) => { const x = of.get(String(a.id)); return { key:linkedKey(env, x, who.u), kind:linkedKind(x), tail:String(x.login||'').replace(/[^0-9]/g,'').slice(-4)||null,
          currency:a.currency ?? null, balance:a.balance ?? null, floating:a.floating ?? null, equity:a.equity ?? null, today:a.today ?? null, positions:(a.positions || []).map(p => ({ ...p, ref:positionRef(env, p.id), id:undefined })), ...(a.error ? { error:true } : {}) }; };
        await (d.liveStream || liveStream)({ env, WS, accessToken: rec.accessToken, accounts: pick.map(a => ({ ...a, id:String(a.id), live:linkedKind(a) === 'live' })), signal: ac.signal, detail: true,
          life: d.liveLife, emitMs: d.liveEmit || 1000, pnlMs: d.livePnl, write: (o) => out(`data: ${JSON.stringify({ state:'verified', more:listed.length - pick.length, at:o.at, accounts:o.accounts.map(clean) })}\n\n`) });
        try { res.end(); } catch (e) {}
        return;
      } catch (e) {
        if (!hb) return res.status(502).json({ error:'Could not read the cTrader accounts' });
        try { res.write('event: error\ndata: 1\n\n'); res.end(); } catch (x) {}
        return;
      } finally { clearInterval(hb); release(); }
    }
    if (b.action === 'obsidian-v3-account' || b.action === 'obsidian-v3-journal') {
      if (!req.headers.origin || !SES.sameOrigin(req)) return res.status(403).json({ error: 'not allowed' });
      const who = await signedIn(req);
      if (!who || !ACC.ownerLevel(who)) return res.status(who ? 403 : 401).json({ error: 'owner only' });
      if (typeof b.account !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(b.account))
        return res.status(400).json({ error: 'Select a linked cTrader account' });
      const release = liveSlot(who.u);
      if (!release) return res.status(429).json({ error: 'Too many cTrader requests' });
      const forJournal = b.action === 'obsidian-v3-journal';
      try {
        // Read-only broker messages. No token writes or cross-account fallback.
        const rec = await ownerLiveLink(deps.store, env, who.u);
        if (!rec?.accessToken) return res.status(200).json({ state:'not-linked' });
        if (rec.exp && rec.exp <= Date.now()) return res.status(200).json({ state:'reconnect' });
        secrets.push(rec.accessToken, rec.refreshToken);
        const listed = selectableAccounts(await (d.readAccounts || readAccounts)(WS, rec.accessToken, env, { resolveUnknown:true }));
        const choice = listed.find(a => sameKey(linkedKey(env,a,who.u),b.account));
        if (!choice) return res.status(404).json({ error:'The selected account is no longer linked' });
        const r = await (d.readAccount || readAccount)(env, WS, rec.accessToken, choice, { days:forJournal ? 90 : 30, reportCoverage:true });
        if (forJournal) {
          // Preserve the existing account:position key so saved journal notes still merge with broker trades.
          const account = { id:String(choice.id), login:String(choice.login||'').replace(/[^0-9]/g,'').slice(-4) || null,
            live:linkedKind(choice) === 'live', currency:/^[A-Z]{3}$/.test(r.account?.currency||'') ? r.account.currency : null };
          const all = Array.isArray(r.history) ? r.history : [];
          return res.status(200).json({ state:'verified', account, historyComplete:r.historyComplete === true,
            history:all.filter(h=>/^[0-9]{1,20}$/.test(h.positionId||'')).map(({positionId,symbol,side,lots,entry,exit,openedAt,closedAt,gross,swap,commission,net})=>
              ({positionId,symbol,side,lots,entry,exit,openedAt,closedAt,gross,swap,commission,net})) });
        }
        const open = r.open || [], orders = r.orders || [], history = r.history || [];
        const statsComplete = r.historyComplete === true && history.every(h => Number.isFinite(h.net));
        const netClosed = statsComplete ? history.reduce((sum,h) => sum+h.net,0) : null;
        const profitable = statsComplete && history.length ? 100*history.filter(h => h.net>0).length/history.length : null;
        const currency = /^[A-Z]{3,8}$/.test(r.account?.currency || '') ? r.account.currency : null;
        // This is cumulative closed P&L, not equity or a balance reconstruction.
        const endDay = Math.floor(Date.parse(r.at) / 86400e3), daily = new Map();
        let closedCurve = [];
        if (statsComplete && history.length && Number.isFinite(endDay)) {
          for (const h of history) {
            const day = Math.floor(Date.parse(h.closedAt) / 86400e3);
            if (day >= endDay-30 && day <= endDay) daily.set(day,(daily.get(day)||0)+h.net);
          }
          let cum = 0;
          closedCurve = Array.from({length:31}, (_,i) => +(cum += daily.get(endDay-30+i)||0).toFixed(6));
        }
        return res.status(200).json({
          state:'verified', account:{ kind:linkedKind(choice), tail:String(choice.login||'').replace(/[^0-9]/g,'').slice(-4)||null, currency },
          balance:r.balance, floating:r.floating, equity:r.equity, openCount:open.length, pendingCount:orders.length,
          closedCount:r.historyComplete === true ? history.length : null, netClosed, profitable, days:30, at:r.at,
          historyComplete:r.historyComplete === true, closedCurve,
          positions:open.slice(0,50).map(({id,symbol,side,lots,entry,sl,tp,pnl,openedAt})=>({ref:positionRef(env,id),symbol,side,lots,entry,sl,tp,pnl,openedAt})),
          closes:history.map(({symbol,side,lots,entry,exit,openedAt,closedAt,net})=>({symbol,side,lots,entry,exit,openedAt,closedAt,net}))
        });
      } catch { return res.status(502).json({ error:'Could not read this cTrader account' }); }
      finally { release(); }
    }
    if (b.action === 'session') {
      const secs = G.wait(req); if (secs) return G.tooMany(res, secs);   // password guessing (api/_guard.js)
      // 10 Dec 2026 (security pass): this was a second password check that needed no sign-in and, for the owner's password, no username
      // (it answered with the owner's link token whatever user was named): sign-in with a password alone had not really gone. Now the
      // caller must already be signed in, and the password must be that same account's (it re-confirms, it does not log anyone in).
      const me = await (d.who || ((r) => S.fromRequest(r, env, S.defaultDeps(env), { cacheMs: 60e3 })))(req).catch(() => null);
      if (!me) return res.status(401).json({ error: 'Please sign in first' });
      const who = await identify(deps, b.user, b.pw); if (!who || who.u !== me.u) { G.failed(req); return res.status(403).json({ error: 'Password not accepted' }); }
      return res.status(200).json({ session: sign(env, { k: 'sess', u: who.u, f: fpOf(env, who.h), exp: Date.now() + 30 * 86400e3 }), user: who.u });
    }
    const ses = verify(env, b.session);
    if (!ses || ses.k !== 'sess' || !(await current(env, deps, ses))) return res.status(401).json({ error: 'Please confirm your password again' });
    if (b.action === 'start') {
      const state = crypto.randomBytes(24).toString('base64url');
      res.setHeader('Set-Cookie', `${COOKIE}=${encodeURIComponent(sign(env, { k: 'link', state, u: ses.u, f: ses.f, exp: Date.now() + 15 * 60e3 }))}; Path=/api/ctrader-link; Max-Age=900; HttpOnly; Secure; SameSite=Lax`);
      const q = new URLSearchParams({ client_id: env.CTRADER_CLIENT_ID, redirect_uri: redirectUri(env, req), scope: 'accounts', product: 'web', state });
      return res.status(200).json({ url: `https://id.ctrader.com/my/settings/openapi/grantingaccess/?${q}` });
    }
    if (b.action === 'start-trade') {
      let { tail, by, refused } = await tradeRule(deps, ses.u);
      if (refused || !by) return res.status(403).json({ error: 'trading access is not open to this account' });
      if (by === 'self') {   // the member names their own live login's last digits (kept until they name others)
        const want = String(b.tail == null ? '' : b.tail).trim();
        if (want) { if (!TAIL_RE.test(want)) return res.status(400).json({ error: 'Type the last 3 to 6 digits of your live cTrader login' }); if (want !== tail) await deps.store.set('trade-want-' + ses.u, { tail: want, at: new Date().toISOString() }); tail = want; }
      }   // no digits named: the account is the ONE live account the member ticks on cTrader's page (read at the approval, below)
      const state = crypto.randomBytes(24).toString('base64url');
      res.setHeader('Set-Cookie', `${COOKIE}=${encodeURIComponent(sign(env, { k: 'trade', state, u: ses.u, f: ses.f, exp: Date.now() + 15 * 60e3 }))}; Path=/api/ctrader-link; Max-Age=900; HttpOnly; Secure; SameSite=Lax`);
      const q = new URLSearchParams({ client_id: env.CTRADER_CLIENT_ID, redirect_uri: redirectUri(env, req), scope: 'trading', product: 'web', state });
      return res.status(200).json({ url: `https://id.ctrader.com/my/settings/openapi/grantingaccess/?${q}`, tail: tail || null });
    }
    if (b.action === 'trade-info') { const r = await tradeRule(deps, ses.u); return res.status(200).json({ allowed: !!r.by && !r.refused, tail: r.tail, by: r.by }); }   // shows the Profile card to an allowed member
    // The member's own accounts on the trading card (2 Dec 2026, owner: "it should show the acc data aswell as soon login such
    // balance which account open trades and pnl history, and a button to place a random test trade ... he can choose which
    // account"). Read with the member's own trading approval, read messages only (READ_ONLY); logins are never returned, only
    // the kind and last digits. `light` skips the broker and returns only the loop's own results (check, test trade).
    if (b.action === 'trade-account' || b.action === 'trade-test') {
      const rule = await tradeRule(deps, ses.u); if (rule.refused || !rule.by) return res.status(403).json({ error: 'trading access is not open to this account' });
      const rec = await deps.store.get('trade-' + ses.u); if (!rec || !rec.box) return res.status(200).json({ approved: false });
      const accs = tradeAccounts(ses.u, rec.box);
      if (b.action === 'trade-test') {
        const a = accs.find((x) => x.key === String(b.account || '')); if (!a) return res.status(400).json({ error: 'Choose one of your connected accounts' });
        let tests = null; try { tests = await deps.store.get('trade-test-' + ses.u); } catch (e) {} tests = tests && typeof tests === 'object' ? tests : {};
        const now = d.now ? d.now() : Date.now(), last = Date.parse(tests[a.key] || 0);
        if (now - last < TEST_GAP_MS) return res.status(429).json({ error: 'A test trade was asked for a moment ago: wait a minute' });
        const asked = new Date(now).toISOString(), keep = {}; for (const x of accs) if (tests[x.key]) keep[x.key] = tests[x.key];
        await deps.store.set('trade-test-' + ses.u, { ...keep, [a.key]: asked });
        console.log(`[ctrader-link] test trade asked by ${ses.u} (${a.live ? 'live' : 'demo'})`);
        return res.status(200).json({ asked, account: a.key });
      }
      let tests = null; try { tests = await deps.store.get('trade-test-' + ses.u); } catch (e) {} tests = tests && typeof tests === 'object' ? tests : {};
      const readCouncil = d.readCouncil || ((p) => require('./data').readFile(p, env, deps.fetch));
      const loopOf = async (a) => { try { const r = await readCouncil(`live/${a.sub}/obsidian.json`); if (!r || !r.ok) return {}; const J = JSON.parse(r.buf.toString('utf8'));
        return { check: J.check && J.check.approvalAt === rec.box.at ? { at: J.check.at, ok: !!J.check.ok, why: J.check.why || null } : null, test: J.testTrade ? { want: J.testTrade.want, at: J.testTrade.at, ok: !!J.testTrade.ok, market: J.testTrade.market || null, opened: J.testTrade.opened || null, closed: J.testTrade.closed || null, why: J.testTrade.why || null } : null }; } catch (e) { return {}; } };
      let tok = null, list = null, listWhy = null;
      if (!b.light) {
        if (!WS && !d.readAccounts) return res.status(500).json({ error: 'WebSocket is not available on this server' });
        try { tok = councilOpen(rec.box, env); secrets.push(tok.accessToken, tok.refreshToken); list = await (d.readAccounts || readAccounts)(WS, tok.accessToken, env); }
        catch (e) { listWhy = 'cTrader did not answer with your accounts just now'; }
      }
      const out = await Promise.all(accs.map(async (a) => {
        const base = { key: a.key, tail: a.tail, live: a.live, asked: tests[a.key] || null, ...(await loopOf(a)) };
        if (b.light) return base;
        if (!list) return { ...base, error: listWhy };
        const m = list.filter((x) => x.live === a.live && String(x.login || '').endsWith(a.tail));
        if (m.length !== 1) return { ...base, error: 'this account is not in your approval any more: connect again' };
        try { const r = await (d.readAccount || readAccount)(env, WS, tok.accessToken, m[0], { days: 30, reportCoverage: true });
          return { ...base, broker: m[0].broker || null, currency: r.account.currency, balance: r.balance, floating: r.floating, equity: r.equity, open: r.open.slice(0, 50), orders: r.orders.slice(0, 50),
            history: r.history.slice(0, 60), closedN: r.history.length, closedNet: +r.history.reduce((s2, h) => s2 + (h.net || 0), 0).toFixed(2), ...(r.historyComplete === false ? { cut: true } : {}), days: r.days, at: r.at }; }
        catch (e) { return { ...base, error: 'this account could not be read just now' }; }
      }));
      return res.status(200).json({ approved: true, at: rec.box.at || null, accounts: out });
    }
    if (b.action === 'unlink') { await deps.store.del(ses.u); return res.status(200).json({ linked: false }); }
    if (b.action === 'summary') {
      const rec = await freshTokens(env, deps, ses.u); if (!rec) return res.status(200).json({ linked: false });
      secrets.push(rec.accessToken, rec.refreshToken);
      if (!WS) return res.status(500).json({ error: 'WebSocket is not available on this server' });
      const accounts = await readAccounts(WS, rec.accessToken, env);
      if (!accounts.length) return res.status(200).json({ linked: true, accounts: [], error: 'No cTrader accounts were shared with this link' });
      const acc = accounts.find((a) => a.id === String(b.account || '')) || accounts.find((a) => a.live) || accounts[0];
      const data = await readAccount(env, WS, rec.accessToken, acc, { days: b.days, reportCoverage: true });   // the Journal says when the broker cut the history (23 Dec 2026)
      return res.status(200).json({ linked: true, linkedAt: rec.linkedAt || null, accounts, ...data });
    }
    if (b.action === 'balances') {
      const rec = await freshTokens(env, deps, ses.u); if (!rec) return res.status(200).json({ linked: false });
      secrets.push(rec.accessToken, rec.refreshToken);
      if (!WS) return res.status(500).json({ error: 'WebSocket is not available on this server' });
      const accounts = await readAccounts(WS, rec.accessToken, env);
      // one account that cannot be read (a closed account, a broker hiccup) is marked, never fails the others
      const list = await Promise.all(accounts.slice(0, BALANCE_MAX).map((a) => readBalance(env, WS, rec.accessToken, a).catch(() => ({ ...a, error: 'could not be read' }))));
      return res.status(200).json({ linked: true, accounts: list, more: Math.max(0, accounts.length - BALANCE_MAX), at: new Date().toISOString() });
    }
    if (b.action === 'live') {   // server-sent events: { accounts, at } whenever a figure changes, `hb` every 15 s, ends after 270 s
      const rec = await freshTokens(env, deps, ses.u); if (!rec) return res.status(200).json({ linked: false });
      secrets.push(rec.accessToken, rec.refreshToken);
      if (!WS) return res.status(500).json({ error: 'WebSocket is not available on this server' });
      const accounts = await readAccounts(WS, rec.accessToken, env);
      if (!accounts.length) return res.status(200).json({ linked: true, accounts: [] });
      const slot = liveSlot(ses.u); if (!slot) return res.status(429).json({ error: 'Too many live views are open: close another tab' });
      const ac = new AbortController(); req.on && req.on('close', () => ac.abort());
      res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
      const out = (t) => { try { res.write(t); } catch (e) { ac.abort(); } };
      out('retry: 2000\n\n');
      const more = Math.max(0, accounts.length - BALANCE_MAX), hb = setInterval(() => out('event: hb\ndata: 1\n\n'), 15e3);
      try { await (d.liveStream || liveStream)({ env, WS, accessToken: rec.accessToken, accounts: accounts.slice(0, BALANCE_MAX), signal: ac.signal, detail: true, life: d.liveLife, emitMs: d.liveEmit, pnlMs: d.livePnl,
        write: (o) => out(`data: ${JSON.stringify({ linked: true, more, ...o })}\n\n`) }); }
      catch (e) { out(`event: error\ndata: ${JSON.stringify({ error: 'the live figures stopped' })}\n\n`); }
      finally { clearInterval(hb); slot(); try { res.end(); } catch (e) {} }
      return;
    }
    return res.status(400).json({ error: 'unknown action' });
  } catch (e) {
    let msg = String((e && e.message) || e);
    for (const v of secrets) if (v && String(v).length >= 4) msg = msg.split(String(v)).join('***');
    console.error(`[ctrader-link] ${msg}`);
    // the reason, scrubbed of every secret in play, goes back to the page so a member can report it (30 Nov 2026)
    return req.method === 'GET' ? res.redirect(302, page('ct=failed&why=' + encodeURIComponent(msg.replace(/[^A-Za-z0-9 .:_-]/g, '').slice(0, 90)))) : res.status(e && e.status === 503 ? 503 : 502).json({ error: msg });
  }
}
module.exports = (req, res) => handle(req, res);
module.exports.handle = handle;
module.exports.readOwnerV3DemoGrant = readOwnerV3DemoGrant;
// the copier's approval (api/_copy-master.js, demo server only): the owner's own trade grant, or null
module.exports.ownTables = ownTables;
module.exports.readGuard = readGuard;
module.exports.readBotHistory = readBotHistory;
module.exports.readOwnerTradeToken = async (env = process.env, backend, u = 'owner') => { const g = await ownerLiveLink(backend || store(env), env, u); return g && g.accessToken && g.scope === 'trade' && g.exp > Date.now() ? g.accessToken : null; };
module.exports.readOwnerDemoProbe = readOwnerDemoProbe;
module.exports._t = { originalKey, settingsKey, v3BalanceNeeded, readOwnerDemoProbe, linkedKey, placeDemoTest, claimDemoTest, liveSlot, LIVE_MAX, readBalance, BALANCE_MAX, liveStream, tradeAccounts, councilOpen, tradeRule, scopeOf, tradeCheck, TRADE_MEMBERS, tradeTail, membersKey, boxKey, councilSeal, sign, verify, seal, unseal, builtInUsers, identify, current, blobUsers, same, fpOf, readAccount, readAccounts, session, READ_ONLY, PT, HOSTS };

// Called only by the authenticated, allowlisted tester endpoint. No order messages.
async function testerTicks(env,u,symbol,from,WS=globalThis.WebSocket){
  const end=from+90*60000;
  if(typeof symbol!=='string'||!/^[A-Za-z0-9_.-]{1,32}$/.test(symbol)||!Number.isSafeInteger(from)||from%60000||from<1577836800000||end>Date.now())throw Error('window');
  const rec=await freshTokens(env,{store:store(env),fetch},u);
  if(!rec)return {error:'Connect a read-only cTrader account first.'};
  const accounts=await readAccounts(WS,rec.accessToken,env);
  const acc=accounts.find(a=>a.live)||accounts[0];
  if(!acc)return {error:'No linked account is available.'};
  const s=session(WS,acc.live?HOSTS.live:HOSTS.demo),ctidTraderAccountId=Number(acc.id);
  try{
    await s.send(PT.APP_AUTH_REQ,{clientId:env.CTRADER_CLIENT_ID,clientSecret:env.CTRADER_CLIENT_SECRET});
    await s.send(PT.ACCOUNT_AUTH_REQ,{ctidTraderAccountId,accessToken:rec.accessToken});
    const list=await s.send(PT.SYMBOLS_LIST_REQ,{ctidTraderAccountId});
    const item=(list.symbol||[]).find(v=>String(v.symbolName).toUpperCase()===symbol.toUpperCase());
    if(!item)return {error:'Use the exact symbol name from your first linked live account, or demo if no live account is linked.'};
    const events=[];
    let count=0;
    async function page(type,a,b){
      if(++count>48)throw Error('limit');
      if(count>1)await new Promise(resolve=>setTimeout(resolve,260));
      const r=await s.send(PT.GET_TICKDATA_REQ,{ctidTraderAccountId,symbolId:Number(item.symbolId),type,fromTimestamp:a,toTimestamp:b});
      if(r.hasMore){
        if(a>=b)throw Error('truncated');
        const mid=Math.floor((a+b)/2);
        await page(type,a,mid);await page(type,mid+1,b);return;
      }
      let time=0,price=0;
      for(const d of r.tickData||[]){
        time+=Number(d.timestamp);price+=Number(d.tick);
        if(!Number.isSafeInteger(time)||time<a||time>b||!Number.isSafeInteger(price)||price<=0||events.length>=200000)throw Error('bad tick');
        events.push([time,type,price]);
      }
    }
    for(const type of [1,2])await page(type,from-60000,end-1);
    const csv=pairTicks(events,from);
    return {csv,symbol:item.symbolName,source:acc.live?'Live':'Demo'};
  }finally{s.close();}
}
function pairTicks(events,from){
  events.sort((a,b)=>a[0]-b[0]);
  const rows=['time_ms,bid,ask'],sides=[];
  for(let i=0;i<events.length;i++){
    const [time,type,price]=events[i];sides[type]=price;
    if(events[i+1]?.[0]===time||time<from||!sides[1]||!sides[2])continue;
    if(sides[1]>sides[2])throw Error('crossed quote');
    rows.push([time,sides[1]/100000,sides[2]/100000].join(','));
  }
  return rows.join('\n');
}
module.exports.testerTicks=testerTicks;
module.exports.pairTicks=pairTicks;
