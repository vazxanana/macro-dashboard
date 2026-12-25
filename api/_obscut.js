// Obsidian, trades only (5 Dec 2026, owner: "Regarding obsidian I don't want which strategy is being used or marks on the charts of
// the strategy, the can see only trades ( only the ones i choose can see it )").
// /cdata answers the Obsidian files by who asks:
//   the owner                            every file whole
//   a member with perms.obsidian === true  obsidian/desk.json, obsidian/v2.json and obsidian/v3.json cut to the trades (below); every other Obsidian file: not found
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
  if (s.startsWith('obsidian/') || s === 'research/forward/obsidian.json') return 'owner';
  return null;
}
const allowed = (acct) => !!acct && (acct.u === 'owner' || acct.role === 'owner' || !!(acct.perms && acct.perms.obsidian === true));

const KEEP = ['market', 'side', 't', 'entry', 'stop', 'r0', 'target', 'status', 'R', 'endT', 'exit', 'float', 'mfe', 'src'];
function cut(buf, secret) {
  const j = JSON.parse(Buffer.isBuffer(buf) ? buf.toString('utf8') : String(buf));
  if (!j || !Array.isArray(j.records)) throw new Error('not a desk file');
  const key = secret || 'obsidian';   // the session key (a Buffer) or a string
  const records = j.records.map((r) => {
    const o = { id: 'o' + crypto.createHmac('sha256', key).update(String(r.id)).digest('base64url').slice(0, 14), kind: 'obsidian' };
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
// the years before are not sent (1.1 MB on every visit). The owner's alone (scope: 'owner'). Never empty: the newest row stays, so "no news"
// is not read as a file that failed. NEW_SINCE is goldCut of assets/desk-trades.js.
const NEWER = { 'obsidian/desk-new.json': FULL, 'obsidian/v3-new.json': 'obsidian/v3.json' }, NEW_SINCE = Date.UTC(2026, 11, 24) / 1000;
function newer(buf) {
  const { detail, ...j } = JSON.parse(Buffer.from(buf).toString('utf8'));
  if (!Array.isArray(j.records)) throw new Error('not a desk file');
  const rows = j.records.filter((r) => r && (r.status === 'open' || r.endT >= NEW_SINCE));
  return Buffer.from(JSON.stringify({ ...j, records: rows.length ? rows : j.records.slice(-1) }));
}
module.exports = { NEWER, NEW_SINCE, newer, scope, allowed, cut, home, KEEP, HOME, FULL };
