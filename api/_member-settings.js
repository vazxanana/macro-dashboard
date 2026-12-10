// A connected member's own Obsidian settings (3 Dec 2026, owner: "I would like the option to change risk strategy and news on my
// account"; chose every connected account, the member within the owner's limits, and "Also close open trades before news").
// The Profile's trading card saves them through api/member-settings.js to council-data owner/member-settings/<member>.json;
// council/live-obsidian.mjs lays them over the member's pass. One copy of the rules, shared by the server and the council.
//   risk: share        risk a trade, 0.05 % up to the member's ceiling (0.5 %, or the owner's lower config.json liveMembers.<m>.risk)
//   rules: { f1: false }  a rule the member switched off; a rule the OWNER switched off stays off whatever is stored here
//   news: 'off' | 'pause' | 'close'   pause = no new trade from NEWS.before before to NEWS.after after a top US release;
//                                     close = the same, and the bot's open trades are closed from NEWS.closeBefore before it
// A member can only narrow what the owner allows: never a higher risk, never a rule the owner has off, never the owner's Pause,
// stops or account. Nothing here moves or removes a stop.
'use strict';
const LS = require('./_live-settings.js');
const DIR = 'owner/member-settings';
const KEY = /^[a-z0-9-]{1,40}$/;
const LIM = { risk: [0.0005, 0.005] };
const NEWS_MODES = ['off', 'pause', 'close'];
const NEWS = { before: 1800, after: 1800, closeBefore: 300 };
// the releases that count: the council's own top-tier US schedule (CPI, jobs report, Fed statement, PCE) and the same ones on the
// week's calendar file (so the list does not end with the schedule's last year)
const NEWS_TITLE = /(^|\b)(core )?cpi m\/m|non-farm employment change|fomc statement|federal funds rate|core pce price index m\/m/i;
const bad = (m) => Object.assign(new Error(m), { status: 400 });
const pathOf = (who) => { if (!KEY.test(String(who || '')) || who === 'owner') throw bad('no such member'); return `${DIR}/${who}.json`; };

function clean(s, cap = LIM.risk[1]) {
  if (!s || typeof s !== 'object' || Array.isArray(s)) throw bad('settings must be an object');
  const out = { v: 1 }, top = Math.min(LIM.risk[1], cap > 0 ? cap : LIM.risk[1]);
  if (s.risk != null) { const n = +s.risk; if (!Number.isFinite(n) || n < LIM.risk[0] || n > top + 1e-12) throw bad(`the risk must be between ${LIM.risk[0] * 100} % and ${+(top * 100).toFixed(3)} % a trade`); out.risk = n; }
  if (s.rules != null) {
    if (typeof s.rules !== 'object' || Array.isArray(s.rules)) throw bad('rules must be an object');
    out.rules = {}; for (const [k, v] of Object.entries(s.rules)) { if (!Object.hasOwn(LS.RULES, k)) continue; if (typeof v !== 'boolean') throw bad('a rule is on (true) or off (false)'); out.rules[k] = v; }
  }
  if (s.news != null) { if (!NEWS_MODES.includes(s.news)) throw bad('news must be off, pause or close'); out.news = s.news; }
  return out;
}
// the member's settings laid over the member's live config L (a copy). L.risk is the ceiling the owner gave this member.
function apply(L, s) {
  if (!L || !s || typeof s !== 'object' || Array.isArray(s)) return L;
  const c = {}; for (const k of ['risk', 'rules', 'news']) if (s[k] != null) { try { Object.assign(c, clean({ [k]: s[k] })); } catch (e) {} }
  const out = { ...L };
  if (c.risk != null && L.risk > 0) { const k = Math.min(c.risk, L.risk); out.risk = k; out.goldRisk = k; }
  if (c.rules) out.memberOff = Object.keys(c.rules).filter((k) => c.rules[k] === false);
  if (c.news && c.news !== 'off') out.news = c.news;
  return out;
}
// the release in whose window `now` falls: { title, t, close } or null. events = [{ t, title }] (unix seconds)
function newsAt(events, now, mode) {
  if (mode !== 'pause' && mode !== 'close') return null;
  const e = (events || []).filter((x) => x && x.t > 0 && now >= x.t - NEWS.before && now <= x.t + NEWS.after).sort((a, b) => Math.abs(a.t - now) - Math.abs(b.t - now))[0];
  return e ? { title: String(e.title || 'a top US release').slice(0, 60), t: e.t, close: mode === 'close' && now >= e.t - NEWS.closeBefore } : null;
}
// the week's calendar file (council-data macro/cache.json `cal`) cut to the releases that count
const calEvents = (cal) => (Array.isArray(cal) ? cal : []).filter((e) => e && e.country === 'USD' && e.impact === 'High' && +e.at > 0 && NEWS_TITLE.test(String(e.title || ''))).map((e) => ({ t: +e.at, title: String(e.title) }));
module.exports = { DIR, KEY, LIM, NEWS, NEWS_MODES, NEWS_TITLE, pathOf, clean, apply, newsAt, calEvents };
