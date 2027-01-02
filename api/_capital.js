// Capital.com's demo account from X Charts (2 Jan 2027). Design: docs/superpowers/specs/2027-01-02-capital-demo-design.md.
// The same rules as api/_oanda-practice.js:
// - The demo server only: this file knows that address and no other.
// - Every order carries its stop in the same request. A position whose stop cannot be seen is closed at once, and so is one
//   filled so far from the plan that it risks half as much again. A stop only moves closer.
// - A size is never rounded up, and what cannot be worked out sends nothing.
// - An order with an unknown outcome is not sent again; it blocks new orders until the account has been read.
// - One open trade a market, only what was opened here can be changed or closed here, and no label is put on an order.
'use strict';
const crypto = require('node:crypto');

const API = 'https://demo-api-capital.backend-capital.com/api/v1';
const MARKETS = Object.freeze({ xau: 'GOLD', nas100: 'US100' });
const LIM = Object.freeze({ risk: { min: 5, max: 100, def: 25 }, day: { min: 50, max: 1000, def: 300 }, gap: 0.002, over: 1.5 });
const say = (text, o) => Object.assign(new Error(text), { say: text }, o);
const pos = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
const between = (n, l) => Number.isSafeInteger(n) && n >= l.min && n <= l.max;
const configured = (env) => !!(env.CAPITAL_API_KEY && env.CAPITAL_IDENTIFIER && env.CAPITAL_PASSWORD);

// ---- the store (D1) ----
async function ensure(db) {
  await db.prepare('CREATE TABLE IF NOT EXISTS capital_trades (ticket TEXT PRIMARY KEY, market TEXT NOT NULL, side TEXT NOT NULL, status TEXT NOT NULL, amount REAL, stop REAL, target REAL, risk REAL, ccy TEXT, deal_id TEXT, note TEXT, at INTEGER NOT NULL)').run();
  await db.prepare('CREATE TABLE IF NOT EXISTS capital_day (day TEXT PRIMARY KEY, start REAL NOT NULL)').run();
}
const rows = async (db, tail = '', ...a) => (await db.prepare('SELECT * FROM capital_trades ' + tail).bind(...a).all()).results || [];
async function patch(db, ticket, o) {
  const k = Object.keys(o);
  await db.prepare(`UPDATE capital_trades SET ${k.map((c) => c + '=?').join(',')} WHERE ticket=?`).bind(...k.map((c) => o[c] ?? null), ticket).run();
}

// ---- Capital.com ----
// a session lasts ten minutes after its last use, and new ones are limited, so it is kept in memory
const sessions = new Map();
const idOf = (env) => crypto.createHash('sha256').update(`${env.CAPITAL_API_KEY}|${env.CAPITAL_IDENTIFIER}|${env.CAPITAL_PASSWORD}`).digest('hex');
async function session(x) {
  const id = idOf(x.env), have = sessions.get(id);
  if (have && have.until > x.now()) return have;
  const r = await x.fetch(`${API}/session`, { method: 'POST', signal: AbortSignal.timeout(10000), headers: { 'content-type': 'application/json', 'x-cap-api-key': x.env.CAPITAL_API_KEY },
    body: JSON.stringify({ identifier: x.env.CAPITAL_IDENTIFIER, password: x.env.CAPITAL_PASSWORD }) }).catch(() => null);
  if (r && (r.status === 400 || r.status === 401 || r.status === 403)) throw say('Capital.com refused the saved key', { reconnect: true });
  const cst = r && r.ok && r.headers.get('cst'), token = r && r.ok && r.headers.get('x-security-token');
  if (!cst || !token) throw say('Capital.com did not answer');
  const j = await r.json().catch(() => null);
  const s = { cst, token, account: j && j.currentAccountId, until: x.now() + 9 * 60e3 };
  sessions.set(id, s);
  return s;
}
async function call(x, method, path, body, again = true) {
  const s = await session(x);
  let r;
  try {
    r = await x.fetch(API + path, { method, signal: AbortSignal.timeout(10000), headers: { 'content-type': 'application/json', cst: s.cst, 'x-security-token': s.token }, ...(body ? { body: JSON.stringify(body) } : {}) });
  } catch (e) { throw say('Capital.com did not answer', { unknown: true }); }
  if (r.status === 401) {   // an ended session: nothing was done, so a new one and the same request once
    sessions.delete(idOf(x.env));
    if (again) return call(x, method, path, body, false);
    throw say('Capital.com refused the saved key', { reconnect: true });
  }
  const j = await r.json().catch(() => null);
  if (r.ok) { s.until = x.now() + 9 * 60e3; return j || {}; }
  const code = j && j.errorCode;
  throw say(`Capital.com refused: ${/^[A-Za-z][A-Za-z0-9_.-]{2,80}$/.test(code || '') ? code : r.status}`, { unknown: r.status >= 500 || r.status === 408, status: r.status });
}
async function account(x) {
  const s = await session(x), all = (await call(x, 'GET', '/accounts')).accounts || [];
  const a = all.find((q) => q.accountId === s.account) || all.find((q) => q.preferred) || null;
  const total = a && +((a.balance || {}).balance);
  if (!a || !a.currency || !pos(total)) throw say('The balance could not be read');
  return { ccy: a.currency, total };
}
async function positions(x) {
  const j = await call(x, 'GET', '/positions');
  if (!Array.isArray(j.positions)) throw say('Capital.com gave an unexpected answer');
  return j.positions.map((q) => ({ ...(q.position || {}), epic: (q.market || {}).epic }));
}
async function market(x, epic) {
  let j;
  try { j = await call(x, 'GET', `/markets/${epic}`); } catch (e) { if (e.status === 404) throw say('Capital.com does not offer this market under this name, so nothing was sent'); throw e; }
  const s = j.snapshot || {}, i = j.instrument || {}, r = j.dealingRules || {};
  const bid = +s.bid, ask = +s.offer;
  if (!pos(bid) || !pos(ask)) throw say('No price at Capital.com');
  return { bid, ask, tradeable: s.marketStatus === 'TRADEABLE', dp: Number.isInteger(s.decimalPlacesFactor) ? s.decimalPlacesFactor : 2,
    ccy: i.currency, lot: pos(+i.lotSize) ? +i.lotSize : 1, min: +((r.minDealSize || {}).value), step: +((r.minSizeIncrement || {}).value), max: +((r.maxDealSize || {}).value) };
}
// the account's money for one of the instrument's currency
async function rate(x, ccy, home) {
  if (ccy === home) return 1;
  for (const [pair, inv] of [[home + ccy, true], [ccy + home, false]]) {
    if (!/^[A-Z]{6}$/.test(pair)) break;
    try { const q = await market(x, pair); return inv ? 1 / q.bid : q.ask; } catch (e) { if (e.reconnect) throw e; }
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
// closing is by the position's own id, so asking twice cannot open anything
async function closeDeal(x, t, id, note) {
  let failed = null;
  try { await call(x, 'DELETE', `/positions/${encodeURIComponent(id)}`); } catch (e) { failed = e; }
  let gone = false;
  for (let i = 0; i < 4 && !gone; i++) { gone = !(await positions(x)).some((p) => p.dealId === id); if (!gone) await x.wait(500); }
  if (!gone) throw say(failed ? failed.say : 'Capital.com has not confirmed the close. The stop is left in place.');
  await patch(x.db, t.ticket, { status: 'closed', note });
}
async function dayRoom(x, total, risk, dayBps) {
  const day = new Date(x.now()).toISOString().slice(0, 10);
  await x.db.prepare('INSERT INTO capital_day (day,start) VALUES (?,?) ON CONFLICT DO NOTHING').bind(day, total).run();
  const start = (await x.db.prepare('SELECT start FROM capital_day WHERE day=?').bind(day).first()).start;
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
  const claimed = (await x.db.prepare("INSERT INTO capital_trades (ticket,market,side,status,at) SELECT ?,?,?,'sending',? WHERE NOT EXISTS (SELECT 1 FROM capital_trades WHERE status IN ('sending','unconfirmed') OR (market=? AND status='open')) ON CONFLICT DO NOTHING")
    .bind(ticket, o.market, o.side, x.now(), o.market).run()).meta.changes === 1;
  if (!claimed) {
    if ((await rows(x.db, 'WHERE ticket=?', ticket))[0]) return { status: 'refused', note: 'This order was already sent' };
    const open = await rows(x.db, "WHERE status='open' AND market=?", o.market);
    return { status: 'refused', note: open.length ? 'A trade on this market is already open here' : 'An earlier order is not confirmed. Check the account first.' };
  }
  let posted = false, accepted = false;
  try {
    const epic = MARKETS[o.market], d = o.side === 'buy' ? 1 : -1;
    levels(o.side, o.px, o.stop, o.target);
    const a = await account(x), q = await market(x, epic), entry = d > 0 ? q.ask : q.bid;
    if (!q.tradeable) throw say('The market is shut at Capital.com');
    if (Math.abs(entry - o.px) / entry > LIM.gap) throw say(`Capital.com’s price ${entry} differs from the chart’s ${o.px} by more than 0.2%`);
    const stop = +o.stop.toFixed(q.dp), target = o.target == null ? null : +o.target.toFixed(q.dp);
    levels(o.side, entry, stop, target);
    if (!pos(q.min) || !pos(q.step) || !q.ccy) throw say('The size could not be worked out');
    const fx = await rate(x, q.ccy, a.ccy), each = Math.abs(entry - stop) * q.lot * fx, planned = a.total * o.riskBps / 1e4;
    let amount = +(Math.floor(planned / each / q.step + 1e-9) * q.step).toFixed(8);
    if (pos(q.max)) amount = Math.min(amount, q.max);
    if (!(amount >= q.min)) throw say(`Too small for this stop: the smallest size risks ${(q.min * each).toFixed(2)} ${a.ccy}`);
    const risk = +(amount * each).toFixed(2);
    if ((await positions(x)).some((p) => p.epic === epic)) throw say('There is already a position on this market at Capital.com');
    await dayRoom(x, a.total, risk, o.dayBps);
    await patch(x.db, ticket, { amount, stop, target, risk, ccy: a.ccy });
    posted = true;
    const ref = (await call(x, 'POST', '/positions', { epic, direction: d > 0 ? 'BUY' : 'SELL', size: amount, stopLevel: stop, ...(target == null ? {} : { profitLevel: target }) })).dealReference;
    accepted = true;
    if (!/^[A-Za-z0-9_-]{3,80}$/.test(ref || '')) throw say('Capital.com gave no reference');
    let c = null;
    for (let n = 0; n < 4 && !c; n++) { if (n) await x.wait(500); try { c = await call(x, 'GET', `/confirms/${ref}`); } catch (e) { if (e.status !== 404) throw e; } }
    if (c && c.dealStatus === 'REJECTED') return done('refused', 'Capital.com rejected the order');
    if (!c || c.dealStatus !== 'ACCEPTED') throw say('Capital.com did not say whether it filled');
    const ids = [...(c.affectedDeals || []).map((q2) => q2.dealId), c.dealId].filter(Boolean);
    const p = (await positions(x)).find((q2) => ids.includes(q2.dealId));
    if (!p) throw say('The order was taken but the position is not listed');
    await patch(x.db, ticket, { deal_id: p.dealId });
    const level = +p.level, real = pos(level) ? +((level - stop) * d * q.lot * fx * amount).toFixed(2) : null;
    const why = !pos(+p.stopLevel) ? 'Closed at once: no stop could be seen at Capital.com'
      : real != null && (real <= 0 || real > Math.max(planned, risk) * LIM.over) ? `Closed at once: filled at ${level}, too far from the chart’s ${o.px} for this stop` : null;
    if (why) { await closeDeal(x, { ticket }, p.dealId, why); return { status: 'closed', note: why }; }
    return done('open', real == null ? 'Filled with its stop.' : `Filled at ${level} with its stop.`, { risk: real ?? risk });
  } catch (e) {
    const note = e.say || 'Something went wrong';
    // only an error before the order left, or Capital.com's own certain refusal of it, means nothing happened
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
// The stop only closer to the price, on its losing side; the target anywhere on the winning side. Both are sent every time:
// Capital.com does not say whether a field left out is kept.
async function move(x, ticket, { stop, target }) {
  const t = await mine(x, ticket), d = t.side === 'buy' ? 1 : -1, q = await market(x, MARKETS[t.market]), now = d > 0 ? q.bid : q.ask;
  let s = t.stop, g = t.target;
  if (stop != null) {
    s = pos(stop) ? +stop.toFixed(q.dp) : 0;
    if (!(pos(s) && (s - t.stop) * d > 0 && (now - s) * d > 0)) throw say('A stop can only move closer to the price');
  }
  if (target != null) {
    g = pos(target) ? +target.toFixed(q.dp) : 0;
    if (!(pos(g) && (g - now) * d > 0)) throw say('The target cannot go there');
  }
  await call(x, 'PUT', `/positions/${encodeURIComponent(t.deal_id)}`, { stopLevel: s, ...(g == null ? {} : { profitLevel: g }) });
  const p = (await positions(x)).find((q2) => q2.dealId === t.deal_id);
  if (!p || +p.stopLevel !== s) throw say('Capital.com did not confirm the change. Check the account.');
  await patch(x.db, ticket, { stop: s, target: g });
}
async function close(x, ticket) { const t = await mine(x, ticket); await closeDeal(x, t, t.deal_id, 'Closed here'); }
// Capital.com's times carry no zone and are UTC
const when = (v) => Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(String(v)) ? v : `${v}Z`);
// reads the account and settles what is open here: gone = closed; no stop = closed at once
async function book(x) {
  await ensure(x.db);
  const live = await rows(x.db, "WHERE status IN ('open','unconfirmed','sending')");
  if (live.length) {
    const all = await positions(x);
    for (const t of live) try {
      if (t.status === 'open') {
        const p = all.find((q) => q.dealId === t.deal_id);
        if (!p) await patch(x.db, t.ticket, { status: 'closed', note: 'Closed at Capital.com' });
        else if (!pos(+p.stopLevel)) await closeDeal(x, t, p.dealId, 'Closed: its stop was gone');
      } else if (x.now() - t.at > 60e3) {   // an unknown outcome, looked at a minute later: known by market, side, size and time
        const p = all.find((q) => q.dealId === t.deal_id || (q.epic === MARKETS[t.market] && q.direction === (t.side === 'buy' ? 'BUY' : 'SELL') && +q.size === t.amount && when(q.createdDateUTC) >= t.at - 5000));
        if (!p) await patch(x.db, t.ticket, { status: 'closed', note: 'Nothing of it is on the account' });
        else if (pos(+p.stopLevel)) await patch(x.db, t.ticket, { status: 'open', deal_id: p.dealId, note: 'Found on the account with its stop' });
        else await closeDeal(x, t, p.dealId, 'Closed: it had no stop');
      }
    } catch (e) { if (e.reconnect) throw e; await patch(x.db, t.ticket, { note: e.say || 'Could not be settled' }); }   // the others are still looked at
  }
  return { trades: (await rows(x.db, 'ORDER BY at DESC LIMIT 20')).map((t) => ({ ticket: t.ticket, market: t.market, side: t.side, status: t.status, amount: t.amount, stop: t.stop, target: t.target, risk: t.risk, ccy: t.ccy, note: t.note, at: t.at })) };
}

module.exports = { MARKETS, LIM, configured, session, place, move, close, book };
