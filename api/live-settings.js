// The owner's live-account settings (29 Nov 2026, owner: "I would like to set up the risk or edges, in my profile or make a
// separate dashboard for that and the accounts state and statistics"). The Live account page (live.html) reads and saves here.
//   GET  /api/live-settings                the owner's session: { settings, live (config.json live, the account masked), rules,
//                                           markets, limits, canWrite }
//   POST /api/live-settings { settings }   the owner's session, same origin: every field checked (api/_live-settings.js clean),
//                                           written to council-data owner/live-settings.json; council/live-obsidian.mjs reads it on
//                                           its next pass (about 20 s) through council/owner-config.mjs readConfig
// Never changes live.on, the account, live.only or live.from: the locks of absolute rule 2 stay in code and config.json. Nothing
// here moves or removes a stop of an open position.
'use strict';
const S = require('./_session.js');
const LS = require('./_live-settings.js');
const { readFile } = require('./data.js');
const OS = require('./_owner-store.js');   // the site's own copy (22 Dec 2026): d.db, handed in by the Worker
const REPO = 'vazxanana/macro-dashboard', BRANCH = 'council-data';
const writeTok = (env) => env.GH_MCP_TOKEN || env.GH_TOKEN || '';

async function json(p, env, f) { try { const r = await readFile(p, env, f); return r.ok ? JSON.parse(r.buf.toString('utf8')) : null; } catch (e) { return null; } }
async function writeSettings(env, body, f, file = LS.PATH, message = 'Owner: live account settings (Live account page)') {
  const tok = writeTok(env); if (!tok) { const e = new Error('the site has no GitHub token that can write the council\'s data (GH_MCP_TOKEN or GH_TOKEN, Contents: write)'); e.status = 503; throw e; }
  const u = `https://api.github.com/repos/${REPO}/contents/${file.split('/').map(encodeURIComponent).join('/')}`;
  const H = { Authorization: `Bearer ${tok}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'aureum-live-settings' };
  for (let i = 0; i < 2; i++) {
    const cur = await f(`${u}?ref=${BRANCH}`, { headers: H, signal: AbortSignal.timeout(10000) });
    if (!cur.ok && cur.status !== 404) { const e = new Error(`GitHub ${cur.status} reading the settings file`); e.status = cur.status === 401 || cur.status === 403 ? 503 : 502; throw e; }
    const sha = cur.ok ? (await cur.json()).sha : undefined;
    const r = await f(u, { method: 'PUT', headers: { ...H, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(12000),
      body: JSON.stringify({ message, branch: BRANCH, content: Buffer.from(JSON.stringify(body, null, 1)).toString('base64'), ...(sha ? { sha } : {}) }) });
    if (r.ok) return;
    if (r.status === 409 || r.status === 422) continue;
    const e = new Error(r.status === 401 || r.status === 403 || r.status === 404 ? 'the site\'s GitHub token may not write the council\'s data (it needs Contents: write on this repository)' : `GitHub ${r.status} saving the settings`); e.status = r.status === 401 || r.status === 403 || r.status === 404 ? 503 : 502; throw e;
  }
  const e = new Error('the settings file moved twice while saving; try again'); e.status = 409; throw e;
}
// what the page may see of config.json live: never the account number
function liveView(c) {
  const L = (c && c.live) || {}, out = {};
  for (const k of ['on', 'only', 'from', 'risk', 'goldRisk', 'goldMin', 'riskBy', 'skip', 'dayStop', 'stopLine', 'start', 'stopAt', 'paused', 'rulesOff', 'resume']) if (L[k] !== undefined) out[k] = L[k];
  if (L.account) out.account = '…' + String(L.account).replace(/\D/g, '').slice(-3);
  return out;
}
async function handle(req, res, d = {}) {
  const env = d.env || process.env, f = d.fetch || fetch; res.setHeader('Cache-Control', 'private, no-store');
  try {
    if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'GET or POST' });
    if (req.method === 'POST' && !(d.sameOrigin || S.sameOrigin)(req)) return res.status(403).json({ error: 'not allowed' });
    const acct = await (d.who || ((r) => S.fromRequest(r, env, S.defaultDeps(env))))(req);
    if (!acct) return res.status(401).json({ error: 'sign in first' });
    if (acct.u !== 'owner') return res.status(403).json({ error: 'only the owner manages the live account' });
    if (req.method === 'GET') {
      const [settings, config] = await Promise.all([LS.PATH, 'config.json'].map(async (p) => OS.newest(d.db, p, await json(p, env, f))));
      return res.status(200).json({ settings: settings || { v: 1 }, live: liveView(config), rules: LS.RULES, markets: LS.MARKETS, limits: LS.LIM, canWrite: !!d.db || !!writeTok(env) });
    }
    let b; try { b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}; } catch (e) { return res.status(400).json({ error: 'bad JSON' }); }
    let clean; try { clean = LS.clean(b && b.settings); } catch (e) { return res.status(e.status || 400).json({ error: e.message }); }
    clean.at = new Date(d.now || Date.now()).toISOString();
    await (d.write || (d.db ? () => OS.save(d.db, LS.PATH, clean) : writeSettings))(env, clean, f);
    return res.status(200).json({ ok: true, settings: clean });
  } catch (e) {
    return res.status(e && e.status && e.status < 600 ? e.status : 500).json({ error: e && e.status ? e.message : 'could not reach the council\'s data' });
  }
}
module.exports = (req, res) => handle(req, res);
module.exports.handle = handle;
module.exports.liveView = liveView;
module.exports.writeSettings = writeSettings;
module.exports.writeTok = writeTok;
