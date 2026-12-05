# Gold systems: levers that cut the drawdown without touching the entries (pre-registration)

Written 5 Dec 2026 before any result was computed. Owner: "find how to improve the ones we already have or reduce the drawdown,
focus only on nasdaq and gold". Research only: nothing live changes; a lever that holds becomes a proposal for the owner (rule 3).
No entry rule is changed, no new entry filter on Obsidian is tried (room / chase / FVG push / CHoCH location / M15 target /
timeframe chain / H1 direction all failed before and are not repeated). Every lever keeps every trade on a stop; a stop only ever
moves toward profit (rule 1).

## The four systems (entries taken from their own study code, imported, not re-implemented)

| Book | Trades from | Exits as in the study |
|---|---|---|
| OBS: Obsidian gold g1, g2, g3 | `obsidian-holdout/run.mjs` `rules()` (frozen g1, g2, g3), the engine's `simulate4` on M5 / M30 built by that harness's `setOf` | g1 M30 2 ATR stop, 6R, 24 candles; g2 M5 3 ATR, 2R, 96 candles; g3 M30 limit, 2 ATR, no target, 8 candles |
| DOM: H1 dominant zone on gold, 4R | `dom-gold-hourcost/run.mjs` `trades()` (the demo job's `gold4r` cell) | stop past the zone, 4R, 2-day limit, M5 walk |
| VB: Lyriac's gold breakout T1 | `gold-vol-breakout-hourcost/original.mjs` `buildDays` / `daySkip` / `vbTrade` (k 0.5, both sides; what `council/edge-desks-2.mjs` `vbDays` reads) | stop at the UTC open, no target, out at 21:00 UTC |
| BOS: the M30 BOS pullback in London (candidate) | `gold-bos-london-exec/orders.mjs` frozen `G` through `gold-robust-search/search.mjs` `setOf` / the engine's `simulate4` | 3 ATR stop, 2R, the rule's hold |
| BOOK: the four together | the four lists above, each system weighted by 1 / (its monthly SD of net R on D), weights scaled to sum to 4, chosen on D | as above |

Candles: the cleaned 5-minute OANDA mid candles (`gold-robust-search` `load`, the edge-data cache plus the extra gold file to
2026-12-04). Obsidian's and the DOM harness start in 2021 (their own warm-up); VB and BOS from 2020.

**Gate (before any lever is read):** each trade is walked again on the same candles, in the same order of checks as its study,
by this study's walker with no lever; its R must equal the study's own R for every trade (tolerance 1e-9). If not, the study stops.

## Costs

Gold $0.30 a round trip per ounce (charged once per trade, also when half is closed early) plus, for a buy, `FIN.xau.long` x
fill price per night held (`council/fills.mjs` `nights`, Wednesday triple). Every figure also at twice the cost (2 x $0.30 and 2 x
financing).

## Periods

- D (discovery, every choice made here): 2024-01-01 to 2025-06-30 (fill time).
- C (confirmation, judged here, never used to choose): 2025-07-01 to the end of the candles.
- 2020/2021-2023: reported only (rule 4).
Caveat written now: Obsidian's gold rules were selected on 2025 candles, so for OBS the 2025 part of D and all of C are in sample
for the entries (not for the levers). The DOM family was found by grids that read 2020-26.

## Levers (each with a small grid; the variant is chosen on D)

Exit levers (same entries, the trade walked again):
- **BE**: once a candle (the fill candle included) has reached +x R at its best price, from the NEXT candle the stop sits at the
  fill + the round-trip cost (break-even net of cost). x in {1, 1.5, 2}, only values below the system's target.
- **PART**: half the position closes at +x R (a limit; reached on a candle after the fill candle, the stop checked first on that
  candle); the other half keeps the original stop, target and time exit. x in {1, 1.5}, only values below the target.

Book levers (applied in fill-time order, on the trades with their base exits; a skipped trade does not count afterwards):
- **DAY**: no new fill once the trades of this book CLOSED earlier the same UTC day sum to -X R or worse. X in {2, 3, 4}.
- **WEEK**: the same over the UTC week (Monday 00:00). X in {4, 6, 8}.
- **OPEN**: no new fill while K trades of this book are open. K in {1, 2, 3}.
- **SIDE**: no new fill while K trades of this book on the same side are open. K in {1, 2}.
- **NEWS**: no new fill from 30 min before to 60 min after a US CPI or payrolls release (08:30 New York) or an FOMC decision
  (14:00 New York); dates from `announcement-premium/dates.mjs`. One variant.

Exit levers are judged per system (OBS, DOM, VB, BOS); book levers per system and on BOOK. A lever that changes no trade on D is
not carried forward. Risk per trade is not a lever here (in R it only scales); it is described, not tested (below).

## Measures (per book, lever, period)

n, net R a trade, total R, calendar-month t (every month of the period, empty = 0), buys and sells apart, max drawdown in R (the
closed-trade equity in exit-time order, weighted for BOOK), longest losing streak (trades), worst calendar month (R), and the
score = total R / max drawdown. Everything also at twice the cost.

## Choice on D and the D gate

Per (book, lever) the variant with the highest score on D. It goes to C only when on D its score is at least 1.2 x the
baseline's, its month t is not lower than the baseline's, and the baseline's total R on D is positive (a score of a losing book
is not compared). Every (book, lever) that goes to C is one test.

## Test on C and the pass bar

A lever HOLDS when on C all three hold:
1. score after >= 1.2 x score before, and the baseline's total R on C is positive;
2. month t after >= month t before;
3. Holm-adjusted p < 0.05 over all the tests carried to C, where p is:
   - for a book lever (it skips trades): the larger of (a) the share of 500 random-skip twins (the same number of C trades
     skipped at random, seeded) whose score is at least the lever's, and (b) the paired month bootstrap below;
   - for an exit lever: the paired month bootstrap: 2000 draws of C's calendar months with replacement (the same draws for
     before and after, each month's trades kept in order); p = the share of draws where the score after is not above the score
     before.
Placebo twins: a side-flipped twin does not apply to a risk lever (the entries are the system's own); the random-skip twin is the
placebo of every skipping lever and is reported beside it.

Verdict line: PASS when at least one lever holds (named), FAIL when none does. One proposal file in `research/proposals/` only
for a lever that holds.

## Described, not tested

- Overlap: correlation of weekly net R between the systems, and the share of each system's worst 10 % weeks that are also among
  another system's worst 10 % weeks; BOOK drawdown against the sum of the parts.
- Risk per trade: a month-block bootstrap (12 calendar months a path, 5000 paths, compounding) of 2024-now trades and, apart, of
  2021-2023 trades: the 95th-percentile 12-month drawdown and the chance of a 20 % and a 50 % drawdown at 0.25, 0.5, 1, 2 and
  2.5 % a trade, per system and for BOOK.

Code: `study.mjs` (`node study.mjs <edge-data dir> <extra gold file>`), writes `result.json`; RESULT.md written from it.
