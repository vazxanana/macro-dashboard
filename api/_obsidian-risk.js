// The risk a trade of each strategy on each linked DEMO account (22 Dec 2026, the Live page). In hundredths of a percent of the balance.
// The most is what V3 and the Original runner already refuse to go over (0.5 %); real money is set in "Live risk" and never here.
'use strict';
const LIM = Object.freeze({ min: 5, max: 50 }), DEF = Object.freeze({ v3: 25, x: 25, y: 25, original: 50, breakouts: 25 });
const keyOk = (k) => typeof k === 'string' && /^[A-Za-z0-9_-]{43}$/.test(k), ok = (n) => Number.isSafeInteger(n) && n >= LIM.min && n <= LIM.max;
async function ensure(db) { if (!db) throw Error('risk database unavailable'); await db.prepare('CREATE TABLE IF NOT EXISTS obsidian_account_risk (account_key TEXT NOT NULL, strategy TEXT NOT NULL, bps INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (account_key, strategy))').run(); }
async function all(db) { await ensure(db); const out = {}; for (const r of (await db.prepare('SELECT account_key,strategy,bps FROM obsidian_account_risk LIMIT 200').all()).results || []) if (keyOk(r.account_key) && Object.hasOwn(DEF, r.strategy) && ok(r.bps)) (out[r.account_key] ||= {})[r.strategy] = r.bps; return out; }
const of = (map, key, strategy) => (map[key] && map[key][strategy]) || DEF[strategy];
async function set(db, { key, strategy, bps, now }) {
  if (!keyOk(key) || !Object.hasOwn(DEF, strategy) || !ok(bps) || !Number.isSafeInteger(now)) throw Error('invalid risk');
  await ensure(db); await db.prepare('INSERT INTO obsidian_account_risk(account_key,strategy,bps,at) VALUES(?,?,?,?) ON CONFLICT(account_key,strategy) DO UPDATE SET bps=excluded.bps,at=excluded.at').bind(key, strategy, bps, now).run();
}
module.exports = { LIM, DEF, keyOk, ok, all, of, set };
