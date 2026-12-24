// Obsidian Original on the owner's linked DEMO accounts (22 Dec 2026, owner: "Original should be available to turn on").
// One row an account, set on the Live page. The council loop reads the rows (api/ctrader-link.js ?trade-original) and trades the
// accounts that are on with council/live-obsidian.mjs. Off means no new trade: the runner still looks after the ones it opened.
const crypto = require('node:crypto');
const keyOk = k => typeof k === 'string' && /^[A-Za-z0-9_-]{43}$/.test(k);
const idOk = n => typeof n === 'string' && /^[1-9][0-9]{0,15}$/.test(n) && Number.isSafeInteger(Number(n));
// the account's folder under council-data live/: public, so it never holds the account's digits
// 22 Dec 2026: the gold and USD/JPY breakouts (council/vb-demo.mjs --linked) have the same switches in a table of their own.
function make(TABLE, NAME, SALT) {
const refOf = key => NAME + '-' + crypto.createHash('sha256').update(SALT + ':' + key).digest('hex').slice(0, 12);
async function ensure(db) {
  if (!db) throw Error('Original switch database unavailable');
  await db.prepare(`CREATE TABLE IF NOT EXISTS ${TABLE} (account_key TEXT PRIMARY KEY, account_id TEXT NOT NULL, enabled INTEGER NOT NULL, changed_at INTEGER NOT NULL)`).run();
}
async function list(db) {
  await ensure(db);
  const out = await db.prepare(`SELECT account_key,account_id,enabled,changed_at FROM ${TABLE} ORDER BY account_key LIMIT 80`).all();
  return (out?.results || []).map(r => {
    if (!keyOk(r.account_key) || !idOk(r.account_id) || !Number.isSafeInteger(r.changed_at)) throw Error('Invalid Original switch');
    return { key:r.account_key, accountId:r.account_id, on:r.enabled === 1, at:r.changed_at, ref:refOf(r.account_key) };
  });
}
async function set(db, { key, accountId, enabled, now }) {
  if (!keyOk(key) || typeof enabled !== 'boolean' || !Number.isSafeInteger(now) || now <= 0 || (enabled && !idOk(accountId))) throw Error('Invalid Original switch update');
  await ensure(db);
  if (!enabled) { await db.prepare(`UPDATE ${TABLE} SET enabled=0,changed_at=? WHERE account_key=? AND enabled=1`).bind(now, key).run(); return; }
  // turning on an account that is on keeps its start time
  await db.prepare(`INSERT INTO ${TABLE} (account_key,account_id,enabled,changed_at) VALUES (?,?,1,?) ON CONFLICT(account_key) DO UPDATE SET account_id=excluded.account_id,enabled=1,changed_at=excluded.changed_at WHERE enabled=0`)
    .bind(key, accountId, now).run();
}
async function stopAll(db, now) { await ensure(db); await db.prepare(`UPDATE ${TABLE} SET enabled=0,changed_at=? WHERE enabled=1`).bind(now).run(); }
return { list, set, stopAll, refOf, keyOk };
}
const original = make('obsidian_original_switches', 'original', 'obsidian-original'), breakouts = make('breakout_switches', 'breakout', 'daily-breakout');
// has the Original or the breakouts ever been switched on here? (off: their open trades are still looked after)
// 24 Dec 2026: so do trades the owner places on Charts Pro (api/_chart-trade.js): V3 leaves them alone and they do not stop V3.
const otherOn = async (db, key) => (await Promise.all([original.list(db), breakouts.list(db), require('./_chart-trade').list(db)])).some(l => l.some(a => a.key === key));
module.exports = { ...original, breakouts, otherOn };
