// The owner's live-account settings (29 Nov 2026, owner: "I would like to set up the risk or edges, in my profile or make a
// separate dashboard for that and the accounts state and statistics"). The Live account page (live.html) saves them through
// api/live-settings.js to council-data owner/live-settings.json; council/owner-config.mjs readConfig lays them over
// config.json `live` for council/live-obsidian.mjs. One copy of the rules, shared by the server and the council.
// What the owner can set (each field only when it is in the file, so a value never touched keeps the Trader's rule):
//   paused: true          no new live order (open positions keep their stops and still close with their records)
//   rules: { f1: false }  an Obsidian rule switched off (no new order of it)
//   riskBy: { nas100 }    risk share a trade per market, 0.05 % to 3 %
//   gold: 'min' | 'off' | share   gold at the smallest size, no gold, or a share (0.05 % to 5 %; the smallest size when under it)
//   dayStop               the daily stop, 5 % to 50 % of the UTC day's first balance
//   stopLine              the permanent stop, a balance in the account currency (no new order at or under it, for good)
// Never touched here: live.on, the account, live.only, live.from (the locks of absolute rule 2 stay in code and config.json).
'use strict';
const PATH = 'owner/live-settings.json';
const RULES = { f1: 'nas100', f2: 'nas100', q1: 'nas100', q2: 'nas100', q3: 'nas100', n2: 'nas100', l8: 'nas100', l9: 'nas100', m1: 'nas100', g1: 'xau', g2: 'xau', g3: 'xau', c1: 'usdcad', c2: 'usdcad' };
const MARKETS = { nas100: 'Nasdaq 100', usdcad: 'USD/CAD', xau: 'Gold' };
// USD/JPY left Obsidian on 3 Dec 2026: a stored switch or risk for it is ignored, never an error
const GONE = { rules: ['j1', 'j2'], markets: ['usdjpy'] };
const LIM = { risk: [0.0005, 0.03], gold: [0.0005, 0.05], dayStop: [0.05, 0.5], stopLine: [1, 1e9] };
const bad = (m) => Object.assign(new Error(m), { status: 400 });
const num = (v, [lo, hi], what) => { const n = +v; if (!Number.isFinite(n) || n < lo || n > hi) throw bad(hi < 1 ? `${what} must be between ${+(lo * 100).toFixed(4)} % and ${+(hi * 100).toFixed(4)} %` : `${what} must be between ${lo} and ${hi}`); return n; };

function clean(s) {
  if (!s || typeof s !== 'object' || Array.isArray(s)) throw bad('settings must be an object');
  const out = { v: 1 };
  if (s.paused != null) { if (typeof s.paused !== 'boolean') throw bad('paused must be true or false'); out.paused = s.paused; }
  if (s.rules != null) {
    if (typeof s.rules !== 'object' || Array.isArray(s.rules)) throw bad('rules must be an object');
    out.rules = {}; for (const [k, v] of Object.entries(s.rules)) { if (GONE.rules.includes(k)) continue; if (!Object.hasOwn(RULES, k)) throw bad('unknown rule ' + String(k).slice(0, 12)); if (typeof v !== 'boolean') throw bad('a rule is on (true) or off (false)'); out.rules[k] = v; }
  }
  if (s.riskBy != null) {
    if (typeof s.riskBy !== 'object' || Array.isArray(s.riskBy)) throw bad('riskBy must be an object');
    out.riskBy = {}; for (const [k, v] of Object.entries(s.riskBy)) { if (GONE.markets.includes(k)) continue; if (!MARKETS[k] || k === 'xau') throw bad('unknown market ' + String(k).slice(0, 12)); out.riskBy[k] = num(v, LIM.risk, 'the risk of ' + MARKETS[k]); }
  }
  if (s.gold != null) out.gold = s.gold === 'min' || s.gold === 'off' ? s.gold : num(s.gold, LIM.gold, 'the gold risk');
  if (s.dayStop != null) out.dayStop = num(s.dayStop, LIM.dayStop, 'the daily stop');
  if (s.stopLine != null) out.stopLine = num(s.stopLine, LIM.stopLine, 'the permanent stop');
  return out;
}
// the settings laid over config.json live (a copy; config itself is not changed)
function apply(cfg, s) {
  if (!cfg || !s || typeof s !== 'object') return cfg;
  // each field is checked on its own: one field that breaks a rule is left out, the others (Pause above all) still apply
  const c = {}; for (const k of ['paused', 'rules', 'riskBy', 'gold', 'dayStop', 'stopLine']) if (s[k] != null) { try { Object.assign(c, clean({ [k]: s[k] })); } catch (e) {} }
  const L = { ...(cfg.live || {}) };
  if (c.paused != null) L.paused = c.paused;
  if (c.rules) L.rulesOff = Object.keys(c.rules).filter((k) => c.rules[k] === false);
  if (c.riskBy) L.riskBy = { ...(L.riskBy || {}), ...c.riskBy };
  if (c.gold != null) {
    const skip = (Array.isArray(L.skip) ? L.skip : []).filter((x) => x !== 'xau');
    if (c.gold === 'off') { L.skip = [...skip, 'xau']; L.goldMin = false; }
    else if (c.gold === 'min') { L.skip = skip; L.goldMin = true; }
    else { L.skip = skip; L.goldMin = false; L.goldRisk = c.gold; }
  }
  if (c.dayStop != null) L.dayStop = c.dayStop;
  if (c.stopLine != null) L.stopLine = c.stopLine;
  return { ...cfg, live: L };
}
module.exports = { PATH, RULES, MARKETS, LIM, clean, apply };
