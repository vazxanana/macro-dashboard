// The strategy tester's saved strategies, kept on the server per account (owner, 16 Dec 2026: "account server store"; "macro and me").
// Only the owner's account and the "macro" account may use it: the tester is their own page (/tester), not a member's.
//   GET  /api/tester                          -> { strategies: [{ id, name, spec, at }] } for the signed-in account
//   POST /api/tester { action: 'save', id?, name, spec }   save a strategy (a new id when none is given; at most 50 a account)
//   POST /api/tester { action: 'delete', id }               remove one
// The spec is the tester's own settings (assets/cp-strategy.js, cleanSpec) with only numbers, short words and the rule's parameters
// kept; the engine cleans it again when it runs. Nothing here places an order. Stored privately in the Blob store as
// tester/<key>.json, read at the origin (never the CDN copy), like the profile store.
const S = require('./_session');

const ALLOWED = new Set(['owner', 'macro']);
const MAX = 50;
const NUM = ['atrN', 'stopK', 'targetR', 'maxBars', 'costPct', 'slipPct', 'spreadPts', 'leverage', 'entryK', 'entryWait', 'trailK', 'beR', 'partialR', 'partialPct', 'swapLong', 'swapShort', 'stopOutPct', 'oos', 'riskPct', 'startBal'];
const MAX_OPT = 20;
const MAX_HISTORY = 5;
function priorVersions(entry) {
  return [{ revision: newId(), name: entry.name, spec: entry.spec, at: entry.at }, ...(Array.isArray(entry.history) ? entry.history : [])].slice(0, MAX_HISTORY);
}
const fresh = (url) => { const u = new URL(url); u.searchParams.set('cache', '0'); return u.toString(); };

function blobStore(env, io = {}) {
  const B = () => io.blob || require('@vercel/blob'), F = io.fetch || fetch, token = env.BLOB_READ_WRITE_TOKEN;
  return {
    async get(u) { const { blobs } = await B().list({ prefix: `tester/${u}.json`, token }); const b = blobs.find((x) => x.pathname === `tester/${u}.json`); if (!b) return null;
      const r = await F(fresh(b.url), { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(`tester read ${r.status}`); return r.json(); },
    async put(u, data) { await B().put(`tester/${u}.json`, JSON.stringify(data), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json', token }); },
  };
}

// keep only what the tester reads: a short name, the rule and its parameters as numbers, the sides and the numbers above
function cleanSpec(s) {
  if (!s || typeof s !== 'object' || Array.isArray(s)) return null;
  const rule = typeof s.rule === 'string' && /^[a-z]{2,12}$/.test(s.rule) ? s.rule : 'cross', o = { rule, side: ['both', 'long', 'short'].includes(s.side) ? s.side : 'both', entryType: ['market', 'limit', 'stop'].includes(s.entryType) ? s.entryType : 'market', p: {} };
  if (typeof s.market==='string' && /^[a-z0-9]{2,14}$/.test(s.market)) o.market=s.market;
  if (['1m','5m','15m','1h','4h','1d'].includes(s.frame)) o.frame=s.frame;
  if (s.trendSec) {
    if (![60,300,900,3600].includes(s.baseSec) || ![900,3600,14400].includes(s.trendSec) || s.baseSec >= s.trendSec) return null;
    o.trendSec = s.trendSec; o.baseSec = s.baseSec;
  }
  for (const k of NUM) { const v = Number(s[k]); if (Number.isFinite(v) && Math.abs(v) < 1e9) o[k] = v; }
  // a Python strategy keeps its code (16 Dec 2026): text, at most 20 KB; it is only ever shown in a text box, never run here
  if (o.rule === 'py') { if (typeof s.py !== 'string' || !s.py.trim() || s.py.length > 20000) return null; o.py = s.py; }
  if (s.p && typeof s.p === 'object') for (const [k, v] of Object.entries(s.p)) { const n = Number(v); if (/^[a-zA-Z]{1,12}$/.test(k) && Number.isFinite(n) && Math.abs(n) < 1e9) o.p[k] = n; }
  return o;
}
// a saved optimisation (21 Dec 2026): its axes, the rank, the corrected t, and the best rows, numbers and setting names only
const num = (v) => (Number.isFinite(+v) && Math.abs(+v) < 1e12 ? +v : null), okKey = (k) => typeof k === 'string' && /^(p\.)?[a-zA-Z]{1,12}$/.test(k);
function cleanOpt(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const axes = (Array.isArray(o.axes) ? o.axes : []).slice(0, 3).filter((a) => a && okKey(a.key) && Array.isArray(a.values)).map((a) => ({ key: a.key, values: a.values.slice(0, 200).map(num).filter((v) => v != null) }));
  if (!axes.length) return null;
  const rows = (Array.isArray(o.rows) ? o.rows : []).slice(0, 20).map((r) => { const x = { over: {} }; for (const k of ['n', 'mean', 'total', 'pf', 'maxDD', 't', 'oosN', 'oosMean']) x[k] = num(r && r[k]); x.clears = !!(r && r.clears); if (r && r.over && typeof r.over === 'object') for (const [k, v] of Object.entries(r.over)) if (okKey(k) && num(v) != null) x.over[k] = num(v); return x; });
  return { axes, rank: ['mean', 'total', 'pf', 'dd'].includes(o.rank) ? o.rank : 'mean', tried: num(o.tried), tCrit: num(o.tCrit), spec: cleanSpec(o.spec), market: typeof o.market === 'string' ? o.market.replace(/[^a-z0-9 ·]/gi, '').slice(0, 30) : '', rows };
}
const cleanName = (n) => String(n == null ? '' : n).replace(/[<>]/g, '').trim().slice(0, 60);
const newId = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

async function handle(req, res, d = {}) {
  const env = d.env || process.env; res.setHeader('Cache-Control', 'private, no-store');
  if (!env.BLOB_READ_WRITE_TOKEN && !d.store) return res.status(503).json({ error: 'storage not set up' });
  const deps = d.deps || S.defaultDeps(env), store = d.store || blobStore(env);
  try {
    if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'GET or POST' });
    if (req.method === 'POST' && !S.sameOrigin(req)) return res.status(403).json({ error: 'not allowed' });
    const acct = d.account !== undefined ? d.account : await S.fromRequest(req, env, deps);
    if (!acct) return res.status(401).json({ error: 'sign in first' });
    if (!ALLOWED.has(acct.u)) return res.status(404).json({ error: 'not found' });
    const u = acct.u, cur = (await store.get(u)) || { strategies: [] };
    if (req.method === 'GET') return res.status(200).json({ strategies: cur.strategies || [], opts: cur.opts || [], draftEnabled: require('./_tester-draft.js').enabled(env) });
    let b; try { b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}; } catch (e) { return res.status(400).json({ error: 'bad JSON' }); }
    if (!b || typeof b !== 'object' || Array.isArray(b)) return res.status(400).json({ error: 'bad JSON' });
    if (b && b.action === 'draft') return await require('./_tester-draft.js').draft(b.prompt, env, res, d);
    const list = (cur.strategies || []).slice(), opts = (cur.opts || []).slice();
    if (b.action === 'delete') { const i = list.findIndex((x) => x.id === String(b.id)); if (i < 0) return res.status(404).json({ error: 'no such strategy' }); list.splice(i, 1); }
    else if (b.action === 'save') {
      if (b.spec && b.spec.rule==='py' && typeof b.spec.py==='string' && b.spec.py.length>20000)
        return res.status(400).json({error:'Python source exceeds 20,000 characters. Nothing was saved.'});
      const spec = cleanSpec(b.spec), name = cleanName(b.name); if (!spec) return res.status(400).json({ error: 'no settings to save' }); if (!name) return res.status(400).json({ error: 'give it a name' });
      const at = new Date().toISOString(), i = b.id ? list.findIndex((x) => x.id === String(b.id)) : -1;
      if (b.id && i < 0) return res.status(404).json({ error: 'no such strategy' });
      if (i >= 0) list[i] = { ...list[i], name, spec, at, history: priorVersions(list[i]) };
      else { if (list.length >= MAX) return res.status(400).json({ error: `${MAX} strategies at most: delete one first` }); list.push({ id: newId(), name, spec, at }); }
    } else if (b.action === 'restore') {
      const i = list.findIndex(x => x.id === String(b.id));
      if (i < 0) return res.status(404).json({ error: 'no such strategy' });
      const entry = list[i], history = Array.isArray(entry.history) ? entry.history : [];
      const version = history.find(x => x.revision === String(b.revision));
      if (!version) return res.status(404).json({ error: 'no such revision' });
      const spec = cleanSpec(version.spec), name = cleanName(version.name);
      if (!spec || !name) return res.status(400).json({ error: 'invalid revision' });
      list[i] = { ...entry, spec, name, at: new Date().toISOString(), history: priorVersions(entry) };
    } else if (b.action === 'saveOpt') {
      const o = cleanOpt(b.opt), name = cleanName(b.name); if (!o) return res.status(400).json({ error: 'no results to save' }); if (!name) return res.status(400).json({ error: 'give it a name' });
      if (opts.length >= MAX_OPT) return res.status(400).json({ error: `${MAX_OPT} saved optimisations at most: delete one first` });
      opts.push({ id: newId(), name, at: new Date().toISOString(), ...o });
    } else if (b.action === 'deleteOpt') { const i = opts.findIndex((x) => x.id === String(b.id)); if (i < 0) return res.status(404).json({ error: 'no such result' }); opts.splice(i, 1); }
    else return res.status(400).json({ error: 'action is save, delete, restore, saveOpt or deleteOpt' });
    // keep both lists: a save of one never drops the other
    const next = { ...cur, strategies: list, opts, at: new Date().toISOString() }; await store.put(u, next);
    return res.status(200).json({ strategies: list, opts });
  } catch (e) { return res.status(e.status === 503 ? 503 : 500).json({ error: 'tester storage unavailable' }); }
}

module.exports = (req, res) => handle(req, res);
module.exports.handle = handle;
module.exports.cleanSpec = cleanSpec;
module.exports.ALLOWED = ALLOWED;
