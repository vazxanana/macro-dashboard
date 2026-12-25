// Messages to the owner (1 Dec 2026, owner: "if they need any specific indicator or a feature they can send me a message (make an
// option on the profile so they can text me)"). A signed-in member writes; only the owner reads.
//   POST /api/contact { text }        any signed-in account, same origin: 3-1000 characters, at most 5 an account an hour
//   GET  /api/contact                 the owner -> { items: [{ id, at, u, name, text }] } newest first; a member -> { canSend: true }
//   POST /api/contact { remove: id }  the owner
// Stored privately as contact/list.json (300 kept; overwritten in place, so read with cache=0; a failed read throws and is never
// saved over). The owner also gets an email (best effort, the sign-up senders); a failing sender never loses the message.
const S = require('./_session.js');
const KEEP = 300, PER_HOUR = 5, MAX = 1000;
const fresh = (url) => { const u = new URL(url); u.searchParams.set('cache', '0'); return u.toString(); };
function blobStore(env, io = {}) {
  const B = () => io.blob || require('@vercel/blob'), F = io.fetch || fetch, token = env.BLOB_READ_WRITE_TOKEN, P = 'contact/list.json';
  return {
    async get() { const { blobs } = await B().list({ prefix: P, token }); const b = blobs.find((x) => x.pathname === P); if (!b) return [];
      const r = await F(fresh(b.url), { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(`contact read ${r.status}`); const j = await r.json(); if (!Array.isArray(j)) throw new Error('contact list is not a list'); return j; },
    async put(list) { await B().put(P, JSON.stringify(list), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json', token }); },
  };
}
const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, n);
let TAIL = Promise.resolve();   // one write at a time per instance
async function mailOwner(env, d, item) {
  const to = env.OWNER_EMAIL || env.GMAIL_USER; if (!to) return false;
  const SG = require('./signup.js'), send = d.send || SG.mailer(env, {}); if (!send) return false;
  const lines = [`${item.name} sent you a message from the desk:`, item.text];
  await send(to, `Message from ${item.name}`, lines.join('\n\n') + '\n\nRead and answer on your Profile: https://aureumdesk.co.uk/market-structure.html#profile', SG._t.html(lines, 'https://aureumdesk.co.uk/market-structure.html#profile', 'Open your Profile', { title: 'A member wrote to you' }));
  return true;
}
async function handle(req, res, d = {}) {
  const env = d.env || process.env; res.setHeader('Cache-Control', 'private, no-store');
  if (!env.BLOB_READ_WRITE_TOKEN && !d.store) return res.status(503).json({ error: 'storage not set up' });
  const store = d.store || blobStore(env), who = d.who || ((r) => S.fromRequest(r, env, S.defaultDeps(env), { cacheMs: 60e3 })), now = d.now || Date.now();
  try {
    if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'GET or POST' });
    if (req.method === 'POST' && !(d.sameOrigin || S.sameOrigin)(req)) return res.status(403).json({ error: 'not allowed' });
    const acct = await who(req); if (!acct) return res.status(401).json({ error: 'sign in first' });
    const owner = require('./_accounts.js').ownerLevel(acct);
    if (req.method === 'GET') { if (!owner) return res.status(200).json({ canSend: true }); const list = await store.get(); return res.status(200).json({ items: list.slice().reverse() }); }
    let b; try { b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}; } catch (e) { return res.status(400).json({ error: 'bad JSON' }); }
    b = b && typeof b === 'object' && !Array.isArray(b) ? b : {};
    if (b.remove != null) { if (!owner) return res.status(403).json({ error: 'only the owner removes messages' });
      const out = await (TAIL = TAIL.catch(() => {}).then(async () => { const list = await store.get(), next = list.filter((x) => x.id !== String(b.remove)); await store.put(next); return list.length - next.length; }));
      return res.status(200).json({ ok: true, removed: out }); }
    const text = clean(b.text, MAX + 1); if (text.length < 3) return res.status(400).json({ error: 'write your message first' }); if (text.length > MAX) return res.status(400).json({ error: `keep it under ${MAX} characters` });
    const at = new Date(now).toISOString(), item = { id: at.replace(/\D/g, '').slice(0, 17) + Math.random().toString(36).slice(2, 6), at, u: String(acct.u), name: clean(acct.name || acct.u, 40), text };
    const saved = await (TAIL = TAIL.catch(() => {}).then(async () => { const list = await store.get();
      if (list.filter((x) => x.u === item.u && now - Date.parse(x.at) < 3600e3).length >= PER_HOUR) return false;
      await store.put(list.concat(item).slice(-KEEP)); return true; }));
    if (!saved) return res.status(429).json({ error: 'that is a lot of messages: try again in an hour' });
    let mailed = false; try { mailed = await mailOwner(env, d, item); } catch (e) { mailed = false; }
    return res.status(200).json({ ok: true, mailed });
  } catch (e) { return res.status(e.status === 503 ? 503 : 500).json({ error: 'messages unavailable' }); }
}
module.exports = (req, res) => handle(req, res);
module.exports.handle = handle;
module.exports.blobStore = blobStore;
