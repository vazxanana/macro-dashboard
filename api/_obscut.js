// Obsidian, trades only (5 Dec 2026, owner: "Regarding obsidian I don't want which strategy is being used or marks on the charts of
// the strategy, the can see only trades ( only the ones i choose can see it )").
// /cdata answers the Obsidian files by who asks:
//   the owner                            every file whole
//   a member with perms.obsidian === true  obsidian/desk.json, obsidian/v2.json and obsidian/v3.json cut to the trades (below); every other Obsidian file: not found
//   the same member with perms.obsidianX === true too  Obsidian X as trades: desk-new.json and v3-new.json here, its archive and picks in api/evolve.js
//   anyone else                          not found
// The cut keeps what a trade is (market, side, times, entry, stop, target, result) and drops what names or draws its rule: kind,
// label, timeframes, the log, the chart marks, the file's notes, counts and detail index. A record's id carried its rule
// (`usdcad:obsidian-c1-s…`), so it becomes a keyed hash: stable from one read to the next, and no rule in it.
const crypto = require('node:crypto');
// Home's own small copy of the desk file (23 Dec 2026): made here from obsidian/desk.json on each read, never stored. Same permission.
const HOME = 'obsidian/home.json', FULL = 'obsidian/desk.json';

// 'desk' = the desk file (cut for an allowed member); 'owner' = the owner's alone; null = not an Obsidian file
function scope(p) {
  const s = String(p).toLowerCase();
  if (s === 'obsidian/desk.json' || s === 'obsidian/v2.json' || s === 'obsidian/v3.json' || s === HOME) return 'desk';
  if (s === 'obsidian/desk-new.json' || s === 'obsidian/v3-new.json') return 'x';
  if (s.startsWith('obsidian/') || s === 'research/forward/obsidian.json') return 'owner';
  return null;
}
const allowed = (acct) => !!acct && (acct.u === 'owner' || acct.role === 'owner' || !!(acct.perms && acct.perms.obsidian === true));
const xAllowed = (acct) => allowed(acct) && (acct.u === 'owner' || acct.role === 'owner' || acct.perms.obsidianX === true);

const KEEP = ['market', 'side', 't', 'entry', 'stop', 'r0', 'target', 'status', 'R', 'endT', 'exit', 'float', 'mfe', 'src'];
const hashed = (id, secret) => 'o' + crypto.createHmac('sha256', secret || 'obsidian').update(String(id)).digest('base64url').slice(0, 14);
function cut(buf, secret) {
  const j = JSON.parse(Buffer.isBuffer(buf) ? buf.toString('utf8') : String(buf));
  if (!j || !Array.isArray(j.records)) throw new Error('not a desk file');
  const records = j.records.map((r) => {
    const o = { id: hashed(r.id, secret), kind: 'obsidian' };
    for (const k of KEEP) if (r[k] !== undefined) o[k] = r[k];
    return o;
  });
  const out = { v: j.v, desk: 'obsidian', at: j.at, since: j.since, through: j.through, markets: j.markets, trades: true, ...(j.updates === true ? { updates: true } : {}), records };
  return Buffer.from(JSON.stringify(out));
}
// what Home and the calendar read: the forward trades only, no replay row, no rule (12 KB against 300 KB). The owner's rows keep the
// desk file's ids; a member's are the keyed hashes of cut().
const HOME_KEEP = ['market', 'side', 't', 'entry', 'stop', 'target', 'status', 'R', 'endT', 'float', 'src'];
function home(buf, secret, owner) {
  const j = JSON.parse((owner ? Buffer.from(buf) : cut(buf, secret)).toString('utf8'));
  if (!j || !Array.isArray(j.records)) throw new Error('not a desk file');
  const records = j.records.filter((r) => r && r.src === 'live').map((r) => { const o = { id: r.id, kind: 'obsidian' }; for (const k of HOME_KEEP) if (r[k] !== undefined) o[k] = r[k]; return o; });
  return Buffer.from(JSON.stringify({ v: j.v, desk: 'obsidian', at: j.at, trades: true, records }));
}
// Obsidian X's small copies of the two paper records (25 Dec 2026): it draws the open trades and those closed since its own record ends, so
// the years before are not sent (1.1 MB on every visit). The owner, and as trades a member with the X switch (scope: 'x'). Never empty: the newest row stays, so "no news"
// is not read as a file that failed. NEW_SINCE is goldCut of assets/desk-trades.js.
const NEWER = { 'obsidian/desk-new.json': FULL, 'obsidian/v3-new.json': 'obsidian/v3.json' }, NEW_SINCE = Date.UTC(2026, 11, 24) / 1000;
// X counts three of the Original's rules only: a member's cut rows carry no rule, so they are picked here.
const X_GOLD = ['obsidian-g1', 'obsidian-g2', 'obsidian-g3'];
function newer(buf, xOnly) {
  const { detail, ...j } = JSON.parse(Buffer.from(buf).toString('utf8'));
  if (!Array.isArray(j.records)) throw new Error('not a desk file');
  const all = j.records.filter((r) => r && (!xOnly || X_GOLD.includes(r.kind))), rows = all.filter((r) => r.status === 'open' || r.endT >= NEW_SINCE);
  return Buffer.from(JSON.stringify({ ...j, records: rows.length ? rows : all.slice(-1) }));
}
// X's archive (api/evolve.js) and its picks for that member: what the trade was, never its rule, its source or its rule's levels.
const X_KEEP = ['market', 'side', 't', 'endT', 'entry', 'exit', 'initialStop', 'target', 'net', 'weight', 'peakRisk', 'stopped', 'exitType', 'gap', 'be', 'barEnd', 'status', 'floatPct'];
function xTrades(rows, secret, keepId) {
  return rows.map((r) => {
    const o = { id: keepId ? r.id : hashed(r.id, secret) };
    for (const k of X_KEEP) if (r[k] !== undefined) o[k] = r[k];
    if (r.originalId) o.originalId = hashed(r.originalId, secret);   // the same hash as in desk-new.json, so a trade is not counted twice
    if (r.orb) o.barS = 60;   // its candles are one-minute ones
    if (Array.isArray(r.adds)) o.adds = r.adds.map((a) => ({ t: a.t, entry: a.entry, stop: a.stop }));
    return o;
  });
}
module.exports = { xAllowed, xTrades, NEWER, NEW_SINCE, newer, scope, allowed, cut, home, KEEP, HOME, FULL };
