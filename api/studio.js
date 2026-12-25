// The door of a Studio room (23 Dec 2026): POST { code?, name?, me? }, same origin -> { ticket, host, code }. The ticket opens the room's WebSocket at
// /api/studio-ws?t=<ticket> for two minutes (cloudflare/src/studio-room.mjs). Whether somebody is the host is decided HERE from the account: the
// owner only. The owner without a code gets a new one; everyone else needs the code from the invite link, signed in or not.
// The owner has ONE link, kept with the site (studio/link.json), so it is the same on every computer and in every class: { link: 'mine' } gives it,
// { link: 'new' } makes another. If the store cannot be reached the class still opens, with a link of its own.
const S = require('./_session.js'), B = require('./_battle.js'), G = require('./_guard.js');
const crypto = require('node:crypto');
// a name that cannot pass for markup or for the page's own "(host)"
const nameOf = (v) => (typeof v === 'string' ? v : '').normalize('NFC').replace(/[\p{C}<>()[\]]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 24).trim();
// the network, as a mark that cannot be turned back into an address: someone the host removed does not return under another name
const netOf = (env, ip) => crypto.createHmac('sha256', B.key(env) || '').update('studio-net|' + ip).digest('base64url').slice(0, 16);
const linkOf = (u) => (u === 'owner' ? 'studio/link.json' : `studio/link-${u}.json`);   // each host has a link of their own (25 Dec 2026: an account with full access hosts too)
// reads ask the store's origin, never the CDN copy, which keeps an overwritten file for up to a minute (as api/profile.js)
const fresh = (url) => { const u = new URL(url); u.searchParams.set('cache', '0'); return u.toString(); };
function blobStore(env, io = {}, LINK = linkOf('owner')) {
  const B = () => io.blob || require('@vercel/blob'), F = io.fetch || fetch, token = env.BLOB_READ_WRITE_TOKEN;
  return {
    async get() { const { blobs } = await B().list({ prefix: LINK, token }), b = blobs.find((x) => x.pathname === LINK); if (!b) return null;
      const r = await F(fresh(b.url), { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(`studio link read ${r.status}`); return r.json(); },
    async put(data) { await B().put(LINK, JSON.stringify(data), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json', token }); },
  };
}
// the owner's own code: the one kept, or a new one that is kept from now on
async function mine(store, renew) {
  const cur = renew ? null : await store.get(), code = cur && B.cleanCode(cur.code); if (code) return code;
  const c = B.newCode(); await store.put({ code: c, at: new Date().toISOString() }); return c;
}
let ROOMS = false;   // set per request by the Worker, which has the Durable Object binding
async function handle(req, res, d = {}) {
  const env = d.env || process.env; res.setHeader('Cache-Control', 'private, no-store');
  try {
    if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
    if (!(d.sameOrigin || S.sameOrigin)(req)) return res.status(403).json({ error: 'not allowed' });
    const a = await (d.who || ((r) => S.fromRequest(r, env, S.defaultDeps(env), { cacheMs: 60e3 })))(req);
    if (!(d.rooms != null ? d.rooms : ROOMS)) return res.status(503).json({ error: 'Live sessions are not open on this site yet.' });
    const ip = G.ipOf(req), wait = G.hit('studio', a ? a.u : 'ip:' + ip, 60, 10 * 60e3, d.now); if (wait) { res.setHeader('Retry-After', String(wait)); return res.status(429).json({ error: 'Too many tries. Wait a minute.' }); }
    let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
    const host = require('./_accounts.js').ownerLevel(a), given = b && typeof b === 'object' ? b.code : null, store = d.store || (env.BLOB_READ_WRITE_TOKEN ? blobStore(env, {}, linkOf(host ? a.u : 'owner')) : null);
    if (b && typeof b === 'object' && b.link) {
      if (!host) return res.status(403).json({ error: 'not allowed' }); if (!store) return res.status(503).json({ error: 'The link cannot be kept now.' });
      try { return res.status(200).json({ code: await mine(store, b.link === 'new') }); } catch (e) { return res.status(503).json({ error: 'The link cannot be kept now.' }); }
    }
    let code = given ? B.cleanCode(given) : null, kept; if (!given && host) { try { code = store && await mine(store); kept = !!code; } catch (e) {} code = code || B.newCode(); }
    if (!code) return res.status(400).json({ error: 'This invite link is not complete. Ask for a new one.' });
    if (!a) {   // no account (owner, 24 Dec 2026: anyone with the link can join): a name they type, and a number their browser made up and keeps, so a reload is the same person
      const n = nameOf(b.name), me = typeof b.me === 'string' && /^[a-z0-9]{12,40}$/.test(b.me) ? b.me : null; if (!n || !me) return res.status(400).json({ error: 'Write your name to join.' });
      return res.status(200).json({ ticket: B.ticket(env, { u: 'guest:' + me, n, kind: 'studio', room: code, host: false, net: netOf(env, ip) }, d.now), host: false, code });
    }
    return res.status(200).json({ ticket: B.ticket(env, { u: a.u, n: a.name || a.u, kind: 'studio', room: code, host }, d.now), host, code, ...(kept ? { kept } : {}) });
  } catch (e) { return res.status(e.status === 503 ? 503 : 500).json({ error: 'Live sessions are unavailable.' }); }
}
module.exports = (req, res) => handle(req, res);
module.exports.handle = handle; module.exports.blobStore = blobStore; module.exports.useRooms = (v) => { ROOMS = !!v; };
