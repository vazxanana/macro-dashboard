// OANDA's practice account from X Charts (2 Jan 2027). Design: docs/superpowers/specs/2027-01-02-oanda-practice-design.md.
// The same rules as api/_saxo.js:
// - The practice server only: this file knows that address and no other.
// - Every order carries its stop in the same request. A trade found without one is closed at once. A stop only moves closer.
// - A size is never rounded up, and what cannot be worked out sends nothing.
// - An order with an unknown outcome is not sent again; it blocks new orders until the account has been read.
// - One open trade a market, only what was opened here can be changed or closed here, and no label is put on an order.
// The key is its own secret (OANDA_PRACTICE_TOKEN): the site's market data key is never used to trade.
'use strict';

const API = 'https://api-fxpractice.oanda.com';
const MARKETS = Object.freeze({ xau: 'XAU_USD', nas100: 'NAS100_USD' });
const LIM = Object.freeze({ risk: { min: 5, max: 100, def: 25 }, day: { min: 50, max: 1000, def: 300 }, gap: 0.002 });
const say = (text, o) => Object.assign(new Error(text), { say: text }, o);
const pos = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
const between = (n, l) => Number.isSafeInteger(n) && n >= l.min && n <= l.max;
const configured = (env) => !!env.OANDA_PRACTICE_TOKEN;

// ---- the store (D1) ----
async function ensure(db) {
  await db.prepare('CREATE TABLE IF NOT EXISTS oanda_trades (ticket TEXT PRIMARY KEY, market TEXT NOT NULL, side TEXT NOT NULL, status TEXT NOT NULL, amount REAL, stop REAL, target REAL, risk REAL, ccy TEXT, trade_id TEXT, note TEXT, at INTEGER NOT NULL)').run();
  await db.prepare('CREATE TABLE IF NOT EXISTS oanda_day (day TEXT PRIMARY KEY, start REAL NOT NULL)').run();
}
const rows = async (db, tail = '', ...a) => (await db.prepare('SELECT * FROM oanda_trades ' + tail).bind(...a).all()).results || [];
async function patch(db, ticket, o) {
  const k = Object.keys(o);
  await db.prepare(`UPDATE oanda_trades SET ${k.map((c) => c + '=?').join(',')} WHERE ticket=?`).bind(...k.map((c) => o[c] ?? null), ticket).run();
}

// ---- OANDA ----
async function call(x, method, path, body) {
  let r;
  try {
    r = await x.fetch(API + path, { method, signal: AbortSignal.timeout(10000), headers: { authorization: 'Bearer ' + x.env.OANDA_PRACTICE_TOKEN, 'content-type': 'application/json', 'accept-datetime-format': 'RFC3339' }, ...(body ? { body: JSON.stringify(body) } : {}) });
  } catch (e) { throw say('OANDA did not answer', { unknown: true }); }
  const j = await r.json().catch(() => null);
  if (r.ok) return j || {};
  if (r.status === 401 || r.status === 403) throw say('OANDA refused the saved key', { reconnect: true });
  const code = j && (j.errorCode || (j.orderRejectTransaction || {}).rejectReason);
  throw say(`OANDA refused: ${/^[A-Za-z][A-Za-z0-9_]{2,60}$/.test(code || '') ? code : r.status}`, { unknown: r.status >= 500 || r.status === 408 });
}
async function account(x) {
  const id = (((await call(x, 'GET', '/v3/accounts')).accounts || [])[0] || {}).id;
  if (!/^[A-Za-z0-9-]{3,40}$/.test(id || '')) throw say('OANDA gave no account');
  return `/v3/accounts/${id}`;
}
async function openTrades(x, acc) {
  const j = await call(x, 'GET', `${acc}/openTrades`);
  if (!Array.isArray(j.trades)) throw say('OANDA gave an unexpected answer');
  return j.trades;
}
// the price now, and the account's money for one of the instrument's currency
async function quote(x, acc, name, home) {
  const j = await call(x, 'GET', `${acc}/pricing?instruments=${name}&includeHomeConversions=true`), p = (j.prices || [])[0] || {};
  const bid = +(((p.bids || [])[0] || {}).price), ask = +(((p.asks || [])[0] || {}).price), ccy = name.split('_')[1];
  if (!pos(bid) || !pos(ask)) throw say('No price at OANDA');
  const rate = ccy === home ? 1 : +(((j.homeConversions || []).find((h) => h.currency === ccy) || {}).accountLoss);
  return { bid, ask, tradeable: p.tradeable !== false, rate };
}
async function details(x, acc, name) {
  const i = ((await call(x, 'GET', `${acc}/instruments?instruments=${name}`)).instruments || []).find((q) => q.name === name);
  const dp = i && i.displayPrecision, up = i && i.tradeUnitsPrecision, min = +(i && i.minimumTradeSize);
  if (!Number.isInteger(dp) || !Number.isInteger(up) || up < 0 || !pos(min)) throw say('OANDA’s practice account does not offer this market');
  return { dp, up, min };
}

// ---- trading ----
function levels(side, entry, stop, target) {
  const d = side === 'buy' ? 1 : -1;
  if (!pos(stop)) throw say('Every trade needs a stop');
  if (!((entry - stop) * d > 0)) throw say(`The stop must be ${d > 0 ? 'below' : 'above'} the entry`);
  if (target != null && !(pos(target) && (target - entry) * d > 0)) throw say(`The target must be ${d > 0 ? 'above' : 'below'} the entry`);
}
const held = (price, dp) => ({ price: price.toFixed(dp), timeInForce: 'GTC' });
const shut = (x, acc, id) => call(x, 'PUT', `${acc}/trades/${id}/close`, { units: 'ALL' });
async function closeTrade(x, acc, t, id, note) {
  const j = await shut(x, acc, id);
  if (!j.orderFillTransaction && (await openTrades(x, acc)).some((q) => q.id === id)) throw say('OANDA has not confirmed the close. The stop is left in place.');
  await patch(x.db, t.ticket, { status: 'closed', note });
}
async function dayRoom(x, total, risk, dayBps) {
  const day = new Date(x.now()).toISOString().slice(0, 10);
  await x.db.prepare('INSERT INTO oanda_day (day,start) VALUES (?,?) ON CONFLICT DO NOTHING').bind(day, total).run();
  const start = (await x.db.prepare('SELECT start FROM oanda_day WHERE day=?').bind(day).first()).start;
  const lost = Math.max(0, start - total), limit = start * dayBps / 1e4, cut = limit * 0.85;
  const atRisk = (await rows(x.db, "WHERE status IN ('open','unconfirmed')")).reduce((n, t) => n + (t.risk || 0), 0);
  if (!(limit > 0) || lost >= cut - 1e-9 || lost + atRisk + risk > cut + 1e-9) throw say(`Daily loss limit: ${lost.toFixed(2)} lost, ${atRisk.toFixed(2)} at risk, ${risk.toFixed(2)} proposed. New orders stop at ${cut.toFixed(2)}.`);
}
// o: { market, side, stop, target, px, riskBps, dayBps }. A market order, with its stop in the same request.
async function place(x, o, ticket) {
  await ensure(x.db);
  const done = async (status, note, more = {}) => { await patch(x.db, ticket, { status, note, ...more }); return { status, note }; };
  if (!o || !Object.hasOwn(MARKETS, o.market) || !['buy', 'sell'].includes(o.side) || !between(o.riskBps, LIM.risk) || !between(o.dayBps, LIM.day) || !pos(o.px)) return { status: 'refused', note: 'Check the market, side and risk' };
  if (!/^[A-Za-z0-9_-]{16}$/.test(ticket || '')) return { status: 'refused', note: 'Check the trade again' };
  const claimed = (await x.db.prepare("INSERT INTO oanda_trades (ticket,market,side,status,at) SELECT ?,?,?,'sending',? WHERE NOT EXISTS (SELECT 1 FROM oanda_trades WHERE status IN ('sending','unconfirmed') OR (market=? AND status='open')) ON CONFLICT DO NOTHING")
    .bind(ticket, o.market, o.side, x.now(), o.market).run()).meta.changes === 1;
  if (!claimed) {
    if ((await rows(x.db, 'WHERE ticket=?', ticket))[0]) return { status: 'refused', note: 'This order was already sent' };
    const open = await rows(x.db, "WHERE status='open' AND market=?", o.market);
    return { status: 'refused', note: open.length ? 'A trade on this market is already open here' : 'An earlier order is not confirmed. Check the account first.' };
  }
  let posted = false, accepted = false;
  try {
    const name = MARKETS[o.market], d = o.side === 'buy' ? 1 : -1;
    levels(o.side, o.px, o.stop, o.target);
    const acc = await account(x), a = (await call(x, 'GET', `${acc}/summary`)).account || {}, total = +a.NAV;
    if (!pos(total) || !a.currency) throw say('The balance could not be read');
    const i = await details(x, acc, name), q = await quote(x, acc, name, a.currency), entry = d > 0 ? q.ask : q.bid;
    if (!q.tradeable) throw say('The market is shut at OANDA');
    if (Math.abs(entry - o.px) / entry > LIM.gap) throw say(`OANDA’s price ${entry} differs from the chart’s ${o.px} by more than 0.2%`);
    const stop = +o.stop.toFixed(i.dp), target = o.target == null ? null : +o.target.toFixed(i.dp);
    levels(o.side, entry, stop, target);
    if (!pos(q.rate)) throw say('The size could not be worked out: no exchange rate');
    const step = 10 ** -i.up, each = Math.abs(entry - stop) * q.rate;
    const amount = +(Math.floor(total * o.riskBps / 1e4 / each / step + 1e-9) * step).toFixed(i.up);
    if (!(amount >= i.min)) throw say(`Too small for this stop: the smallest size risks ${(i.min * each).toFixed(2)} ${a.currency}`);
    const risk = +(amount * each).toFixed(2);
    await dayRoom(x, total, risk, o.dayBps);
    await patch(x.db, ticket, { amount, stop, target, risk, ccy: a.currency });
    posted = true;
    const sent = await call(x, 'POST', `${acc}/orders`, { order: { type: 'MARKET', instrument: name, units: String(d * amount), timeInForce: 'FOK', positionFill: 'OPEN_ONLY',
      priceBound: (entry * (1 + d * LIM.gap)).toFixed(i.dp), stopLossOnFill: held(stop, i.dp), ...(target == null ? {} : { takeProfitOnFill: held(target, i.dp) }) } });
    const id = (((sent.orderFillTransaction || {}).tradeOpened) || {}).tradeID;
    if (!id) {
      const why = (sent.orderCancelTransaction || {}).reason;
      if (why) return done('refused', `Not filled: ${/^[A-Z_]{3,60}$/.test(why) ? why : 'cancelled by OANDA'}`);
      accepted = true;
      throw say('OANDA did not say whether it filled');
    }
    accepted = true;
    await patch(x.db, ticket, { trade_id: String(id) });
    const mine = (await openTrades(x, acc)).find((t) => t.id === String(id));
    if (!mine) return done('closed', 'Filled, then closed at OANDA straight away');
    if (mine.stopLossOrder) return done('open', 'Filled with its stop.');
    await closeTrade(x, acc, { ticket }, String(id), 'Closed at once: there was no stop at OANDA');
    return { status: 'closed', note: 'Closed at once: there was no stop at OANDA' };
  } catch (e) {
    const note = e.say || 'Something went wrong';
    // only an error before the order left, or OANDA's own certain refusal of it, means nothing happened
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
// The stop only closer to the price, on its losing side; the target anywhere on the winning side. OANDA swaps the order in one step.
async function move(x, ticket, { stop, target }) {
  const t = await mine(x, ticket), d = t.side === 'buy' ? 1 : -1, acc = await account(x), name = MARKETS[t.market];
  const i = await details(x, acc, name), q = await quote(x, acc, name, name.split('_')[1]), now = d > 0 ? q.bid : q.ask;
  const change = (body) => call(x, 'PUT', `${acc}/trades/${t.trade_id}/orders`, body);
  if (stop != null) {
    const s = pos(stop) ? +stop.toFixed(i.dp) : 0;
    if (!(pos(s) && (s - t.stop) * d > 0 && (now - s) * d > 0)) throw say('A stop can only move closer to the price');
    await change({ stopLoss: held(s, i.dp) }); await patch(x.db, ticket, { stop: s });
  }
  if (target != null) {
    const g = pos(target) ? +target.toFixed(i.dp) : 0;
    if (!(pos(g) && (g - now) * d > 0)) throw say('The target cannot go there');
    await change({ takeProfit: held(g, i.dp) }); await patch(x.db, ticket, { target: g });
  }
}
async function close(x, ticket) { const t = await mine(x, ticket); await closeTrade(x, await account(x), t, t.trade_id, 'Closed here'); }
// reads the account and settles what is open here: gone = closed; no stop = closed at once
async function book(x) {
  await ensure(x.db);
  const live = await rows(x.db, "WHERE status IN ('open','unconfirmed','sending')");
  if (live.length) {
    const acc = await account(x), all = await openTrades(x, acc);
    for (const t of live) try {
      if (t.status === 'open') {
        const p = all.find((q) => q.id === t.trade_id);
        if (!p) await patch(x.db, t.ticket, { status: 'closed', note: 'Closed at OANDA' });
        else if (!p.stopLossOrder) await closeTrade(x, acc, t, p.id, 'Closed: its stop was gone');
      } else if (x.now() - t.at > 60e3) {   // an unknown outcome, looked at a minute later: known by market, size and time
        const units = (t.side === 'buy' ? 1 : -1) * t.amount;
        const p = all.find((q) => q.id === t.trade_id || (q.instrument === MARKETS[t.market] && +q.currentUnits === units && Date.parse(q.openTime) >= t.at - 5000));
        if (!p) await patch(x.db, t.ticket, { status: 'closed', note: 'Nothing of it is on the account' });
        else if (p.stopLossOrder) await patch(x.db, t.ticket, { status: 'open', trade_id: p.id, note: 'Found on the account with its stop' });
        else await closeTrade(x, acc, t, p.id, 'Closed: it had no stop');
      }
    } catch (e) { if (e.reconnect) throw e; await patch(x.db, t.ticket, { note: e.say || 'Could not be settled' }); }   // the others are still looked at
  }
  return { trades: (await rows(x.db, 'ORDER BY at DESC LIMIT 20')).map((t) => ({ ticket: t.ticket, market: t.market, side: t.side, status: t.status, amount: t.amount, stop: t.stop, target: t.target, risk: t.risk, ccy: t.ccy, note: t.note, at: t.at })) };
}

module.exports = { MARKETS, LIM, configured, account, place, move, close, book };
