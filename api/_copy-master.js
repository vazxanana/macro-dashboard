// One master account, any number of slaves (24 Dec 2026, owner: "I want to be able to choose master account and slave accounts", and of what is
// copied: "All my own trades"). A trade the owner opens by hand on the master, from Charts Pro or the cTrader app, is copied to every slave that is
// on, each sized by its own risk and daily limit (api/_chart-trade.js). Demo accounts only, as there.
// - Run by the Worker's every-minute timer: it stays connected to the master for the minute and acts when the broker says something happened.
// - Copied: a filled trade with a stop, opened after this master was chosen, at most five minutes ago, with the price still near its entry.
// - Followed: the master closes, wholly or in part; its stop moves CLOSER; its target changes; its waiting Charts Pro order is moved. A stop moved away or taken off is not followed.
// - Bots: while one is on at the master, orders of its type (council/order-kind.mjs) are not copied, because nothing else tells them from the owner's.
'use strict';
const crypto = require('node:crypto'), CT = require('./_chart-trade'), COUNCIL = require('../council/ctrader-accounts.json');
const { T } = CT, I = CT._in, FRESH = 5 * 60e3, LEASE = 30e3, DRIFT = 0.25;
const ticketOf = (key, pid) => crypto.createHash('sha256').update('copy:' + key + ':' + pid).digest('base64url').slice(0, 16);
// the same reading as council/order-kind.mjs (a test holds the two together)
const TYPE = { MARKET: 1, LIMIT: 2, STOP: 3, MARKET_RANGE: 5, STOP_LIMIT: 6 };
function kindOf(o) {
  if (!o) return null; const t = TYPE[o.orderType] || Number(o.orderType);
  if (t === 5 || (t === 1 && (Number(o.slippageInPoints) > 0 || Number(o.baseSlippagePrice) > 0))) return 'range';
  return t === 1 ? 'market' : t === 3 || t === 6 ? 'stop' : t === 2 ? 'limit' : null;
}
const PAIR = /^(EUR|GBP|AUD|NZD|USD|CAD|CHF|JPY|SEK|NOK|DKK|PLN|HUF|CZK|TRY|ZAR|MXN|SGD|HKD|CNH|THB){2}$/;
// the chart's market for a broker's symbol name, or null
function marketOf(name) { const n = I.norm(name); for (const [k, l] of Object.entries(I.ALIAS)) if (l.includes(n)) return k; return PAIR.test(n) ? n.toLowerCase() : null; }
// may the trade still be copied at this price? null = yes
function late(side, entry, stop, touch) {
  const d = side === 'buy' ? 1 : -1, dist = (entry - stop) * d;
  if (!(dist > 0)) return 'Its stop is not on the losing side of its entry';
  return Math.abs(touch - entry) > dist * DRIFT ? 'The price had moved too far from the entry' : null;
}

async function ensure(db) {
  if (!db) throw Error('copier store unavailable'); await I.ensure(db);
  await db.prepare('CREATE TABLE IF NOT EXISTS copy_master (id INTEGER PRIMARY KEY CHECK(id=1), account_key TEXT, account_id TEXT, login TEXT, since INTEGER NOT NULL, holder TEXT, until INTEGER NOT NULL DEFAULT 0, seen INTEGER NOT NULL DEFAULT 0, note TEXT)').run();
  await db.prepare('CREATE TABLE IF NOT EXISTS copy_left (account_key TEXT NOT NULL, position_id TEXT NOT NULL, market TEXT, side TEXT, why TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (account_key, position_id))').run();
}
async function get(db) {
  await ensure(db); const r = ((await db.prepare('SELECT * FROM copy_master WHERE id=1').all()).results || [])[0];
  return r && CT.keyOk(r.account_key) ? { key: r.account_key, accountId: r.account_id, login: r.login || '', since: r.since, seen: r.seen, note: r.note || null } : null;
}
// choosing the same master again keeps its start; another one starts now, and what the old one led is no longer followed
async function choose(db, { key, accountId, login, now }) {
  await ensure(db); if (!CT.keyOk(key) || !Number.isSafeInteger(now)) throw Error('invalid master'); const m = await get(db); if (m && m.key === key) return;
  await db.prepare('INSERT INTO copy_master(id,account_key,account_id,login,since,until,seen,note) VALUES(1,?,?,?,?,0,0,NULL) ON CONFLICT(id) DO UPDATE SET account_key=excluded.account_key,account_id=excluded.account_id,login=excluded.login,since=excluded.since,seen=0,note=NULL').bind(key, accountId, String(login || ''), now).run();
}
const clear = async (db) => { await ensure(db); await db.prepare('UPDATE copy_master SET account_key=NULL,account_id=NULL,login=NULL,note=NULL WHERE id=1').run(); };
const left = async (db, now) => ((await db.prepare('SELECT market,side,why,at FROM copy_left WHERE at>? ORDER BY at DESC LIMIT 10').bind(now - 864e5).all()).results || []);
const skipped = async (db, now) => (await I.rows(db, "WHERE status='skipped' AND at>? ORDER BY at DESC LIMIT 20", now - 864e5)).map((r) => ({ key: r.account_key, market: r.market, side: r.side, why: r.note, at: r.at }));

// the order types the bots that are ON at this account use; 'limit' (Charts Pro's own) is never among them
async function botKinds(db, m, env = {}) {
  const S = require('./_obsidian-original-switches'), V = require('./_obsidian-v3-switches'), out = new Set(), on = (l) => l.some((a) => a.key === m.key && a.on);
  await V.ensure(db); const v = await V.state(db); if (!v.stopped && v.enabled.some((a) => a.key === m.key)) out.add('range');
  if (on(await S.list(db))) out.add('market'); if (on(await S.breakouts.list(db))) out.add('stop');
  const council = [...Object.values(COUNCIL.mirrorAccounts || {}), ...(COUNCIL.drain || []), env.CTRADER_ACCOUNT_ID].filter(Boolean).map(String);   // the council's own demo jobs send market and stop orders
  if (council.some((n) => n === m.login || n === m.accountId)) ['range', 'market', 'stop'].forEach((k) => out.add(k));
  return out;
}

// one look at the master, and what follows from it. s: { x, c, granted, m, ctid, mem, at(accountId) }
async function tick(s) {
  const { x, c, m, ctid, mem } = s, db = x.db, now = Date.now(), f = { ctidTraderAccountId: ctid };
  const accs = (await CT.list(db)).filter((a) => a.on && a.key !== m.key).slice(0, CT.LIM.accounts);
  const heads = await I.rows(db, 'WHERE account_key=? AND at>=? ORDER BY at DESC LIMIT 400', m.key, m.since), alive = (r) => ['sending', 'open', 'resting', 'unconfirmed'].includes(r.status);
  const { b, out } = await I.refresh(x, c, ctid, heads.filter(alive));

  // new trades
  const known = new Set(heads.map((r) => String(r.position_id))), fresh = b.positions.filter((p) => { const t = +(p.tradeData || {}).openTimestamp || 0, id = String(p.positionId); return t >= m.since && now - t < FRESH + 30e3 && !known.has(id) && !mem.done.has(id); });
  for (const p of accs.length ? fresh : []) await copy(s, p, heads, accs, now).catch((e) => { mem.note = e.say || 'A trade could not be read'; });

  // what the slaves still hold of the master's trades
  const mine = await I.rows(db, `WHERE status IN ${I.LIVE_ROWS} AND account_key<>? AND at>=? LIMIT 400`, m.key, m.since), head = new Map((mine.length ? await I.rows(db, 'WHERE account_key=? AND at>=? ORDER BY at DESC LIMIT 400', m.key, m.since) : []).map((r) => [r.ticket, r])), seen = new Map(out.map((y) => [y.r.ticket, y]));
  let gone = null; const jobs = [], due = new Set();
  // only what two looks in a row agree on: Charts Pro may be changing the master and the slaves itself at this moment
  const twice = (r, a, ok) => { const k = [r.ticket, r.account_key, JSON.stringify(a)].join(); due.add(k); if (mem.due.has(k)) jobs.push([r, a, ok]); };
  for (const r of mine) {
    const h = head.get(r.ticket); if (!h) continue; const y = seen.get(r.ticket), d = r.side === 'buy' ? 1 : -1;
    if (!alive(h)) {
      if (h.status === 'closed' && h.position_id) { gone = gone || (await I.bookOf(c, ctid)).positions; if (!gone.some((p) => String(p.positionId) === h.position_id)) jobs.push([r, { act: 'close' }]); }   // asked twice before anything is closed
      else if (r.status === 'resting') jobs.push([r, { act: 'cancel' }]);
      continue;
    }
    // a waiting order moved on the master, here or in the app
    const off = (a, z) => (a == null) !== (z == null) || Math.abs((a || 0) - (z || 0)) > 1e-5 * h.price;
    if (y && y.state === 'resting' && r.status === 'resting' && y.stop && (off(h.price, r.price) || off(y.stop, r.stop) || off(y.target, r.target))) twice(r, { act: 'edit', entry: h.price, stop: y.stop, target: y.target ?? null });
    if (!y || y.state !== 'open' || r.status !== 'open') continue;
    const share = +y.p.tradeData.volume / +h.volume; if (share < 1 - 1e-9 && mem.share.get(r.ticket + r.account_key) !== share) jobs.push([r, { act: 'part', leave: share }, () => mem.share.set(r.ticket + r.account_key, share)]);
    if (y.stop && (r.stop == null || (y.stop - r.stop) * d > 1e-9)) jobs.push([r, { act: 'stop', price: y.stop }]);
    if ((y.target ?? null) !== (r.target ?? null)) twice(r, { act: 'target', price: y.target ?? null }, () => I.patch(db, r.ticket, r.account_key, { target: y.target ?? null }));
  }
  mem.due = due;
  const by = new Map(); for (const j of jobs) by.set(j[0].account_key, [...(by.get(j[0].account_key) || []), j]);
  await Promise.all([...by.values()].map(async (l) => { for (const [r, a, ok] of l) {
    const k = [r.ticket, r.account_key, JSON.stringify(a)].join(); if (mem.later.get(k) > now) continue;
    try { const z = await I.actOn(x, c, await s.at(r.account_id), r, a); if (z.why) { mem.later.set(k, now + 20e3); if (a.act === 'stop' && z.stop && (z.stop - a.price) * (r.side === 'buy' ? 1 : -1) >= 0) await I.patch(db, r.ticket, r.account_key, { stop: z.stop }); } else if (ok) await ok(); }
    catch (e) { mem.later.set(k, now + (e.refused ? 60e3 : 5e3)); mem.note = e.say || 'A slave could not be read'; if (e.refused && a.act === 'target') await ok(); }
  } }));
  return f;
}

async function copy(s, p, heads, accs, now) {
  const { x, c, m, ctid, mem } = s, db = x.db, f = { ctidTraderAccountId: ctid }, pid = String(p.positionId), td = p.tradeData || {}, side = I.sideOf(td.tradeSide), t0 = +td.openTimestamp, old = now - t0 >= FRESH;
  if (heads.some((r) => ['sending', 'unconfirmed'].includes(r.status) && !r.order_id && (!r.symbol_id || +r.symbol_id === +td.symbolId))) return;   // a Charts Pro order is on its way: it names its own trade in a moment
  mem.names ||= new Map(I.flat((await c.send(T.symbols, f)).symbol).map((y) => [+y.symbolId, y.symbolName]));
  const market = marketOf(mem.names.get(+td.symbolId)), no = async (why) => { mem.done.add(pid); await db.prepare('INSERT INTO copy_left(account_key,position_id,market,side,why,at) VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING').bind(m.key, pid, market, side, why, now).run(); };
  if ((await db.prepare('SELECT 1 AS n FROM copy_left WHERE account_key=? AND position_id=?').bind(m.key, pid).all()).results?.length) { mem.done.add(pid); return; }
  if (!mem.how.has(pid)) {
    const w = { ...f, fromTimestamp: t0 - 60e3, toTimestamp: now + 5e3 }, [deals, orders] = await Promise.all([c.send(T.deals, { ...w, maxRows: 500 }), c.send(T.orders, w)]);
    const l = I.flat(deals.deal).filter((y) => String(y.positionId) === pid && !y.closePositionDetail).sort((a, z) => (+a.executionTimestamp || 0) - (+z.executionTimestamp || 0))[0]; if (!l) return old ? no('It could not be read') : undefined;
    mem.how.set(pid, { oid: String(l.orderId), kind: kindOf(I.flat(orders.order).find((y) => String(y.orderId) === String(l.orderId))) });
  }
  const { oid, kind } = mem.how.get(pid);
  if ((await I.rows(db, 'WHERE account_key=? AND order_id=?', m.key, oid)).length) return void mem.done.add(pid);   // Charts Pro opened it and copied it itself
  const bots = await botKinds(db, m, x.env); if (bots.size && (!kind || bots.has(kind))) return no('A bot is on at the master and uses this type of order');
  if (!market || !side) return no('This market is not on Charts Pro');
  const entry = +p.price, stop = +p.stopLoss || null, target = +p.takeProfit || null;
  if (!stop) return old ? no('It had no stop within five minutes') : undefined;
  const q = await c.quote(ctid, +td.symbolId); if (!q) return old ? no('There was no price') : undefined;
  const far = late(side, entry, stop, side === 'buy' ? q.ask : q.bid); if (far) return old ? no(far) : undefined;
  if (old) return no('It was seen too late');
  const ticket = ticketOf(m.key, pid), o = { market, side, kind: 'now', entry: null, stop, target, px: (q.bid + q.ask) / 2 }, lot = +(I.flat((await c.send(T.detail, { ...f, symbolId: [+td.symbolId] })).symbol)[0] || {}).lotSize;
  if (await I.claim(db, { ticket, key: m.key, accountId: m.accountId, market, side, kind: 'copy', at: now }))
    await I.patch(db, ticket, m.key, { status: 'open', order_id: oid, position_id: pid, symbol_id: +td.symbolId, volume: +td.volume, lots: lot > 0 ? +(+td.volume / lot).toFixed(4) : null, price: entry, stop, target });
  mem.done.add(pid);
  const live = await I.rows(db, `WHERE status IN ${I.LIVE_ROWS} AND ticket<>?`, ticket);
  await Promise.all(accs.map(async (a) => {
    if (!(await I.claim(db, { ticket, key: a.key, accountId: a.accountId, market, side, kind: 'copy', at: now }))) return;   // never twice, whatever restarts
    let sent = false;
    try {
      const to = await s.at(a.accountId), z = await I.plan(c, to, a, o, live.filter((r) => r.account_key === a.key), Date.now());
      if (!z.ok) return void await I.patch(db, ticket, a.key, { status: 'skipped', note: z.why });
      sent = true; await I.sendCopy(x, c, to, a, o, z, ticket);
    } catch (e) { if (!sent) await I.patch(db, ticket, a.key, { status: 'skipped', note: e.say || 'cTrader could not be read' }); }
  }));
}

// the timer's minute. One runs at a time (a lease of half a minute, renewed while it works); null = no master is chosen
async function run({ db, env, WS = globalThis.WebSocket, token, ms = 55e3, gap = 2500, timing, timeout }) {
  let m = await get(db); if (!m) return null;
  const me = crypto.randomBytes(9).toString('base64url'), end = Date.now() + ms;
  const hold = async () => (await db.prepare('UPDATE copy_master SET holder=?,until=? WHERE id=1 AND (holder=? OR until<?)').bind(me, Date.now() + LEASE, me, Date.now()).run())?.meta?.changes === 1;
  while (!(await hold())) { if (Date.now() > end - ms * 0.6) return { busy: true }; await I.wait(Math.min(1000, gap)); }
  let lost = false; const beat = setInterval(() => { hold().then((ok) => { if (!ok) lost = true; }).catch(() => {}); }, 8e3);
  const mem = { done: new Set(), how: new Map(), share: new Map(), later: new Map(), due: new Set(), note: null }; let ticks = 0, c = null;
  const say = (note) => db.prepare('UPDATE copy_master SET seen=?,note=? WHERE id=1 AND account_key=?').bind(Date.now(), note, m.key).run();
  try {
    while (Date.now() < end && !lost) {
      try {
        const key = await token(); if (!key) { await db.prepare('UPDATE copy_master SET note=? WHERE id=1').bind('Reconnect cTrader on the Live page, with trading access').run(); return { off: true }; }
        let news = false, wake = null; const ids = new Map(), x = { db, WS, env, token: key, timing, timeout };
        c = CT.connect(WS, { timeout, onExec: (acc) => { if (acc === m.accountId) { news = true; if (wake) wake(); } } });
        const granted = await I.signIn(c, env, key), at = (id) => { if (!ids.has(id)) { const p = I.join(c, granted, id, key); p.catch(() => ids.delete(id)); ids.set(id, p); } return ids.get(id); }, ctid = await at(m.accountId);
        let told = 0;
        while (Date.now() < end && !lost && !c.over()) {
          const n = await get(db); if (!n || n.key !== m.key || n.since !== m.since) { m = n; mem.names = null; mem.how.clear(); break; }
          news = false; mem.note = null; await tick({ x, c, granted, m, ctid, mem, at }); ticks++;
          if (Date.now() - told > 12e3 || mem.note) { told = Date.now(); await say(mem.note); }
          if (!news && Date.now() < end) await new Promise((ok) => { const t = setTimeout(ok, Math.min(gap, Math.max(0, end - Date.now()))); wake = () => { clearTimeout(t); ok(); }; if (news) wake(); });
        }
        if (!m) return { ticks };
      } catch (e) { await say(e.say || 'cTrader could not be read').catch(() => {}); const pause = Math.min(3000, gap); if (Date.now() + pause < end) await I.wait(pause); else break; }
      finally { if (c) c.close(); }
    }
    return { ticks };
  } finally { clearInterval(beat); await db.prepare('UPDATE copy_master SET until=0 WHERE id=1 AND holder=?').bind(me).run().catch(() => {}); }
}
module.exports = { FRESH, ticketOf, kindOf, marketOf, late, get, choose, clear, left, skipped, botKinds, run };
