// The trade journal (6 Dec 2026, owner: "make an journal to journal his trades, they can connect they ctraders accounts"). Each
// signed-in account keeps notes on its own trades: the closed trades of the cTrader accounts it linked (view only, api/ctrader-link.js)
// and trades it adds by hand. The page sends a trade's facts with the notes, so an entry keeps them after the broker's history
// window (90 days) has moved on.
//   GET  /api/trade-journal                     the account's own entries -> { entries }
//   POST /api/trade-journal { save: {...} }     a new entry or a change to one (a cTrader trade is known by its key, account:position)
//   POST /api/trade-journal { saveMany: [...], imp }   trades read from a broker's file on the member's device (24 Dec 2026), at most
//                                                500 a call; `ref` marks each one, so the same file twice adds nothing; `imp` names the import
//   POST /api/trade-journal { removeImport: imp }   takes that import out again, except the entries the member has written notes on
//   POST /api/trade-journal { remove: id }      deletes one of the account's own entries (a diary: unlike the decision journal,
//                                                api/journal.js, nothing here is a stamped call, so the member may delete)
// Who: any signed-in account (the owner and every member); each reads and writes only its own file, journal-trades/<account>.json,
// overwritten in place, so it is read with `?cache=0` and a failed read throws (never saved over). Writes run one at a time per
// account and instance (as api/journal.js). At most PER_ACCOUNT entries an account and POST_HOUR posts an account an hour.
// A record of notes only: nothing here places, sizes, copies or closes a trade, no council member reads it, and no balance is kept.
const S = require('./_session.js');
const DIR = 'journal-trades/', PER_ACCOUNT = 5000, POST_HOUR = 240, MANY = 500;
const REF_RE = /^f[a-z0-9]{4,20}$/, IMP_RE = /^i[a-z0-9]{4,20}$/;
const pathOf = (u) => `${DIR}${u}.json`;
const KEY_RE = /^[a-z0-9][a-z0-9-]{0,39}$/;
const fresh = (url) => { const u = new URL(url); u.searchParams.set('cache', '0'); return u.toString(); };
function blobStore(env, io = {}) {
  const B = () => io.blob || require('@vercel/blob'), F = io.fetch || fetch, token = env.BLOB_READ_WRITE_TOKEN;
  return {
    async get(u) { const P = pathOf(u); const { blobs } = await B().list({ prefix: P, token }); const b = blobs.find((x) => x.pathname === P); if (!b) return [];
      const r = await F(fresh(b.url), { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error(`trade journal read ${r.status}`); const j = await r.json(); if (!Array.isArray(j)) throw new Error('trade journal file of another shape'); return j; },
    async put(u, list) { await B().put(pathOf(u), JSON.stringify(list), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json', token }); },
  };
}
const TAILS = new Map();
function serial(key, fn) {
  const prev = TAILS.get(key) || Promise.resolve();
  const run = prev.catch(() => {}).then(fn);
  const tail = run.catch(() => {}); TAILS.set(key, tail); tail.then(() => { if (TAILS.get(key) === tail) TAILS.delete(key); });
  return run;
}
const HITS = new Map();
function overLimit(key, nowMs, max) {
  const a = (HITS.get(key) || []).filter((t) => nowMs - t < 3600e3);
  if (a.length >= max) { HITS.set(key, a); return true; }
  a.push(nowMs); HITS.set(key, a); return false;
}

// ─── one entry: what the page may send, cleaned ───
const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, n);
const num = (v) => { const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN; return Number.isFinite(n) && Math.abs(n) < 1e9 ? +n.toFixed(6) : null; };
const pos = (v) => { const n = num(v); return n != null && n > 0 ? n : null; };
const iso = (v) => { const t = Date.parse(v); return Number.isFinite(t) && t > Date.UTC(2000, 0, 1) && t < Date.UTC(2100, 0, 1) ? new Date(t).toISOString() : null; };
const MOODS = ['calm', 'confident', 'patient', 'unsure', 'fearful', 'greedy', 'rushed', 'revenge', 'bored', 'tired'];
const PLAN = ['yes', 'partly', 'no'];
const LIMITS = { symbol: 20, setup: 60, notes: 4000, lesson: 600, tag: 24, tags: 8, key: 64, account: 8, ccy: 3 };
function check(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return { error: 'bad request' };
  const src = b.src === 'ct' ? 'ct' : 'manual';
  const key = src === 'ct' ? clean(b.key, LIMITS.key) : null;
  if (src === 'ct' && !/^[0-9]{1,20}:[0-9]{1,20}$/.test(key || '')) return { error: 'a cTrader trade needs its account and position' };
  const symbol = clean(b.symbol, LIMITS.symbol).toUpperCase(); if (!symbol) return { error: 'the symbol is missing' };
  const side = b.side === 'buy' || b.side === 'sell' ? b.side : null; if (!side) return { error: 'choose buy or sell' };
  const closedAt = iso(b.closedAt); if (!closedAt) return { error: 'the date of the trade is missing' };
  const rating = b.rating == null || b.rating === '' ? null : Number.isInteger(+b.rating) && +b.rating >= 1 && +b.rating <= 5 ? +b.rating : undefined;
  if (rating === undefined) return { error: 'a rating is 1 to 5 stars' };
  const tags = [...new Set((Array.isArray(b.tags) ? b.tags : String(b.tags || '').split(',')).map((t) => clean(t, LIMITS.tag).toLowerCase()).filter(Boolean))].slice(0, LIMITS.tags);
  return { entry: {
    src, ...(key ? { key } : {}), symbol, side,
    lots: pos(b.lots), entry: pos(b.entry), exit: pos(b.exit), stop: pos(b.stop), net: num(b.net),
    ccy: /^[A-Z]{3}$/.test(String(b.ccy || '')) ? String(b.ccy) : null,
    account: /^[0-9]{1,8}$/.test(String(b.account || '')) ? String(b.account).slice(-4) : null,   // the last digits of the login only
    live: b.live === true, openedAt: iso(b.openedAt), closedAt,
    setup: clean(b.setup, LIMITS.setup), plan: PLAN.includes(b.plan) ? b.plan : null, mood: MOODS.includes(b.mood) ? b.mood : null,
    rating, tags, notes: clean(b.notes, LIMITS.notes), lesson: clean(b.lesson, LIMITS.lesson),
  } };
}

const own = (acct) => (x) => x && x.u === acct.u;
const view = (x) => { const { u, ...rest } = x; return rest; };
async function handle(req, res, d = {}) {
  const env = d.env || process.env; res.setHeader('Cache-Control', 'private, no-store');
  if (!env.BLOB_READ_WRITE_TOKEN && !d.store) return res.status(503).json({ error: 'storage not set up' });
  const store = d.store || blobStore(env), who = d.who || ((r) => S.fromRequest(r, env, S.defaultDeps(env)));
  try {
    if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'GET or POST' });
    if (req.method === 'POST' && !(d.sameOrigin || S.sameOrigin)(req)) return res.status(403).json({ error: 'not allowed' });
    const acct = await who(req); if (!acct) return res.status(401).json({ error: 'sign in first' });
    if (!KEY_RE.test(String(acct.u || ''))) return res.status(403).json({ error: 'the journal is not open to this account' });
    if (req.method === 'GET') { const list = (await store.get(acct.u)).filter(own(acct));
      return res.status(200).json({ entries: list.sort((a, b) => (a.closedAt < b.closedAt ? 1 : -1)).map(view), max: d.perAccount || PER_ACCOUNT }); }
    let b; try { b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}; } catch (e) { return res.status(400).json({ error: 'bad JSON' }); }
    if (!b || typeof b !== 'object' || Array.isArray(b)) return res.status(400).json({ error: 'bad request' });
    const nowMs = d.now || Date.now();
    if (overLimit(acct.u, nowMs, d.postHour || POST_HOUR)) return res.status(429).json({ error: 'too many changes this hour; try again later' });
    return await serial(acct.u, async () => {
      const list = (await store.get(acct.u)).filter(own(acct));
      if (b.remove != null) {
        const x = list.find((y) => y.id === String(b.remove)); if (!x) return res.status(404).json({ error: 'no such entry' });
        await store.put(acct.u, list.filter((y) => y !== x)); return res.status(200).json({ ok: true, removed: x.id });
      }
      if (b.removeImport != null) {
        const imp = String(b.removeImport); if (!IMP_RE.test(imp)) return res.status(400).json({ error: 'no such import' });
        const mine = list.filter((y) => y.imp === imp), kept = mine.filter((y) => y.updatedAt !== y.createdAt), gone = new Set(mine.filter((y) => !kept.includes(y)));
        if (gone.size) await store.put(acct.u, list.filter((y) => !gone.has(y)));
        return res.status(200).json({ ok: true, removed: gone.size, kept: kept.length });
      }
      if (b.saveMany != null) {
        if (!Array.isArray(b.saveMany) || !b.saveMany.length || b.saveMany.length > MANY || !IMP_RE.test(String(b.imp || ''))) return res.status(400).json({ error: `send 1 to ${MANY} trades` });
        const refs = new Set(list.map((y) => y.ref).filter(Boolean)), add = []; let dup = 0, bad = 0;
        for (const raw of b.saveMany) {
          const c = check(raw && typeof raw === 'object' ? { ...raw, src: 'manual' } : raw), ref = String((raw && raw.ref) || '');
          if (c.error || !REF_RE.test(ref)) { bad++; continue; }
          if (refs.has(ref)) { dup++; continue; }
          refs.add(ref); const at = new Date(nowMs).toISOString();
          add.push({ id: `${Math.floor(nowMs / 1000)}-${Math.random().toString(36).slice(2, 8)}${add.length.toString(36)}`, u: acct.u, ...c.entry, ref, imp: String(b.imp), createdAt: at, updatedAt: at });
        }
        if (list.length + add.length > (d.perAccount || PER_ACCOUNT)) return res.status(409).json({ error: `the journal holds ${d.perAccount || PER_ACCOUNT} trades; these would be too many` });
        if (add.length) await store.put(acct.u, list.concat(add));
        return res.status(200).json({ ok: true, added: add.map(view), dup, bad });
      }
      if (!b.save) return res.status(400).json({ error: 'nothing to save' });
      const out = check(b.save); if (out.error) return res.status(400).json({ error: out.error });
      const e = out.entry, at = new Date(nowMs).toISOString();
      // the same trade is one entry: a cTrader trade by its key, a hand-written one by its id
      const prev = b.save.id != null ? list.find((y) => y.id === String(b.save.id)) : e.key ? list.find((y) => y.key === e.key) : null;
      if (b.save.id != null && !prev) return res.status(404).json({ error: 'no such entry' });
      if (prev && prev.src !== e.src) return res.status(409).json({ error: 'an entry keeps its source' });
      if (!prev && list.length >= (d.perAccount || PER_ACCOUNT)) return res.status(409).json({ error: 'the journal is full' });
      const next = prev ? { ...prev, ...e, id: prev.id, u: acct.u, createdAt: prev.createdAt, updatedAt: at }
        : { id: `${Math.floor(nowMs / 1000)}-${Math.random().toString(36).slice(2, 8)}`, u: acct.u, ...e, createdAt: at, updatedAt: at };
      await store.put(acct.u, prev ? list.map((y) => (y === prev ? next : y)) : list.concat(next));
      return res.status(200).json({ ok: true, entry: view(next) });
    });
  } catch (e) { return res.status(e.status === 503 ? 503 : 500).json({ error: 'the journal is unavailable' }); }
}
module.exports = (req, res) => handle(req, res);
Object.assign(module.exports, { handle, blobStore, check, MOODS, PLAN, PER_ACCOUNT, POST_HOUR, pathOf, _reset: () => { TAILS.clear(); HITS.clear(); } });
