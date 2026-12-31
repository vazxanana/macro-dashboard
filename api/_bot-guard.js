// The guard over the linked cTrader accounts (26 Dec 2026, owner: "do all": a phone alert for risky trades, and a daily loss brake for the demo bots).
// Every five minutes the Worker's timer reads every linked account (read messages only) and:
//   1. tells its owner, once a trade, when an open trade has no stop or could lose more than the share of the balance they set;
//   2. works out how much each DEMO account has lost today (UTC: closed today plus open now) and, past the owner's limit, holds it until the next
//      UTC day: Obsidian X and Y (the order desk), the Original, the breakouts and the council's demo book open nothing new there. Open trades keep their stop and target.
// Nothing here sends, changes or closes an order. An account that could not be read changes nothing: a hold already set stays until its day is over.
'use strict';
const DEF = { bigBps: 200, brakeBps: 0 }, LIM = { big: { min: 25, max: 1000 }, brake: { min: 50, max: 1000 } }, GRACE = 90e3;
const dayOf = (t) => new Date(t).toISOString().slice(0, 10), whole = (n, l) => Number.isSafeInteger(n) && n >= l.min && n <= l.max;
async function ensure(db) {
  if (!db) throw Error('guard store unavailable');
  await db.prepare('CREATE TABLE IF NOT EXISTS guard_set (u TEXT PRIMARY KEY, big_bps INTEGER NOT NULL, brake_bps INTEGER NOT NULL, looked INTEGER NOT NULL DEFAULT 0)').run();
  await db.prepare('CREATE TABLE IF NOT EXISTS guard_held (account_key TEXT PRIMARY KEY, account_id TEXT NOT NULL, day TEXT NOT NULL, lost_bps INTEGER NOT NULL, at INTEGER NOT NULL)').run();
  await db.prepare('CREATE TABLE IF NOT EXISTS guard_told (id TEXT PRIMARY KEY, at INTEGER NOT NULL)').run();
}
async function get(db, u) {
  await ensure(db); const r = await db.prepare('SELECT big_bps,brake_bps,looked FROM guard_set WHERE u=?').bind(u).first();
  return r ? { bigBps: r.big_bps, brakeBps: r.brake_bps, looked: r.looked } : { ...DEF, looked: 0 };
}
const setOk = (o) => o && (o.bigBps === 0 || whole(o.bigBps, LIM.big)) && (o.brakeBps === 0 || whole(o.brakeBps, LIM.brake));   // 0 = off
async function set(db, u, o) {
  if (!setOk(o)) throw Error('invalid guard setting'); await ensure(db);
  await db.prepare('INSERT INTO guard_set(u,big_bps,brake_bps) VALUES(?,?,?) ON CONFLICT(u) DO UPDATE SET big_bps=excluded.big_bps,brake_bps=excluded.brake_bps').bind(u, o.bigBps, o.brakeBps).run();
  if (u === 'owner') await db.prepare('DELETE FROM guard_held WHERE lost_bps<? OR ?=0').bind(o.brakeBps, o.brakeBps).run();   // a higher limit, or none, lets the accounts under it go on at once
}
// the demo accounts held today: [{ key, id, lostBps }]. The brake is the owner's: the bots trade the owner's accounts
async function held(db, now = Date.now()) {
  await ensure(db); return ((await db.prepare('SELECT account_key,account_id,lost_bps FROM guard_held WHERE day=?').bind(dayOf(now)).all()).results || []).map((r) => ({ key: r.account_key, id: String(r.account_id), lostBps: r.lost_bps }));
}
const isHeld = async (db, key, now) => (await held(db, now)).some((a) => a.key === key);

// what is wrong with one account's open trades, and how much it lost today (hundredths of a percent of the day's first balance; null = not known)
function look(a, bigBps, now) {
  const risky = []; if (a.error || !Array.isArray(a.positions)) return { risky, lostBps: null };
  for (const p of a.positions) {
    if (!(+p.sl > 0)) { if (now - Date.parse(p.openedAt || 0) > GRACE) risky.push({ id: p.id, what: 'bare', p }); }   // a stop typed a moment after the trade is no alarm
    else if (bigBps > 0 && p.atStop != null && a.balance > 0 && -p.atStop / a.balance * 1e4 > bigBps * 1.05) risky.push({ id: p.id, what: 'big', p, pct: -p.atStop / a.balance * 100 });
  }
  const start = a.today && a.balance != null ? a.balance - a.today.net : null, open = a.positions.length ? a.floating : 0;
  return { risky, lostBps: start > 0 && Number.isFinite(open) ? Math.round(-(a.today.net + open) / start * 1e4) : null };
}
function words(r, kind) {
  const m = `${r.p.symbol || 'A trade'} ${r.p.side}`, on = kind === 'live' ? 'your real-money account' : 'a demo account';
  return r.what === 'bare' ? { title: `No stop: ${m}`, body: `This trade on ${on} has no stop, so its loss has no limit. Set one in cTrader.` }
    : { title: `Big risk: ${m}`, body: `This trade on ${on} loses ${r.pct.toFixed(1)}% of the balance if its stop is hit. Your limit is set on the Live page.` };
}
// read: () => [{ key, id, kind: 'demo' | 'live', balance, floating, today, positions, error }] or null; tell({ title, body, link }) -> to this person
async function run({ db, u, now = Date.now(), read, tell }) {
  const s = await get(db, u), list = await read(); if (!list) return null;
  const out = { told: 0, held: 0, unread: list.filter((a) => a.error).length };
  const once = async (id, fn) => { if (await db.prepare('SELECT 1 AS n FROM guard_told WHERE id=?').bind(id).first()) return; await fn(); await db.prepare('INSERT INTO guard_told(id,at) VALUES(?,?) ON CONFLICT(id) DO NOTHING').bind(id, now).run(); out.told++; };
  for (const a of list) {
    const x = look(a, s.bigBps, now);
    if (s.bigBps > 0) for (const r of x.risky) await once([u, a.key, r.id, r.what].join(':'), () => tell({ ...words(r, a.kind), link: '/live' }));
    if (u !== 'owner' || a.kind !== 'demo' || !(s.brakeBps > 0) || x.lostBps == null || x.lostBps < s.brakeBps) continue;
    out.held++;
    await db.prepare('INSERT INTO guard_held(account_key,account_id,day,lost_bps,at) VALUES(?,?,?,?,?) ON CONFLICT(account_key) DO UPDATE SET account_id=excluded.account_id,day=excluded.day,lost_bps=max(excluded.lost_bps,CASE WHEN day=excluded.day THEN lost_bps ELSE 0 END),at=excluded.at').bind(a.key, a.id, dayOf(now), x.lostBps, now).run();
    await once(['brake', a.key, dayOf(now)].join(':'), () => tell({ title: 'Daily loss limit reached', body: `A demo account is down ${(x.lostBps / 100).toFixed(1)}% today, past your ${s.brakeBps / 100}% limit. Your bots open nothing new on it until midnight UTC. Open trades keep their stops.`, link: '/live' }));
  }
  await db.prepare('INSERT INTO guard_set(u,big_bps,brake_bps,looked) VALUES(?,?,?,?) ON CONFLICT(u) DO UPDATE SET looked=excluded.looked').bind(u, DEF.bigBps, DEF.brakeBps, now).run();
  await db.prepare('DELETE FROM guard_told WHERE at<?').bind(now - 120 * 864e5).run();
  return out;
}
module.exports = { DEF, LIM, get, set, setOk, held, isHeld, look, words, run, ensure };
