// tastytrade's sandbox from X Charts (1 Jan 2027). Design: docs/superpowers/specs/2027-01-01-tastytrade-sandbox-design.md.
// The same rules as api/_saxo.js:
// - The sandbox only: this file knows tastytrade's sandbox address and no other.
// - Every order carries its stop in the same request. A filled order found without a working stop is closed at once, and so is
//   one whose stop later disappears, or whose fill risks far more than was planned. A stop only moves closer.
// - A size is never rounded up, and what cannot be worked out sends nothing.
// - An order with an unknown outcome is not sent again; it blocks new orders until the account has been read.
// - One open trade a market, and only what was opened here can be changed or closed here.
'use strict';
const crypto = require('node:crypto');

const API = 'https://api.cert.tastyworks.com';
// the exchange's own figures: dollars a point and the smallest price step
const MARKETS = Object.freeze({ mgc: { product: 'MGC', point: 10, tick: 0.1 }, mnq: { product: 'MNQ', point: 2, tick: 0.25 } });
const LIM = Object.freeze({ risk: { min: 5, max: 100, def: 25 }, day: { min: 50, max: 1000, def: 300 }, over: 1.5 });
const DEAD = new Set(['Filled', 'Cancelled', 'Rejected', 'Expired', 'Removed', 'Partially Removed']);
const WORKING = (o) => o && !DEAD.has(o.status) && o.status !== 'Cancel Requested';
const say = (text, o) => Object.assign(new Error(text), { say: text }, o);
const pos = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
const between = (n, l) => Number.isSafeInteger(n) && n >= l.min && n <= l.max;
const configured = (env) => !!(env.TASTY_CLIENT_SECRET && env.TASTY_REFRESH_TOKEN);

// ---- the store (D1) ----
async function ensure(db) {
  await db.prepare('CREATE TABLE IF NOT EXISTS tasty_trades (ticket TEXT PRIMARY KEY, market TEXT NOT NULL, side TEXT NOT NULL, status TEXT NOT NULL, symbol TEXT, amount INTEGER, stop REAL, target REAL, risk REAL, order_id TEXT, complex_id TEXT, stop_id TEXT, target_id TEXT, note TEXT, closing INTEGER, at INTEGER NOT NULL)').run();
  await db.prepare('CREATE TABLE IF NOT EXISTS tasty_day (day TEXT PRIMARY KEY, start REAL NOT NULL)').run();
}
const rows = async (db, tail = '', ...a) => (await db.prepare('SELECT * FROM tasty_trades ' + tail).bind(...a).all()).results || [];
async function patch(db, ticket, o) {
  const k = Object.keys(o);
  await db.prepare(`UPDATE tasty_trades SET ${k.map((c) => c + '=?').join(',')} WHERE ticket=?`).bind(...k.map((c) => o[c] ?? null), ticket).run();
}

// ---- tastytrade ----
// the owner's personal key (a refresh token that does not expire) buys a 15-minute access token, kept in memory
const held_ = new Map();
const headers = { 'user-agent': 'x-charts/1.0', accept: 'application/json', 'content-type': 'application/json' };
async function token(x) {
  const id = crypto.createHash('sha256').update(x.env.TASTY_CLIENT_SECRET + '|' + x.env.TASTY_REFRESH_TOKEN).digest('hex'), have = held_.get(id);
  if (have && have.until - x.now() > 60e3) return have.a;
  const r = await x.fetch(`${API}/oauth/token`, { method: 'POST', signal: AbortSignal.timeout(10000), headers,
    body: JSON.stringify({ grant_type: 'refresh_token', refresh_token: x.env.TASTY_REFRESH_TOKEN, client_secret: x.env.TASTY_CLIENT_SECRET }) }).catch(() => null);
  const j = r && (await r.json().catch(() => null));
  if (r && (r.status === 400 || r.status === 401 || r.status === 403)) throw say('tastytrade refused the saved key', { reconnect: true });
  if (!r || !r.ok || !j || typeof j.access_token !== 'string') throw say('tastytrade did not answer');
  held_.set(id, { a: j.access_token, until: x.now() + (+j.expires_in || 900) * 1000 });
  return j.access_token;
}
async function call(x, method, path, body) {
  const t = await token(x);
  let r;
  try { r = await x.fetch(API + path, { method, signal: AbortSignal.timeout(10000), headers: { ...headers, authorization: 'Bearer ' + t }, ...(body ? { body: JSON.stringify(body) } : {}) }); }
  catch (e) { throw say('tastytrade did not answer', { unknown: true }); }
  const j = await r.json().catch(() => null);
  if (r.ok) return (j && j.data) || {};
  const code = j && j.error && j.error.code;
  throw say(`tastytrade refused: ${/^[A-Za-z][A-Za-z0-9_.-]{2,60}$/.test(code || '') ? code : r.status}`, { unknown: r.status >= 500 || r.status === 408 });
}
const items = async (x, path) => { const d = await call(x, 'GET', path); if (!Array.isArray(d.items)) throw say('tastytrade gave an unexpected answer'); return d.items; };
async function account(x) {
  const first = (await items(x, '/customers/me/accounts'))[0], n = first && ((first.account || first)['account-number']);
  if (!/^[A-Za-z0-9]{3,20}$/.test(n || '')) throw say('tastytrade gave no account');
  return `/accounts/${n}`;
}
const orders = (x, acc) => items(x, `${acc}/orders/live?per-page=200`);   // today's orders, and older ones still working
// contracts held on this trade's side
async function held(x, acc, t) {
  const p = (await items(x, `${acc}/positions`)).filter((q) => q.symbol === t.symbol);
  return p.reduce((n, q) => n + (q['quantity-direction'] === 'Short' ? -1 : q['quantity-direction'] === 'Long' ? 1 : 0) * +q.quantity, 0) * (t.side === 'buy' ? 1 : -1);
}
// the front month of the micro
async function front(x, m) {
  const f = (await items(x, `/instruments/futures?${new URLSearchParams({ 'product-code[]': m.product })}`))
    .filter((i) => i['product-code'] === m.product && i['active-month'] === true && i.active !== false && i['is-closing-only'] !== true && i['is-tradeable'] !== false);
  if (f.length !== 1 || !String(f[0].symbol).startsWith('/' + m.product)) throw say('The front contract could not be told, so nothing was sent');
  return f[0].symbol;
}

// ---- trading ----
function levels(side, entry, stop, target) {
  const d = side === 'buy' ? 1 : -1;
  if (!pos(stop)) throw say('Every trade needs a stop');
  if (!((entry - stop) * d > 0)) throw say(`The stop must be ${d > 0 ? 'below' : 'above'} the entry`);
  if (target != null && !(pos(target) && (target - entry) * d > 0)) throw say(`The target must be ${d > 0 ? 'above' : 'below'} the entry`);
}
// to the exchange's price step; `up` says which way
const snap = (v, tick, up) => +((up == null ? Math.round(v / tick) : up ? Math.ceil(v / tick - 1e-6) : Math.floor(v / tick + 1e-6)) * tick).toFixed(4);
const legs = (t, action) => [{ 'instrument-type': 'Future', symbol: t.symbol, quantity: t.amount, action }];
const out = (t) => (t.side === 'buy' ? 'Sell' : 'Buy');
const stopOrder = (t, price) => ({ 'order-type': 'Stop', 'time-in-force': 'GTC', 'stop-trigger': price, legs: legs(t, out(t)) });
const targetOrder = (t, price) => ({ 'order-type': 'Limit', 'time-in-force': 'GTC', price, 'price-effect': t.side === 'buy' ? 'Credit' : 'Debit', legs: legs(t, out(t)) });
const covers = (o, t) => {
  const l = (o.legs || [])[0] || {};
  return WORKING(o) && o['order-type'] === 'Stop' && l.symbol === t.symbol && l.action === out(t) && +l.quantity >= t.amount && (+o['stop-trigger'] - t.stop) * (t.side === 'buy' ? 1 : -1) >= 0;
};
// cancels the bracket and reads it back: a stop left working with no position would open a new trade when touched
async function clear(x, acc, t) {
  if (t.complex_id) await call(x, 'DELETE', `${acc}/complex-orders/${t.complex_id}`).catch(() => {});
  const ids = [t.order_id, t.stop_id, t.target_id].filter(Boolean).map(String);
  const left = async () => (await orders(x, acc)).filter((o) => ids.includes(String(o.id)) && WORKING(o));
  for (const o of await left()) await call(x, 'DELETE', `${acc}/orders/${o.id}`).catch(() => {});
  if ((await left()).length) throw say('A stop or target was not cancelled at tastytrade. Check the account.');
}
// one closing order at a time: a close is an opposite market order, so two at once would open a trade with no stop
async function alone(x, t, work) {
  const now = x.now(), mine = (await x.db.prepare('UPDATE tasty_trades SET closing=? WHERE ticket=? AND (closing IS NULL OR closing<?)').bind(now + 60000, t.ticket, now).run()).meta.changes === 1;
  if (!mine) throw say('A close is already on its way. Look again in a moment.');
  try { await work(); } finally { await patch(x.db, t.ticket, { closing: null }); }
}
// closes what this trade still holds, then takes its stop and target away. The stop stays until the position is seen gone.
const flatten = (x, acc, t, note) => alone(x, t, () => send(x, acc, t, note));
async function send(x, acc, t, note) {
  const have = await held(x, acc, t), amount = Math.min(have, t.amount);
  if (amount > 0) {
    await call(x, 'POST', `${acc}/orders`, { 'time-in-force': 'Day', 'order-type': 'Market', legs: legs({ ...t, amount }, out(t)) });
    let gone = false;
    for (let i = 0; i < 4 && !gone; i++) { gone = (await held(x, acc, t)) <= have - amount; if (!gone) await x.wait(500); }
    if (!gone) throw say('tastytrade has not confirmed the close. The stop is left in place.');
  }
  await clear(x, acc, t);
  await patch(x.db, t.ticket, { status: 'closed', note });
}
// what this ticket left at tastytrade: its entry (found by the ticket), then the bracket's working stop and target
function find(all, ticket) {
  const entry = all.find((o) => o['external-identifier'] === ticket);
  if (!entry) return {};
  const cid = entry['complex-order-id'], kids = all.filter((o) => cid != null && o['complex-order-id'] === cid && o.id !== entry.id && WORKING(o));
  return { entry, cid, stop: kids.find((o) => o['order-type'] === 'Stop'), target: kids.find((o) => o['order-type'] === 'Limit') };
}
const ids = (f) => ({ order_id: f.entry && String(f.entry.id), complex_id: f.cid == null ? null : String(f.cid), stop_id: f.stop && String(f.stop.id), target_id: f.target && String(f.target.id) });
const fillPrice = (entry) => {
  const f = ((entry.legs || [])[0] || {}).fills || [], n = f.reduce((a, q) => a + +q.quantity, 0);
  return n > 0 ? f.reduce((a, q) => a + +q['fill-price'] * +q.quantity, 0) / n : null;
};
async function dayRoom(x, total, risk, dayBps) {
  const day = new Date(x.now()).toISOString().slice(0, 10);
  await x.db.prepare('INSERT INTO tasty_day (day,start) VALUES (?,?) ON CONFLICT DO NOTHING').bind(day, total).run();
  const start = (await x.db.prepare('SELECT start FROM tasty_day WHERE day=?').bind(day).first()).start;
  const lost = Math.max(0, start - total), limit = start * dayBps / 1e4, cut = limit * 0.85;
  const atRisk = (await rows(x.db, "WHERE status IN ('open','unconfirmed')")).reduce((n, t) => n + (t.risk || 0), 0);
  if (!(limit > 0) || lost >= cut - 1e-9 || lost + atRisk + risk > cut + 1e-9) throw say(`Daily loss limit: ${lost.toFixed(2)} lost, ${atRisk.toFixed(2)} at risk, ${risk.toFixed(2)} proposed. New orders stop at ${cut.toFixed(2)}.`);
}
// o: { market, side, stop, target, px, riskBps, dayBps }. A market order, with its stop in the same request.
// px is the chart's price (delayed): the sandbox gives none, so the fill is checked against the plan afterwards.
async function place(x, o, ticket) {
  await ensure(x.db);
  const done = async (status, note, more = {}) => { await patch(x.db, ticket, { status, note, ...more }); return { status, note }; };
  if (!o || !Object.hasOwn(MARKETS, o.market) || !['buy', 'sell'].includes(o.side) || !between(o.riskBps, LIM.risk) || !between(o.dayBps, LIM.day) || !pos(o.px)) return { status: 'refused', note: 'Check the market, side and risk' };
  if (!/^[A-Za-z0-9_-]{16}$/.test(ticket || '')) return { status: 'refused', note: 'Check the trade again' };
  const claimed = (await x.db.prepare("INSERT INTO tasty_trades (ticket,market,side,status,at) SELECT ?,?,?,'sending',? WHERE NOT EXISTS (SELECT 1 FROM tasty_trades WHERE status IN ('sending','unconfirmed') OR (market=? AND status='open')) ON CONFLICT DO NOTHING")
    .bind(ticket, o.market, o.side, x.now(), o.market).run()).meta.changes === 1;
  if (!claimed) {
    if ((await rows(x.db, 'WHERE ticket=?', ticket))[0]) return { status: 'refused', note: 'This order was already sent' };
    const open = await rows(x.db, "WHERE status='open' AND market=?", o.market);
    return { status: 'refused', note: open.length ? 'A trade on this market is already open here' : 'An earlier order is not confirmed. Check the account first.' };
  }
  let posted = false, accepted = false;
  try {
    const m = MARKETS[o.market], d = o.side === 'buy' ? 1 : -1;
    levels(o.side, o.px, o.stop, o.target);
    const stop = snap(o.stop, m.tick, d > 0), target = o.target == null ? null : snap(o.target, m.tick);   // the stop rounds towards the price
    levels(o.side, o.px, stop, target);
    const acc = await account(x), total = +(await call(x, 'GET', `${acc}/balances`))['net-liquidating-value'];
    if (!pos(total)) throw say('The balance could not be read');
    const each = Math.abs(o.px - stop) * m.point, planned = total * o.riskBps / 1e4, amount = Math.floor(planned / each + 1e-9);
    if (!(amount >= 1)) throw say(`Too small for this stop: one contract risks ${each.toFixed(2)} USD`);
    const risk = +(amount * each).toFixed(2);
    await dayRoom(x, total, risk, o.dayBps);
    const t = { ticket, side: o.side, symbol: await front(x, m), amount };
    await patch(x.db, ticket, { symbol: t.symbol, amount, stop, target, risk });
    posted = true;
    await call(x, 'POST', `${acc}/complex-orders`, { type: target == null ? 'OTO' : 'OTOCO',
      'trigger-order': { 'time-in-force': 'Day', 'order-type': 'Market', 'external-identifier': ticket, legs: legs(t, d > 0 ? 'Buy' : 'Sell') },
      orders: [...(target == null ? [] : [targetOrder(t, target)]), stopOrder(t, stop)] });
    accepted = true;
    let f = {};
    for (let n = 0; n < 4 && !(f.entry && f.entry.status === 'Filled' && f.stop); n++) { if (n) await x.wait(500); f = find(await orders(x, acc), ticket); }
    if (!f.entry) throw say('The order was taken but is not listed yet');
    const row = { ...t, ...ids(f) };
    await patch(x.db, ticket, ids(f));
    if (f.entry.status !== 'Filled') {   // not filled (a shut market): the whole bracket is taken back
      await clear(x, acc, row);
      if ((await held(x, acc, t)) <= 0) return done('refused', 'Not filled, so the order was cancelled');
      await flatten(x, acc, row, 'Closed at once: only part of it filled');
      return { status: 'closed', note: 'Closed at once: only part of it filled' };
    }
    const fill = fillPrice(f.entry), real = fill == null ? null : +((fill - stop) * d * m.point * amount).toFixed(2);
    const why = !f.stop ? 'Closed at once: there was no stop at tastytrade'
      : real != null && (real <= 0 || real > Math.max(planned, risk) * LIM.over) ? `Closed at once: filled at ${fill}, too far from the chart’s ${o.px} for this stop` : null;
    if (why) { await flatten(x, acc, row, why); return { status: 'closed', note: why }; }
    return done('open', fill == null ? 'Filled with its stop.' : `Filled at ${+fill.toFixed(4)} with its stop.`, { risk: real ?? risk });
  } catch (e) {
    const note = e.say || 'Something went wrong';
    // only an error before the order left, or tastytrade's own certain refusal of it, means nothing happened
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
// The stop only closer to the price, on its losing side; the target anywhere on the winning side. tastytrade swaps the order
// for a new one, and holds the new one back until the old one is cancelled, so the position is never without a stop.
async function move(x, ticket, { stop, target, px }) {
  const t = await mine(x, ticket), m = MARKETS[t.market], d = t.side === 'buy' ? 1 : -1, acc = await account(x);
  if (!pos(px)) throw say('No price, so nothing was changed');
  const change = async (id, body, field, price, column) => {
    const next = await call(x, 'PUT', `${acc}/orders/${id}`, body);
    const now = (await orders(x, acc)).find((o) => String(o.id) === String(next.id) && WORKING(o));
    if (!now || +now[field] !== price) throw say('tastytrade did not confirm the change. Check the account.');
    await patch(x.db, ticket, { [column]: String(now.id) });
  };
  if (stop != null) {
    const s = pos(stop) ? snap(stop, m.tick, d > 0) : 0;
    if (!(pos(s) && (s - t.stop) * d > 0 && (px - s) * d > 0)) throw say('A stop can only move closer to the price');
    await change(t.stop_id, stopOrder(t, s), 'stop-trigger', s, 'stop_id'); await patch(x.db, ticket, { stop: s });
  }
  if (target != null) {
    const g = pos(target) ? snap(target, m.tick) : 0;
    if (!t.target_id || !(pos(g) && (g - px) * d > 0)) throw say('The target cannot go there');
    await change(t.target_id, targetOrder(t, g), 'price', g, 'target_id'); await patch(x.db, ticket, { target: g });
  }
}
async function close(x, ticket) { const t = await mine(x, ticket); await flatten(x, await account(x), t, 'Closed here'); }
// reads the account and settles what is open here: gone = closed; no working stop = closed at once
async function book(x) {
  await ensure(x.db);
  const live = await rows(x.db, "WHERE status IN ('open','unconfirmed','sending')");
  if (live.length) {
    const acc = await account(x), all = await orders(x, acc);
    for (const t of live) try {
      if (t.status === 'open') {
        if ((await held(x, acc, t)) <= 0) { await clear(x, acc, t); await patch(x.db, t.ticket, { status: 'closed', note: 'Closed at tastytrade' }); }
        else if (!all.some((o) => String(o.id) === t.stop_id && WORKING(o))) {
          // a moved stop is a new order, maybe not saved here yet: a working stop no further away than ours still covers the trade
          const s = all.find((o) => covers(o, t));
          if (s) await patch(x.db, t.ticket, { stop_id: String(s.id), stop: +s['stop-trigger'] });
          else await flatten(x, acc, t, 'Closed: its stop was gone');
        }
      } else if (x.now() - t.at > 60e3) {   // an unknown outcome, looked at a minute later
        const f = find(all, t.ticket), row = { ...t, ...(f.entry ? ids(f) : {}) };
        if (!t.symbol || (await held(x, acc, t)) <= 0) { await clear(x, acc, row); await patch(x.db, t.ticket, { status: 'closed', note: 'Nothing of it is on the account' }); }
        else if (f.stop) await patch(x.db, t.ticket, { status: 'open', note: 'Found on the account with its stop', ...ids(f) });
        else await flatten(x, acc, row, 'Closed: it had no stop');
      }
    } catch (e) { if (e.reconnect) throw e; await patch(x.db, t.ticket, { note: e.say || 'Could not be settled' }); }   // the others are still looked at
  }
  return { trades: (await rows(x.db, 'ORDER BY at DESC LIMIT 20')).map((t) => ({ ticket: t.ticket, market: t.market, side: t.side, status: t.status, amount: t.amount, stop: t.stop, target: t.target, risk: t.risk, ccy: 'USD', note: t.note, at: t.at })) };
}

module.exports = { MARKETS, LIM, configured, token, place, move, close, book };
