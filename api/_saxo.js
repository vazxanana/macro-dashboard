// Saxo's simulator from X Charts (1 Jan 2027). Design: docs/superpowers/specs/2027-01-01-saxo-simulator-design.md.
// - The simulator only: this file knows Saxo's simulator addresses and no other.
// - Every order carries its stop in the same request. A filled order found without a working stop is closed at once, and so is
//   one whose stop later disappears. A stop only moves closer.
// - A size is never rounded up, and what cannot be worked out sends nothing.
// - An order with an unknown outcome is not sent again; it blocks new orders until the account has been read.
// - One open trade a market: Saxo nets positions, so a second one could not be told from the first.
// - Only what was opened here can be changed or closed here.
'use strict';
const crypto = require('node:crypto');

const API = 'https://gateway.saxobank.com/sim/openapi', AUTH = 'https://sim.logonvalidation.net';
// Gold is Saxo's spot gold; the Nasdaq its CFD on the index. One exact symbol must match, else nothing is sent.
const MARKETS = Object.freeze({
  xau: { asset: 'FxSpot', words: 'XAUUSD', symbols: ['XAUUSD'] },
  nas100: { asset: 'CfdOnIndex', words: 'NAS100', symbols: ['USNAS100.I', 'NAS100.I', 'US100.I'] },
});
const LIM = Object.freeze({ risk: { min: 5, max: 100, def: 25 }, day: { min: 50, max: 1000, def: 300 }, gap: 0.002 });
const say = (text, o) => Object.assign(new Error(text), { say: text }, o);
const pos = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
const between = (n, l) => Number.isSafeInteger(n) && n >= l.min && n <= l.max;
const configured = (env) => !!(env.SAXO_APP_KEY && env.SAXO_APP_SECRET && String(env.SAXO_TOKEN_KEY || '').length >= 32);

// ---- the store (D1) ----
async function ensure(db) {
  await db.prepare('CREATE TABLE IF NOT EXISTS saxo_link (id INTEGER PRIMARY KEY, sealed TEXT NOT NULL, expires INTEGER NOT NULL, refresh_expires INTEGER NOT NULL, lock INTEGER NOT NULL)').run();
  await db.prepare('CREATE TABLE IF NOT EXISTS saxo_trades (ticket TEXT PRIMARY KEY, market TEXT NOT NULL, side TEXT NOT NULL, status TEXT NOT NULL, uic INTEGER, asset TEXT, amount REAL, stop REAL, target REAL, risk REAL, ccy TEXT, order_id TEXT, stop_id TEXT, target_id TEXT, stop_type TEXT, note TEXT, closing INTEGER, at INTEGER NOT NULL)').run();
  await db.prepare('CREATE TABLE IF NOT EXISTS saxo_day (day TEXT PRIMARY KEY, start REAL NOT NULL)').run();
}
const key = (env) => crypto.createHash('sha256').update('saxo|' + env.SAXO_TOKEN_KEY).digest();
function seal(env, o) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key(env), iv), data = Buffer.concat([c.update(JSON.stringify(o), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), data]).toString('base64url');
}
function unseal(env, text) {
  const b = Buffer.from(text, 'base64url'), d = crypto.createDecipheriv('aes-256-gcm', key(env), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'));
}
const rows = async (db, tail = '', ...a) => (await db.prepare('SELECT * FROM saxo_trades ' + tail).bind(...a).all()).results || [];
async function patch(db, ticket, o) {
  const k = Object.keys(o);
  await db.prepare(`UPDATE saxo_trades SET ${k.map((c) => c + '=?').join(',')} WHERE ticket=?`).bind(...k.map((c) => o[c] ?? null), ticket).run();
}

// ---- sign-in ----
const authorizeUrl = (env, redirect, state) => `${AUTH}/authorize?${new URLSearchParams({ response_type: 'code', client_id: env.SAXO_APP_KEY, redirect_uri: redirect, state })}`;
async function grant(x, params) {
  const r = await x.fetch(`${AUTH}/token`, { method: 'POST', signal: AbortSignal.timeout(10000),
    headers: { authorization: 'Basic ' + Buffer.from(`${x.env.SAXO_APP_KEY}:${x.env.SAXO_APP_SECRET}`).toString('base64'), 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString() });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j || typeof j.access_token !== 'string' || typeof j.refresh_token !== 'string') throw say('Saxo did not give access. Connect Saxo again.');
  return j;
}
async function keep(x, j, redirect) {
  const now = x.now();
  await x.db.prepare('INSERT INTO saxo_link (id,sealed,expires,refresh_expires,lock) VALUES (1,?,?,?,0) ON CONFLICT(id) DO UPDATE SET sealed=excluded.sealed,expires=excluded.expires,refresh_expires=excluded.refresh_expires,lock=0')
    .bind(seal(x.env, { a: j.access_token, r: j.refresh_token, u: redirect }), now + (+j.expires_in || 1200) * 1000, now + (+j.refresh_token_expires_in || 2400) * 1000).run();
}
async function connect(x, { code, redirect }) {
  await ensure(x.db);
  await keep(x, await grant(x, { grant_type: 'authorization_code', code, redirect_uri: redirect }), redirect);
}
const linked = async (x) => { await ensure(x.db); const r = await x.db.prepare('SELECT * FROM saxo_link WHERE id=1').first(); return r && r.refresh_expires > x.now() ? r : null; };
const unlink = async (x) => { await ensure(x.db); await x.db.prepare('DELETE FROM saxo_link').run(); };
// the access token, renewed in its last five minutes. A renewal replaces the refresh token, so only one caller renews.
async function token(x) {
  for (let i = 0; i < 20; i++) {
    const r = await linked(x); if (!r) throw say('Connect Saxo again.', { reconnect: true });
    const now = x.now();
    if (r.expires - now > 5 * 60e3) return unseal(x.env, r.sealed).a;
    const mine = (await x.db.prepare('UPDATE saxo_link SET lock=? WHERE id=1 AND lock<?').bind(now + 20000, now).run()).meta.changes === 1;
    if (mine) {
      const t = unseal(x.env, r.sealed), j = await grant(x, { grant_type: 'refresh_token', refresh_token: t.r, redirect_uri: t.u });
      await keep(x, j, t.u); return j.access_token;
    }
    if (r.expires - now > 30000) return unseal(x.env, r.sealed).a;
    await x.wait(250);
  }
  throw say('Saxo is busy. Try again.');
}

// ---- Saxo ----
async function call(x, method, path, body, headers = {}) {
  const t = await token(x);
  let r;
  try {
    r = await x.fetch(API + path, { method, signal: AbortSignal.timeout(10000), headers: { authorization: 'Bearer ' + t, ...(body ? { 'content-type': 'application/json' } : {}), ...headers }, ...(body ? { body: JSON.stringify(body) } : {}) });
  } catch (e) { throw say('Saxo did not answer', { unknown: true }); }
  const j = await r.json().catch(() => null);
  if (r.ok) return j || {};
  const code = j && ((j.ErrorInfo && j.ErrorInfo.ErrorCode) || j.ErrorCode);
  // a refusal is certain; a server fault or a trade "not completed" may still have gone through
  throw say(`Saxo refused: ${/^[A-Za-z][A-Za-z0-9_]{2,60}$/.test(code || '') ? code : r.status}`, { unknown: r.status >= 500 || r.status === 408 || code === 'TradeNotCompleted' });
}
const list = async (x, path) => { const j = await call(x, 'GET', path); if (!Array.isArray(j.Data)) throw say('Saxo gave an unexpected answer'); return j.Data; };
const openOrders = (x) => list(x, '/port/v1/orders/me?$top=200&Status=All');
const positions = (x) => list(x, '/port/v1/positions/me?$top=200&FieldGroups=PositionBase');
// how much of the instrument is held on this trade's side
const held = (all, t) => all.reduce((n, p) => { const b = p.PositionBase || {}; return b.Uic === t.uic && b.AssetType === t.asset ? n + +b.Amount : n; }, 0) * (t.side === 'buy' ? 1 : -1);

async function instrument(x, market) {
  const m = MARKETS[market];
  const found = (await list(x, `/ref/v1/instruments?${new URLSearchParams({ Keywords: m.words, AssetTypes: m.asset })}`)).filter((i) => m.symbols.includes(String(i.Symbol).toUpperCase()));
  if (found.length !== 1 || !Number.isSafeInteger(found[0].Identifier)) throw say('Saxo’s simulator account does not offer this market under a known name');
  const uic = found[0].Identifier, d = await call(x, 'GET', `/ref/v1/instruments/details/${uic}/${m.asset}`);
  return { uic, asset: m.asset, d };
}
async function quote(x, i, account) {
  try {
    const q = (await call(x, 'GET', `/trade/v1/infoprices?${new URLSearchParams({ Uic: i.uic, AssetType: i.asset, FieldGroups: 'Quote', ...(account ? { AccountKey: account } : {}) })}`)).Quote || {};
    return pos(q.Bid) && pos(q.Ask) && q.Ask >= q.Bid ? { bid: q.Bid, ask: q.Ask } : null;
  } catch (e) { if (e.reconnect) throw e; return null; }
}
// account money for one of the instrument's currency
async function rate(x, from, to) {
  if (from === to) return 1;
  for (const [pair, inv] of [[from + to, false], [to + from, true]]) {
    const hit = (await list(x, `/ref/v1/instruments?${new URLSearchParams({ Keywords: pair, AssetTypes: 'FxSpot' })}`)).filter((i) => i.Symbol === pair);
    if (hit.length !== 1) continue;
    const q = await quote(x, { uic: hit[0].Identifier, asset: 'FxSpot' });
    if (q) return inv ? 1 / q.bid : q.ask;
  }
  throw say('The size could not be worked out: no exchange rate');
}

// ---- trading ----
function levels(side, entry, stop, target) {
  const d = side === 'buy' ? 1 : -1;
  if (!pos(stop)) throw say('Every trade needs a stop');
  if (!((entry - stop) * d > 0)) throw say(`The stop must be ${d > 0 ? 'below' : 'above'} the entry`);
  if (target != null && !(pos(target) && (target - entry) * d > 0)) throw say(`The target must be ${d > 0 ? 'above' : 'below'} the entry`);
}
const leg = (t, type, price, duration) => ({ AccountKey: t.account, Uic: t.uic, AssetType: t.asset, BuySell: t.side === 'buy' ? 'Sell' : 'Buy', Amount: t.amount, OrderType: type, OrderPrice: price, ManualOrder: true, OrderDuration: { DurationType: duration } });
const account = async (x) => { const a = (await list(x, '/port/v1/accounts/me')).filter((q) => q.Active !== false)[0]; if (!a || !a.AccountKey) throw say('Saxo gave no account'); return a; };
const market = (t, side, amount) => ({ AccountKey: t.account, Uic: t.uic, AssetType: t.asset, BuySell: side === 'buy' ? 'Buy' : 'Sell', Amount: amount, OrderType: 'Market', ManualOrder: true, OrderDuration: { DurationType: 'DayOrder' } });
const drop = async (x, id, acc) => { if (id) await call(x, 'DELETE', `/trade/v2/orders/${encodeURIComponent(id)}?AccountKey=${encodeURIComponent(acc)}`).catch(() => {}); };
// cancels the orders and reads them back: a stop left working with no position would open a new trade when touched
async function clear(x, ids, acc) {
  for (const id of ids) await drop(x, id, acc);
  if ((await openOrders(x)).some((w) => ids.includes(String(w.OrderId)))) throw say('A stop or target was not cancelled at Saxo. Check the account.');
}
// one closing order at a time: a close is an opposite market order, so two at once would open a trade with no stop
async function alone(x, t, work) {
  const now = x.now(), mine = (await x.db.prepare('UPDATE saxo_trades SET closing=? WHERE ticket=? AND (closing IS NULL OR closing<?)').bind(now + 60000, t.ticket, now).run()).meta.changes === 1;
  if (!mine) throw say('A close is already on its way. Look again in a moment.');
  try { await work(); } finally { await patch(x.db, t.ticket, { closing: null }); }
}
// closes what this trade still holds, then takes its stop and target away. The stop stays until the position is seen gone.
const flatten = (x, t, note) => alone(x, t, () => send(x, t, note));
async function send(x, t, note) {
  const acc = (await account(x)).AccountKey, have = held(await positions(x), t), amount = Math.min(have, t.amount);
  if (amount > 0) {
    await call(x, 'POST', '/trade/v2/orders', market({ ...t, account: acc }, t.side === 'buy' ? 'sell' : 'buy', amount), { 'x-request-id': `${t.ticket}-close-${x.now()}` });
    let gone = false;
    for (let i = 0; i < 4 && !gone; i++) { gone = held(await positions(x), t) <= have - amount; if (!gone) await x.wait(500); }
    if (!gone) throw say('Saxo has not confirmed the close. The stop is left in place.');
  }
  await clear(x, [t.stop_id, t.target_id].filter(Boolean), acc);
  await patch(x.db, t.ticket, { status: 'closed', note });
}
// closed today is read from the balance: the day's first balance seen, less the balance now
async function dayRoom(x, total, risk, dayBps) {
  const day = new Date(x.now()).toISOString().slice(0, 10);
  await x.db.prepare('INSERT INTO saxo_day (day,start) VALUES (?,?) ON CONFLICT DO NOTHING').bind(day, total).run();
  const start = (await x.db.prepare('SELECT start FROM saxo_day WHERE day=?').bind(day).first()).start;
  const lost = Math.max(0, start - total), limit = start * dayBps / 1e4, cut = limit * 0.85;
  const atRisk = (await rows(x.db, "WHERE status IN ('open','unconfirmed')")).reduce((n, t) => n + (t.risk || 0), 0);
  if (!(limit > 0) || lost >= cut - 1e-9 || lost + atRisk + risk > cut + 1e-9) throw say(`Daily loss limit: ${lost.toFixed(2)} lost, ${atRisk.toFixed(2)} at risk, ${risk.toFixed(2)} proposed. New orders stop at ${cut.toFixed(2)}.`);
}
// o: { market, side, stop, target, px, riskBps, dayBps }. A market order, with its stop in the same request.
async function place(x, o, ticket) {
  await ensure(x.db);
  const done = async (status, note, more = {}) => { await patch(x.db, ticket, { status, note, ...more }); return { status, note, ...more }; };
  if (!o || !Object.hasOwn(MARKETS, o.market) || !['buy', 'sell'].includes(o.side) || !between(o.riskBps, LIM.risk) || !between(o.dayBps, LIM.day) || !pos(o.px)) return { status: 'refused', note: 'Check the market, side and risk' };
  if (!/^[A-Za-z0-9_-]{16}$/.test(ticket || '')) return { status: 'refused', note: 'Check the trade again' };
  const claimed = (await x.db.prepare("INSERT INTO saxo_trades (ticket,market,side,status,at) SELECT ?,?,?,'sending',? WHERE NOT EXISTS (SELECT 1 FROM saxo_trades WHERE status IN ('sending','unconfirmed') OR (market=? AND status='open')) ON CONFLICT DO NOTHING")
    .bind(ticket, o.market, o.side, x.now(), o.market).run()).meta.changes === 1;
  if (!claimed) {
    const same = (await rows(x.db, 'WHERE ticket=?', ticket))[0];
    if (same) return { status: 'refused', note: 'This order was already sent' };
    const open = await rows(x.db, "WHERE status='open' AND market=?", o.market);
    return { status: 'refused', note: open.length ? 'A trade on this market is already open here' : 'An earlier order is not confirmed. Check the account first.' };
  }
  let posted = false, accepted = false;
  try {
    levels(o.side, o.px, o.stop, o.target);
    const a = await account(x), total = +(await call(x, 'GET', '/port/v1/balances/me')).TotalValue;
    if (!pos(total)) throw say('The balance could not be read');
    const i = await instrument(x, o.market), d = i.d, types = d.SupportedOrderTypes || [];
    const stopType = ['StopIfTraded', 'Stop'].find((k) => types.includes(k));
    if (!stopType || !types.includes('Market') || (o.target != null && !types.includes('Limit'))) throw say('This Saxo instrument takes no stop or target with the order, so nothing was sent');
    const q = await quote(x, i, a.AccountKey), entry = q ? (o.side === 'buy' ? q.ask : q.bid) : o.px;
    if (q && Math.abs(entry - o.px) / entry > LIM.gap) throw say(`Saxo’s price ${entry} differs from the chart’s ${o.px} by more than 0.2%`);
    levels(o.side, entry, o.stop, o.target);
    const dec = d.AmountDecimals, step = Number.isInteger(dec) && dec >= 0 ? (pos(d.IncrementSize) ? d.IncrementSize : 10 ** -dec) : null, min = d.MinimumTradeSize;
    const ccy = d.CurrencyCode;
    if (!step || !pos(min) || !ccy || !a.Currency) throw say('The size could not be worked out');
    const each = Math.abs(entry - o.stop) * (pos(d.PriceToContractFactor) ? d.PriceToContractFactor : 1) * (await rate(x, ccy, a.Currency));
    const amount = +(Math.floor(total * o.riskBps / 1e4 / each / step + 1e-9) * step).toFixed(dec);
    if (!(amount >= min)) throw say(`Too small for this stop: the smallest size risks ${(min * each).toFixed(2)} ${a.Currency}`);
    const risk = +(amount * each).toFixed(2);
    await dayRoom(x, total, risk, o.dayBps);
    const t = { ticket, side: o.side, uic: i.uic, asset: i.asset, amount, account: a.AccountKey };
    await patch(x.db, ticket, { uic: t.uic, asset: t.asset, amount, stop: o.stop, target: o.target ?? null, risk, ccy: a.Currency, stop_type: stopType });
    posted = true;
    const sent = await call(x, 'POST', '/trade/v2/orders', { ...market(t, o.side, amount),
      Orders: [leg(t, stopType, o.stop, 'GoodTillCancel'), ...(o.target != null ? [leg(t, 'Limit', o.target, 'GoodTillCancel')] : [])] }, { 'x-request-id': ticket });
    accepted = true;
    const ids = (sent.Orders || []).map((r) => String(r.OrderId));
    let stopId = null, targetId = null, working = [];
    for (let n = 0; n < 4 && !stopId; n++) {
      if (n) await x.wait(500);
      working = await openOrders(x);
      const mine = working.filter((w) => ids.includes(String(w.OrderId)));
      stopId = (mine.find((w) => w.OpenOrderType === stopType) || {}).OrderId || null;
      targetId = (mine.find((w) => w.OpenOrderType === 'Limit') || {}).OrderId || null;
    }
    const entryId = String(sent.OrderId);
    if (working.some((w) => String(w.OrderId) === entryId)) {   // not filled (a shut market): taken back, its stop with it
      await drop(x, entryId, t.account);
      return done('refused', 'Not filled, so the order was cancelled', { order_id: entryId });
    }
    const unchecked = q ? '' : ' Saxo’s price was not checked.';
    if (stopId) return done('open', `Filled with its stop.${unchecked}`, { order_id: entryId, stop_id: String(stopId), target_id: targetId && String(targetId) });
    await flatten(x, { ...t, stop_id: ids[0], target_id: ids[1] }, 'Closed at once: there was no stop at Saxo');
    return { status: 'closed', note: 'Closed at once: there was no stop at Saxo' };
  } catch (e) {
    const note = e.say || 'Something went wrong';
    // only an error before the order left, or Saxo's own certain refusal of it, means nothing happened
    if (accepted || (posted && (e.unknown || !e.say))) return done('unconfirmed', `${note}. It is not sent again: check the account.`);
    return done('refused', note);
  }
}
async function mine(x, ticket) {
  await ensure(x.db);
  const t = (await rows(x.db, "WHERE ticket=? AND status='open'", ticket))[0];
  if (!t) throw say('No such open trade');
  return t;
}
// the stop only closer to the price, on its losing side; the target anywhere on the winning side
async function move(x, ticket, { stop, target, px }) {
  const t = await mine(x, ticket), d = t.side === 'buy' ? 1 : -1, a = await account(x);
  const q = await quote(x, { uic: t.uic, asset: t.asset }, a.AccountKey), now = q ? (d > 0 ? q.bid : q.ask) : px;
  if (!pos(now)) throw say('No price, so nothing was changed');
  const change = async (id, type, price) => call(x, 'PATCH', '/trade/v2/orders', { OrderId: id, ...leg({ ...t, account: a.AccountKey }, type, price, 'GoodTillCancel') });
  if (stop != null) {
    if (!(pos(stop) && (stop - t.stop) * d > 0 && (now - stop) * d > 0)) throw say('A stop can only move closer to the price');
    await change(t.stop_id, t.stop_type, stop); await patch(x.db, ticket, { stop });
  }
  if (target != null) {
    if (!t.target_id || !(pos(target) && (target - now) * d > 0)) throw say('The target cannot go there');
    await change(t.target_id, 'Limit', target); await patch(x.db, ticket, { target });
  }
}
async function close(x, ticket) { await flatten(x, await mine(x, ticket), 'Closed here'); }
// reads the account and settles what is open here: gone = closed; no working stop = closed at once
async function book(x) {
  await ensure(x.db);
  const live = await rows(x.db, "WHERE status IN ('open','unconfirmed','sending')");
  if (live.length) {
    const [have, working] = [await positions(x), await openOrders(x)];
    for (const t of live) try {
      if (t.status === 'open') {
        if (held(have, t) <= 0) { await clear(x, [t.stop_id, t.target_id].filter(Boolean), (await account(x)).AccountKey); await patch(x.db, t.ticket, { status: 'closed', note: 'Closed at Saxo' }); }
        else if (!working.some((w) => String(w.OrderId) === t.stop_id)) await flatten(x, t, 'Closed: its stop was gone');
      } else if (x.now() - t.at > 60e3) {   // an unknown outcome, looked at a minute later
        if (!t.uic || held(have, t) <= 0) {
          const waiting = working.filter((w) => w.Uic === t.uic && +w.Amount === t.amount && w.OpenOrderType === 'Market').map((w) => String(w.OrderId));
          if (waiting.length) await clear(x, waiting, (await account(x)).AccountKey);
          await patch(x.db, t.ticket, { status: 'closed', note: 'Nothing of it is on the account' });
        } else {
          const stop = working.find((w) => w.Uic === t.uic && w.OpenOrderType === t.stop_type && +w.Price === t.stop);
          if (stop) await patch(x.db, t.ticket, { status: 'open', stop_id: String(stop.OrderId), note: 'Found on the account with its stop' });
          else await flatten(x, t, 'Closed: it had no stop');
        }
      }
    } catch (e) { if (e.reconnect) throw e; await patch(x.db, t.ticket, { note: e.say || 'Could not be settled' }); }   // the others are still looked at
  }
  return { trades: (await rows(x.db, 'ORDER BY at DESC LIMIT 20')).map((t) => ({ ticket: t.ticket, market: t.market, side: t.side, status: t.status, amount: t.amount, stop: t.stop, target: t.target, risk: t.risk, ccy: t.ccy, note: t.note, at: t.at })) };
}

module.exports = { MARKETS, LIM, configured, authorizeUrl, connect, linked, unlink, token, place, move, close, book };
