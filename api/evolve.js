// The owner's two controls over Obsidian's evolution (22 Dec 2026; the Evolution tab on the Desk, owner-decisions item 70).
//   GET  /api/evolve                 the owner's session: { settings: { on, back, at }, canWrite }
//   POST /api/evolve { on }          pause or resume: paused, nothing is suggested, tested or left out; the log goes on
//   POST /api/evolve { back: '1.2' } go back one version: the change version 1.2 brought is taken out. Only the version in force.
// Kept in the site's database and collected to council-data owner/evolve.json (api/_owner-store.js; never served to a member); council/owner-config.mjs lays it over config.json `evolve`.
// Both controls only ever make the demo account trade the desk as it was. Neither can promote, propose or change the test.
'use strict';
const S = require('./_session.js');
const O = require('./_obscut.js');
const { readFile } = require('./data.js');
const { writeSettings, writeTok } = require('./live-settings.js');
const OS = require('./_owner-store.js');
const PATH = 'owner/evolve.json', VER = /^1\.\d{1,4}$/;
function view(s) { return { on: !(s && s.on === false), back: s && VER.test(String(s.back || '')) ? s.back : null, at: (s && s.at) || null }; }
async function read(env, f) {
  const r = await readFile(PATH, env, f); if (r.status === 404) return {}; if (!r.ok) { const e = new Error('could not read the saved settings; nothing was changed'); e.status = 502; throw e; }
  const j = JSON.parse(r.buf.toString('utf8')); if (!j || typeof j !== 'object' || Array.isArray(j)) { const e = new Error('the saved settings do not read; nothing was changed'); e.status = 502; throw e; } return j;
}
async function handle(req, res, d = {}) {
  const env = d.env || process.env, f = d.fetch || fetch; res.setHeader('Cache-Control', 'private, no-store');
  try {
    if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'GET or POST' });
    if (req.method === 'POST' && !(d.sameOrigin || S.sameOrigin)(req)) return res.status(403).json({ error: 'not allowed' });
    const acct = await (d.who || ((r) => S.fromRequest(r, env, S.defaultDeps(env))))(req);
    if (!acct) return res.status(401).json({ error: 'sign in first' });
    // Obsidian X read by a member the owner switched on (25 Dec 2026): its archive and picks as trades only (api/_obscut.js), nothing else here
    const member = !require('./_accounts.js').ownerLevel(acct), xRead = req.method === 'GET' && ['x', 'true-picks'].includes(req.query?.portfolio);
    if (member && !(xRead && O.xAllowed(acct))) return res.status(404).json({ error: 'not found' });
    if (req.query?.portfolio === 'true-picks') {
      if (req.method !== 'GET') return res.status(405).json({error:'GET only'});
      const {track} = require('./_true-picks.js');
      const picks = await (d.track || track)({db:d.db, env, fetcher:f});
      return res.status(200).json(member ? { ...picks, trades: true, records: O.xTrades(picks.records, S.secret(env)) } : picks);
    }
    // Historical simulation only. This endpoint never changes the trading desk.
    const x = req.query?.portfolio === 'x';
    const v5 = req.query?.portfolio === 'v5';
    if (x || v5 || req.query?.portfolio === 'v4') {
      if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });
      const summary = x || v5 ? null : require('../council/obsidian-v4-replay.json');
      const archive = d.archive || (x ? require('../council/obsidian-x-private.json') : v5 ? require('../council/obsidian-v5-private.json') : require('../council/obsidian-v4-private.json'));
      if (req.query.chart != null) {
        const id = req.query.chart;
        if (typeof id !== 'string' || !(x ? /^x-\d+$/ : v5 ? /^v5-\d+$/ : /^v4-\d+$/).test(id) || !archive.charts[id]) return res.status(404).json({ error: 'Chart unavailable' });
        return res.status(200).json({ candles: archive.charts[id] });
      }
      if (member) return res.status(200).json({ trades: true, records: O.xTrades(archive.records, S.secret(env), true) });
      if (x || v5) return res.status(200).json({ intradayDD: archive.intradayDD, records: archive.records });
      return res.status(200).json({ ...summary, records: archive.records });
    }
    if (req.method === 'GET') return res.status(200).json({ settings: view(await OS.newest(d.db, PATH, await read(env, f))), canWrite: !!d.db || !!writeTok(env) });
    let b; try { b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}; } catch (e) { return res.status(400).json({ error: 'bad JSON' }); }
    const next = {}; if (typeof b.on === 'boolean') next.on = b.on; else if (typeof b.back === 'string' && VER.test(b.back) && b.back !== '1.0') next.back = b.back; else return res.status(400).json({ error: 'say on (true or false) or back (the version in force)' });
    const cur = view(await OS.newest(d.db, PATH, await read(env, f))), out = { v: 1, on: cur.on, ...(cur.back ? { back: cur.back } : {}), ...next, at: new Date(d.now || Date.now()).toISOString() };
    await (d.write || (d.db ? () => OS.save(d.db, PATH, out) : writeSettings))(env, out, f, PATH, 'Owner: Obsidian evolution (Desk)');
    return res.status(200).json({ ok: true, settings: view(out) });
  } catch (e) { return res.status(e && e.status && e.status < 600 ? e.status : 500).json({ error: e && e.status ? e.message : 'could not reach the council\'s data' }); }
}
module.exports = (req, res) => handle(req, res);
module.exports.handle = handle;
module.exports.PATH = PATH;
