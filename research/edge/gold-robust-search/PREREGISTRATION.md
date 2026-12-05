# Gold: a rule that holds in every period — pre-registration (family 1, the owner's structure entries)

Written and committed alone before any result of this search was computed (5 Dec 2026). Owner, 5 Dec 2026: "search for a rule that
holds everywhere", after `obsidian-gold-early` found Obsidian's gold rules lose on 2010-2019 and 2021-2024 and win only on 2025-2026,
the years they were found on.

## The idea
Choose on one long stretch only, then put the few chosen rules to later years they were never chosen on. Discovery D = 2010-2019
(ten years). Confirmation C1 = 2020-2024, C2 = 2025-01-01 to 2026-12-04. The discovery run reads no candle after 2019-12-31. The
finalists are committed to the repository before the confirmation run.

## Data and costs
OANDA mid M5 gold from the research candle cache (`xau/5m-<year>.json.gz`, 2009 as warm-up); M15, M30, H1, H4 and D1 built from
it in UTC buckets. The engine's `simulate4` (fills at the next open or a limit, stop first on the fill candle, a target or the
time exit), $0.30 a trade, plus a buy's overnight financing (`FIN.xau.long` of `council/fills.mjs`, by the nights held). One unit
a trade, R of the stop distance.

## The grid (fixed here; `grid()` of `search.mjs`, 19,872 rules)
- Timeframe: M15, M30, H1, H4. Hold at most 96 / 48 / 48 / 30 candles.
- Trigger (23): the engulf `eg` (follow); the engulf zone's first return `egr`, its failure `ef` and the failed zone's return
  `efr`, each with a zone life of 12, 24 or 48 candles; a structure break `bo` with swings of 2, 3 or 5 candles a side, any break,
  BOS only or CHoCH only; a sweep of the 20- or 50-candle high / low closing back (traded as the turn); a close beyond the 20- or
  50-candle high / low (`brk`).
- Location: none, or inside a standing engulf zone of the same side one timeframe up (M15 -> H1, M30 -> H4, H1 -> H4, H4 -> D1;
  life 24).
- Trend: none, or with the 200-candle average.
- Entry: the next open, or a limit 0.5 ATR behind the signal close for 6 candles.
- Stop: 1.5 ATR, 3 ATR, or beyond the signal candle (0.1 ATR past it). Target 1R, 2R or 3R.
- Entry hours (UTC): any, 07-12 (London), 12-17 (New York). Both sides.

## Selection on D (2010-2019 only)
A rule passes D with at least 300 trades, mean net R > 0, calendar-month t >= 3 (every month of the ten years counted, an empty one
as 0) and a positive total in at least 7 of the 10 years. Finalists: the passing rules by month t, best first, at most one from each
family (timeframe + trigger kind), at most 5. Reported: how many rules pass D, and how many of their side-flipped twins (the
placebo: the same signals traded the other way) pass, as the count luck alone gives.

## Tests on the finalists (after costs)
- T1, C1 2020-2024: mean net R > 0, month t >= 2, and its one-sided p, Holm-adjusted over the finalists, < 0.05.
- T2, C2 2025-2026: mean net R > 0.
- T3, C1 at twice the cost (and financing): mean net R > 0.
**A finalist HOLDS with T1, T2 and T3.** If no rule passes D, the search reports that and stops.

## Process
An independent reviewer reads `search.mjs` for look-ahead and errors before the discovery run; a bug found then is fixed and noted
here. After the run nothing in the grid, selection or tests changes. A rule that HOLDS is a candidate for a forward paper record and
is put to the owner (rule 3); nothing live changes by itself. A second family (published gold effects: times of day, days,
announcements) may follow under its own pre-registration, committed before it is run.

## Amendment before any run (5 Dec 2026, from the data check)
A read-only check of the candles found stale weekend prints in 2009-2012 (892 in 2011), two bad ticks in 2010 (2010-04-18
21:10-22:05, 2010-07-13 14:05) and stale flat candles in the daily break hour before 2016. The loader (`clean()`) drops every
candle from Friday 21:00 to Sunday 21:00 UTC, the two bad-tick windows, and flat candles at 20:00-22:59 UTC before 2016. The cache's
2026 ends on 22 Nov; the confirmation run adds the last weeks from the 2025-2026 copy used by the Obsidian studies (the two copies
agree on every common candle). Both families use the same loader. No result had been computed when this was written.

## Second amendment before any run (5 Dec 2026, from the code review)
The review found no look-ahead (about a million trades identical when the candles are cut later). It found four faults, fixed
before any run: (1) at twice the cost the engine dropped trades whose doubled cost was over 0.5R instead of charging them; the
extra cost is now charged outside the engine on the same trades. (2) Written here: the engine takes no trade whose $0.30 cost is
more than 0.5R (a stop under $0.60); this is known at the entry. (3) The weekend cut removed real Friday 21:00-21:59 UTC trading
(gold trades then in winter); it now drops Friday from 22:00, and Friday 21:00-21:59 only when flat. (4) Overnight financing now
counts nights with the broker's triple-swap day (`nights` of `council/fills.mjs`). Where the cache and the extra copy share a
time, the extra copy's candle is used.
