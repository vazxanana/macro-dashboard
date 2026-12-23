// The charts of a signed-in account, kept on the server (22 Dec 2026, owner: "Do all apart from the alert"), and the links that share
// one view of them.
//   GET  /api/chart-state                          -> { items: { key: { n, v } }, shares: [{ t, name, at }] } the account's own
//   POST /api/chart-state { set: { key: { v, n } } }  each key is saved only when its number n is still the stored one (0 = new);
//                                                  -> { saved: { key: n }, clash: { key: { n, v } } }: the page merges a clash and sends again
//   POST /api/chart-state { share: { name, v } }   -> { t }  a new link; anyone holding it may read that one view
//   POST /api/chart-state { unshare: t }           removes one of the account's own links
//   GET  /api/chart-state?v=<t>                    public: the shared view { name, at, v }; no account name or id is in it
//   GET  /api/chart-state?v=<t>&pic=1              public: its small picture (JPEG) for a link preview, drawn by the page from the candles alone
// A value is the browser's own saved text (JSON). The page cleans it when it reads it (cp-core normState, backtest-engine drawNorm); here
// it is only checked for shape and size. Stored privately as chart-state/<account>.json and chart-share/<token>.json, read at the
// origin. No order, account number, balance or trade is kept here, and no council member reads it.
'use strict';
const crypto = require('node:crypto');
const S = require('./_session.js');
const LIM = { value: 300e3, total: 900e3, share: 200e3, pic: 200e3, shares: 30, hour: 600, shareHour: 30 };
const WHO = /^[a-z0-9][a-z0-9-]{0,39}$/, TOKEN = /^[A-Za-z0-9_-]{24}$/;
const KEY = /^(state|lays|tpl|sets|sty|fav|d:[a-z0-9_]{1,16})$/;
const isKey = (k) => KEY.test(k) && k !== 'd:__proto__';
const size = (s) => Buffer.byteLength(s, 'utf8');
const fresh = (url) => { const u = new URL(url); u.searchParams.set('cache', '0'); return u.toString(); };
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

function blobStore(env, io = {}) {
  const B = () => io.blob || require('@vercel/blob'), F = io.fetch || fetch, token = env.BLOB_READ_WRITE_TOKEN, tags = new WeakMap();
  return {
    async get(path) {
      const { blobs } = await B().list({ prefix: path, token }), b = blobs.find((x) => x.pathname === path); if (!b) return null;
      const r = await F(fresh(b.url), { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error(`chart state read ${r.status}`); const j = await r.json(); if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Error('chart state of another shape');
      tags.set(j, r.headers.get('etag')); return j;
    },
    // over the copy that was read (prior): another device's save in between is refused by the store and answered as 409
    async put(path, data, prior) {
      const o = { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json', token }, tag = prior && tags.get(prior);
      if (tag) o.ifMatch = tag;
      try { await B().put(path, JSON.stringify(data), o); } catch (e) { if (e.name === 'BlobPreconditionFailedError' || e.status === 412) throw Object.assign(new Error('changed'), { status: 409 }); throw e; }
    },
    async del(path) { const { blobs } = await B().list({ prefix: path, token }), b = blobs.find((x) => x.pathname === path); if (b) await B().del(b.url, { token }); },
  };
}
const TAILS = new Map();
function serial(key, fn) { const run = (TAILS.get(key) || Promise.resolve()).catch(() => {}).then(fn), tail = run.catch(() => {}); TAILS.set(key, tail); tail.then(() => { if (TAILS.get(key) === tail) TAILS.delete(key); }); return run; }
const HITS = new Map();
function over(key, now, max) { const a = (HITS.get(key) || []).filter((t) => now - t < 3600e3); HITS.set(key, a); if (a.length >= max) return true; a.push(now); return false; }

// the browser's own text: JSON of the shape its key has, within the size
function valueOk(k, v) {
  if (typeof v !== 'string' || size(v) > LIM.value) return false; let j; try { j = JSON.parse(v); } catch (e) { return false; }
  return k === 'state' || k === 'sty' ? !!j && typeof j === 'object' && !Array.isArray(j) : Array.isArray(j);
}
const clean = (rec) => { const items = {}; for (const [k, x] of Object.entries((rec && rec.items) || {})) if (isKey(k) && x && Number.isInteger(x.n) && typeof x.v === 'string') items[k] = { n: x.n, v: x.v }; return { items, shares: Array.isArray(rec && rec.shares) ? rec.shares : [] }; };
// the picture of a link: JPEG bytes and nothing else, or null (the link then goes without one)
function picOf(s) {
  const m = typeof s === 'string' && s.length <= LIM.pic * 1.4 ? /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(s) : null; if (!m) return null;
  const b = Buffer.from(m[1], 'base64'), n = b.length; return n > 100 && n <= LIM.pic && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff && b[n - 2] === 0xff && b[n - 1] === 0xd9 ? m[1] : null;
}
const nameOf = (v) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);

async function handle(req, res, d = {}) {
  const env = d.env || process.env, now = d.now || Date.now(); res.setHeader('Cache-Control', 'private, no-store');
  if (!env.BLOB_READ_WRITE_TOKEN && !d.store) return res.status(503).json({ error: 'storage not set up' });
  const store = d.store || blobStore(env, d);
  try {
    if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'GET or POST' });
    const t = req.method === 'GET' && req.query && req.query.v;
    if (t) {   // a shared view: the token is the permission
      res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
      if (req.query.pic) {
        const p = typeof t === 'string' && TOKEN.test(t) ? await store.get(`chart-share/${t}.pic.json`) : null, ok = p && picOf('data:image/jpeg;base64,' + p.b64);
        if (!ok) return res.status(404).json({ error: 'no picture' });
        res.setHeader('Content-Type', 'image/jpeg'); res.setHeader('X-Content-Type-Options', 'nosniff'); return res.status(200).send(Buffer.from(ok, 'base64'));
      }
      const x = typeof t === 'string' && TOKEN.test(t) ? await store.get(`chart-share/${t}.json`) : null;
      return x && x.v ? res.status(200).json({ name: nameOf(x.name), at: x.at, v: x.v, ...(x.pic ? { pic: true } : {}) }) : res.status(404).json({ error: 'This link does not exist or was removed.' });
    }
    if (req.method === 'POST' && !(d.sameOrigin || S.sameOrigin)(req)) return res.status(403).json({ error: 'not allowed' });
    const acct = await (d.who || ((r) => S.fromRequest(r, env, S.defaultDeps(env))))(req);
    if (!acct) return res.status(401).json({ error: 'sign in first' });
    const u = String(acct.u || ''); if (!WHO.test(u)) return res.status(403).json({ error: 'not open to this account' });
    const P = `chart-state/${u}.json`;
    if (req.method === 'GET') { const c = clean(await store.get(P)); return res.status(200).json({ items: c.items, shares: c.shares.map(({ t: q, name, at }) => ({ t: q, name, at })) }); }
    let b; try { b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}; } catch (e) { return res.status(400).json({ error: 'bad JSON' }); }
    if (!b || typeof b !== 'object' || Array.isArray(b)) return res.status(400).json({ error: 'bad request' });
    if (over(u, now, d.hour || LIM.hour)) return res.status(429).json({ error: 'too many changes this hour' });
    if (b.share && over(u + '|share', now, LIM.shareHour)) return res.status(429).json({ error: 'too many links this hour' });
    return await serial(u, async () => {
      const prior = await store.get(P), cur = clean(prior);
      if (b.unshare != null) {
        const x = cur.shares.find((q) => q.t === String(b.unshare)); if (!x) return res.status(404).json({ error: 'no such link' });
        await store.del(`chart-share/${x.t}.json`); await store.del(`chart-share/${x.t}.pic.json`); cur.shares = cur.shares.filter((q) => q !== x); await store.put(P, cur, prior); return res.status(200).json({ ok: true });
      }
      if (b.share) {
        const v = b.share.v, name = nameOf(b.share.name) || 'Chart';
        if (!v || typeof v !== 'object' || Array.isArray(v) || !v.state || typeof v.state !== 'object' || size(JSON.stringify(v)) > LIM.share) return res.status(400).json({ error: 'This view is too large to share. Remove some drawings and try again.' });
        if (cur.shares.length >= LIM.shares) return res.status(409).json({ error: `You have ${LIM.shares} links. Delete one first.` });
        const tk = crypto.randomBytes(18).toString('base64url'), at = new Date(now).toISOString();
        // the account's list first: a link that exists is always one its owner can see and delete
        cur.shares = [{ t: tk, name, at }, ...cur.shares]; await store.put(P, cur, prior);
        let pic = picOf(b.share.pic); if (pic) try { await store.put(`chart-share/${tk}.pic.json`, { b64: pic }); } catch (e) { pic = null; }   // a link never fails for its picture
        await store.put(`chart-share/${tk}.json`, { name, at, ...(pic ? { pic: true } : {}), v: { state: v.state, draws: v.draws && typeof v.draws === 'object' ? v.draws : {}, view: v.view || null } });
        return res.status(200).json({ t: tk });
      }
      if (!b.set || typeof b.set !== 'object' || Array.isArray(b.set)) return res.status(400).json({ error: 'nothing to save' });
      const saved = {}, clash = {}, items = { ...cur.items };
      for (const k of Object.keys(b.set)) {
        const x = b.set[k]; if (!isKey(k) || !x || typeof x !== 'object' || !valueOk(k, x.v)) return res.status(400).json({ error: 'not a value of the charts' });
        const n = own(items, k) ? items[k].n : 0; if (x.n !== n) { clash[k] = own(items, k) ? items[k] : { n: 0, v: null }; continue; }
        items[k] = { n: n + 1, v: x.v }; saved[k] = n + 1;
      }
      if (Object.keys(saved).length) {
        if (size(JSON.stringify(items)) > LIM.total) return res.status(413).json({ error: 'The charts saved on this account are full. Delete some drawings or layouts.' });
        await store.put(P, { items, shares: cur.shares }, prior);
      }
      return res.status(200).json({ saved, clash });
    });
  } catch (e) { return res.status(e && e.status === 409 ? 409 : e && e.status === 503 ? 503 : 500).json({ error: e && e.status === 409 ? 'changed on another device just now' : 'the saved charts are unavailable' }); }
}
module.exports = (req, res) => handle(req, res);
Object.assign(module.exports, { handle, blobStore, picOf, LIM, isKey, valueOk, _reset: () => { TAILS.clear(); HITS.clear(); } });
