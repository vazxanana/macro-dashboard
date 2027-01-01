// Trading from X Charts (24 Dec 2026, owner: "i want to be able to trade my accounts from charts pro, all connected by inside copy
// trader managing the risk"). One ticket on the chart is copied to every linked DEMO account the owner switched on; each copy is sized
// by that account's own risk a trade and refused when it could take the account past its own daily loss limit.
// - Demo only: this file knows the broker's demo server and no other, and an account the broker calls live is never signed in.
// - Every order carries its stop. A filled copy found without one is closed at once. A stop can only be moved closer, never away.
// - A size is never rounded up: under the broker's smallest order the account is left out, with the balance it would need.
// - Orders carry no label, comment or client id. "Now" is a LIMIT order a little past the price, for a minute at most: the three bots use
//   market-range, market and stop orders (council/order-kind.mjs). A waiting order is a limit, or a STOP order when its entry is beyond the
//   price: the breakout bot, which uses that type too, knows its own by the broker's ids or by the exact levels of its day.
// - A size typed by hand ("lots") is used as it is, but never above the most an account may risk here (LIM.risk.max) nor its daily limit.
// - Only what was opened here can be closed or changed here.
'use strict';
const L = require('./_ct-live');
const HOST = 'wss://demo.ctraderapi.com:5036';
const T = Object.freeze({ app: 2100, auth: 2102, order: 2106, cancel: 2108, change: 2109, amend: 2110, close: 2111, assets: 2112, symbols: 2114, detail: 2116, convert: 2118,
  trader: 2121, book: 2124, exec: 2126, spots: 2127, spot: 2131, orderError: 2132, deals: 2133, orders: 2175, accounts: 2149, pnl: 2187 });
const WRITES = new Set([T.order, T.cancel, T.change, T.amend, T.close]), READS = new Set([T.app, T.auth, T.assets, T.symbols, T.detail, T.convert, T.trader, T.book, T.spots, T.deals, T.orders, T.accounts, T.pnl]);
const ERRORS = new Set([50, 2132, 2142]), GONE = new Set([2147, 2148, 2164]);
const LIM = Object.freeze({ risk: { min: 5, max: 100, def: 25 }, day: { min: 50, max: 1000, def: 300 }, accounts: 12, ticketMs: 60e3 });
const SIDE = { buy: 1, sell: 2 }, sideOf = (v) => (v === 2 || v === 'SELL' ? 'sell' : v === 1 || v === 'BUY' ? 'buy' : null);
const keyOk = (k) => typeof k === 'string' && /^[A-Za-z0-9_-]{43}$/.test(k), idOk = (n) => typeof n === 'string' && /^[1-9][0-9]{0,15}$/.test(n) && Number.isSafeInteger(+n);
const pos = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0, between = (n, l) => Number.isSafeInteger(n) && n >= l.min && n <= l.max;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const why = (text) => Object.assign(new Error(text), { say: text });

// ---- the arithmetic (pure) ----
// brokers' own names for a chart market, first match wins; a currency pair is its own name
const ALIAS = { xau: ['XAUUSD', 'GOLD', 'GOLDUSD'], xag: ['XAGUSD', 'SILVER', 'SILVERUSD'], xpt: ['XPTUSD', 'PLATINUM'], xpd: ['XPDUSD', 'PALLADIUM'], xcu: ['XCUUSD', 'COPPER'],
  nas100: ['NAS100', 'NDXUSD', 'US100', 'USTEC', 'USTECH', 'USTECH100', 'USTEC100', 'NASDAQ100', 'NAS100CASH', 'US100CASH', 'UT100'], spx500: ['US500', 'SPX500', 'SP500', 'US500CASH', 'SPXUSD'],
  us30: ['US30', 'DJ30', 'WS30', 'US30CASH', 'DJIUSD'], us2000: ['US2000', 'RUSSELL2000', 'US2000CASH', 'RTY'], de40: ['GER40', 'DE40', 'GER30', 'DE30', 'DAX40', 'GER40CASH'], uk100: ['UK100', 'FTSE100', 'UK100CASH'],
  eu50: ['EU50', 'EUSTX50', 'STOXX50', 'EU50CASH'], fr40: ['FRA40', 'FR40', 'CAC40'], au200: ['AUS200', 'AU200'], hk33: ['HK50', 'HK33'],
  jp225: ['JP225', 'JPN225', 'NIKKEI225', 'JP225CASH'], wtico: ['XTIUSD', 'USOIL', 'WTI', 'SPOTCRUDE'], bco: ['XBRUSD', 'UKOIL', 'BRENT', 'SPOTBRENT'], natgas: ['XNGUSD', 'NATGAS', 'NGAS'],
  btc: ['BTCUSD'], eth: ['ETHUSD'], sol: ['SOLUSD'], xrp: ['XRPUSD'] };
const norm = (v) => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const namesOf = (k) => (Object.hasOwn(ALIAS, k) ? ALIAS[k] : /^[a-z]{6}$/.test(k) ? [k.toUpperCase()] : []);
function symbolOf(list, market) {
  const on = (list || []).filter((s) => s && s.enabled !== false);
  for (const n of namesOf(market)) { const hit = on.filter((s) => norm(s.symbolName) === n); if (hit.length === 1) return hit[0]; if (hit.length) return null; }
  return null;
}
const wordsOk = (o) => o && typeof o === 'object' && namesOf(o.market).length > 0 && Object.hasOwn(SIDE, o.side) && ['now', 'limit', 'stop'].includes(o.kind) && (o.lots == null || (pos(o.lots) && o.lots <= 1000)) && pos(o.stop) && pos(o.px) && (o.target == null || pos(o.target)) && (o.kind === 'now' ? o.entry == null : pos(o.entry));
// a change to a trade: any of entry, stop, target; a target may be taken off (null), a stop never
const editOk = (o) => ['entry', 'stop', 'target'].some((k) => o[k] !== undefined) && ['entry', 'stop'].every((k) => o[k] === undefined || pos(o[k])) && (o.target == null || pos(o.target));
// the levels on the right sides of the price; null when they are, else what is wrong
function levels(o, entry) {
  const d = o.side === 'buy' ? 1 : -1;
  if (!((entry - o.stop) * d > 0)) return `The stop must be ${d > 0 ? 'below' : 'above'} the entry`;
  if (o.target != null && !((o.target - entry) * d > 0)) return `The target must be ${d > 0 ? 'above' : 'below'} the entry`;
  return null;
}
// volume is in hundredths of a unit; rate = deposit money for one of the symbol's quote currency
function size({ balance, riskBps, dist, rate, spec, lots }) {
  const min = +spec.minVolume, step = +spec.stepVolume, max = +spec.maxVolume, lot = +spec.lotSize;
  if (![balance, riskBps, dist, rate].every(pos) || ![min, step, max, lot].every((n) => Number.isSafeInteger(n) && n > 0)) return { why: 'The size could not be worked out' };
  if (lots != null) {   // typed by hand: exactly that, or nothing
    const each = (dist * rate) / 100, vol = Math.round(lots * lot), most = Math.floor(balance * LIM.risk.max / 1e4 / each / step + 1e-9) * step;
    if (vol < min || vol > max || vol % step) return { why: `The broker takes ${min / lot} to ${max / lot} lots here, in steps of ${step / lot}` };
    if (vol > most) return { why: `${lots} lots would risk ${(vol * each).toFixed(2)}, over ${LIM.risk.max / 100}% of the balance. ${most >= min ? `The most here is ${+(most / lot).toFixed(4)} lots` : 'Even the smallest size is too big here'}` };
    return { volume: vol, lots: +(vol / lot).toFixed(4), risk: +(vol * each).toFixed(2) };
  }
  const each = (dist * rate) / 100, room = balance * riskBps / 1e4, vol = Math.min(max, Math.floor(room / each / step + 1e-9) * step);
  if (vol < min || !(vol > 0)) return { why: 'Too small for this stop', need: Math.ceil((min * each * 1e4) / riskBps) };
  return { volume: vol, lots: +(vol / lot).toFixed(4), risk: +(vol * each).toFixed(2) };
}
// the account's whole day: closed today + open now, plus everything still at risk from here, plus this trade
function dayRoom({ balance, closed, floating, atRisk, risk, dayBps }) {
  if (![balance, closed, floating, atRisk, risk].every(Number.isFinite)) return "Today's result could not be read, so nothing was sent";
  const start = balance - closed, lost = Math.max(0, -(closed + floating)), limit = start * dayBps / 1e4;
  const cutoff = limit * .85;
  if (!(limit > 0) || lost >= cutoff - 1e-9 || Math.max(0,atRisk - (closed + floating)) + risk > cutoff + 1e-9)
    return `Daily loss limit: ${lost.toFixed(2)} lost, ${atRisk.toFixed(2)} still at risk, ${risk.toFixed(2)} proposed. New orders stop at 85% (${cutoff.toFixed(2)} of ${limit.toFixed(2)}).`;
  return null;
}
// may the stop go there? only closer to the price than it is now, and still on the losing side of the price
function closer(side, now, next, quote) {
  const d = side === 'buy' ? 1 : -1; if (!pos(next) || !quote) return false;
  return (now == null || (next - now) * d > 0) && ((d > 0 ? quote.bid : quote.ask) - next) * d > 0;
}

// ---- what the site keeps (D1) ----
async function ensure(db) {
  if (!db) throw Error('chart trading store unavailable');
  await db.prepare('CREATE TABLE IF NOT EXISTS chart_accounts (account_key TEXT PRIMARY KEY, account_id TEXT NOT NULL, enabled INTEGER NOT NULL, risk_bps INTEGER NOT NULL, day_bps INTEGER NOT NULL, changed_at INTEGER NOT NULL)').run();
  await db.prepare('CREATE TABLE IF NOT EXISTS chart_orders (ticket TEXT NOT NULL, account_key TEXT NOT NULL, account_id TEXT NOT NULL, market TEXT NOT NULL, side TEXT NOT NULL, kind TEXT NOT NULL, status TEXT NOT NULL, volume INTEGER, lots REAL, price REAL, stop REAL, target REAL, risk REAL, ccy TEXT, symbol_id INTEGER, order_id TEXT, position_id TEXT, net REAL, note TEXT, at INTEGER NOT NULL, PRIMARY KEY (ticket, account_key))').run();
}
async function list(db) {
  await ensure(db);
  return ((await db.prepare('SELECT account_key,account_id,enabled,risk_bps,day_bps FROM chart_accounts LIMIT 80').all()).results || [])
    .filter((r) => keyOk(r.account_key) && idOk(r.account_id) && between(r.risk_bps, LIM.risk) && between(r.day_bps, LIM.day))
    .map((r) => ({ key: r.account_key, accountId: r.account_id, on: r.enabled === 1, riskBps: r.risk_bps, dayBps: r.day_bps }));
}
async function set(db, { key, accountId, on, riskBps, dayBps, now }) {
  if (!keyOk(key) || !idOk(accountId) || typeof on !== 'boolean' || !between(riskBps, LIM.risk) || !between(dayBps, LIM.day) || !Number.isSafeInteger(now)) throw Error('invalid chart account');
  await ensure(db);
  await db.prepare('INSERT INTO chart_accounts(account_key,account_id,enabled,risk_bps,day_bps,changed_at) VALUES(?,?,?,?,?,?) ON CONFLICT(account_key) DO UPDATE SET account_id=excluded.account_id,enabled=excluded.enabled,risk_bps=excluded.risk_bps,day_bps=excluded.day_bps,changed_at=excluded.changed_at')
    .bind(key, accountId, on ? 1 : 0, riskBps, dayBps, now).run();
}
const TYPED = 'size typed by hand', at = (o) => +(o.stopPrice > 0 ? o.stopPrice : o.limitPrice);   // a waiting order's own price
const LIVE_ROWS = "('sending','open','resting','unconfirmed')";
const rows = async (db, sql, ...a) => ((await db.prepare('SELECT * FROM chart_orders ' + sql).bind(...a).all()).results || []);
// one order an account for a ticket, whatever is pressed twice or sent again
const claim = async (db, r) => {
  // Reserve against competing tickets atomically. A new submission must
  // take a fresh broker snapshot if another order intervened.
  const check = r.checkedAt != null;
  const guard = check ? " WHERE NOT EXISTS (SELECT 1 FROM chart_orders WHERE account_key=? AND (status IN ('sending','unconfirmed') OR at>=?))" : '';
  return (await db.prepare("INSERT INTO chart_orders(ticket,account_key,account_id,market,side,kind,status,at) SELECT ?,?,?,?,?,?,'sending',?" + guard + " ON CONFLICT DO NOTHING")
    .bind(r.ticket,r.key,r.accountId,r.market,r.side,r.kind,r.at,...(check ? [r.key,r.checkedAt] : [])).run())?.meta?.changes === 1;
};
const COLS = new Set(['status', 'volume', 'lots', 'price', 'stop', 'target', 'risk', 'ccy', 'symbol_id', 'order_id', 'position_id', 'net', 'note']);
async function patch(db, ticket, key, o) {
  const k = Object.keys(o).filter((x) => COLS.has(x)); if (!k.length) return;
  await db.prepare(`UPDATE chart_orders SET ${k.map((x) => x + '=?').join(',')} WHERE ticket=? AND account_key=?`).bind(...k.map((x) => o[x] ?? null), ticket, key).run();
}

// ---- the broker, demo server only ----
function connect(WS, { timeout = 8000, onExec } = {}) {
  const ws = new WS(HOST), waiting = new Map(), quotes = new Map(), fills = new Map(); let n = 0, closed = false;
  const end = () => { if (closed) return; closed = true; for (const w of waiting.values()) { clearTimeout(w.t); w.fail(why('cTrader closed the connection')); } waiting.clear(); try { ws.close(); } catch (e) {} };
  const opened = new Promise((ok, fail) => { const t = setTimeout(() => { fail(why('cTrader could not be reached')); end(); }, timeout); ws.onopen = () => { clearTimeout(t); ok(); }; ws.onerror = () => { clearTimeout(t); fail(why('cTrader could not be reached')); end(); }; });
  opened.catch(() => {}); ws.onclose = end;
  ws.onmessage = (ev) => {
    let m; try { m = JSON.parse(typeof ev.data === 'string' ? ev.data : String(ev.data)); } catch (e) { return; }
    const p = m.payload || {}, w = m.clientMsgId && waiting.get(m.clientMsgId), acc = String(p.ctidTraderAccountId);
    if (GONE.has(m.payloadType)) return end();
    if (m.payloadType === T.spot) { const k = acc + ':' + p.symbolId; quotes.set(k, L.mergeSpot(quotes.get(k), p)); return; }
    if (m.payloadType === T.exec && p.order && p.order.orderId != null && [3, 11, 'ORDER_FILLED', 'ORDER_PARTIAL_FILL'].includes(p.executionType)) fills.set(acc + ':' + p.order.orderId, String((p.position || {}).positionId ?? p.order.positionId ?? ''));
    if (m.payloadType === T.exec && onExec) onExec(acc);
    if (!w) return;
    waiting.delete(m.clientMsgId); clearTimeout(w.t);
    if (ERRORS.has(m.payloadType)) return w.fail(Object.assign(why(`cTrader refused: ${/^[A-Z][A-Z0-9_]{2,47}$/.test(p.errorCode) ? p.errorCode : 'no reason given'}`), { refused: true }));
    if (m.payloadType === T.exec && [7, 'ORDER_REJECTED', 8, 'ORDER_CANCEL_REJECTED'].includes(p.executionType)) return w.fail(Object.assign(why(`cTrader refused: ${/^[A-Z][A-Z0-9_]{2,47}$/.test(p.errorCode) ? p.errorCode : 'order rejected'}`), { refused: true }));
    if (m.payloadType !== (WRITES.has(w.type) ? T.exec : w.type + 1)) return w.fail(why('cTrader gave an unexpected answer'));
    w.ok(p);
  };
  async function send(type, payload) {
    if (!WRITES.has(type) && !READS.has(type)) throw Error('message not allowed');
    await opened; if (closed) throw why('cTrader closed the connection');
    return new Promise((ok, fail) => { const id = 'c' + (++n); waiting.set(id, { ok, fail, type, t: setTimeout(() => { waiting.delete(id); fail(why('cTrader did not answer in time')); }, timeout) }); ws.send(JSON.stringify({ clientMsgId: id, payloadType: type, payload })); });
  }
  async function quote(ctid, symbolId, ms = 3000) {
    const k = ctid + ':' + symbolId, ready = () => { const q = quotes.get(k); return q && q.bid > 0 && q.ask >= q.bid ? q : null; };
    if (!quotes.has(k)) { quotes.set(k, null); await send(T.spots, { ctidTraderAccountId: ctid, symbolId: [symbolId] }).catch((e) => { quotes.delete(k); throw e; }); }
    for (const t0 = Date.now(); !ready() && Date.now() - t0 < ms && !closed;) await wait(25);
    return ready();
  }
  return { send, quote, close: end, filled: (ctid, orderId) => fills.get(ctid + ':' + orderId) || null, over: () => closed, host: HOST };
}
// signs the app in and gives the demo accounts of the approval, by id. A live account is not in the answer.
async function signIn(c, env, token) {
  await c.send(T.app, { clientId: env.CTRADER_CLIENT_ID, clientSecret: env.CTRADER_CLIENT_SECRET });
  const r = await c.send(T.accounts, { accessToken: token });
  if (![1, '1', 'SCOPE_TRADE'].includes(r.permissionScope)) throw why('Reconnect cTrader with trading access first');
  return new Set((r.ctidTraderAccount || []).filter((a) => a.isLive !== true).map((a) => String(a.ctidTraderAccountId)));
}
async function join(c, granted, accountId, token) {
  if (!granted.has(accountId)) throw why('This demo account is no longer connected');
  const ctid = +accountId, r = await c.send(T.auth, { ctidTraderAccountId: ctid, accessToken: token });   // the demo server signs in demo accounts only
  if (+r.ctidTraderAccountId !== ctid) throw why('This demo account is no longer connected');
  return ctid;
}
const netted = (t) => t && (t.accountType === 1 || t.accountType === 'NETTED');
const flat = (v) => (Array.isArray(v) ? v : []);
// what one of the `from` currency is worth in the account's own, on the side that makes a loss look bigger
async function rateOf(c, ctid, from, to) {
  if (String(from) === String(to)) return 1;
  const path = flat((await c.send(T.convert, { ctidTraderAccountId: ctid, firstAssetId: from, lastAssetId: to })).symbol); let at = String(from), rate = 1;
  if (!path.length || path.length > 4) return null;
  for (const s of path) {
    const q = await c.quote(ctid, +s.symbolId), fwd = String(s.baseAssetId) === at; if (!q || (!fwd && String(s.quoteAssetId) !== at)) return null;
    rate *= fwd ? q.ask : 1 / q.bid; at = String(fwd ? s.quoteAssetId : s.baseAssetId);
  }
  return at === String(to) && pos(rate) ? rate : null;
}
// everything one copy needs, read fresh: { ok, volume, lots, risk, price, ... } or { why }
async function plan(c, ctid, acc, o, live, now, replacing = null) {
  const f = { ctidTraderAccountId: ctid }, day0 = Math.floor(now / 864e5) * 864e5;
  const [tr, names, assets, book, deals, open] = await Promise.all([c.send(T.trader, f), c.send(T.symbols, f), c.send(T.assets, f), c.send(T.book, f),
    c.send(T.deals, { ...f, fromTimestamp: day0, toTimestamp: now, maxRows: 500 }).catch(() => null), c.send(T.pnl, f).catch(() => null)]);
  const t = tr.trader || {}, md = Number.isSafeInteger(+t.moneyDigits) ? +t.moneyDigits : 2, balance = +t.balance / 10 ** md, ccy = (flat(assets.asset).find((a) => String(a.assetId) === String(t.depositAssetId)) || {}).name || null;
  const base = { balance, ccy };
  if (netted(t)) return { ...base, why: 'This account keeps one net position a market, so copies would mix with your bots: use a hedged demo account' };
  const s = symbolOf(names.symbol, o.market); if (!s) return { ...base, why: 'This market was not found on the account' };
  const symbolId = +s.symbolId, [detail, q, rate] = await Promise.all([c.send(T.detail, { ...f, symbolId: [symbolId] }), c.quote(ctid, symbolId), rateOf(c, ctid, s.quoteAssetId, t.depositAssetId).catch(() => null)]);
  const spec = flat(detail.symbol).find((x) => +x.symbolId === symbolId) || {}, dg = +spec.digits;
  if (!q) return { ...base, why: 'No price from the broker: the market may be closed' };
  if (!rate || !Number.isInteger(dg) || dg < 0 || dg > 5) return { ...base, why: 'The size could not be worked out' };
  if (spec.tradingMode != null && ![0, 'ENABLED'].includes(spec.tradingMode)) return { ...base, why: 'The broker has this market switched off' };
  if (o.side === 'sell' && spec.enableShortSelling === false) return { ...base, why: 'The broker does not allow selling this market' };
  if (Math.abs((q.bid + q.ask) / 2 / o.px - 1) > 0.005) return { ...base, why: "The broker's price is too far from the chart's" };
  const d = o.side === 'buy' ? 1 : -1, rd = (v) => (v == null ? null : +v.toFixed(dg)), touch = d > 0 ? q.ask : q.bid, stop = rd(o.stop), target = rd(o.target);
  let price;
  if (o.kind === 'now') { const bad = levels({ ...o, stop, target }, touch); if (bad) return { ...base, why: bad }; if (!((d > 0 ? q.bid : q.ask) - stop) || ((d > 0 ? q.bid : q.ask) - stop) * d <= 0) return { ...base, why: 'The stop is inside the spread' };
    const slip = Math.abs(touch - stop) * 0.1; price = d > 0 ? Math.floor((touch + slip) * 10 ** dg) / 10 ** dg : Math.ceil((touch - slip) * 10 ** dg) / 10 ** dg; price = rd(price); if ((price - touch) * d < 0) price = rd(touch); }
  else { price = rd(o.entry); const bad = levels({ ...o, stop, target }, price); if (bad) return { ...base, why: bad }; if ((touch - price) * d * (o.kind === 'stop' ? -1 : 1) <= 0) return { ...base, why: 'The price is already there: choose "Now" instead' }; }
  const z = size({ balance, riskBps: acc.riskBps, dist: Math.abs(price - stop), rate, spec, lots: o.lots }); if (z.why) return { ...base, ...z };
  const cl = L.closedToday(deals, md), pd = open && Number.isSafeInteger(+open.moneyDigits) ? +open.moneyDigits : md, by = new Map(flat(open && open.positionUnrealizedPnL).map((x) => [String(x.positionId), x.netUnrealizedPnL == null ? NaN : +x.netUnrealizedPnL / 10 ** pd]));
  const floating = open && flat(book.position).every((p) => Number.isFinite(by.get(String(p.positionId)))) ? flat(book.position).reduce((a, p) => a + by.get(String(p.positionId)), 0) : NaN;
  // Include other systems' positions and pending orders too. Count only
  // the remaining move to each stop because floating already includes P&L.
  if (live.some(r => ['sending','unconfirmed'].includes(r.status))) return { ...base, why: 'Wait for the broker to confirm outstanding orders.' };
  const rates = new Map([[symbolId,rate]]);
  let atRisk = 0;
  for (const pending of [false,true]) for (const item of flat(pending ? book.order : book.position)) {
    if (pending && replacing != null && String(item.orderId) === String(replacing)) continue;
    const td = item.tradeData || {}, sid = +td.symbolId, units = +td.volume / 100;
    const entry = pending ? at(item) : +item.price, stopPrice = +item.stopLoss;
    const side = [1,'BUY'].includes(td.tradeSide) ? 1 : [2,'SELL'].includes(td.tradeSide) ? -1 : 0;
    if (!rates.has(sid)) {
      const quoteId = flat(names.symbol).find(x => +x.symbolId === sid)?.quoteAssetId;
      rates.set(sid, quoteId == null ? null : await rateOf(c,ctid,quoteId,t.depositAssetId).catch(() => null));
    }
    const fx = rates.get(sid);
    if (!side || ![entry,stopPrice,units,fx].every(pos)) return { ...base, why: 'Daily loss limit: cannot verify every open trade and pending order. Check their stops.' };
    const stopResult = (stopPrice - entry) * side * units * fx;
    const net = pending ? 0 : by.get(String(item.positionId));
    const gross = pending ? 0 : flat(open?.positionUnrealizedPnL).find(x => String(x.positionId) === String(item.positionId))?.grossUnrealizedPnL;
    const current = gross == null ? net : Math.max(net, +gross / 10 ** pd);
    atRisk += Math.max(0,current - stopResult);
  }
  const no = dayRoom({ balance, closed: cl ? cl.net : NaN, floating, atRisk, risk: z.volume * Math.abs(price - stop) * rate / 100, dayBps: acc.dayBps }); if (no) return { ...base, why: no };
  return { ...base, ok: true, checkedAt: now, ...z, symbolId, price, stop, target, digits: dg };
}
const bookOf = async (c, ctid) => { const b = await c.send(T.book, { ctidTraderAccountId: ctid }); return { positions: flat(b.position), orders: flat(b.order) }; };
// one copy, claimed first; the answer says what the broker's own book holds afterwards
async function place(c, ctid, p, o, save, { now = Date.now, tries = 12, gap = 350 } = {}) {
  const f = { ctidTraderAccountId: ctid }, order = { ...f, symbolId: p.symbolId, orderType: o.kind === 'stop' ? 3 : 2, tradeSide: SIDE[o.side], volume: p.volume, [o.kind === 'stop' ? 'stopPrice' : 'limitPrice']: p.price, stopLoss: p.stop, ...(p.target != null ? { takeProfit: p.target } : {}),
    ...(o.kind === 'now' ? { timeInForce: 1, expirationTimestamp: now() + 60e3 } : { timeInForce: 2 }) };
  let id;
  try { const a = await c.send(T.order, order); id = a.order && a.order.orderId != null ? String(a.order.orderId) : null; if (!id) throw why('cTrader did not name the order'); }
  catch (e) { if (e.refused) { await save({ status: 'refused', note: e.say }); return { state: 'refused', why: e.say }; } await save({ status: 'unconfirmed', note: 'answer lost' }); return { state: 'unconfirmed', why: "cTrader's answer was lost. The order carried its stop. Check it in cTrader before sending again." }; }
  await save({ order_id: id });
  try {
    if (o.kind !== 'now') {
      const b = await bookOf(c, ctid), mine = b.orders.find((x) => String(x.orderId) === id);
      if (mine && !(+mine.stopLoss > 0)) { await c.send(T.cancel, { ...f, orderId: +id }); await save({ status: 'cancelled', note: 'no stop at the broker' }); return { state: 'refused', why: 'The broker did not keep the stop, so the order was cancelled' }; }
      if (mine) { await save({ status: 'resting' }); return { state: 'resting' }; }
    }
    let pid = null; for (let i = 0; i < tries && !(pid = c.filled(ctid, id)); i++) await wait(gap);
    if (!pid) await c.send(T.cancel, { ...f, orderId: +id }).catch(() => {});   // filled in the same moment: the book below says so
    if (!pid) { const l = flat((await c.send(T.deals, { ...f, fromTimestamp: now() - 120e3, toTimestamp: now() + 5e3, maxRows: 200 })).deal).find((x) => String(x.orderId) === id); pid = c.filled(ctid, id) || (l && String(l.positionId)) || null; }
    if (!pid) { const left = (await bookOf(c, ctid)).orders.some((x) => String(x.orderId) === id); await save(left ? { status: 'resting' } : { status: 'cancelled', note: 'not filled' }); return left ? { state: 'unconfirmed', why: 'The order is still waiting at the broker; it ends by itself within a minute' } : { state: 'missed', why: 'The price moved away, so nothing was opened' }; }
    await save({ position_id: pid, status: 'open' });
    let x = null; for (let i = 0; i < 4 && !(x && +x.stopLoss > 0); i++) { if (i) await wait(gap); x = (await bookOf(c, ctid)).positions.find((y) => String(y.positionId) === pid) || null; }
    if (!x) return { state: 'open', why: 'Filled; the broker no longer lists it as open' };
    if (!(+x.stopLoss > 0)) { await c.send(T.close, { ...f, positionId: +pid, volume: +x.tradeData.volume }); await save({ status: 'closed', note: 'no stop at the broker' }); return { state: 'closed', why: 'The broker did not keep the stop, so the trade was closed at once' }; }
    await save({ price: +x.price, volume: +x.tradeData.volume });
    return { state: 'open', price: +x.price };
  } catch (e) { return { state: 'unconfirmed', why: 'Sent, but the broker did not confirm what happened. The order carries its stop. See "Open from the chart".' }; }
}

// ---- the four things the page asks ----
const each = (L2, fn) => Promise.all(L2.map(async (a) => { try { return { key: a.key, ...(await fn(a)) }; } catch (e) { return { key: a.key, why: e.say || 'cTrader could not be read' }; } }));
async function withBroker({ WS, env, token, timeout }, fn) { const c = connect(WS, { timeout }); try { return await fn(c, await signIn(c, env, token)); } finally { c.close(); } }
const publicPlan = (r) => ({ key: r.key, ok: !!r.ok, ccy: r.ccy || null, balance: r.balance ?? null, ...(r.ok ? { lots: r.lots, risk: r.risk, price: r.price, stop: r.stop, target: r.target } : { why: r.why, ...(r.need ? { need: r.need } : {}) }) });
// a typed size is the master's; its slaves keep their own risk. With no master it is every account's
const forOne = (x, a, o) => (o.lots != null && x.master && a.key !== x.master ? { ...o, lots: null } : o);
async function preview(x, o) {
  const accs = (await list(x.db)).filter((a) => a.on).slice(0, LIM.accounts); if (!accs.length) return [];
  x.captureSizing?.(accs);
  const live = await rows(x.db, `WHERE status IN ${LIVE_ROWS}`);
  return withBroker(x, async (c, granted) => (await each(accs, async (a) => plan(c, await join(c, granted, a.accountId, x.token), a, forOne(x, a, o), live.filter((r) => r.account_key === a.key), Date.now()))).map(publicPlan));
}
// every plan is read side by side; with a master account (x.master, api/_copy-master.js) its order goes first and the slaves follow only once it stands
async function submit(x, o, ticket, keys) {
  const accs = (await list(x.db)).filter((a) => a.on && keys.includes(a.key)).slice(0, LIM.accounts), live = await rows(x.db, `WHERE status IN ${LIVE_ROWS}`), head = accs.find((a) => a.key === x.master);
  if (x.checkSizing) await x.checkSizing(accs);
  if (x.master && !head) return [];
  return withBroker(x, async (c, granted) => {
    const ready = new Map(accs.map((a) => [a.key, (async () => { const ctid = await join(c, granted, a.accountId, x.token); return { ctid, p: await plan(c, ctid, a, forOne(x, a, o), live.filter((r) => r.account_key === a.key), Date.now()) }; })()]));
    for (const p of ready.values()) p.catch(() => {});
    const go = (l) => each(l, async (a) => { const { ctid, p } = await ready.get(a.key); return copyTo(x, c, ctid, a, forOne(x, a, o), p, ticket); });
    if (!head) return go(accs);
    const first = await go([head]), rest = accs.filter((a) => a !== head);
    return [...first, ...(['open', 'resting'].includes(first[0].state) ? await go(rest) : rest.map((a) => ({ key: a.key, state: 'skipped', why: 'Nothing was opened on the master' })))];
  });
}
async function copyTo(x, c, ctid, a, o, p, ticket) {
  if (!p.ok) return { state: 'skipped', why: p.why, ...(p.need ? { need: p.need } : {}), ccy: p.ccy };
  // the switch and its risk as they are now, and the claim, before anything leaves
  const current = await list(x.db);
  if (x.checkSizing) await x.checkSizing(current);
  const again = current.find((y) => y.key === a.key); if (!again || !again.on || again.accountId !== a.accountId || again.riskBps !== a.riskBps || again.dayBps !== a.dayBps) return { state: 'skipped', why: 'The account was changed or switched off meanwhile' };
  if (!(await claim(x.db, { ticket, key: a.key, accountId: a.accountId, market: o.market, side: o.side, kind: o.kind, at: Date.now(), checkedAt:p.checkedAt }))) return { state: 'skipped', why: 'An order was already sent. Check open trades before trying again.' };
  return sendCopy(x, c, ctid, a, o, p, ticket);
}
async function sendCopy(x, c, ctid, a, o, p, ticket) {
  const save = (v) => patch(x.db, ticket, a.key, o.lots != null && v.status === 'unconfirmed' ? { status: v.status } : v);   // the note says the size was typed, also when the answer is lost
  await save({ volume: p.volume, lots: p.lots, price: p.price, stop: p.stop, target: p.target, risk: p.risk, ccy: p.ccy, symbol_id: p.symbolId, ...(o.lots != null ? { note: TYPED } : {}) });
  return { ...(await place(c, ctid, p, o, save, x.timing)), lots: p.lots, risk: p.risk, ccy: p.ccy };
}
// brings the kept rows up to the broker's own book, then gives the ones still running
async function refresh(x, c, ctid, mine) {
  const f = { ctidTraderAccountId: ctid }, [b, u] = await Promise.all([bookOf(c, ctid), c.send(T.pnl, f).catch(() => null)]), now = Date.now(), out = [];
  const pd = u && Number.isSafeInteger(+u.moneyDigits) ? +u.moneyDigits : 2, pnl = new Map(flat(u && u.positionUnrealizedPnL).map((p) => [String(p.positionId), +p.netUnrealizedPnL / 10 ** pd]));
  let deals = null, sent = null;
  const pages = async (type, field, from) => { const got = []; for (let a = from; a < now; a += 7 * 864e5) { if (a > from) await wait(210); const r = await c.send(type, { ...f, fromTimestamp: a, toTimestamp: Math.min(now + 5e3, a + 7 * 864e5), ...(type === T.deals ? { maxRows: 1000 } : {}) }); if (r.hasMore === true) throw why('The account history could not be read whole'); got.push(...flat(r[field])); } return got; };
  const from = Math.min(...mine.map((r) => r.at)) - 5e3;
  for (const r of mine) {
    let oid = r.order_id, pid = r.position_id;
    const save = async (v) => { Object.assign(r, v); await patch(x.db, r.ticket, r.account_key, v); };
    if (!oid) {   // the answer was lost: the broker's order list knows an order of exactly this size, side and price
      if (now - r.at < 15e3) continue;
      sent = sent || await pages(T.orders, 'order', from);
      const m = [...new Map([...sent, ...b.orders].map((y) => [String(y.orderId), y])).values()].filter((y) => { const d = y.tradeData || {}; return (r.kind === 'stop' ? [3, 'STOP'] : [2, 'LIMIT']).includes(y.orderType) && y.closingOrder !== true && +d.symbolId === +r.symbol_id && sideOf(d.tradeSide) === r.side && +d.volume === +r.volume && Math.abs(at(y) - r.price) < 1e-9; });
      if (m.length !== 1) { if (!m.length) await save({ status: 'cancelled', note: 'never reached the broker' }); else out.push({ r, state: 'unconfirmed' }); continue; }
      oid = String(m[0].orderId); await save({ order_id: oid });
    }
    const rest = b.orders.find((y) => String(y.orderId) === oid && !pid); if (rest) { if (r.status !== 'resting') await save({ status: 'resting' });
      // changed since it was kept (here with a lost answer, or in the cTrader app): the kept row follows the broker
      const v = +(rest.tradeData || {}).volume, px = at(rest), sl = +rest.stopLoss || null, tp = +rest.takeProfit || null;
      if (v > 0 && px > 0 && (v !== +r.volume || px !== +r.price || sl !== (r.stop ?? null) || tp !== (r.target ?? null))) { const was = r.volume * Math.abs(r.price - r.stop); await save({ volume: v, lots: r.volume > 0 ? +(r.lots * v / r.volume).toFixed(4) : r.lots, price: px, stop: sl, target: tp, ...(sl && was > 0 ? { risk: +(r.risk * v * Math.abs(px - sl) / was).toFixed(2) } : {}) }); }
      out.push({ r, state: 'resting', stop: +rest.stopLoss || null, target: +rest.takeProfit || null }); continue; }
    if (!pid) { deals = deals || await pages(T.deals, 'deal', from); let l = deals.find((y) => String(y.orderId) === oid); if (!l && now - r.at > 15e3) { await wait(1200); deals = await pages(T.deals, 'deal', from); l = deals.find((y) => String(y.orderId) === oid); } if (!l) { if (now - r.at > 15e3) await save({ status: 'cancelled', note: 'not filled' }); continue; } pid = String(l.positionId); await save({ position_id: pid }); }
    const p = b.positions.find((y) => String(y.positionId) === pid);
    if (p) { if (r.status !== 'open' || r.price !== +p.price) await save({ status: 'open', price: +p.price }); out.push({ r, p, state: 'open', stop: +p.stopLoss || null, target: +p.takeProfit || null, pnl: pnl.get(pid) ?? null }); continue; }
    deals = deals || await pages(T.deals, 'deal', from);
    const parts = deals.filter((y) => String(y.positionId) === pid && y.closePositionDetail), net = parts.length ? parts.reduce((a, y) => { const d = y.closePositionDetail, k = 10 ** (Number.isSafeInteger(+d.moneyDigits) ? +d.moneyDigits : 2); return a + (+d.grossProfit + (+d.swap || 0) + (+d.commission || 0)) / k; }, 0) : null;
    if (parts.length || now - r.at > 15e3) await save({ status: 'closed', net: net == null || !Number.isFinite(net) ? null : +net.toFixed(2) });
  }
  return { b, out };
}
const accountsOf = (mine) => [...new Map(mine.map((r) => [r.account_key, { key: r.account_key, accountId: r.account_id }])).values()];
async function book(x) {
  await ensure(x.db);
  const mine = await rows(x.db, `WHERE status IN ${LIVE_ROWS} ORDER BY at DESC LIMIT 200`), bad = [];
  let copies = [];
  if (mine.length) copies = (await withBroker(x, (c, granted) => each(accountsOf(mine), async (a) => { const ctid = await join(c, granted, a.accountId, x.token); return { out: (await refresh(x, c, ctid, mine.filter((r) => r.account_key === a.key))).out }; })))
    .flatMap((a) => { if (a.why) { bad.push({ key: a.key, why: a.why }); return mine.filter((r) => r.account_key === a.key).map((r) => ({ r, state: 'unread' })); } return a.out; });
  const groups = new Map();
  for (const y of copies) { const g = groups.get(y.r.ticket) || { ticket: y.r.ticket, market: y.r.market, side: y.r.side, kind: y.r.kind, at: y.r.at, copies: [] }; groups.set(y.r.ticket, g);
    const left = y.p && +y.r.volume > 0 ? Math.min(1, +y.p.tradeData.volume / +y.r.volume) : 1;   // what is still open after a part was closed
    g.copies.push({ key: y.r.account_key, state: y.state, lots: y.r.lots == null ? null : +(y.r.lots * left).toFixed(4), price: y.r.price, stop: y.state === 'unread' || y.state === 'unconfirmed' ? y.r.stop : y.stop, target: y.target ?? null, risk: y.r.risk == null ? null : +(y.r.risk * left).toFixed(2), ccy: y.r.ccy, typed: y.r.note === TYPED, pnl: y.pnl ?? null }); }
  const done = (await rows(x.db, "WHERE status='closed' ORDER BY at DESC LIMIT 20")).map((r) => ({ ticket: r.ticket, key: r.account_key, market: r.market, side: r.side, lots: r.lots, net: r.net, ccy: r.ccy, at: r.at }));
  // A refresh can omit a recent submission, resolve a closed trade, or finish
  // after a new copy was added. Compare the final live set with the visible
  // copies before letting the chart infer a unique ticket from this snapshot.
  let incomplete = bad.length > 0 || copies.some(y => !['open', 'resting'].includes(y.state));
  if (mine.length && !incomplete) {
    const live = (await x.db.prepare(`SELECT ticket, account_key, status FROM chart_orders WHERE status IN ${LIVE_ROWS} LIMIT 201`).all()).results || [];
    const visible = new Map(copies.map(y => [JSON.stringify([y.r.ticket, y.r.account_key]), y.state]));
    incomplete = live.length !== copies.length || live.some(r => visible.get(JSON.stringify([r.ticket, r.account_key])) !== r.status);
  }
  return { trades: [...groups.values()].sort((a, b) => b.at - a.at), done, bad, incomplete, checkedGroups: true, checkedHalfRemainders: true };
}
// close | cancel | half | breakeven | stop | edit, on every copy of one ticket (or on one account's)
function expectedKeysOk(keys, act, key, lots, edits) {
  if (edits !== undefined && act !== 'edit') return false;
  if (keys === undefined) return lots === undefined && edits === undefined;
  if (key !== undefined || !Array.isArray(keys) || !keys.length || keys.length > LIM.accounts ||
      new Set(keys).size !== keys.length || ![...keys].every(keyOk)) return false;
  if (act === 'edit') {
    return lots === undefined && !!edits && typeof edits === 'object' && !Array.isArray(edits) &&
      Object.keys(edits).length === keys.length && keys.every(k => {
        const e = edits[k];
        return Object.hasOwn(edits, k) && !!e && typeof e === 'object' && !Array.isArray(e) &&
          Object.keys(e).length === 5 && ['state','lots','price','stop','target'].every(field => Object.hasOwn(e, field)) &&
          ['open','resting'].includes(e.state) && e.state === edits[keys[0]].state &&
          pos(e.lots) && pos(e.price) && pos(e.stop) && (e.target === null || pos(e.target));
      });
  }
  if (act === 'half' || act === 'breakeven') {
    return !!lots && typeof lots === 'object' && !Array.isArray(lots) && Object.keys(lots).length === keys.length &&
      keys.every(k => Object.hasOwn(lots, k) && pos(lots[k]));
  }
  return lots === undefined && ['cancel', 'close', 'close-open'].includes(act);
}
function reviewedVolume(p, spec, lots) {
  const volume = +p?.tradeData?.volume, lot = +spec?.lotSize;
  return Number.isSafeInteger(volume) && volume > 0 && Number.isSafeInteger(lot) && lot > 0 && volume / lot === lots;
}
// Match the broker's actual copy, not just the ticket cached in the chart.
function matchesEdit(book, r, spec, e) {
  const waiting = e.state === 'resting';
  const matches = waiting ? book.orders.filter(o => String(o.orderId) === r.order_id) :
    book.positions.filter(p => String(p.positionId) === r.position_id);
  const item = matches[0];
  if (matches.length !== 1 || +spec?.symbolId !== +r.symbol_id || !reviewedVolume(item, spec, e.lots) ||
      +item.tradeData.symbolId !== +r.symbol_id || sideOf(item.tradeData.tradeSide) !== r.side) return false;
  if (waiting && (r.position_id || !['limit','stop'].includes(r.kind) ||
      !(r.kind === 'stop' ? [3,'STOP'] : [2,'LIMIT']).includes(item.orderType))) return false;
  const target = item.takeProfit == null || item.takeProfit === 0 ? null : +item.takeProfit;
  return (waiting ? at(item) : +item.price) === e.price && +item.stopLoss === e.stop && target === e.target;
}
// All Trade-panel and Saturn actions on a ticket share a member-scoped D1 lease.
// Use the database clock. A failed worker cannot indefinitely block another review.
const reviewBusy = () => Object.assign(why('This ticket is already being updated. Check Open.'), { chartConflict: true });
async function manage(x, request) {
  const { ticket, act, key, expectedKeys, expectedLots, expectedEdit } = request;
  if (!expectedKeysOk(expectedKeys, act, key, expectedLots, expectedEdit) || (expectedEdit && !editOk(request))) throw why('Choose the reviewed copies of one ticket.');
  const { db } = x;
  await ensure(db);
  await db.prepare('CREATE TABLE IF NOT EXISTS chart_review_locks (ticket TEXT PRIMARY KEY, holder TEXT NOT NULL, expires INTEGER NOT NULL)').run();
  const holder = require('crypto').randomUUID();
  const acquired = await db.prepare(`INSERT INTO chart_review_locks(ticket,holder,expires) VALUES(?,?,unixepoch()+90)
    ON CONFLICT(ticket) DO UPDATE SET holder=excluded.holder, expires=excluded.expires
    WHERE chart_review_locks.expires<=unixepoch()`).bind(ticket,holder).run();
  if (acquired?.meta?.changes !== 1) throw reviewBusy();
  try {
    if (act === 'half' && expectedLots) {
      await db.prepare('CREATE TABLE IF NOT EXISTS chart_half_claims (ticket TEXT NOT NULL, account_key TEXT NOT NULL, volume INTEGER NOT NULL, PRIMARY KEY(ticket,account_key))').run();
    }
    return await manageLocked(x, request, holder);
  } finally {
    // A delayed worker must never release a replacement lease.
    try { await db.prepare('DELETE FROM chart_review_locks WHERE ticket=? AND holder=?').bind(ticket,holder).run(); }
    catch { /* The lease expires without changing an already verified broker result. */ }
  }
}
async function manageLocked(x, { ticket, act, price, key, entry, stop, target, expectedKeys, expectedLots, expectedEdit }, holder) {
  const mine = (await rows(x.db, `WHERE status IN ${LIVE_ROWS} AND ticket=?`, ticket)).filter((r) => !key || r.account_key === key);
  if (expectedKeys) {
    const keys = new Set(mine.map(r => r.account_key));
    const states = expectedEdit ? [expectedEdit[expectedKeys[0]].state] : act === 'cancel' ? ['resting'] : (act === 'close-open' || expectedLots) ? ['open'] : ['open', 'resting'];
    if (mine.length !== expectedKeys.length || expectedKeys.some(k => !keys.has(k)) || mine.some(r => !states.includes(r.status)))
      throw Object.assign(why('The copies or their status changed. Refresh Open and review this ticket again.'), { chartConflict: true });
  }
  if (!mine.length) return [];
  return withBroker(x, async (c, granted) => {
    const accs = accountsOf(mine), joined = new Map(), edits = new Map();
    // Check the entire reviewed set before writing to any copy. Recheck each
    // one during execution too, including the master after its followers.
    if (expectedLots || expectedEdit) {
      const checks = await each(accs, async a => {
        const r = mine.find(y => y.account_key === a.key);
        const ctid = await join(c, granted, a.accountId, x.token);
        const [book, detail] = await Promise.all([bookOf(c, ctid), c.send(T.detail, { ctidTraderAccountId: ctid, symbolId: [+r.symbol_id] })]);
        const p = book.positions.find(z => String(z.positionId) === r.position_id);
        const spec = flat(detail.symbol).find(z => +z.symbolId === +r.symbol_id);
        joined.set(a.key, ctid);
        if (expectedEdit) {
          const e = expectedEdit[a.key], dg = +spec?.digits;
          if (!matchesEdit(book, r, spec, e) || !Number.isInteger(dg) || dg < 0 || dg > 5 ||
              [entry,stop,target].some(v => v != null && +v.toFixed(dg) !== v) ||
              (e.state === 'open' && (entry !== undefined || stop !== undefined && (stop - e.stop) * (r.side === 'buy' ? 1 : -1) < 0)))
            return { valid: false };
          edits.set(a.key, { before: e, spec });
          return { valid: true };
        }
        return { valid: reviewedVolume(p, spec, expectedLots[a.key]) };
      });
      if (checks.some(v => !v.valid)) {
        const reason = expectedEdit ? 'The demo ticket or its levels could not be verified.' : 'A demo position or its size could not be verified.';
        throw Object.assign(why(reason + ' Refresh Open and review again.'), { chartConflict: true });
      }
    }
    const guarded = { ...c, async send(type, ...args) {
      if (WRITES.has(type)) {
        const check = await x.db.prepare('UPDATE chart_review_locks SET expires=unixepoch()+90 WHERE ticket=? AND holder=? AND expires>unixepoch()')
          .bind(ticket,holder).run();
        if (check?.meta?.changes !== 1) throw reviewBusy();
      }
      return c.send(type, ...args);
    }};
    const go = l => each(l, async a => actOn(x, guarded, joined.get(a.key) ?? await join(c, granted, a.accountId, x.token),
      mine.find(y => y.account_key === a.key), { act, price, entry, stop, target, holder, expectedLot: expectedLots?.[a.key], editReview: edits.get(a.key) }));
    if (act !== 'half' || !x.master) return go(accs);
    return [...await go(accs.filter((a) => a.key !== x.master)), ...await go(accs.filter((a) => a.key === x.master))];   // the master last: the copier then finds the slaves already done, and halves nothing twice
  });
}
// one copy. The copier (api/_copy-master.js) also uses: target (price or null), part (close down to `leave`, a share of what was opened)
async function actOn(x, c, ctid, r, { act, price, leave, entry, stop, target, holder, expectedLot, editReview }) {
  const f = { ctidTraderAccountId: ctid }, ticket = r.ticket, { b, out } = await refresh(x, c, ctid, [r]), y = out[0];
  if (!y) return { state: 'gone' };
  if (y.state === 'unconfirmed') return { why: 'This copy is not confirmed yet: look in cTrader' };
  // Position-only requests must never cancel an order on another copy of the same ticket.
  if (act === 'close-open' && y.state !== 'open') return { state: y.state, why: 'No open position on this copy. The waiting order was left alone.' };
  if (act === 'cancel' || act === 'close' || act === 'close-open') {
    if (y.state === 'resting') { await c.send(T.cancel, { ...f, orderId: +r.order_id }); await patch(x.db, ticket, r.account_key, { status: 'cancelled', note: 'by hand' }); return { state: 'cancelled' }; }
    if (act === 'cancel') return { state: 'open', why: 'Already filled: close it instead' };
    await c.send(T.close, { ...f, positionId: +r.position_id, volume: +y.p.tradeData.volume });
    let left = true; for (let i = 0; i < 5 && left; i++) { if (i) await wait(300); left = (await bookOf(c, ctid)).positions.some((z) => String(z.positionId) === r.position_id); }
    return left ? { why: 'The close was sent but the trade is still open: look again' } : { state: 'closed' };
  }
  if (editReview) {
    const { before } = editReview;
    if (y.state !== before.state || !matchesEdit(b, r, editReview.spec, before))
      return { why: 'The reviewed demo copy changed. Check Open again.' };
    // A matching pending order must not be resized by simply confirming a sibling's change.
    if ((entry === undefined || entry === before.price) && (stop === undefined || stop === before.stop) &&
        (target === undefined || target === before.target)) return { ...before, state: 'same' };
  }
  if (act === 'edit' && y.state === 'resting') return editOrder(x, c, ctid, r, y, { entry, stop, target, editReview });
  if (y.state !== 'open') return { why: 'Not filled yet' };
  if (act === 'edit' && entry != null) return { why: 'Already filled: only its stop and target can change' };
  const spec = flat((await c.send(T.detail, { ...f, symbolId: [+r.symbol_id] })).symbol)[0] || {}, dg = +spec.digits;
  if (!Number.isInteger(dg)) return { why: 'cTrader could not be read' };
  if (expectedLot !== undefined && (+spec.symbolId !== +r.symbol_id || !reviewedVolume(y.p, spec, expectedLot)))
    return { why: 'The position size changed. Review the ticket again.' };
  const rest = y.p.trailingStopLoss === true ? { trailingStopLoss: true } : {};
  if (act === 'part') {
    const now = +y.p.tradeData.volume, step = +spec.stepVolume, min = +spec.minVolume, off = Math.floor((now - (+r.volume) * leave) / step + 1e-9) * step;
    if (!(leave > 0 && leave < 1) || !(step > 0) || !(off >= min) || now - off < min) return { state: 'kept' };
    await c.send(T.close, { ...f, positionId: +r.position_id, volume: off }); return { state: 'part' };
  }
  if (act === 'half') {
    const now = +y.p.tradeData.volume, step = +spec.stepVolume, min = +spec.minVolume, off = Math.floor(now / 2 / step + 1e-9) * step;
    if (!(step > 0) || !(off >= min) || now - off < min || (expectedLot !== undefined && !(min > 0 && Number.isSafeInteger(off)))) return { why: 'Too small to close half' };
    if (expectedLot !== undefined) {
      // An ambiguous broker response must not allow the same volume to be
      // reduced twice. Only a smaller, newly reviewed size can advance this row.
      const claim = await x.db.prepare(`INSERT INTO chart_half_claims(ticket,account_key,volume)
        SELECT ?,?,? WHERE EXISTS (SELECT 1 FROM chart_review_locks WHERE ticket=? AND holder=? AND expires>unixepoch())
        ON CONFLICT(ticket,account_key) DO UPDATE SET volume=excluded.volume
        WHERE excluded.volume<chart_half_claims.volume`).bind(ticket,r.account_key,now,ticket,holder).run();
      if (claim?.meta?.changes !== 1) return { why: 'This size was already reviewed. Check Open before trying again.' };
    }
    await c.send(T.close, { ...f, positionId: +r.position_id, volume: off });
    for (let i = 0; i < 5; i++) {
      if (i) await wait(300);
      const z = (await bookOf(c, ctid)).positions.find(p => String(p.positionId) === r.position_id);
      if (expectedLot === undefined) {
        if (!z || +z.tradeData.volume <= now - off) return { state: 'part' };
      } else {
        const remaining = +z?.tradeData?.volume;
        if (remaining === now - off) return { state: 'part', remainingLots: remaining / +spec.lotSize };
        if (remaining !== now) return { why: 'The remaining position could not be verified. Check cTrader.' };
      }
    }
    return { why: 'The close was sent but the size has not changed: look again' };
  }
  if (act === 'edit') {
    if (!y.stop) return { why: 'This copy has no stop: look in cTrader' };
    const q = await c.quote(ctid, +r.symbol_id), d = r.side === 'buy' ? 1 : -1, sl = stop == null ? y.stop : +(+stop).toFixed(dg), tp = target === undefined ? y.target : target === null ? null : +(+target).toFixed(dg);
    if (!q) return { why: 'No price from the broker: the market may be closed' };
    if (sl !== y.stop && !closer(r.side, y.stop, sl, q)) return { why: 'The stop of an open trade can only be moved closer to the price' };
    if (tp !== y.target && tp != null && !((tp - (d > 0 ? q.bid : q.ask)) * d > 0)) return { why: `The target must be ${d > 0 ? 'above' : 'below'} the price` };
    if (editReview && (!matchesEdit(await bookOf(c, ctid), r, spec, editReview.before) ||
        (stop != null && sl !== stop) || (target !== undefined && tp !== target)))
      return { why: 'The reviewed demo position changed. Check Open again.' };
    if (sl === y.stop && tp === y.target) return { state: 'same' };
    await c.send(T.amend, { ...f, positionId: +r.position_id, stopLoss: sl, ...(tp ? { takeProfit: tp } : {}), ...rest });
    const after = await bookOf(c, ctid);
    if (editReview && !matchesEdit(after, r, spec, { ...editReview.before, stop: sl, target: tp }))
      return { why: 'The new position levels could not be verified. Check cTrader.' };
    const p = after.positions.find((z) => String(z.positionId) === r.position_id); if (!p) return { state: 'gone' };
    await patch(x.db, ticket, r.account_key, { stop: +p.stopLoss || null, target: +p.takeProfit || null });
    return Math.abs(+p.stopLoss - sl) > 1e-9 || Math.abs((+p.takeProfit || 0) - (tp || 0)) > 1e-9 ? { why: 'The broker has not made the change: look again' } : { state: 'moved', stop: sl, target: tp, ...(editReview ? { price: editReview.before.price, lots: editReview.before.lots } : {}) };
  }
  if (act === 'target') {
    if (!y.stop) return { why: 'This copy has no stop: look in cTrader' };
    const to = price == null ? null : +(+price).toFixed(dg); if ((y.target ?? null) === to) return { state: 'same' };
    await c.send(T.amend, { ...f, positionId: +r.position_id, stopLoss: y.stop, ...(to ? { takeProfit: to } : {}), ...rest }); return { state: 'moved', target: to };
  }
  const q = await c.quote(ctid, +r.symbol_id), next = +(+(act === 'breakeven' ? y.p.price : price)).toFixed(dg);
  if (expectedLot !== undefined && !pos(next)) return { why: 'Cannot verify the entry price.' };
  if (!closer(r.side, y.stop, next, q)) return { stop: y.stop, why: act === 'breakeven' ? 'Not in profit yet, or the stop is already there' : 'A stop can only be moved closer to the price' };
  await c.send(T.amend, { ...f, positionId: +r.position_id, stopLoss: next, ...(y.target ? { takeProfit: y.target } : {}), ...rest });
  const p = (await bookOf(c, ctid)).positions.find((z) => String(z.positionId) === r.position_id);
  if (expectedLot !== undefined && (!reviewedVolume(p, spec, expectedLot) || !pos(+p?.stopLoss) || +p.stopLoss !== next))
    return { why: 'The new stop could not be verified. Check cTrader.' };
  if (p && Math.abs(+p.stopLoss - next) > 1e-9) return { why: 'The broker has not moved the stop' };
  await patch(x.db, ticket, r.account_key, { stop: next }); return { state: 'moved', stop: next };
}
// a waiting order moved: sized again, so that it risks this account's own share at its new entry and stop (a size typed by hand is kept)
async function editOrder(x, c, ctid, r, y, { entry, stop, target, editReview }) {
  const f = { ctidTraderAccountId: ctid }, acc = (await list(x.db)).find((a) => a.key === r.account_key), q = await c.quote(ctid, +r.symbol_id);
  if (!acc) return { why: 'This account is no longer set up here' }; if (!q) return { why: 'No price from the broker: the market may be closed' };
  const o = { market: r.market, side: r.side, kind: r.kind === 'stop' ? 'stop' : 'limit', lots: r.note === TYPED ? r.lots : null, entry: entry ?? r.price, stop: stop ?? y.stop, target: target === undefined ? y.target : target, px: (q.bid + q.ask) / 2 };
  if (!pos(o.stop)) return { why: 'Every order needs a stop' };
  const live = (await rows(x.db, `WHERE status IN ${LIVE_ROWS} AND account_key=?`, r.account_key)).filter((z) => z.ticket !== r.ticket), p = await plan(c, ctid, acc, o, live, Date.now(), r.order_id);
  if (!p.ok) return { why: /already there/.test(p.why) ? 'The price is already at that entry' : p.why, ...(p.need ? { need: p.need } : {}) };
  if (editReview && (p.symbolId !== +r.symbol_id || p.price !== o.entry || p.stop !== o.stop || p.target !== o.target ||
      !matchesEdit(await bookOf(c, ctid), r, editReview.spec, editReview.before)))
    return { why: 'The reviewed pending order changed. Check Open again.' };
  await c.send(T.change, { ...f, orderId: +r.order_id, volume: p.volume, [o.kind === 'stop' ? 'stopPrice' : 'limitPrice']: p.price, stopLoss: p.stop, ...(p.target != null ? { takeProfit: p.target } : {}) });
  const after = await bookOf(c, ctid);
  const b = after.orders.find((z) => String(z.orderId) === r.order_id); if (!b) return { why: 'It was filled or ended in the same moment: look again' };
  if (!(+b.stopLoss > 0)) { await c.send(T.cancel, { ...f, orderId: +r.order_id }); await patch(x.db, r.ticket, r.account_key, { status: 'cancelled', note: 'no stop at the broker' }); return { why: 'The broker did not keep the stop, so the order was cancelled' }; }
  if (editReview && !matchesEdit(after, r, editReview.spec, { state: 'resting', price: p.price, stop: p.stop, target: p.target, lots: p.lots }))
    return { why: 'The pending order changes could not be verified. Check cTrader.' };
  if (Math.abs(at(b) - p.price) > 1e-9 || Math.abs(+b.stopLoss - p.stop) > 1e-9 || +b.tradeData.volume !== p.volume || Math.abs((+b.takeProfit || 0) - (p.target || 0)) > 1e-9) return { why: 'The broker has not made the whole change: look again' };
  await patch(x.db, r.ticket, r.account_key, { volume: p.volume, lots: p.lots, price: p.price, stop: p.stop, target: p.target, risk: p.risk, ccy: p.ccy });
  return { state: 'moved', lots: p.lots, risk: p.risk, ccy: p.ccy, ...(editReview ? { price: p.price, stop: p.stop, target: p.target } : {}) };
}
// may this demo account be switched on? signed in on the demo server with trading access, and not a one-net-position account
const verify = (x, accountId) => withBroker(x, async (c, granted) => { const ctid = await join(c, granted, accountId, x.token); if (netted((await c.send(T.trader, { ctidTraderAccountId: ctid })).trader)) throw why('This account keeps one net position a market: use a hedged demo account'); return true; });

module.exports = { LIM, HOST, T, keyOk, expectedKeysOk, wordsOk, editOk, namesOf, symbolOf, levels, size, dayRoom, closer, list, set, preview, submit, book, manage, verify, connect, between,
  _in: { LIVE_ROWS, SIDE, sideOf, norm, ALIAS, flat, wait, rows, claim, patch, signIn, join, plan, sendCopy, refresh, bookOf, actOn, ensure, pos } };
