// Phone notifications with the site closed (24 Dec 2026, owner: improvement 7 of 10). Web push, keyless and free: the browser maker's own push
// service carries a message only this server can sign and only the member's device can read. Used by api/push.js (the member's switches) and by
// the Worker's one-minute timer (`tick`). It only tells: nothing here places, changes or closes a trade.
//   Kept in the site's database (D1): push_subs (a device), push_alerts (price alerts of the Markets page), push_sent (what was said, so
//   nothing is said twice), push_meta (the signing key, sealed with the session secret).
//   What is sent: a price alert that was reached; an Obsidian paper trade opened or closed, only to accounts that may see Obsidian and never
//   with its rule; the high-impact releases about 15 minutes ahead.
const S = require('./_session.js'), A = require('./_accounts.js'), O = require('./_obscut.js'), { DEC, SYM } = require('./_oanda.js');
const subtle = () => globalThis.crypto.subtle, enc = new TextEncoder();
const b64 = (u) => Buffer.from(u).toString('base64url'), un = (s) => new Uint8Array(Buffer.from(String(s), 'base64url')), cat = (...a) => new Uint8Array(Buffer.concat(a.map((x) => Buffer.from(x))));
const DEVICES = 8, ALERTS = 20, NEWS_MIN = 15, LATE = 90 * 60, SITE = 'https://aureumdesk.co.uk';
// only the browsers' own push services: a member cannot point the server at any other address
const HOSTS = [/^fcm\.googleapis\.com$/, /^([\w-]+\.)*push\.services\.mozilla\.com$/, /^([\w-]+\.)*push\.apple\.com$/, /^([\w-]+\.)*notify\.windows\.com$/];
function goodEndpoint(e) { try { const u = new URL(String(e)); return u.protocol === 'https:' && !u.port && !u.username && String(e).length < 1000 && HOSTS.some((h) => h.test(u.hostname)); } catch (x) { return false; } }

// ── the message: RFC 8291 (aes128gcm) and RFC 8292 (VAPID) ──
async function hkdf(salt, ikm, info, n) { const k = await subtle().importKey('raw', ikm, 'HKDF', false, ['deriveBits']); return new Uint8Array(await subtle().deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, n * 8)); }
const EC = { name: 'ECDH', namedCurve: 'P-256' };
async function encrypt(text, sub, test) {
  const ua = un(sub.p256dh), auth = un(sub.auth), pair = (test && test.pair) || await subtle().generateKey(EC, true, ['deriveBits']), salt = (test && test.salt) || globalThis.crypto.getRandomValues(new Uint8Array(16));
  const as = new Uint8Array(await subtle().exportKey('raw', pair.publicKey)), shared = new Uint8Array(await subtle().deriveBits({ name: 'ECDH', public: await subtle().importKey('raw', ua, EC, false, []) }, pair.privateKey, 256));
  const ikm = await hkdf(auth, shared, cat(enc.encode('WebPush: info\0'), ua, as), 32);
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const body = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv: nonce }, await subtle().importKey('raw', cek, 'AES-GCM', false, ['encrypt']), cat(enc.encode(text), [2])));
  return cat(salt, [0, 0, 16, 0], [as.length], as, body);
}
async function bearer(endpoint, vapid, now) {
  const part = (o) => b64(enc.encode(JSON.stringify(o))), head = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: SITE });
  const key = await subtle().importKey('jwk', vapid.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return `vapid t=${head}.${b64(await subtle().sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(head)))}, k=${vapid.pub}`;
}
async function post(sub, note, vapid, d = {}) {
  if (!goodEndpoint(sub.endpoint)) return 410;
  const r = await (d.fetch || fetch)(sub.endpoint, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(8000), body: await encrypt(JSON.stringify(note), sub),
    headers: { 'Content-Type': 'application/octet-stream', 'Content-Encoding': 'aes128gcm', TTL: String(note.ttl || 1800), Urgency: 'high', Authorization: await bearer(sub.endpoint, vapid, d.now || Date.now()) } });
  return r.status;
}

// ── the database ──
const TABLES = ['CREATE TABLE IF NOT EXISTS push_subs (endpoint TEXT PRIMARY KEY, account TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, pv TEXT NOT NULL, types TEXT NOT NULL, created INTEGER NOT NULL, fails INTEGER NOT NULL DEFAULT 0)',
  'CREATE TABLE IF NOT EXISTS push_alerts (account TEXT NOT NULL, id TEXT NOT NULL, dev TEXT NOT NULL, market TEXT NOT NULL, dir TEXT NOT NULL, price REAL NOT NULL, name TEXT NOT NULL, checked INTEGER NOT NULL, PRIMARY KEY (account, id))',
  'CREATE TABLE IF NOT EXISTS push_sent (id TEXT PRIMARY KEY, at INTEGER NOT NULL)', 'CREATE TABLE IF NOT EXISTS push_meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)'];
const READY = new WeakSet();
async function prepare(db) { if (READY.has(db)) return; for (const t of TABLES) await db.prepare(t).run(); READY.add(db); }
const all = async (db, sql, ...x) => (await db.prepare(sql).bind(...x).all()).results || [], run = (db, sql, ...x) => db.prepare(sql).bind(...x).run();
async function sealKey(env) { const k = S.secret(env); if (!k) throw Object.assign(new Error('no session secret'), { status: 503 }); return subtle().importKey('raw', await hkdf(new Uint8Array(32), new Uint8Array(Buffer.from(k)), enc.encode('aureum push key'), 32), 'AES-GCM', false, ['encrypt', 'decrypt']); }
// the site's signing key: made once, kept sealed. A key that no longer opens (the session secret changed) is replaced and the devices ask again.
async function vapidOf(db, env) {
  const key = await sealKey(env), read = async () => { const r = (await all(db, "SELECT v FROM push_meta WHERE k = 'vapid'"))[0]; if (!r) return null; const v = JSON.parse(r.v);
    try { return { pub: v.pub, jwk: JSON.parse(Buffer.from(await subtle().decrypt({ name: 'AES-GCM', iv: un(v.iv) }, key, un(v.box))).toString('utf8')) }; } catch (e) { return { dead: r.v }; } };
  const have = await read(); if (have && !have.dead) return have;
  if (have) { await run(db, "DELETE FROM push_meta WHERE k = 'vapid' AND v = ?", have.dead); await run(db, 'DELETE FROM push_subs'); }
  const pair = await subtle().generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']), j = await subtle().exportKey('jwk', pair.privateKey), iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const jwk = { kty: j.kty, crv: j.crv, x: j.x, y: j.y, d: j.d }, box = b64(await subtle().encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(jwk))));
  await run(db, "INSERT OR IGNORE INTO push_meta (k, v) VALUES ('vapid', ?)", JSON.stringify({ pub: b64(await subtle().exportKey('raw', pair.publicKey)), iv: b64(iv), box }));
  return read();   // two at once: both take the one that was kept
}
// true once for each id, whoever asks
async function first(db, id, now) { const r = await run(db, 'INSERT OR IGNORE INTO push_sent (id, at) VALUES (?, ?)', id, now); return Number(r.meta && r.meta.changes) > 0; }

// ── what there is to say ──
const NEWS = ['off', 'us', 'all'];
function typesOf(t, acct) { t = t && typeof t === 'object' ? t : {}; return { alerts: t.alerts !== false, trades: t.trades !== false && O.allowed(acct), news: NEWS.includes(t.news) ? t.news : 'us' }; }
const NAME = { xau: 'Gold', xag: 'Silver', nas100: 'Nasdaq 100', spx500: 'S&P 500', us30: 'Dow Jones' }, nameOf = (k) => NAME[k] || (/^[a-z]{6}$/.test(k) ? k.slice(0, 3).toUpperCase() + '/' + k.slice(3).toUpperCase() : String(k).toUpperCase());
const pxOf = (k, v) => { const d = DEC[k] == null ? 2 : k === 'xau' ? 2 : DEC[k]; return Number(v).toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d }); };
// the paper trades that opened or closed lately. No rule, no label: market, side, prices, result.
function tradeNotes(file, now) {
  const out = [], s = now / 1000, j = file && Array.isArray(file.records) ? file.records : [];
  for (const r of j) { if (!r || r.src !== 'live') continue; const k = r.market || 'xau', id = 'o' + require('node:crypto').createHash('sha256').update('push|' + r.id).digest('base64url').slice(0, 16), side = r.side > 0 ? 'Buy' : 'Sell';
    if (r.status === 'open' && s - r.t < LATE && r.t <= s) out.push({ id: 't|' + id + '|open', at: r.t, title: `Obsidian paper trade: ${side} ${nameOf(k)}`, body: `Entry ${pxOf(k, r.entry)} · stop ${pxOf(k, r.stop)} ${r.target > 0 ? ` · target ${pxOf(k, r.target)}` : ''}`, url: '/#obsidian', tag: id });
    else if (r.status !== 'open' && r.endT && s - r.endT < LATE && r.endT <= s && Number.isFinite(r.R)) out.push({ id: 't|' + id + '|closed', at: r.endT, title: `Obsidian paper trade closed: ${nameOf(k)} ${r.R > 0 ? '+' : r.R < 0 ? '\u2212' : ''}${Math.abs(r.R).toFixed(2)} R`, body: `${side} from ${pxOf(k, r.entry)}, closed at ${pxOf(k, r.exit)}.`, url: '/#obsidian', tag: id }); }
  return out;
}
// high-impact releases in the next NEWS_MIN minutes, one message a minute of the calendar
function newsNotes(cal, now) {
  const s = now / 1000, by = new Map();
  for (const e of Array.isArray(cal) ? cal : []) if (e && /^high$/i.test(e.impact || '') && e.at > s && e.at - s <= NEWS_MIN * 60) { for (const w of e.country === 'USD' ? ['us', 'all'] : ['all']) { const k = w + '|' + e.at; if (!by.has(k)) by.set(k, []); by.get(k).push(e); } }
  return [...by].map(([k, L]) => { const [who, at] = k.split('|'), m = Math.max(1, Math.round((+at - s) / 60)); return { id: 'n|' + k, who, title: `In ${m} minute${m === 1 ? '' : 's'}: ${L.slice(0, 2).map((e) => `${e.country} ${e.title}`).join(', ')}${L.length > 2 ? ` and ${L.length - 2} more` : ''}`,
    body: L.filter((e) => e.forecast || e.previous).slice(0, 3).map((e) => `${e.title}: ${[e.forecast && 'forecast ' + e.forecast, e.previous && 'before ' + e.previous].filter(Boolean).join(', ')}`).join('\n') || 'High-impact event. Prices can jump.', url: '/markets', tag: 'news-' + at, ttl: NEWS_MIN * 60 }; });
}
// the first candle since the alert was last looked at that reached its price
const reached = (a, bars) => bars.find((b) => b.time >= a.checked && (a.dir === 'a' ? b.high >= a.price : b.low <= a.price)) || null;

// one market's one-minute candles, by the site's own candle handler
async function candles(k, n) {
  const h = require('./bars.js'), q = SYM[k] ? { sym: k, tf: '1m', n: String(n) } : { sym: k, tf: '1m', src: 'kraken' };
  return new Promise((ok, no) => { const res = { c: 200, setHeader() {}, status(c) { this.c = c; return this; }, json(j) { this.c === 200 ? ok(j.bars || []) : no(new Error('candles ' + this.c)); return this; } }; Promise.resolve(h({ method: 'GET', query: q, headers: {} }, res)).catch(no); });
}
async function readJson(p, env, d) { const r = await (d.readFile || require('./data.js').readFile)(p, env, d.fetch || fetch); if (!r.ok) throw new Error(p + ' ' + r.status); return JSON.parse(r.buf.toString('utf8')); }

// every minute. Reads only what somebody asked for; a failed read is tried again the next minute.
async function tick(db, env, d = {}) {
  const now = d.now || Date.now(), min = Math.floor(now / 60e3), sec = Math.floor(now / 1000), sent = { alerts: 0, trades: 0, news: 0, failed: 0 };
  await prepare(db);
  if (min % 60 === 0) await run(db, 'DELETE FROM push_sent WHERE at < ?', now - 7 * 86400e3);
  const rows = await all(db, 'SELECT * FROM push_subs LIMIT 500'); if (!rows.length) return null;
  const subs = rows.map((r) => ({ ...r, types: JSON.parse(r.types) })), alerts = await all(db, 'SELECT * FROM push_alerts LIMIT 2000');
  const queue = [], wants = (t) => subs.some((s) => s.types[t] && s.types[t] !== 'off');
  // 1. price alerts
  const live = alerts.filter((a) => subs.some((s) => s.account === a.account && s.types.alerts)), by = new Map(); for (const a of live) { if (!by.has(a.market)) by.set(a.market, []); by.get(a.market).push(a); }
  await Promise.all([...by].map(async ([k, L]) => { try {
    const from = Math.min(...L.map((a) => a.checked)), bars = await (d.candles || candles)(k, Math.min(480, Math.ceil((sec - from) / 60) + 3)), last = bars[bars.length - 1]; if (!last) return;
    for (const a of L) { const hit = reached(a, bars);
      if (hit) queue.push({ kind: 'alerts', account: a.account, done: a, id: `a|${a.account}|${a.id}`, title: `${a.name || nameOf(k)} ${a.dir === 'a' ? 'reached' : 'fell to'} ${pxOf(k, a.price)}`, body: `Your price alert. Now ${pxOf(k, last.close)}.`, url: '/markets?s=' + encodeURIComponent(k), tag: 'alert-' + a.id });
      else if (last.time > a.checked) await run(db, 'UPDATE push_alerts SET checked = ? WHERE account = ? AND id = ?', last.time, a.account, a.id); }
  } catch (e) { sent.failed++; } }));
  // 2. trades, every other minute (the council writes the file every few minutes); 3. the calendar, every third
  if (wants('trades') && (min % 2 === 0 || d.every)) try { for (const n of tradeNotes(await readJson(O.FULL, env, d), now)) queue.push({ kind: 'trades', ...n }); } catch (e) { sent.failed++; }
  if (wants('news') && (min % 3 === 0 || d.every)) try { for (const n of newsNotes((await readJson('macro/cache.json', env, d)).cal, now)) queue.push({ kind: 'news', ...n }); } catch (e) { sent.failed++; }
  if (!queue.length) return sent.failed ? sent : null;
  // who may get what is decided now, not when the switch was turned on: a removed account, a new password or a permission taken back ends it
  const deps = d.deps || S.defaultDeps(env), users = await A.userList(deps), ownerH = await S.ownerHash(deps), who = new Map(), pv = (h) => S.fingerprint(env, h), gone = new Set();
  for (const s of subs) { const R = s.account === 'owner' ? { hash: ownerH } : users[s.account]; if (!R || !A.isHash(R.hash) || pv(R.hash) !== s.pv) { await run(db, 'DELETE FROM push_subs WHERE endpoint = ?', s.endpoint); gone.add(s.endpoint); } else who.set(s.endpoint, S.account(s.account, s.account === 'owner' ? undefined : R)); }
  const vapid = await vapidOf(db, env);
  for (const q of queue) {
    const to = subs.filter((s) => !gone.has(s.endpoint) && (q.kind === 'alerts' ? s.account === q.account && s.types.alerts : q.kind === 'trades' ? s.types.trades && O.allowed(who.get(s.endpoint)) && q.at * 1000 >= s.created : s.types.news === q.who));
    if (!to.length || !(await first(db, q.id, now))) { if (q.done && to.length) await run(db, 'DELETE FROM push_alerts WHERE account = ? AND id = ?', q.done.account, q.done.id); continue; }
    if (q.done) await run(db, 'DELETE FROM push_alerts WHERE account = ? AND id = ?', q.done.account, q.done.id);
    await Promise.all(to.map(async (s) => { let c = 0; try { c = await post(s, { title: q.title, body: q.body, url: q.url, tag: q.tag, ttl: q.ttl }, vapid, d); } catch (e) {}
      if (c >= 200 && c < 300) { sent[q.kind]++; if (s.fails) await run(db, 'UPDATE push_subs SET fails = 0 WHERE endpoint = ?', s.endpoint); }
      else { sent.failed++; if (c === 404 || c === 410 || s.fails >= 20) await run(db, 'DELETE FROM push_subs WHERE endpoint = ?', s.endpoint); else await run(db, 'UPDATE push_subs SET fails = fails + 1 WHERE endpoint = ?', s.endpoint); } }));
  }
  return sent;
}
module.exports = { goodEndpoint, encrypt, bearer, post, prepare, vapidOf, first, typesOf, tradeNotes, newsNotes, reached, tick, all, run, DEVICES, ALERTS, NEWS_MIN };
