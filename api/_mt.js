// MetaTrader 4 and 5 from X Charts (2 Jan 2027). Design: docs/superpowers/specs/2027-01-02-metatrader-design.md.
// The site cannot reach a MetaTrader: a program inside it (mt5/XChartsBridge.mq5, mt4/XChartsBridge.mq4) asks every few seconds.
// - Only a DEMO account is answered. An order is handed out once, and never when older than 20 seconds.
// - Every order carries its stop. The program sizes it (it knows the broker's contract) and closes anything found without one.
// - One terminal at a time, one open trade a market, a stop only moves closer.
'use strict';
const crypto = require('node:crypto');
const S = require('./_session');

const MARKETS = ['xau', 'nas100'];
const LIM = Object.freeze({ risk: { min: 5, max: 100, def: 25 }, day: { min: 50, max: 1000, def: 300 } });
const FRESH = 15e3, STALE = 20e3, SILENT = 60e3;
const say = (text) => Object.assign(new Error(text), { say: text });
const pos = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
const between = (n, l) => Number.isSafeInteger(n) && n >= l.min && n <= l.max;
const reason = (v) => String(v || '').replace(/[^A-Za-z0-9 .,:'%()-]/g, ' ').trim().slice(0, 120);

async function ensure(db) {
  await db.prepare('CREATE TABLE IF NOT EXISTS mt_orders (id INTEGER PRIMARY KEY AUTOINCREMENT, ticket TEXT UNIQUE NOT NULL, market TEXT NOT NULL, side TEXT NOT NULL, status TEXT NOT NULL, stop REAL NOT NULL, target REAL, px REAL NOT NULL, risk_bps INTEGER NOT NULL, day_bps INTEGER NOT NULL, amount REAL, acct TEXT, cmd TEXT, cmd_at INTEGER, sent_at INTEGER, note TEXT, at INTEGER NOT NULL)').run();
  await db.prepare('CREATE TABLE IF NOT EXISTS mt_state (k TEXT PRIMARY KEY, v TEXT NOT NULL)').run();
}
const rows = async (db, tail = '', ...a) => (await db.prepare('SELECT * FROM mt_orders ' + tail).bind(...a).all()).results || [];
const set = (db, id, o) => { const k = Object.keys(o); return db.prepare(`UPDATE mt_orders SET ${k.map((c) => c + '=?').join(',')} WHERE id=?`).bind(...k.map((c) => o[c] ?? null), id).run(); };
const state = async (db, k) => ((await db.prepare('SELECT v FROM mt_state WHERE k=?').bind(k).first()) || {}).v;
const keep = (db, k, v) => db.prepare('INSERT INTO mt_state (k,v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').bind(k, String(v)).run();

// the program's key: derived from the site's secret and a counter, so "New key" ends the old one
async function keyOf(x) {
  await ensure(x.db);
  const secret = S.secret(x.env); if (!secret) return null;
  return crypto.createHmac('sha256', secret).update('x-charts-mt|' + ((await state(x.db, 'gen')) || '0')).digest('base64url').slice(0, 32);
}
async function newKey(x) { await ensure(x.db); await keep(x.db, 'gen', +((await state(x.db, 'gen')) || 0) + 1); await keep(x.db, 'link', '{}'); }
async function checkKey(x, key) {
  const want = await keyOf(x);
  return !!want && typeof key === 'string' && key.length === want.length && crypto.timingSafeEqual(Buffer.from(key), Buffer.from(want));
}
async function link(x) {
  let l; try { l = JSON.parse((await state(x.db, 'link')) || '{}'); } catch (e) { l = {}; }
  return l.acct && x.now() - l.at <= FRESH ? l : null;
}
async function expire(x) {
  await x.db.prepare("UPDATE mt_orders SET status='refused', note=? WHERE status='queued' AND at<?").bind('MetaTrader did not collect it in time. Nothing was sent.', x.now() - STALE).run();
  await x.db.prepare('UPDATE mt_orders SET cmd=NULL, note=? WHERE cmd IS NOT NULL AND cmd_at<?').bind('MetaTrader did not collect the change in time.', x.now() - STALE).run();
}

// ---- what the program says, and what it is told ----
async function poll(x, text) {
  await ensure(x.db);
  const lines = String(text || '').slice(0, 4000).split(/\r?\n/).map((l) => l.split(','));
  const [h, v, platform, mode, last4] = lines[0] || [];
  if (h !== 'hello' || v !== '1' || !['mt4', 'mt5'].includes(platform) || !/^\d{1,4}$/.test(last4 || '')) return 'no,Update the program\n';
  if (mode !== 'demo') return 'no,Demo accounts only\n';
  const acct = `${platform} ${last4}`, seen = await link(x), now = x.now();
  if (seen && seen.acct !== acct) return 'no,Another MetaTrader is connected\n';
  await keep(x.db, 'link', JSON.stringify({ acct, at: now }));
  await expire(x);
  const mine = async (id) => (await rows(x.db, 'WHERE id=? AND acct=?', +id || 0, acct))[0];
  for (const [tag, id, what, ok, why] of lines) {
    if (tag !== 'done') continue;
    const t = await mine(id); if (!t) continue;
    if (what === 'place' && ['sent', 'check'].includes(t.status)) await set(x.db, t.id, ok === 'ok' ? { status: 'open', note: reason(why) } : { status: 'refused', note: reason(why) || 'MetaTrader refused it' });
    else if (what === 'close' && ok === 'ok') await set(x.db, t.id, { status: 'closed', note: reason(why) || 'Closed here' });
    else await set(x.db, t.id, { note: reason(why) || (ok === 'ok' ? 'Moved' : 'MetaTrader refused the change') });
  }
  const held = new Set();
  for (const [tag, id, lots, stop, target] of lines) {
    if (tag !== 'pos') continue;
    const t = await mine(id); if (!t) continue;
    held.add(t.id);
    if (['sent', 'check', 'open', 'closed'].includes(t.status)) await set(x.db, t.id, { status: 'open', amount: +lots || null, stop: +stop || t.stop, target: +target || null });
  }
  for (const t of await rows(x.db, "WHERE acct=? AND status IN ('open','sent')", acct)) {
    if (held.has(t.id)) continue;
    if (t.status === 'open') await set(x.db, t.id, { status: 'closed', cmd: null, note: t.note || 'Closed in MetaTrader' });
    else if (now - t.sent_at > SILENT) await set(x.db, t.id, { status: 'check', note: 'MetaTrader never confirmed it. Look at MetaTrader.' });
  }
  const out = [`ok,${Math.floor(now / 1000)}`];
  for (const t of await rows(x.db, "WHERE status='queued'")) {
    const mineNow = (await x.db.prepare("UPDATE mt_orders SET status='sent', acct=?, sent_at=? WHERE id=? AND status='queued'").bind(acct, now, t.id).run()).meta.changes === 1;
    if (mineNow) out.push(['place', t.id, t.market, t.side, t.stop, t.target || 0, t.px, t.risk_bps, t.day_bps].join(','));
  }
  for (const t of await rows(x.db, "WHERE cmd IS NOT NULL AND status='open' AND acct=?", acct)) {
    const taken = (await x.db.prepare('UPDATE mt_orders SET cmd=NULL WHERE id=? AND cmd=?').bind(t.id, t.cmd).run()).meta.changes === 1;
    const [what, a, b] = t.cmd.split(' ');
    if (taken) out.push(what === 'close' ? `close,${t.id}` : `move,${t.id},${a},${b}`);
  }
  return out.join('\n') + '\n';
}

// ---- what the page asks ----
async function place(x, o, ticket) {
  await ensure(x.db); await expire(x);
  const no = (note) => ({ status: 'refused', note });
  if (!o || !MARKETS.includes(o.market) || !['buy', 'sell'].includes(o.side) || !between(o.riskBps, LIM.risk) || !between(o.dayBps, LIM.day) || !pos(o.px)) return no('Check the market, side and risk');
  if (!/^[A-Za-z0-9_-]{16}$/.test(ticket || '')) return no('Check the trade again');
  const d = o.side === 'buy' ? 1 : -1;
  if (!pos(o.stop) || !((o.px - o.stop) * d > 0)) return no(`Every trade needs a stop ${d > 0 ? 'below' : 'above'} the price`);
  if (o.target != null && !(pos(o.target) && (o.target - o.px) * d > 0)) return no('The target is on the wrong side');
  if (!(await link(x))) return no('MetaTrader is not connected. Nothing was queued.');
  const added = (await x.db.prepare("INSERT INTO mt_orders (ticket,market,side,status,stop,target,px,risk_bps,day_bps,at) SELECT ?,?,?,'queued',?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM mt_orders WHERE market=? AND status IN ('queued','sent','open')) ON CONFLICT DO NOTHING")
    .bind(ticket, o.market, o.side, o.stop, o.target ?? null, o.px, o.riskBps, o.dayBps, x.now(), o.market).run()).meta.changes === 1;
  if (!added) return no('This order was already sent, or a trade on this market is open');
  return { status: 'queued', note: 'Waiting for MetaTrader to take it.' };
}
async function open(x, ticket) {
  await ensure(x.db); await expire(x);
  const t = (await rows(x.db, "WHERE ticket=? AND status='open'", ticket))[0];
  if (!t) throw say('No such open trade');
  if (!(await link(x))) throw say('MetaTrader is not connected');
  return t;
}
async function move(x, ticket, { stop, target, px }) {
  const t = await open(x, ticket), d = t.side === 'buy' ? 1 : -1;
  if (stop != null && !(pos(stop) && (stop - t.stop) * d > 0 && (!pos(px) || (px - stop) * d > 0))) throw say('A stop can only move closer to the price');
  if (target != null && !(pos(target) && (!pos(px) || (target - px) * d > 0))) throw say('The target cannot go there');
  await set(x.db, t.id, { cmd: `move ${stop || 0} ${target || 0}`, cmd_at: x.now(), note: 'Change waiting for MetaTrader' });
}
async function close(x, ticket) { const t = await open(x, ticket); await set(x.db, t.id, { cmd: 'close', cmd_at: x.now(), note: 'Close waiting for MetaTrader' }); }
async function book(x) {
  await ensure(x.db); await expire(x);
  const l = await link(x);
  return { connected: l ? l.acct : null, trades: (await rows(x.db, 'ORDER BY id DESC LIMIT 20')).map((t) => ({ ticket: t.ticket, market: t.market, side: t.side, status: t.status, amount: t.amount, stop: t.stop, target: t.target, note: t.note, at: t.at })) };
}

module.exports = { MARKETS, LIM, keyOf, newKey, checkKey, poll, place, move, close, book };
