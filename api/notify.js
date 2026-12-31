// Desk notifications (owner, 9 Nov 2026: "a notification icon in the corner, and when they log in it comes onto the screen; a
// feature on my profile to send a notification to all"). The owner posts; every signed-in member reads them.
//   GET  /api/notify                       signed in -> { items: [{ id, at, title, body }] } newest first (last 50)
//   POST /api/notify { title, body }       owner session only -> the new item; { remove: id } deletes one
//   POST /api/notify { title, body, email: true }  also emails it to the owner and every member with an address on file (25 Nov 2026,
//     owner: "Email them"): the sign-up senders (signup.js mailer), at most 60 addresses, addresses never logged or returned, counts only;
//     an unreadable member list or a failing sender never loses the notice (answer `email: { ok: 0, why }`).
//   POST /api/notify { title, body, recipient }     exact active member username; in-app only.
// Stored privately in the Blob store as notices/list.json (100 kept). Read/unread is kept per browser and account (localStorage).
// 19 Nov 2026: api/daily.js posts ONE notice a day for the daily reports (`dailyNotice`: id `daily-<day>`, `perm: 'macro'`, `link`).
// A notice with `perm` is shown only to accounts that have that permission (owner: all; a member: unless `perms.macro === false`,
// the role defaults give macro to every role).
const S = require('./_session.js');
const A = require('./_accounts.js');
const U = require('./users.js');
const { createHash, randomUUID } = require('node:crypto');
const has = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
const activeUsers = (env,d) => d.users ? Promise.resolve(d.users) : (d.userList || (() => A.userList(S.defaultDeps(env))))();
const member = (users,u) => users && has(users,u) && users[u] && !users[u].disabled && A.isHash(users[u].hash) ? users[u] : null;
const binding = (name,rec) => createHash('sha256').update('desk-notice-v1\0'+name+'\0'+rec.hash).digest('hex');
// a notice for the owner alone (api: tellOwner): never in a member's list
const forOwner = (acct,x) => x.ownerOnly !== true || (!!acct && acct.u === 'owner');
const publicItem = ({id,at,title,body,link,perm}) => ({id,at,title,body,...(link?{link}:{}),...(perm?{perm}:{})});
const DAILY_LATE = 3 * 3600e3;   // a report found more than 3 h after its publish time is not announced (a late build never wakes everyone)
// effective permission of a signed-in account, as the page's msPerms reads it (only macro is used today)
function allowed(acct, perm) { if (!perm) return true; if (!acct) return false; if (A.ownerLevel(acct)) return true;
  const P = acct.perms && typeof acct.perms === 'object' ? acct.perms : {}; return P[perm] !== false; }
// the notice for the latest daily report, or null when none is due
function dailyNotice(file, list, now) {
  const r = file && Array.isArray(file.reports) && file.reports[0]; if (!r || !r.day || !r.publishAt) return null;
  const pub = Date.parse(r.publishAt); if (!(pub <= now) || now - pub > DAILY_LATE) return null;
  const id = 'daily-' + r.day; if (list.some((x) => x.id === id)) return null;
  const day = new Date(pub).toLocaleDateString('en-GB', { timeZone: 'Europe/London', weekday: 'long', day: 'numeric', month: 'long' });
  const lead = (x) => clean(x && x.lead, 300);
  return { id, at: new Date(now).toISOString(), title: `Daily reports · ${day}`, body: `World economy: ${lead(r.world)}\nMarkets: ${lead(r.markets)}`, perm: 'macro', link: '/macro-desk#s-daily' };
}
const KEEP = 100, SHOW = 50;
const REPLAY_LIFE = 7 * 86400e3, REPLAY_LIMIT = 8, REPLAY_BYTES = 128 * 1024;
const REPLAY_ID = /^replay-[0-9a-f-]{36}$/;
const TIMEFRAME = /^(?:(?:5|10|15|30)s|(?:1|2|3|5|10|15|20|30|45)m|(?:1|2|3|4|6|8|12)h|1[dwM])$/;
const timeOk = t => Number.isSafeInteger(t) && t >= 0 && t <= 4102444800;
const priceOk = v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1e15;
const alive = (x,now) => !!x.replay && Number.isSafeInteger(x.replayExpires) && now < x.replayExpires;
const withoutExpired = (list,now) => list.filter(x => !has(x,'replay') || alive(x,now));
function replaySnapshot(r) {
  if (!r || typeof r !== 'object' || typeof r.market !== 'string' || !/^[a-z0-9_-]{1,24}$/.test(r.market) ||
      typeof r.timeframe !== 'string' || !TIMEFRAME.test(r.timeframe) ||
      !Array.isArray(r.candles) || r.candles.length < 1 || r.candles.length > 1000 ||
      !Array.isArray(r.fills) || r.fills.length < 1 || r.fills.length > 100) return null;
  let previous = -1;
  const candles = [];
  for (const c of r.candles) {
    if (!c || !timeOk(c.time) || c.time <= previous || ![c.open,c.high,c.low,c.close].every(priceOk) ||
        c.high < Math.max(c.open,c.close) || c.low > Math.min(c.open,c.close)) return null;
    const {time,open,high,low,close} = c;
    candles.push({time,open,high,low,close}); previous = time;
  }
  const fills = [];
  const sec = Number.parseInt(r.timeframe,10)*({s:1,m:60,h:3600,d:86400,w:604800,M:31*86400}[r.timeframe.slice(-1)]);
  const end = candles[candles.length-1].time + sec;
  for (const f of r.fills) {
    if (!f || !timeOk(f.entryTime) || !timeOk(f.exitTime) || f.entryTime > f.exitTime ||
        f.entryTime < candles[0].time || f.exitTime >= end ||
        !['buy','sell'].includes(f.side) || (f.quantity !== null && (!priceOk(f.quantity) || f.quantity <= 0)) ||
        !priceOk(f.entryPrice) || !priceOk(f.exitPrice)) return null;
    const {entryTime,exitTime,side,quantity,entryPrice,exitPrice} = f;
    fills.push({entryTime,exitTime,side,quantity,entryPrice,exitPrice});
  }
  const snapshot = {market:r.market,timeframe:r.timeframe,candles,fills};
  return Buffer.byteLength(JSON.stringify(snapshot)) <= REPLAY_BYTES ? snapshot : null;
}
function append(list,item) {
  // Allocate separate retention slots so personal sends cannot evict broadcasts.
  const scopeOf = x => has(x,'replay') ? 'replay' : has(x,'recipient') ? 'personal' : 'broadcast';
  const next = withoutExpired(list,Date.parse(item.at) || Date.now()).concat(item), scope = scopeOf(item);
  let kept = 0;
  return next.reverse().filter(x => scopeOf(x) !== scope || kept++ < (scope === 'replay' ? REPLAY_LIMIT : KEEP)).reverse();
}
// Reads ask the Blob ORIGIN (`?cache=0`), never the CDN copy: the file is overwritten in place, and the CDN serves an overwritten
// file with its old bytes for up to a minute, so another function instance would show old data and its next save would drop
// what was stored in between (11 Nov 2026, the Academy store's bug; same fix).
const fresh = (url) => { const u = new URL(url); u.searchParams.set('cache', '0'); return u.toString(); };
function blobStore(env, io = {}) {
  const B = () => io.blob || require('@vercel/blob'), F = io.fetch || fetch, token = env.BLOB_READ_WRITE_TOKEN, P = 'notices/list.json';
  return {
    async get() { const { blobs } = await B().list({ prefix: P, token }); const b = blobs.find((x) => x.pathname === P); if (!b) return [];
      const r = await F(fresh(b.url), { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(`notices read ${r.status}`); const j = await r.json(); return Array.isArray(j) ? j : []; },   // a failed read never looks empty (a POST would overwrite the list),
    async put(list) { await B().put(P, JSON.stringify(list), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json', token }); },
  };
}
const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, n);
// the owner and every enabled member with a valid address, once each (at most 60)
function addresses(users, ownerEmail) {
  const out = [], seen = new Set(), add = (e) => { const m = String(e == null ? '' : e).trim().toLowerCase(); if (m && m.length <= 254 && U.EMAIL_RE.test(m) && !seen.has(m) && out.length < 60) { seen.add(m); out.push(m); } };
  add(ownerEmail); for (const R of Object.values(users || {})) { if (R && !R.disabled && R.email) add(R.email); } return out;
}
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
async function emailAll(env, d, item) {
  let users; try { users = await (d.users ? Promise.resolve(d.users) : (d.userList || (() => A.userList(S.defaultDeps(env))))()); } catch (e) { return { ok: 0, failed: 0, why: 'the member list could not be read: nothing was emailed' }; }
  const to = addresses(users, env.OWNER_EMAIL || env.GMAIL_USER); if (!to.length) return { ok: 0, failed: 0, why: 'no address is on file' };
  const send = d.send || require('./signup.js').mailer(env, {}); if (!send) return { ok: 0, failed: to.length, why: 'no mail sender is set up' };
  const text = `${item.body}\n\n— The Aureum Desk · https://aureumdesk.co.uk`, html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#16181B"><p>${esc(item.body).replace(/\n/g, '<br>')}</p><p style="color:#5B616A">The Aureum Desk · <a href="https://aureumdesk.co.uk">aureumdesk.co.uk</a></p></div>`;
  let ok = 0, failed = 0; for (const a of to) { try { await send(a, item.title, text, html); ok++; } catch (e) { failed++; } }
  return { ok, failed, recipients: to.length };
}
// One-time announcements (api/_announce.js; 1 Dec 2026): the Worker's 10-minute cron calls ?job=announce (Bearer CRON_SECRET). Each
// is sent ONCE: its notice on the list is the mark and is stored BEFORE any email; nothing is sent (and nothing marked) while the
// member list is unreadable or no mail sender is set up, so the next run tries again; never after its `until`.
async function announce(env, d, store) {
  const AN = require('./_announce.js'), now = d.now || Date.now(), out = [];
  for (const X of AN.LIST) {
    if (now >= X.until || now < (X.from || 0)) continue; const list = await store.get(); if (list.some((x) => x.id === X.id)) continue;
    let users; try { users = await (d.users ? Promise.resolve(d.users) : (d.userList || (() => A.userList(S.defaultDeps(env))))()); } catch (e) { out.push({ id: X.id, why: 'member list unreadable' }); continue; }
    const to = addresses(users, env.OWNER_EMAIL || env.GMAIL_USER), send = d.send || require('./signup.js').mailer(env, {});
    if (!send || !to.length) { out.push({ id: X.id, why: 'no mail sender or no address' }); continue; }
    await store.put(append(list,{ id: X.id, at: new Date(now).toISOString(), title: X.title, body: X.body, link: X.link }));
    const text = AN.text(X), html = AN.html(X); let ok = 0, failed = 0; for (const a of to) { try { await send(a, X.subject, text, html); ok++; } catch (e) { failed++; } }
    out.push({ id: X.id, ok, failed, recipients: to.length });
  }
  return out;
}
// The site's own word to the owner (22 Dec 2026: V3 stopped / is back): on the bell, and by email when a sender is set up.
async function tellOwner(env, { title, body, link, risk }, d = {}) {
  const store = d.store || blobStore(env), at = new Date(d.now ?? Date.now()).toISOString(), out = { bell: false, email: false };
  try { await store.put(append(await store.get(), { id: at.replace(/\D/g, '').slice(0, 17) + Math.random().toString(36).slice(2, 6), at, title, body, link, ownerOnly: true, ...(risk ? { risk: true } : {}) })); out.bell = true; } catch (e) {}
  try {
    const to = addresses({}, env.OWNER_EMAIL || env.GMAIL_USER)[0], send = to && (d.send || require('./signup.js').mailer(env, {}));
    if (send) { await send(to, title, `${body}\n\nhttps://aureumdesk.co.uk${link}`, `<p>${esc(body)}</p><p><a href="https://aureumdesk.co.uk${esc(link)}">${/live/.test(link) ? 'Open the Live page' : 'Open Aureum Desk'}</a></p>`); out.email = true; }
  } catch (e) {}
  return out;
}
async function handle(req, res, d = {}) {
  const env = d.env || process.env; res.setHeader('Cache-Control', 'private, no-store');
  if (!env.BLOB_READ_WRITE_TOKEN && !d.store) return res.status(503).json({ error: 'storage not set up' });
  if (req.method === 'GET' && ((req.query && req.query.job) || new URL(req.url || '/', 'https://x').searchParams.get('job')) === 'announce') {
    if (!require('./_guard.js').bearerOk(req.headers && req.headers.authorization, env.CRON_SECRET)) return res.status(401).json({ error: 'unauthorised' });
    try { return res.status(200).json({ ok: true, sent: await announce(env, d, d.store || blobStore(env)) }); } catch (e) { return res.status(500).json({ error: 'announce failed' }); }
  }
  const store = d.store || blobStore(env), who = d.who || ((r) => S.fromRequest(r, env, S.defaultDeps(env), { cacheMs: 60e3 }));
  try {
    if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'GET or POST' });
    if (req.method === 'POST' && !(d.sameOrigin || S.sameOrigin)(req)) return res.status(403).json({ error: 'not allowed' });
    const acct = await who(req); if (!acct) return res.status(401).json({ error: 'sign in first' });
    const now = d.now ?? Date.now(), list = withoutExpired(await store.get(),now);
    if (req.method === 'GET') {
      let key = null;
      if (acct.u !== 'owner' && list.some(x => x.recipient === acct.u)) {
        // Fail closed on directory trouble, password changes and username reuse,
        // without blocking ordinary broadcasts.
        const users = await activeUsers(env,d).catch(() => null);
        const rec = member(users,acct.u);
        // Bind the live session to the same fresh record used for the notice.
        // A still-cached old session cannot read notices for a rotated account.
        if (rec && (d.who || await S.fromRequest(req,env,{users}))) key = binding(acct.u,rec);
      }
      const visible = x => forOwner(acct,x) && allowed(acct,x.perm) && (!has(x,'recipient') || (key && x.recipient === acct.u && x.recipientKey === key));
      const params = new URL(req.url || '/', 'https://x').searchParams;
      const replayId = req.query && has(req.query,'replay') ? req.query.replay : params.get('replay');
      if (replayId != null) {
        const item = typeof replayId === 'string' && REPLAY_ID.test(replayId) &&
          list.find(x => x.id === replayId && has(x,'recipient') && alive(x,now) && visible(x));
        if (!item) return res.status(404).json({ error: 'replay unavailable' });
        return res.status(200).json({ replay:item.replay, expiresAt:new Date(item.replayExpires).toISOString() });
      }
      if (params.get('handoffs') === '1') {
        if (!A.ownerLevel(acct) || (!d.who && !await S.fromRequest(req,env,S.defaultDeps(env)))) return res.status(403).json({ error:'not available' });
        return res.status(200).json({ handoffs:list.filter(x=>alive(x,now)).slice(-REPLAY_LIMIT).reverse().map(x=>({
          id:x.id, at:x.at, title:x.title, recipient:x.recipient, expiresAt:new Date(x.replayExpires).toISOString()
        })) });
      }
      return res.status(200).json({ items: list.filter(visible).slice(-SHOW).reverse().map(publicItem) });
    }
    if (!A.ownerLevel(acct)) return res.status(403).json({ error: 'only the owner sends notifications' });
    let b; try { b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}; } catch (e) { return res.status(400).json({ error: 'bad JSON' }); }
    b = b || {};
    if (b.remove) { const next = list.filter((x) => x.id !== String(b.remove)); await store.put(next); return res.status(200).json({ ok: true, removed: list.length - next.length }); }
    let recipient;
    if (has(b,'recipient')) {
      if (typeof b.recipient !== 'string' || !/^[a-z0-9-]{1,24}$/.test(b.recipient) || b.recipient === 'owner') return res.status(400).json({ error: 'enter an exact active member username' });
      if (b.email === true) return res.status(400).json({ error: 'personal notifications are in-app only' });
      const rec = member(await activeUsers(env,d),b.recipient);
      if (!rec) return res.status(400).json({ error: 'enter an exact active member username' });
      recipient = { recipient:b.recipient, recipientKey:binding(b.recipient,rec) };
    }
    let replay;
    if (has(b,'replay')) {
      if (!recipient) return res.status(400).json({ error:'a private replay requires one active member' });
      if (!(replay = replaySnapshot(b.replay))) return res.status(400).json({ error:'invalid or oversized replay' });
      if (list.filter(x => alive(x,now)).length >= REPLAY_LIMIT) return res.status(409).json({ error:'the desk has eight active handoffs; remove one or wait for expiry' });
    }
    const title = clean(b.title, 80), body = clean(b.body, 1000); if (!title && !body) return res.status(400).json({ error: 'write a title or a message' });
    const at = new Date(now).toISOString(), item = { id: at.replace(/\D/g, '').slice(0, 17) + Math.random().toString(36).slice(2, 6), at, title: title || 'Message from the desk', body };
    if (replay) { item.id = 'replay-' + randomUUID(); item.link = '/tester?replay=' + item.id; }
    // Snapshot and notification commit together; no separate delivery write.
    await store.put(append(list,{ ...item, ...recipient, ...(replay ? {replay,replayExpires:now+REPLAY_LIFE} : {}) }));
    let email;
    if (b.email === true) email = await emailAll(env, d, item).catch(() => ({ ok: 0, failed: 0, why: 'the email could not be sent' }));
    return res.status(200).json({ ok: true, item, ...(email ? { email } : {}) });
  } catch (e) { return res.status(e.status === 503 ? 503 : 500).json({ error: 'notifications unavailable' }); }
}
module.exports = (req, res) => handle(req, res);
module.exports.handle = handle;
module.exports.tellOwner = tellOwner;
module.exports.blobStore = blobStore;
module.exports.dailyNotice = dailyNotice;
module.exports.allowed = allowed;
module.exports.announce = announce;
module.exports.append = append;
