// Private D1 bridge. No HTTP handler can create or renew a runner lease.
const sw = require('./_obsidian-v3-switches');
const TTL = 45000;
const positive = n => Number.isSafeInteger(n) && n > 0;
const risk = n => positive(n) && n <= 50;
const demo = a => a?.kind === 'demo' && sw.keyOk(a.key) &&
  typeof a.accountId === 'string' && /^[1-9]\d{0,15}$/.test(a.accountId) && positive(Number(a.accountId));
const usable = (r, now) => demo(r) && r.revision === sw.REVISION && risk(r.riskBps) &&
  positive(now) && positive(r.at) && r.at <= now && positive(r.untilMs) &&
  now < r.untilMs && r.untilMs <= r.at + TTL;

async function publish(db, config, health, now = Date.now()) {
  const a = config?.selection, c = config?.canary;
  if (!demo(a) || a.owned !== true || !positive(now)) throw Error('Invalid demo selection');
  await db.prepare(`CREATE TABLE IF NOT EXISTS obsidian_v3_demo_routes (
    revision TEXT NOT NULL, key TEXT NOT NULL, accountId TEXT NOT NULL, kind TEXT NOT NULL,
    riskBps INTEGER NOT NULL, at INTEGER NOT NULL, untilMs INTEGER NOT NULL, PRIMARY KEY(revision,key))`).run();
  const ok = config.mode === 'demo' && config.revision === sw.REVISION && risk(config.riskBps) &&
    c?.revision === sw.REVISION && c.kind === 'demo' && c.key === a.key && c.accountId === a.accountId &&
    c.fullProtectedDemoFill === true && c.exactBrokerReconciliation === true &&
    c.verifiedMarkets?.gold === true && c.verifiedMarkets?.nasdaq === true &&
    positive(c.at) && c.at <= now && now - c.at < 86400000 &&
    health?.key === a.key && health.accountId === a.accountId && health.kind === 'demo' &&
    health.revision === sw.REVISION && health.feedReady === true && health.transportReady === true &&
    health.schedulerReady === true && positive(health.at) && health.at <= now && now - health.at < TTL &&
    positive(health.grantExpiresAt) && health.grantExpiresAt > now;
  const until = ok ? Math.min(health.at + TTL, health.grantExpiresAt, c.at + 86400000) : now;
  const result = await db.prepare(`INSERT INTO obsidian_v3_demo_routes
    (revision,key,accountId,kind,riskBps,at,untilMs) VALUES(?,?,?,?,?,?,?)
    ON CONFLICT(revision,key) DO UPDATE SET accountId=excluded.accountId,kind=excluded.kind,
      riskBps=excluded.riskBps,at=excluded.at,untilMs=excluded.untilMs
    WHERE excluded.at > obsidian_v3_demo_routes.at OR
      (excluded.at = obsidian_v3_demo_routes.at AND excluded.untilMs <= obsidian_v3_demo_routes.untilMs)`)
    .bind(sw.REVISION,a.key,a.accountId,'demo',ok ? config.riskBps : 0,now,until).run();
  return ok && result?.meta?.changes === 1;
}

async function routes(db, clock = Date.now) {
  try {
    const rows = await db.prepare('SELECT * FROM obsidian_v3_demo_routes WHERE revision=? AND untilMs>? LIMIT 81')
      .bind(sw.REVISION,clock()).all();
    const now = clock();
    return rows.results.length <= 80 ? rows.results.filter(r => usable(r,now)) : [];
  } catch { return []; }
}

async function lookup(db, selection, clock = Date.now) {
  if (!demo(selection)) return null;
  try {
    const row = await db.prepare('SELECT * FROM obsidian_v3_demo_routes WHERE revision=? AND key=?')
      .bind(sw.REVISION,selection.key).first();
    return usable(row,clock()) && row.key === selection.key && row.accountId === selection.accountId ? row : null;
  } catch { return null; }
}

// Supply this as readControl to the private supervisor, including the last dispatch check.
async function readControl(db, selection, clock = Date.now) {
  const row = await lookup(db,selection,clock);
  if (row) {
    const arm = await sw.readArm(db,selection);
    if (arm.armed && arm.riskBps === row.riskBps && usable(row,clock())) return arm;
  }
  return {armed:false,halted:true};
}
module.exports = {publish,routes,lookup,readControl};
