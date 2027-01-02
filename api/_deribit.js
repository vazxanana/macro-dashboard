// Deribit's TEST site from X Charts (2 Jan 2027): Bitcoin, Ether, Solana and XRP, linear USDC perpetuals.
// Design: docs/superpowers/specs/2027-01-02-deribit-test-design.md. The same rules as api/_capital.js:
// - test.deribit.com only: this file knows no other address.
// - The stop goes in the same request as the entry. A position with no working reduce-only stop at least as close as the
//   planned one is closed at once, and so is a fill that risks half as much again. A stop only moves closer.
// - A size is never rounded up. An unknown outcome is not sent again and blocks new orders until the account has been read.
// - One position a market, and only what was opened here can be changed or closed here. No label is put on an order.
'use strict';

const API = 'https://test.deribit.com/api/v2';
const MARKETS = Object.freeze({ btc: 'BTC_USDC-PERPETUAL', eth: 'ETH_USDC-PERPETUAL', sol: 'SOL_USDC-PERPETUAL', xrp: 'XRP_USDC-PERPETUAL' });
const LIM = Object.freeze({ risk: { min: 5, max: 100, def: 25 }, day: { min: 50, max: 1000, def: 300 }, gap: 0.005, over: 1.5 });
const say = (text, o) => Object.assign(new Error(text), { say: text }, o);
const pos = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
const between = (n, l) => Number.isSafeInteger(n) && n >= l.min && n <= l.max;
const configured = (env) => !!(env.DERIBIT_CLIENT_ID && env.DERIBIT_CLIENT_SECRET);

// ---- the store (D1) ----
async function ensure(db) {
  await db.prepare('CREATE TABLE IF NOT EXISTS deribit_trades (ticket TEXT PRIMARY KEY, market TEXT NOT NULL, side TEXT NOT NULL, status TEXT NOT NULL, amount REAL, stop REAL, target REAL, risk REAL, ccy TEXT, deal_id TEXT, note TEXT, at INTEGER NOT NULL)').run();
  await db.prepare('CREATE TABLE IF NOT EXISTS deribit_day (day TEXT PRIMARY KEY, start REAL NOT NULL)').run();
}
const rows = async (db, tail = '', ...a) => (await db.prepare('SELECT * FROM deribit_trades ' + tail).bind(...a).all()).results || [];
async function patch(db, ticket, o) {
  const k = Object.keys(o);
  await db.prepare(`UPDATE deribit_trades SET ${k.map((c) => c + '=?').join(',')} WHERE ticket=?`).bind(...k.map((c) => o[c] ?? null), ticket).run();
}

// ---- Deribit (JSON-RPC over HTTPS) ----
const sessions = new WeakMap();
async function rpc(x, method, params, token) {
  let r;
  try {
    r = await x.fetch(`${API}/${method}`, { method: 'POST', signal: AbortSignal.timeout(10000), headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  } catch (e) { throw say('Deribit did not answer', { unknown: true }); }
  const j = await r.json().catch(() => null);
  if (r.ok && j && j.result !== undefined && !j.error) return j.result;
  const e = (j && j.error) || {}, why = /^[A-Za-z0-9_ .-]{2,60}$/.test(e.message || '') ? e.message : r.status;
  throw say(`Deribit refused: ${why}`, { code: e.code, unknown: !j || !j.error || e.code === 13888 || r.status >= 500 });
}
async function session(x) {
  const have = sessions.get(x.env);
  if (have && have.until - x.now() > 60e3) return have.token;
  let a;
  try { a = await rpc(x, 'public/auth', { grant_type: 'client_credentials', client_id: x.env.DERIBIT_CLIENT_ID, client_secret: x.env.DERIBIT_CLIENT_SECRET }); }
  catch (e) { if (e.code === 13004 || e.code === 13009) throw say('Deribit refused the saved key', { reconnect: true }); throw say('Deribit did not answer'); }
  if (typeof a.access_token !== 'string') throw say('Deribit did not answer');
  sessions.set(x.env, { token: a.access_token, until: x.now() + (+a.expires_in || 900) * 1000 });
  return a.access_token;
}
async function call(x, method, params, again = true) {
  try { return await rpc(x, method, params, await session(x)); }
  catch (e) {
    if (e.code !== 13009) throw e;   // an ended token: nothing was done, so a new one and the same request once
    sessions.delete(x.env);
    if (again) return call(x, method, params, false);
    throw say('Deribit refused the saved key', { reconnect: true });
  }
}
async function account(x) {
  const a = await call(x, 'private/get_account_summary', { currency: 'USDC' }), total = +a.equity;
  if (!pos(total)) throw say('The test account has no USDC to trade with');
  return { total };
}
async function market(x, name) {
  let i;
  try { i = await call(x, 'public/get_instrument', { instrument_name: name }); } catch (e) { if (e.unknown || e.reconnect) throw e; throw say('Deribit does not offer this market, so nothing was sent'); }
  const q = await call(x, 'public/ticker', { instrument_name: name });
  const bid = +q.best_bid_price, ask = +q.best_ask_price, mark = +q.mark_price, tick = +i.tick_size, step = +i.min_trade_amount;
  if (!pos(bid) || !pos(ask) || !pos(mark)) throw say('No price at Deribit');
  if (!pos(tick) || !pos(step)) throw say('The size could not be worked out');
  return { bid, ask, mark, tick, step, open: i.is_active !== false && (q.state || 'open') === 'open' };
}
const dp = (v) => Math.max(0, Math.ceil(-Math.log10(v) - 1e-9));
const onTick = (v, tick) => +(Math.round(v / tick) * tick).toFixed(dp(tick));
async function position(x, name) {
  const p = await call(x, 'private/get_position', { instrument_name: name });
  const size = Math.abs(+(p.size_currency ?? p.size));
  if (!Number.isFinite(size)) throw say('Deribit gave an unexpected answer');
  return size > 0 && p.direction !== 'zero' ? { side: p.direction, size, price: +p.average_price } : null;
}
async function orders(x, name) {
  const o = await call(x, 'private/get_open_orders_by_instrument', { instrument_name: name });
  if (!Array.isArray(o)) throw say('Deribit gave an unexpected answer');
  return o;
}
const out = (t) => (t.side === 'buy' ? 'sell' : 'buy');
const exit = (o, t) => o.direction === out(t) && o.reduce_only === true && (o.order_state === 'untriggered' || o.order_state === 'open') && +o.amount >= t.amount - 1e-9;
// a working stop no further from the price than the planned one
const covers = (o, t) => exit(o, t) && o.order_type === 'stop_market' && (+o.trigger_price - t.stop) * (t.side === 'buy' ? 1 : -1) >= -1e-9;

// ---- trading ----
function levels(side, entry, stop, target) {
  const d = side === 'buy' ? 1 : -1;
  if (!pos(stop)) throw say('Every trade needs a stop');
  if (!((entry - stop) * d > 0)) throw say(`The stop must be ${d > 0 ? 'below' : 'above'} the entry`);
  if (target != null && !(pos(target) && (target - entry) * d > 0)) throw say(`The target must be ${d > 0 ? 'above' : 'below'} the entry`);
}
async function dayRoom(x, total, risk, dayBps) {
  const day = new Date(x.now()).toISOString().slice(0, 10);
  await x.db.prepare('INSERT INTO deribit_day (day,start) VALUES (?,?) ON CONFLICT DO NOTHING').bind(day, total).run();
  const start = (await x.db.prepare('SELECT start FROM deribit_day WHERE day=?').bind(day).first()).start;
  const lost = Math.max(0, start - total), limit = start * dayBps / 1e4, cut = limit * 0.85;
  const atRisk = (await rows(x.db, "WHERE status IN ('open','unconfirmed')")).reduce((n, t) => n + (t.risk || 0), 0);
  if (!(limit > 0) || lost >= cut - 1e-9 || lost + atRisk + risk > cut + 1e-9) throw say(`Daily loss limit: ${lost.toFixed(2)} lost, ${atRisk.toFixed(2)} at risk, ${risk.toFixed(2)} proposed. New orders stop at ${cut.toFixed(2)}.`);
}
// reduce-only at the broker, so asking twice cannot open the other side. The stop is cancelled only once the account is flat.
async function flatten(x, t, note) {
  const name = MARKETS[t.market];
  let failed = null;
  if (await position(x, name)) try { await call(x, 'private/close_position', { instrument_name: name, type: 'market' }); } catch (e) { failed = e; }
  let flat = false;
  for (let i = 0; i < 4 && !flat; i++) { flat = !(await position(x, name)); if (!flat) await x.wait(500); }
  if (!flat) throw say(failed ? failed.say : 'Deribit has not confirmed the close. The stop is left in place.');
  await tidy(x, name);
  await patch(x.db, t.ticket, { status: 'closed', note });
}
// leftover stop and target of a position that is gone
async function tidy(x, name) { try { await call(x, 'private/cancel_all_by_instrument', { instrument_name: name }); } catch (e) { if (e.reconnect) throw e; } }
// o: { market, side, stop, target, px, riskBps, dayBps }. A market order, with its stop (and target) in the same request.
async function place(x, o, ticket) {
  await ensure(x.db);
  const done = async (status, note, more = {}) => { await patch(x.db, ticket, { status, note, ...more }); return { status, note }; };
  if (!o || !Object.hasOwn(MARKETS, o.market) || !['buy', 'sell'].includes(o.side) || !between(o.riskBps, LIM.risk) || !between(o.dayBps, LIM.day) || !pos(o.px)) return { status: 'refused', note: 'Check the market, side and risk' };
  if (!/^[A-Za-z0-9_-]{16}$/.test(ticket || '')) return { status: 'refused', note: 'Check the trade again' };
  const claimed = (await x.db.prepare("INSERT INTO deribit_trades (ticket,market,side,status,at) SELECT ?,?,?,'sending',? WHERE NOT EXISTS (SELECT 1 FROM deribit_trades WHERE status IN ('sending','unconfirmed') OR (market=? AND status='open')) ON CONFLICT DO NOTHING")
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
    const a = await account(x), q = await market(x, name), entry = d > 0 ? q.ask : q.bid;
    if (!q.open) throw say('The market is shut at Deribit');
    if (Math.abs(q.mark - o.px) / q.mark > LIM.gap || Math.abs(entry - q.mark) / q.mark > LIM.gap) throw say(`Deribit’s test price ${entry} is too far from the chart’s ${o.px}`);
    const stop = onTick(o.stop, q.tick), target = o.target == null ? null : onTick(o.target, q.tick);
    levels(o.side, entry, stop, target);
    const planned = a.total * o.riskBps / 1e4, each = Math.abs(entry - stop);
    const amount = +(Math.floor(planned / each / q.step + 1e-9) * q.step).toFixed(dp(q.step));
    if (!(amount >= q.step)) throw say(`Too small for this stop: the smallest size risks ${(q.step * each).toFixed(2)} USDC`);
    const risk = +(amount * each).toFixed(2);
    if (await position(x, name) || (await orders(x, name)).length) throw say('There is already a position or order on this market at Deribit');
    await dayRoom(x, a.total, risk, o.dayBps);
    await patch(x.db, ticket, { amount, stop, target, risk, ccy: 'USDC' });
    const back = d > 0 ? 'sell' : 'buy';
    posted = true;
    const r = await call(x, `private/${o.side}`, { instrument_name: name, amount, type: 'market', trigger_fill_condition: 'first_hit',
      linked_order_type: target == null ? 'one_triggers_other' : 'one_triggers_one_cancels_other',
      otoco_config: [{ amount, direction: back, type: 'stop_market', trigger_price: stop, trigger: 'mark_price', reduce_only: true },
        ...(target == null ? [] : [{ amount, direction: back, type: 'limit', price: target, reduce_only: true }])] });
    accepted = true;
    const p = await position(x, name);
    if (!p) {
      if (r.order && (r.order.order_state === 'rejected' || r.order.order_state === 'cancelled') && !(r.trades || []).length) { await tidy(x, name); return done('refused', 'Deribit rejected the order'); }
      throw say('Deribit did not show the position');
    }
    const t = { ticket, market: o.market, side: o.side, amount: Math.min(amount, p.size), stop };
    const real = pos(p.price) ? +((p.price - stop) * d * p.size).toFixed(2) : null;
    let s = null;
    for (let i = 0; i < 4 && !s; i++) { if (i) await x.wait(500); s = (await orders(x, name)).find((q2) => covers(q2, t)); }
    const why = !s ? 'Closed at once: no working stop could be seen at Deribit'
      : real != null && (real <= 0 || real > Math.max(planned, risk) * LIM.over) ? `Closed at once: filled at ${p.price}, too far from the chart’s ${o.px} for this stop` : null;
    if (why) { await flatten(x, t, why); return { status: 'closed', note: why }; }
    return done('open', `Filled at ${p.price} with its stop.`, { amount: t.amount, risk: real ?? risk });
  } catch (e) {
    const note = e.say || 'Something went wrong';
    // only an error before the order left, or Deribit's own certain refusal of it, means nothing happened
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
async function move(x, ticket, { stop, target }) {
  const t = await mine(x, ticket), d = t.side === 'buy' ? 1 : -1, name = MARKETS[t.market], q = await market(x, name), all = await orders(x, name);
  let s = null, g = null;
  if (stop != null) {
    s = pos(stop) ? onTick(stop, q.tick) : 0;
    if (!(pos(s) && (s - t.stop) * d > 0 && (q.mark - s) * d > 0)) throw say('A stop can only move closer to the price');
  }
  if (target != null) {
    g = pos(target) ? onTick(target, q.tick) : 0;
    if (!(pos(g) && (g - q.mark) * d > 0)) throw say('The target cannot go there');
  }
  if (s != null) {
    const o = all.find((q2) => covers(q2, t));
    if (!o) throw say('The stop could not be found. Check the account.');
    await call(x, 'private/edit', { order_id: o.order_id, amount: t.amount, trigger_price: s });
    if (!(await orders(x, name)).some((q2) => covers(q2, { ...t, stop: s }))) throw say('Deribit did not confirm the change. Check the account.');
    await patch(x.db, ticket, { stop: s });
  }
  if (g != null) {
    const o = all.find((q2) => exit(q2, t) && q2.order_type === 'limit');
    if (!o) throw say('This trade was sent with no target, and one cannot be added here');
    await call(x, 'private/edit', { order_id: o.order_id, amount: t.amount, price: g });
    await patch(x.db, ticket, { target: g });
  }
}
async function close(x, ticket) { await flatten(x, await mine(x, ticket), 'Closed here'); }
// reads the account and settles what is open here: flat = closed; no stop = closed at once
async function book(x) {
  await ensure(x.db);
  const live = await rows(x.db, "WHERE status IN ('open','unconfirmed','sending')");
  for (const t of live) try {
    if (t.status !== 'open' && x.now() - t.at <= 60e3) continue;   // an unknown outcome is looked at a minute later
    const name = MARKETS[t.market], p = await position(x, name);
    if (!p || p.side !== t.side) {
      await tidy(x, name);
      await patch(x.db, t.ticket, { status: 'closed', note: t.status === 'open' ? 'Closed at Deribit' : 'Nothing of it is on the account' });
      continue;
    }
    const held = { ...t, amount: t.status === 'open' ? Math.min(t.amount, p.size) : p.size };
    // a second look before closing: a stop being moved may not be listed for a moment
    const stopped = async () => (await orders(x, name)).some((o) => covers(o, held));
    if (await stopped() || (await x.wait(500), await stopped())) { if (t.status !== 'open') await patch(x.db, t.ticket, { status: 'open', amount: held.amount, note: 'Found on the account with its stop' }); }
    else await flatten(x, t, t.status === 'open' ? 'Closed: its stop was gone' : 'Closed: it had no stop');
  } catch (e) { if (e.reconnect) throw e; await patch(x.db, t.ticket, { note: e.say || 'Could not be settled' }); }   // the others are still looked at
  return { trades: (await rows(x.db, 'ORDER BY at DESC LIMIT 20')).map((t) => ({ ticket: t.ticket, market: t.market, side: t.side, status: t.status, amount: t.amount, stop: t.stop, target: t.target, risk: t.risk, ccy: t.ccy, note: t.note, at: t.at })) };
}

module.exports = { MARKETS, LIM, configured, session, place, move, close, book };
