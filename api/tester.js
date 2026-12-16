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
const NUM = ['atrN', 'stopK', 'targetR', 'maxBars', 'costPct', 'slipPct', 'oos', 'riskPct', 'startBal'];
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
  const rule = typeof s.rule === 'string' && /^[a-z]{2,12}$/.test(s.rule) ? s.rule : 'cross', o = { rule, side: ['both', 'long', 'short'].includes(s.side) ? s.side : 'both', p: {} };
  for (const k of NUM) { const v = Number(s[k]); if (Number.isFinite(v) && Math.abs(v) < 1e9) o[k] = v; }
  // a Python strategy keeps its code (16 Dec 2026): text, at most 20 KB; it is only ever shown in a text box, never run here
  if (o.rule === 'py') { if (typeof s.py !== 'string' || !s.py.trim()) return null; o.py = s.py.slice(0, 20000); }
  if (s.p && typeof s.p === 'object') for (const [k, v] of Object.entries(s.p)) { const n = Number(v); if (/^[a-zA-Z]{1,12}$/.test(k) && Number.isFinite(n) && Math.abs(n) < 1e9) o.p[k] = n; }
  return o;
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
    if (req.method === 'GET') return res.status(200).json({ strategies: cur.strategies || [] });
    let b; try { b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}; } catch (e) { return res.status(400).json({ error: 'bad JSON' }); }
    if (!b || typeof b !== 'object' || Array.isArray(b)) return res.status(400).json({ error: 'bad JSON' });
    const list = (cur.strategies || []).slice();
    if (b.action === 'delete') { const i = list.findIndex((x) => x.id === String(b.id)); if (i < 0) return res.status(404).json({ error: 'no such strategy' }); list.splice(i, 1); }
    else if (b.action === 'save') {
      const spec = cleanSpec(b.spec), name = cleanName(b.name); if (!spec) return res.status(400).json({ error: 'no settings to save' }); if (!name) return res.status(400).json({ error: 'give it a name' });
      const at = new Date().toISOString(), i = b.id ? list.findIndex((x) => x.id === String(b.id)) : -1;
      if (i >= 0) list[i] = { ...list[i], name, spec, at };
      else { if (list.length >= MAX) return res.status(400).json({ error: `${MAX} strategies at most: delete one first` }); list.push({ id: newId(), name, spec, at }); }
    } else return res.status(400).json({ error: 'action is save or delete' });
    const next = { strategies: list, at: new Date().toISOString() }; await store.put(u, next);
    return res.status(200).json({ strategies: list });
  } catch (e) { return res.status(e.status === 503 ? 503 : 500).json({ error: 'tester storage unavailable' }); }
}

module.exports = (req, res) => handle(req, res);
module.exports.handle = handle;
module.exports.cleanSpec = cleanSpec;
module.exports.ALLOWED = ALLOWED;
