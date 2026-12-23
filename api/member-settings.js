// A connected member's own Obsidian settings (3 Dec 2026; rules in api/_member-settings.js). The Profile's trading card reads and
// saves here.
//   GET  /api/member-settings                 a signed-in member: { settings, rules: [{ id, market, deskOff }], markets, maxRisk,
//                                              limits, news, canWrite }
//   POST /api/member-settings { settings }    same origin: every field checked (clean), the risk held to the member's ceiling,
//                                              written to council-data owner/member-settings/<member>.json; the bot reads it on
//                                              its next pass
// The account is the session's own: a member reads and writes only their own file. The owner's own account is set on the Live
// account page. Nothing here changes the owner's Pause, rules, stops or any account, and nothing moves a stop.
'use strict';
const S = require('./_session.js');
const LS = require('./_live-settings.js');
const MS = require('./_member-settings.js');
const { readFile } = require('./data.js');
const OS = require('./_owner-store.js');
const { writeSettings, writeTok } = require('./live-settings.js');

const capOf = (config, who) => { const r = +(((config || {}).liveMembers || {})[who] || {}).risk; return r >= MS.LIM.risk[0] && r <= MS.LIM.risk[1] ? r : MS.LIM.risk[1]; };
async function handle(req, res, d = {}) {
  const env = d.env || process.env, f = d.fetch || fetch; res.setHeader('Cache-Control', 'private, no-store');
  try {
    if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'GET or POST' });
    if (req.method === 'POST' && !(d.sameOrigin || S.sameOrigin)(req)) return res.status(403).json({ error: 'not allowed' });
    const acct = await (d.who || ((r) => S.fromRequest(r, env, S.defaultDeps(env))))(req);
    if (!acct) return res.status(401).json({ error: 'sign in first' });
    if (acct.u === 'owner') return res.status(403).json({ error: 'the owner\'s own account is set on the Live account page' });
    if (acct.perms && acct.perms.liveTrade === 'no') return res.status(403).json({ error: 'this account may not connect a trading account' });
    let file; try { file = MS.pathOf(acct.u); } catch (e) { return res.status(403).json({ error: 'not allowed' }); }
    const read = d.read || ((p) => OS.strict(d.db, p, () => readFile(p, env, f)));
    const config = await read('config.json').catch((e) => { if (req.method === 'GET') throw e; return null; }), cap = capOf(config, acct.u);
    if (req.method === 'GET') {
      const [settings, owner] = await Promise.all([read(file), read(LS.PATH)]);
      const off = owner && owner.rules ? Object.keys(owner.rules).filter((k) => owner.rules[k] === false) : [];
      return res.status(200).json({ settings: settings || { v: 1 }, rules: Object.keys(LS.RULES).map((id) => ({ id, market: LS.RULES[id], deskOff: off.includes(id) })), markets: LS.MARKETS,
        maxRisk: cap, limits: MS.LIM, news: { modes: MS.NEWS_MODES, ...MS.NEWS }, paused: !!(owner && owner.paused), canWrite: !!d.db || !!writeTok(env) });
    }
    let b; try { b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}; } catch (e) { return res.status(400).json({ error: 'bad JSON' }); }
    let clean; try { clean = MS.clean(b && b.settings, cap); } catch (e) { return res.status(e.status || 400).json({ error: e.message }); }
    // a strategy the page did not send (it is off for everyone, so its box cannot be ticked) keeps the member's own choice: dropped,
    // it would trade on their account the day the owner switches it on again (23 Dec 2026)
    { const was = await read(file), mine = MS.clean({ rules: Object.fromEntries(Object.entries((was && was.rules) || {}).filter((x) => typeof x[1] === 'boolean')) }).rules;
      if (Object.keys(mine).length) clean.rules = { ...mine, ...(clean.rules || {}) }; }
    clean.at = new Date(d.now || Date.now()).toISOString();
    await (d.write || (d.db ? () => OS.save(d.db, file, clean) : null) || ((env2, body) => writeSettings(env2, body, f, file, 'Member: own Obsidian settings (Profile)')))(env, clean, file);
    return res.status(200).json({ ok: true, settings: clean });
  } catch (e) {
    return res.status(e && e.status && e.status < 600 ? e.status : 500).json({ error: e && e.status ? e.message : 'could not reach the council\'s data' });
  }
}
module.exports = (req, res) => handle(req, res);
module.exports.handle = handle;
