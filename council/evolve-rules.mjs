// Council · Evolution, the LOCKED part (22 Dec 2026, owner: "something that allow self evolution", "yes auto up to demo").
// What council/evolve.mjs may propose, how a proposal is judged and what a promoted version may do. Pure: no file, no clock, no
// network. The engine reads these values and can never write them; tests/evolve.test.mjs pins them, and a change here is a change
// to research/edge/obsidian-evolve/PREREGISTRATION.md that the owner decides (a system that sets its own exam always passes it).
//
// A proposal is ONE change: "leave out the trades of X that are Y", X being one rule or every rule on one market. It can only take trades away. It cannot touch a stop, a
// target, a size, an entry or an account, so no version can loosen a stop (absolute rule 1) or add risk.
import { newsFeat } from './events.mjs';

export const JUDGE = Object.freeze({
  slots: 3,          // proposals running at once
  // forward trades made BEFORE the proposal suggest it: a losing slice, no bigger than this share of its rule or market, common
  // enough (the pace of the last 90 days, a quarter to spare) to be read inside maxDays. The 2026 replay is never used: it chose the
  // rules, so nothing in it looks bad (desk +0.245R a trade on the replay years, -0.054R on its first 338 forward trades).
  propose: Object.freeze({ n: 20, days: 8, t: -1, share: 0.6, spare: 1.25, recent: 90 }),
  // read ONCE, on the first 60 left-out trades made AFTER the proposal, over 20 or more UTC days. Measured on the desk's own spread of
  // results (22 Dec 2026): an idea worth nothing passes about 1.6 % of the time, a slice that truly loses 0.5R a trade about 26 %.
  // t 2.5 on 40 trades looked strict and let 3.5 % through: these results are lopsided (many -1R, a few large wins).
  n: 60, days: 20,
  t: 3,              // day t of what leaving them out saved, after costs; both halves above zero too
  maxDays: 120,      // no reading by then: buried as "too few"
  rollEvery: 20,     // after a promotion: at every 20th further left-out trade, back out if those trades made money
  alike: 0.7,        // an idea whose trades overlap a buried or running one by this much is the same idea under another name
  maxSkips: 6,
});
// round-trip cost in price units (gold and Nasdaq: research/edge/obsidian-forward; USD/CAD: 0.8 pip, set wide on purpose)
export const COST = Object.freeze({ xau: () => 0.20, nas100: (r) => 0.000054 * r.entry, usdcad: () => 0.00008 });

export const marketOf = (r) => r.market || 'xau';
export const ruleOf = (r) => String(r.kind || '').replace(/^obsidian-/, '');
const hour = (t) => new Date(t * 1000).getUTCHours();
export const dayOf = (t) => new Date(t * 1000).toISOString().slice(0, 10);
export const costR = (r) => { const c = COST[marketOf(r)], d = Math.abs(r.entry - r.stop); return c && d > 0 ? c(r) / d : null; };
export const closed = (r) => !!r && r.status !== 'open' && r.R != null && Number.isFinite(+r.R);
export const net = (r) => { const c = costR(r); return closed(r) && c != null ? +r.R - c : null; };
export const known = (r) => !!r && r.t > 0 && COST[marketOf(r)] !== undefined;
// what the accounts really send: council/live-obsidian.mjs `candidates` leaves out its paper-only rules, Nasdaq fills of 20:00-23:59
// UTC and f1 fills of 06:00 UTC (tests/evolve.test.mjs holds the two lists together)
export const PAPER = Object.freeze(['l6', 'l10', 'l11', 'l12', 'l13']);
export const traded = (r) => known(r) && !PAPER.includes(ruleOf(r)) && !(marketOf(r) === 'nas100' && hour(r.t) >= 20) && !(ruleOf(r) === 'f1' && hour(r.t) === 6);

// ─── what a proposal may be about: every value is known at the entry ───
export const DIMS = Object.freeze({
  rule: () => 'all',
  session: (r) => { const h = hour(r.t); return h < 7 ? 'asia' : h < 12 ? 'london' : h < 20 ? 'newyork' : 'late'; },
  side: (r) => (r.side > 0 ? 'buy' : 'sell'),
  cost: (r) => { const c = costR(r); return c == null ? null : c > 0.05 ? 'dear' : 'cheap'; },
  news: (r) => (newsFeat(r.t).newsT1 ? 'near' : 'clear'),
  crowd: (r, all) => ((all || []).some((x) => x !== r && x.id !== r.id && marketOf(x) === marketOf(r) && x.t < r.t && (x.status === 'open' || x.endT > r.t)) ? 'another-open' : 'alone'),
});
// logged for reading and never proposed: each has already failed as a filter in a study of its own (GRAVES)
export const LOGGED_ONLY = Object.freeze(['vix', 'trend', 'vol']);
export const GRAVES = Object.freeze([
  ['obsidian-regime-gate', 'Stand aside by daily regime: 200-day side, trend strength, volatility, momentum, own last 60 trades'],
  ['book-vix-median', 'Stand aside when the VIX is high'],
  ['obsidian-room-chase', 'Skip a trade with no room, a chased entry or the extreme already taken'],
  ['obsidian-fvg-push-check', 'Skip a trade with a fast push into a fresh H1 zone'],
  ['obsidian-choch-location', 'Take a trade only when an M5 CHoCH at a location backs it'],
  ['obsidian-h1-direction', 'Take a trade only with the H1 direction'],
  ['obsidian-tf-chain', 'Take a trade only when the timeframe chain agrees'],
  ['obsidian-m15-target', 'Skip a trade whose target lies past the M15 target'],
  ['obsidian-mosha-confluence', 'Take a trade only when Mosha or the council agrees'],
].map(([study, idea]) => Object.freeze({ study, idea })));

export const SCOPES = Object.freeze({ xau: 'gold', nas100: 'the Nasdaq', usdcad: 'USD/CAD' });   // a market as a whole
export const inScope = (scope, r) => (Object.hasOwn(SCOPES, scope) ? marketOf(r) === scope : ruleOf(r) === scope);
export const keyOf = (i) => `${i.rule}|${i.dim}|${i.val}`;
export const validIdea = (i) => !!i && typeof i === 'object' && /^[a-z0-9]{1,6}$/.test(String(i.rule || '')) && Object.hasOwn(DIMS, i.dim)
  && /^[a-z-]{1,14}$/.test(String(i.val || '')) && !(Object.hasOwn(SCOPES, i.rule) && i.dim === 'rule');   // never a whole market off
export const matches = (i, r, all) => validIdea(i) && inScope(i.rule, r) && DIMS[i.dim](r, all) === i.val;
// the demo account's question: does the version in force leave this record out? null = trade it. Anything unreadable = trade it as before.
export function skipFor(champion, r, all) {
  const S = champion && Array.isArray(champion.skips) ? champion.skips : [];
  if (S.length > JUDGE.maxSkips) return null;
  for (const i of S) if (matches(i, r, all)) return `left out by version ${champion.v} (${describe(i)})`;
  return null;
}
const SAY = { session: (v) => `in the ${{ asia: 'Asian session', london: 'London morning', newyork: 'New York session', late: 'late evening' }[v] || v}`, side: (v) => (v === 'buy' ? 'on the buy side' : 'on the sell side'),
  cost: (v) => (v === 'dear' ? 'whose cost is over 5% of the risk' : 'whose cost is 5% of the risk or less'), news: (v) => (v === 'near' ? 'within two hours of a top US release' : 'away from top US releases'),
  crowd: (v) => (v === 'alone' ? 'with no other trade open on the market' : 'while another trade is open on the market'), rule: () => '' };
export const describe = (i) => `${SCOPES[i.rule] ? 'all of ' + SCOPES[i.rule] : 'rule ' + i.rule}: leave out ${i.dim === 'rule' ? 'every trade' : 'the trades ' + SAY[i.dim](i.val)}`;

// ─── numbers ───
const r3 = (x) => (Number.isFinite(x) ? +x.toFixed(3) : null);
// mean, and t over UTC-day sums (trades of one day share that day's move)
export function stat(list) {   // [{ t, x }]
  const n = list.length, total = list.reduce((a, b) => a + b.x, 0), by = new Map();
  for (const b of list) by.set(dayOf(b.t), (by.get(dayOf(b.t)) || 0) + b.x);
  const v = [...by.values()], d = v.length; let t = null;
  if (d >= 5) { const m = total / d, sd = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (d - 1)); t = sd > 0 ? m / (sd / Math.sqrt(d)) : null; }
  return { n, days: d, mean: n ? r3(total / n) : null, total: r3(total), t: r3(t) };
}
// what leaving these trades out saves: minus their net result. `out` = the ideas already in force: a trade they leave out is not saved twice
const already = (out, r, recs) => (out || []).some((i) => matches(i, r, recs));
export const saved = (idea, recs, from, out = []) => recs.filter((r) => traded(r) && r.src === 'live' && r.t >= from && net(r) != null && matches(idea, r, recs) && !already(out, r, recs))
  .sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1)).map((r) => ({ t: r.t, x: -net(r), id: r.id }));

// one running proposal. The reading is taken once, on the first trades that satisfy both counts, and never again on more trades.
export function judge(idea, start, recs, now, out = []) {
  const S = saved(idea, recs, start, out), seen = new Set(); let k = 0;
  // an older record still open could close into the sample: wait for it, so the sample does not depend on how fast trades end
  const openFrom = Math.min(...recs.filter((r) => r.src === 'live' && r.status === 'open' && r.t >= start && traded(r) && matches(idea, r, recs) && !already(out, r, recs)).map((r) => r.t), Infinity);
  const L = S.filter((x) => x.t < openFrom);
  for (; k < L.length; k++) { seen.add(dayOf(L[k].t)); if (k + 1 >= JUDGE.n && seen.size >= JUDGE.days) { k++; break; } }
  const full = k >= JUDGE.n && seen.size >= JUDGE.days, age = (now - start) / 86400;
  if (!full) return { status: age > JUDGE.maxDays ? 'buried' : 'running', why: age > JUDGE.maxDays ? `too few trades in ${JUDGE.maxDays} days` : 'counting', ...stat(S) };
  const T = L.slice(0, k), s = stat(T), h = T.length >> 1, a = stat(T.slice(0, h)), b = stat(T.slice(h));
  const ok = s.mean > 0 && s.t != null && s.t >= JUDGE.t && a.mean > 0 && b.mean > 0;
  return { status: ok ? 'promoted' : 'buried', why: ok ? 'leaving these trades out saved money on trades it had never seen' : s.mean <= 0 ? 'the trades it left out made money' : 'the saving was not clear enough', ...s, halves: [a.mean, b.mean] };
}
// a version in force: the trades it leaves out are still followed on paper; if they start to win, it goes back by itself
export function rollback(idea, since, recs) {
  const S = saved(idea, recs, since), k = Math.floor(S.length / JUDGE.rollEvery) * JUDGE.rollEvery;
  if (!k) return { back: false, ...stat(S) };
  for (let i = JUDGE.rollEvery; i <= k; i += JUDGE.rollEvery) { const s = stat(S.slice(0, i)); if (s.mean < 0) return { back: true, ...s }; }
  return { back: false, ...stat(S) };
}
const overlap = (a, b) => { let k = 0; for (const x of a) if (b.has(x)) k++; return a.size + b.size - k ? k / (a.size + b.size - k) : 0; };
// The next ideas, best first. Trades already made only suggest; the verdict needs new ones. `learn` = { dim: { tried, passed } }: kinds
// of idea that survived come first, kinds that keep dying come last. That is the only thing the system learns about itself.
export function propose(recs, { taken = [], learn = {}, active = null, out: inForce = [] } = {}) {
  const b = JUDGE.propose, P = recs.filter((r) => traded(r) && r.src === 'live' && net(r) != null && !already(inForce, r, recs)), by = new Map(), size = new Map();
  const last = P.reduce((m, r) => Math.max(m, r.t), 0), first = P.reduce((m, r) => Math.min(m, r.t), last), span = Math.min(b.recent, (last - first) / 86400), pace = JUDGE.n / JUDGE.maxDays * b.spare * span;
  for (const r of P) { if (active && !active.has(ruleOf(r))) continue;
    const V = Object.keys(DIMS).map((dim) => [dim, DIMS[dim](r, recs)]).filter((x) => x[1] != null);
    for (const u of [ruleOf(r), marketOf(r)]) { size.set(u, (size.get(u) || 0) + 1);
      for (const [dim, val] of V) { const i = { rule: u, dim, val }; if (!validIdea(i)) continue; const k = keyOf(i);
        if (!by.has(k)) by.set(k, { idea: i, L: [], ids: new Set(), lately: 0 }); const e = by.get(k); e.L.push({ t: r.t, x: net(r) }); e.ids.add(r.id); if (r.t > last - b.recent * 86400) e.lately++; } } }
  const old = taken.map((i) => new Set(recs.filter((r) => traded(r) && r.src === 'live').filter((r) => matches(i, r, recs)).map((r) => r.id))), names = new Set(taken.map(keyOf)), out = [];
  for (const [k, e] of by) {
    const s = stat(e.L); if (e.lately < pace) continue;
    if (names.has(k) || s.n < b.n || s.days < b.days || !(s.mean < 0) || s.t == null || s.t > b.t) continue;
    if (e.idea.dim !== 'rule' && s.n > b.share * size.get(e.idea.rule)) continue;
    if (old.some((o) => overlap(e.ids, o) >= JUDGE.alike)) continue;
    const l = learn[e.idea.dim] || {}, w = 2 * (1 + (l.passed || 0)) / (2 + (l.tried || 0));
    out.push({ ...e.idea, past: s, rank: r3(-s.t * w) });
  }
  return out.sort((a, b) => b.rank - a.rank || (keyOf(a) < keyOf(b) ? -1 : 1));
}
