// Phone notifications with the site closed (24 Dec 2026, owner: "build them all"; it was number 3 of the best ten). A signed-in member turns them on
// for a device on the Profile; the Worker's one-minute timer (`run`) sends. Kinds a member can switch: prices (their own price alerts), trades (V3's trades
// and a stopped broker, owner), risk (a trade with no stop or too big, the daily loss limit: api/_bot-guard.js), news (a big US release in the next quarter of an hour), desk (messages and daily reports). Quiet at night holds everything but prices and risk.
//   GET                                   -> { key, max }  the site's public key for pushManager.subscribe
//   POST { op: 'on', sub, prefs, tz }     this device on (or its choices changed)      { op: 'off', endpoint }
//   POST { op: 'test', endpoint }         one test message to this device, at most one every 20 s
//   GET  ?rules=1                         -> { rules } the member's condition alerts (assets/cp-rules.js), on every device
//   POST { op: 'rule', rule } a new one    { op: 'rule-on', id, on }    { op: 'rule-off', id } gone
//   GET  ?scripts=1                       -> { scripts, devices, max } the scripts the site watches for this member (api/_script-alerts.js), without their code
//   POST { op: 'script', s, k, tf, w, code, … } one on, or changed    { op: 'script-off', id } gone, its copy too
//   POST { op: 'alerts', src, dev, list } this browser's price alerts of one page (src markets | lines), replacing what it sent before
// Kept in the site's database (D1): push_subs (address and keys of the device), push_alerts, push_rules, push_scripts, push_sent (said once), push_state (the site's key, sealed).
// No order code; a message holds no balance and no account number.
'use strict';
const crypto = require('node:crypto');
const S = require('./_session');
const A = require('./_accounts');
const W = require('./_webpush');
const { SYM, DEC } = require('./_oanda');
const R = require('../assets/cp-rules.js');
const X = require('./_script-alerts');
const KINDS = ['prices', 'trades', 'risk', 'news', 'desk'], COIN = ['btc', 'eth', 'sol', 'xrp'], MAX = 6, MAX_ALERTS = 40;
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex').slice(0, 32);
const TABLES = ['CREATE TABLE IF NOT EXISTS push_subs (id TEXT PRIMARY KEY, u TEXT NOT NULL, sub TEXT NOT NULL, prefs TEXT NOT NULL, at INTEGER NOT NULL, fails INTEGER NOT NULL DEFAULT 0, tested INTEGER NOT NULL DEFAULT 0)',
  'CREATE TABLE IF NOT EXISTS push_alerts (id TEXT PRIMARY KEY, u TEXT NOT NULL, own TEXT NOT NULL, k TEXT NOT NULL, d TEXT NOT NULL, p REAL NOT NULL, c INTEGER NOT NULL)',
  // c: candles closed up to here were read; live: still watching; fired / px: when it last came true, and the close of that candle
  'CREATE TABLE IF NOT EXISTS push_rules (id TEXT PRIMARY KEY, u TEXT NOT NULL, r TEXT NOT NULL, at INTEGER NOT NULL, c INTEGER NOT NULL, live INTEGER NOT NULL DEFAULT 1, fired INTEGER NOT NULL DEFAULT 0, px REAL NOT NULL DEFAULT 0)',
  // what came true (25 Dec 2026): the member's own history of alerts, kept 90 days
  'CREATE TABLE IF NOT EXISTS push_log (id TEXT PRIMARY KEY, u TEXT NOT NULL, k TEXT NOT NULL, w TEXT NOT NULL, p REAL NOT NULL, at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS push_sent (id TEXT PRIMARY KEY, at INTEGER NOT NULL)', 'CREATE TABLE IF NOT EXISTS push_state (k TEXT PRIMARY KEY, v TEXT NOT NULL)', X.TABLE];
const READY = new WeakSet();
async function ensure(db) { if (READY.has(db)) return; for (const t of TABLES) await db.prepare(t).run(); READY.add(db); }
const rows = async (q) => ((await q.all()) || {}).results || [];

// the site's key pair: made once, kept sealed with the site's own secret. A changed secret makes a new pair, and the devices are asked again
const sealKey = (env) => { const s = S.secret(env); return s && crypto.createHash('sha256').update('push-key\0').update(s).digest(); };
async function keys(db, env) {
  const k = sealKey(env); if (!k) throw new Error('no site secret');
  const read = async () => { const r = await db.prepare('SELECT v FROM push_state WHERE k=?').bind('key').first(); if (!r) return null;
    try { const b = Buffer.from(r.v, 'base64url'), d = crypto.createDecipheriv('aes-256-gcm', k, b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8')); } catch (e) { return false; } };
  const have = await read(); if (have) return have;
  const fresh = await W.newKeys(), iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', k, iv), x = Buffer.concat([c.update(JSON.stringify(fresh), 'utf8'), c.final()]), v = Buffer.concat([iv, c.getAuthTag(), x]).toString('base64url');
  if (have === false) { await db.prepare('DELETE FROM push_subs').run(); await db.prepare('DELETE FROM push_state WHERE k=?').bind('key').run(); }
  await db.prepare('INSERT INTO push_state(k,v) VALUES(?,?) ON CONFLICT(k) DO NOTHING').bind('key', v).run();
  return await read() || Promise.reject(new Error('no key'));   // two first visits at once: both use the one that was kept
}
const zone = (tz) => { try { return typeof tz === 'string' && tz.length < 60 && new Intl.DateTimeFormat('en-GB', { timeZone: tz }) && tz; } catch (e) { return false; } };
const cleanPrefs = (p, tz) => ({ ...Object.fromEntries(KINDS.map((k) => [k, !p || p[k] !== false])), quiet: !p || p.quiet !== false, tz: zone(tz) || 'Europe/London' });
const night = (tz, now) => { const h = +new Date(now).toLocaleString('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }); return h >= 22 || h < 7; };
const wants = (prefs, kind, now) => prefs[kind] !== false && !(prefs.quiet && !['prices', 'risk'].includes(kind) && night(prefs.tz || 'Europe/London', now));

const bodyOf = (req) => { try { const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body; return b && typeof b === 'object' && !Array.isArray(b) ? b : null; } catch (e) { return null; } };
function cleanAlerts(list, u, own, now) {
  const out = new Map(); for (const a of Array.isArray(list) ? list.slice(0, MAX_ALERTS) : []) {
    const k = String(a && a.k || '').toLowerCase(), p = +(a && a.p); if (!(Object.hasOwn(SYM, k) || COIN.includes(k)) || !['a', 'b', 'x'].includes(a.d) || !(p > 0) || !Number.isFinite(p)) continue;
    const id = sha([u, k, a.d, p, String(a.id || '').slice(0, 80)].join('\0')), c = Math.floor(+a.c); out.set(id, { id, k, d: a.d, p, c: c > now / 1000 - 3 * 86400 && c <= now / 1000 ? c : Math.floor(now / 1000) });
  } return [...out.values()];
}
const reads = (k) => Object.hasOwn(SYM, k) || COIN.includes(k);
const rulesOf = async (db, u) => (await rows(db.prepare('SELECT id,r,live,fired,px FROM push_rules WHERE u=? ORDER BY at DESC, id').bind(u))).map((x) => ({ id: x.id, ...JSON.parse(x.r), on: !!x.live, fired: x.fired, px: x.px }));
const scriptsOf = async (db, u) => ({ scripts: await X.list(db, u), devices: ((await db.prepare('SELECT count(*) n FROM push_subs WHERE u=?').bind(u).first()) || {}).n || 0, max: X.MAX });
const logOf = async (db, u) => (await rows(db.prepare('SELECT k,w,p,at FROM push_log WHERE u=? ORDER BY at DESC, id LIMIT 100').bind(u)));
const keepLog = (db, m) => (m.log ? db.prepare('INSERT INTO push_log(id,u,k,w,p,at) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(sha(m.log.u + '|' + m.id), m.log.u, m.log.k, m.log.w, m.log.p, m.log.at).run() : null);
async function handle(req, res, d = {}) {
  const env = d.env || process.env, now = d.now || Date.now(), db = d.db; res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'GET or POST' });
  if (req.method === 'POST' && !S.sameOrigin(req)) return res.status(403).json({ error: 'not allowed' });
  let acct = null; try { acct = await S.fromRequest(req, env, d.deps || S.defaultDeps(env), { cacheMs: 60e3 }); } catch (e) { return res.status(503).json({ error: 'sign-in check unavailable' }); }
  if (!acct) return res.status(401).json({ error: 'sign in first' });
  if (!db) return res.status(503).json({ error: 'Notifications are not available right now' });
  const b = req.method === 'POST' ? bodyOf(req) : {}; if (!b) return res.status(400).json({ error: 'bad request' });
  try {
    await ensure(db);
    if (req.method === 'GET' && req.query && req.query.rules) return res.status(200).json({ rules: await rulesOf(db, acct.u) });
    if (req.method === 'GET' && req.query && req.query.scripts) return res.status(200).json(await scriptsOf(db, acct.u));
    if (req.method === 'GET' && req.query && req.query.log) return res.status(200).json({ log: await logOf(db, acct.u) });
    if (req.method === 'GET') return res.status(200).json({ key: (await keys(db, env)).pub, max: MAX });
    if (b.op === 'on') {
      const sub = W.goodSub(b.sub || {}); if (!sub) return res.status(400).json({ error: 'This browser cannot receive notifications' });
      const id = sha(sub.endpoint), prefs = cleanPrefs(b.prefs, b.tz);
      await db.prepare('INSERT INTO push_subs(id,u,sub,prefs,at) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET u=excluded.u,sub=excluded.sub,prefs=excluded.prefs,fails=0').bind(id, acct.u, JSON.stringify(sub), JSON.stringify(prefs), now).run();
      await db.prepare('DELETE FROM push_subs WHERE u=? AND id NOT IN (SELECT id FROM push_subs WHERE u=? ORDER BY (id=?) DESC, at DESC LIMIT ?)').bind(acct.u, acct.u, id, MAX).run();
      return res.status(200).json({ ok: true, prefs });
    }
    if (b.op === 'off') { await db.prepare('DELETE FROM push_subs WHERE id=? AND u=?').bind(sha(String(b.endpoint || '')), acct.u).run(); return res.status(200).json({ ok: true }); }
    if (b.op === 'test') {
      const id = sha(String(b.endpoint || '')), r = await db.prepare('SELECT sub FROM push_subs WHERE id=? AND u=?').bind(id, acct.u).first(); if (!r) return res.status(404).json({ error: 'Turn notifications on first' });
      const t = await db.prepare('UPDATE push_subs SET tested=? WHERE id=? AND tested<?').bind(now, id, now - 20e3).run(); if (!t.meta || !t.meta.changes) return res.status(429).json({ error: 'One moment, a test was just sent' });
      const how = await W.send(JSON.parse(r.sub), { title: 'Aureum Desk', body: 'It works. This is how a message from the desk looks.', url: '/#profile', tag: 'test' }, await keys(db, env), { now, fetch: d.fetch, urgent: true });
      return how === 'sent' ? res.status(200).json({ ok: true }) : res.status(502).json({ error: 'The message could not be delivered. Turn notifications off and on again.' });
    }
    if (b.op === 'rule') {
      const r = R.clean(b.rule); if (!r || !reads(r.k)) return res.status(400).json({ error: 'This alert could not be read' });
      if (r.end && r.end <= now / 1000) return res.status(400).json({ error: 'Choose an end date that is still to come' });
      const j = JSON.stringify(r), id = sha([acct.u, 'rule', j].join('\0')), have = await db.prepare('SELECT count(*) n FROM push_rules WHERE u=? AND id<>?').bind(acct.u, id).first(); if (have && have.n >= R.MAX_RULES) return res.status(409).json({ error: `${R.MAX_RULES} condition alerts at most: remove one first` });
      await db.prepare('INSERT INTO push_rules(id,u,r,at,c) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET c=excluded.c,live=1').bind(id, acct.u, j, now, Math.floor(now / 1000)).run();
      return res.status(200).json({ ok: true, id, rules: await rulesOf(db, acct.u) });
    }
    if (b.op === 'log-clear') { await db.prepare('DELETE FROM push_log WHERE u=?').bind(acct.u).run(); return res.status(200).json({ ok: true, log: [] }); }
    if (b.op === 'rule-on') {
      // on again after its end date: the date has done its work and goes
      const old = b.on ? await db.prepare('SELECT r FROM push_rules WHERE id=? AND u=?').bind(String(b.id || ''), acct.u).first() : null, r = old && JSON.parse(old.r);
      if (r && r.end && r.end <= now / 1000) { delete r.end; await db.prepare('UPDATE push_rules SET r=? WHERE id=? AND u=?').bind(JSON.stringify(r), String(b.id), acct.u).run(); }
      await db.prepare('UPDATE push_rules SET live=?,c=? WHERE id=? AND u=?').bind(b.on ? 1 : 0, Math.floor(now / 1000), String(b.id || ''), acct.u).run(); return res.status(200).json({ ok: true, rules: await rulesOf(db, acct.u) }); }
    if (b.op === 'rule-off') { await db.prepare('DELETE FROM push_rules WHERE id=? AND u=?').bind(String(b.id || ''), acct.u).run(); return res.status(200).json({ ok: true, rules: await rulesOf(db, acct.u) }); }
    if (b.op === 'script') { const x = await X.put(db, acct.u, b, now); return x.error ? res.status(x.code).json({ error: x.error }) : res.status(200).json({ ok: true, ...await scriptsOf(db, acct.u) }); }
    if (b.op === 'script-off') { await db.prepare('DELETE FROM push_scripts WHERE id=? AND u=?').bind(String(b.id || ''), acct.u).run(); return res.status(200).json({ ok: true, ...await scriptsOf(db, acct.u) }); }
    if (b.op === 'alerts') {
      if (!['markets', 'lines'].includes(b.src) || !/^[a-z0-9]{8,40}$/.test(String(b.dev || ''))) return res.status(400).json({ error: 'bad request' });
      const own = b.src + ':' + b.dev, list = cleanAlerts(b.list, acct.u, own, now), had = new Map((await rows(db.prepare('SELECT id,c FROM push_alerts WHERE u=? AND own=?').bind(acct.u, own))).map((x) => [x.id, x.c]));
      const said = new Set(list.length ? (await rows(db.prepare(`SELECT id FROM push_sent WHERE id IN (${list.map(() => '?').join(',')})`).bind(...list.map((a) => 'px:' + a.id)))).map((x) => x.id) : []);
      await db.batch([db.prepare('DELETE FROM push_alerts WHERE u=? AND own=?').bind(acct.u, own), ...list.filter((a) => !said.has('px:' + a.id)).map((a) => db.prepare('INSERT INTO push_alerts(id,u,own,k,d,p,c) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(a.id, acct.u, own, a.k, a.d, a.p, had.get(a.id) ?? a.c))]);
      return res.status(200).json({ ok: true, n: list.length });
    }
    return res.status(400).json({ error: 'bad request' });
  } catch (e) { return res.status(503).json({ error: 'Notifications are not available right now' }); }
}

// ---- the timer ----
// did these candles reach the level? `x` = a line crossed from either side: the range since the last look, its first open included
function reached(a, bars) {
  const B = (bars || []).filter((b) => b.time + 60 > a.c); if (!B.length) return false;
  const hi = Math.max(...B.map((b) => b.high)), lo = Math.min(...B.map((b) => b.low)); return a.d === 'a' ? hi >= a.p : a.d === 'b' ? lo <= a.p : lo <= a.p && hi >= a.p;
}
const NAMES = { xau: 'Gold', xag: 'Silver', xpt: 'Platinum', xpd: 'Palladium', xcu: 'Copper', nas100: 'Nasdaq 100', spx500: 'S&P 500', us30: 'Dow Jones', btc: 'Bitcoin', eth: 'Ethereum', sol: 'Solana', xrp: 'XRP', wtico: 'US oil', bco: 'Brent oil', natgas: 'Natural gas' };
const nameOf = (k) => NAMES[k] || (k.length === 6 ? (k.slice(0, 3) + '/' + k.slice(3)).toUpperCase() : k.toUpperCase());
const priceOf = (k, p) => (+p).toLocaleString('en-GB', { maximumFractionDigits: Object.hasOwn(DEC, k) ? DEC[k] : 4 });
// condition alerts: read just after a candle of their timeframe closes (three tries, then three more at the next quarter), every finished candle since the
// last look, so nothing is skipped. It works with no phone too: the open page asks for the list and says it there.
const dueNow = (tf, c, now) => { const s = R.SEC[tf], m = new Date(now).getUTCMinutes(); return Math.floor(now / 1000 / s) > Math.floor(c / s) && (s < 300 || m % (s < 900 ? 5 : 15) < 3); };
async function ruleHits(db, io, now) {
  const by = new Map(), out = []; for (const x of await rows(db.prepare('SELECT id,u,r,c FROM push_rules WHERE live=1'))) { const r = R.clean(JSON.parse(x.r)); if (r && dueNow(r.tf, x.c, now)) { const k = r.k + '|' + r.tf; by.set(k, [...(by.get(k) || []), { ...x, r }]); } }
  await Promise.all([...by.values()].slice(0, 40).map(async (L) => {
    const { k, tf } = L[0].r, behind = Math.ceil((now / 1000 - Math.min(...L.map((x) => x.c))) / R.SEC[tf]), bars = await io.bars(k, Math.min(4900, Math.max(...L.map((x) => R.need(x.r))) + behind), tf).catch(() => null), done = R.closed(bars || [], tf, now / 1000); if (!done.length) return;
    const upTo = done[done.length - 1].time + R.SEC[tf];
    for (const x of L) { if (upTo <= x.c) continue; const H = R.hits(x.r, done, x.c, now / 1000).filter((q) => !x.r.end || q.t <= x.r.end), h = H[H.length - 1], over = !!x.r.end && upTo >= x.r.end;
      const keep = () => (h ? db.prepare('UPDATE push_rules SET c=?,fired=?,px=?,live=? WHERE id=?').bind(upTo, h.t, h.close, x.r.every && !over ? 1 : 0, x.id) : db.prepare('UPDATE push_rules SET c=?,live=? WHERE id=?').bind(upTo, over ? 0 : 1, x.id)).run();
      if (!h) await keep(); else out.push({ id: `rule:${x.id}:${h.t}`, kind: 'prices', keep, log: { u: x.u, k, w: `${R.words(x.r)}, ${tf.replace('1d', 'daily')}`.slice(0, 220), p: h.close, at: h.t }, to: (u) => u === x.u, msg: { title: `${nameOf(k)}, ${tf.replace('1d', 'daily')}: your alert`, body: `${R.words(x.r)}. Closed at ${priceOf(k, h.close)}.`.slice(0, 220), url: '/pro?s=' + k, tag: 'rule-' + x.id } }); }
  }));
  return out;
}
const subsOf = async (db) => (await rows(db.prepare('SELECT id,u,sub,prefs,fails FROM push_subs'))).map((s) => ({ ...s, sub: JSON.parse(s.sub), prefs: JSON.parse(s.prefs) }));
// sends each message to its own people's devices, once; false = the member list could not be read and nothing was sent
async function deliver(db, env, { say, subs, io, now, send, out }) {
  const users = await io.users().catch(() => null), key = await keys(db, env); if (!users) return false;   // the member list is not readable: nothing goes to an account that cannot be checked; all of it is found again next minute
  const live = (u) => (u === 'owner' ? { u } : users[u] && !users[u].disabled ? { u, ...users[u] } : null);
  for (const u of new Set(subs.map((s) => s.u))) if (!live(u)) { await db.prepare('DELETE FROM push_subs WHERE u=?').bind(u).run(); await db.prepare('DELETE FROM push_alerts WHERE u=?').bind(u).run(); await db.prepare('DELETE FROM push_rules WHERE u=?').bind(u).run(); await db.prepare('DELETE FROM push_log WHERE u=?').bind(u).run(); await db.prepare('DELETE FROM push_scripts WHERE u=?').bind(u).run(); }
  for (const m of say) {
    if (m.keep) await m.keep(); await keepLog(db, m);
    const first = await db.prepare('INSERT INTO push_sent(id,at) VALUES(?,?) ON CONFLICT(id) DO NOTHING').bind(m.id, now).run(); if (m.alert) await db.prepare('DELETE FROM push_alerts WHERE id=?').bind(m.alert).run(); if (!first.meta || !first.meta.changes || m.quietly) continue;   // once, also across two timers
    await Promise.all(subs.filter((s) => live(s.u) && m.to(s.u, live(s.u)) && wants(s.prefs, m.kind, now)).map(async (s) => {
      const how = await send(s.sub, m.msg, key, { now, fetch: io.fetch, urgent: m.kind !== 'desk', ttl: m.kind === 'news' ? 900 : 6 * 3600 }); if (how === 'sent') out.sent++;
      if (how === 'gone' || (how === 'failed' && s.fails >= 30)) await db.prepare('DELETE FROM push_subs WHERE id=?').bind(s.id).run(); else if ((how === 'failed') !== (s.fails === 0) || how === 'failed') await db.prepare('UPDATE push_subs SET fails=? WHERE id=?').bind(how === 'failed' ? s.fails + 1 : 0, s.id).run();
    }));
  }
  return true;
}
// the members' own scripts, after everything else has gone out: a heavy script never holds up a price alert
async function runScripts(env, { db, io, now = Date.now(), send = W.send }) {
  if (!db) return null; await ensure(db); const users = await io.users().catch(() => null); if (!users) return null;   // nobody could be told: looked at again next minute, nothing skipped
  io = { ...io, users: async () => users }; const { say, runs } = await X.run(db, io, now, { due: dueNow, nameOf }), out = { runs, sent: 0 };
  if (say.length) await deliver(db, env, { say, subs: await subsOf(db), io, now, send, out }); return runs ? out : null;
}
// io: bars(k, n, tf = '1m') -> candles, notices() -> [...], week() -> week-ahead.json, health() -> health.json, users() -> member list, tell(notice), send
async function run(env, { db, io, now = Date.now(), send = W.send }) {
  if (!db) return null; await ensure(db);
  const min = new Date(now).getUTCMinutes(), out = { sent: 0 };
  if (min % 10 === 5) out.broker = await broker(db, io, now).catch(() => 'error');   // told in the bell and by email too, so before "nobody listens"
  const subs = await subsOf(db), ruled = await ruleHits(db, io, now).catch(() => []); if (!subs.length) { for (const m of ruled) { await m.keep(); await keepLog(db, m); } return out.broker ? out : null; }
  const say = [...ruled];   // { id, kind, to(u), msg }
  // price alerts
  const alerts = await rows(db.prepare('SELECT a.id,a.u,a.k,a.d,a.p,a.c FROM push_alerts a WHERE a.u IN (SELECT u FROM push_subs)')), by = new Map(); for (const a of alerts) by.set(a.k, [...(by.get(a.k) || []), a]);
  await Promise.all([...by].slice(0, 40).map(async ([k, L]) => {
    const from = Math.min(...L.map((a) => a.c)), bars = await io.bars(k, Math.min(4900, Math.ceil((now / 1000 - from) / 60) + 3)).catch(() => null); if (!bars || !bars.length) return;   // not read: asked again next minute, nothing skipped
    const last = bars[bars.length - 1], seen = new Set();
    for (const a of L) {
      if (!reached(a, bars)) { if (last.time > a.c) await db.prepare('UPDATE push_alerts SET c=? WHERE id=?').bind(last.time, a.id).run(); continue; }
      const same = [a.u, a.k, a.p].join('|');
      say.push({ id: 'px:' + a.id, alert: a.id, quietly: seen.has(same), log: seen.has(same) ? null : { u: a.u, k, w: 'Reached ' + priceOf(k, a.p), p: last.close, at: Math.floor(now / 1000) }, kind: 'prices', to: (u) => u === a.u, msg: { title: `${nameOf(k)} reached ${priceOf(k, a.p)}`, body: `Your price alert. Now ${priceOf(k, last.close)}.`, url: '/pro?s=' + k, tag: 'px-' + a.id } }); seen.add(same);
    }
  }));
  // the desk's notices of the last half hour: V3's trades and the desk's trouble are the owner's, the rest as the bell shows it
  const { allowed } = require('./notify');
  for (const n of (await io.notices().catch(() => null)) || []) { const at = Date.parse(n.at); if (!(at <= now && now - at < 30 * 60e3)) continue;
    say.push({ id: 'n:' + n.id, kind: n.risk ? 'risk' : n.ownerOnly ? 'trades' : 'desk', to: (u, acct) => (n.ownerOnly ? u === 'owner' : (!n.recipient || n.recipient === u) && allowed(acct, n.perm)), msg: { title: String(n.title || 'Aureum Desk').slice(0, 90), body: String(n.body || '').slice(0, 220), url: /^\/(?!\/)/.test(n.link || '') ? n.link : '/', tag: 'n-' + n.id } }); }
  // a big US release in the next quarter of an hour
  if (min % 5 === 0) { const w = await io.week().catch(() => null), R = ((w && w.days) || []).flatMap((x) => x.releases || []).filter((r) => r.impact === 'high' && r.country === 'USD' && r.t * 1000 > now && r.t * 1000 - now <= 15 * 60e3);
    for (const t of new Set(R.map((r) => r.t))) { const L = R.filter((r) => r.t === t).map((r) => String(r.title).slice(0, 60)), m = Math.round((t * 1000 - now) / 60e3);
      say.push({ id: 'news:' + t, kind: 'news', to: (u, acct) => allowed(acct, 'macro'), msg: { title: `US news in ${m} minutes`, body: `${L.slice(0, 3).join(', ')}. Prices can jump and spreads widen.`, url: '/macro-desk', tag: 'news-' + t } }); } }
  if (!say.length) return out.broker ? out : null;
  if (!await deliver(db, env, { say, subs, io, now, send, out })) return out;
  if (min === 0) { await db.prepare('DELETE FROM push_sent WHERE at<?').bind(now - 30 * 86400e3).run(); await db.prepare('DELETE FROM push_log WHERE at<?').bind(Math.floor(now / 1000) - 90 * 86400).run(); }
  return out;
}
// the council's cTrader jobs stopped, or are back: the owner is told once each
async function broker(db, io, now) {
  const h = await io.health(); if (!h || now - Date.parse(h.at) > 3 * 36e5) return null;
  const b = require('../assets/desk-guard.js').broker({ health: h, now }), was = await db.prepare('SELECT v FROM push_state WHERE k=?').bind('broker').first(); if (!!b === !!was) return null;
  const w = b ? await db.prepare('INSERT INTO push_state(k,v) VALUES(?,?) ON CONFLICT(k) DO NOTHING').bind('broker', String(now)).run() : await db.prepare('DELETE FROM push_state WHERE k=?').bind('broker').run(); if (!w.meta || !w.meta.changes) return null;
  await io.tell(b ? { title: 'cTrader is not connected', body: `The council's demo copies stopped${b.since ? ' on ' + new Date(b.since).toISOString().slice(0, 16).replace('T', ' at ') + ' UTC' : ''}. ${b.why === 'keys' ? "cTrader's keys are missing from the repository's Secrets. " : ''}They open and manage nothing until it is fixed. Home shows the steps.`, link: '/' }
    : { title: 'cTrader is connected again', body: "The council's demo copies are running.", link: '/' });
  return b ? 'stopped' : 'back';
}
module.exports = (req, res) => handle(req, res);
// one message to one person's devices now (api/_bot-guard.js, for an account that has no bell of the owner's)
async function toOne(env, { db, io, u, id, msg, kind = 'risk', now = Date.now(), send = W.send }) { if (!db) return null; await ensure(db); const out = { sent: 0 }; await deliver(db, env, { say: [{ id, kind, to: (x) => x === u, msg }], subs: await subsOf(db), io, now, send, out }); return out; }
Object.assign(module.exports, { handle, run, runScripts, toOne, reached, cleanAlerts, cleanPrefs, wants, night, ensure, COIN });
