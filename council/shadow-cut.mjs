// Shadow cut (owner, 12 Nov 2026: "filter the best shadows", "yes apply the cut when it's done").
// The engine setups below run only as paper shadows (no market is in config.focus, the gold replica trades gold live).
// research/edge/shadow-best (pre-registered) tested every (setup, market) stream of them on 2020-26, net of costs:
// a stream stays recorded only when it passed that study's rule (config.shadowCut.keep); every other NEW shadow signal
// of these setups is not recorded. Trades already open or pending run to their own exits with their stops.
// Live trades are never dropped. Setups outside FAMILY (swing, position, rswing, m30m1, the systems) are untouched.
// Off-switch: a user rule setting c.shadowCut = null.
export const FAMILY = ['scalp', 'intraday', 'rscalp', 'rintra'];

export function dropShadow(cut, k, market, shadow) {
  if (!cut || !shadow) return false;
  if (!(cut.setups || FAMILY).includes(k)) return false;
  return !(cut.keep || []).some((s) => s.setup === k && s.market === market);
}

// Shadow systems off (owner, 3 Dec 2026: "all" to "the shadow paper systems: remove"). The council systems that traded only as paper
// shadows (studies failed or flat) record no NEW shadow trade: Mosha BO, the Mosha cycle, the H4 trendline, the momentum pullback,
// Gold trend fast and the NQ open run, and every engine setup (ALL_SETUPS). The Trader's blocks are untouched (several are pinned by
// hash): a record a block pushed this round is taken out again before the files are written when it is NEW, a shadow, and of a
// system in config.systemsOff. A live record is never dropped, and a record already on file runs to its own exit with its stop.
// Off-switch: a user rule setting c.systemsOff = [] (and c.shadowCut.setups back to FAMILY).
export const ALL_SETUPS = ['scalp', 'intraday', 'swing', 'position', 'rscalp', 'rintra', 'rswing', 'm30m1'];
export const SYSTEMS_OFF = ['mosha-bo', 'mcycle', 'gtl', 'gmp', 'gtrend5', 'nq-open'];
export function dropNewShadows(list, had, off) {
  if (!Array.isArray(off) || !off.length || !Array.isArray(list)) return { list, dropped: {} };
  const dropped = {};
  const out = list.filter((x) => { if (!x || had.has(x.id) || !x.shadow || !off.includes(x.k)) return true; dropped[x.k] = (dropped[x.k] || 0) + 1; return false; });
  return { list: out, dropped };
}

// The council is Obsidian (owner, 4 Dec 2026: "the council will now be the obsidian", chose "Obsidian replaces the council's trading").
// With config.councilObsidian.on the council's own systems (the gold trend, the gold daily engulf, the replica and every shadow) record
// no NEW trade: a record a block pushed this round that was not on file when the round began is taken out before trades.json is
// written, live or shadow, so no copy, alert or order follows it. A record already on file (open or pending) runs to its own exit with
// its stop. The council's demo account trades the Obsidian desk instead (council/live-obsidian.mjs, mode "council").
// Off-switch: a user rule setting c.councilObsidian = { on: false }.
export function dropNewCouncil(list, had, co) {
  if (!co || co.on !== true || !Array.isArray(list)) return { list, dropped: 0 };
  let dropped = 0; const out = list.filter((x) => { if (!x || had.has(x.id)) return true; dropped++; return false; });
  return { list: out, dropped };
}
