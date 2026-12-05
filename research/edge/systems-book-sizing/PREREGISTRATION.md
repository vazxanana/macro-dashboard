# How to size the gold and Nasdaq systems as one book (pre-registration)

Written 5 Dec 2026 and committed alone before any result of this study was computed. Owner: "focus only on nasdaq and gold",
"find how to improve the ones we already have or reduce the drawdown", "Find better solutions". Research only (rule 3): nothing
live changes; a scheme that holds may become one proposal file in `research/proposals/`. No entry, stop, target or exit is changed
(rule 1): a scheme only sets how much risk each trade carries (a weight of zero = the trade is not taken). Work is in R and in
percent of the account; no money amounts.

What is known before this was written (from `gold-systems-drawdown` and `nas100-systems-drawdown`): no exit or loss-stop lever
holds on these systems; their weekly results correlate only 0.11-0.34; a gold book weighted 1 / monthly SD on D had about 40 % of
the summed drawdown of its parts; risk per trade sets the drawdown. That combination effect was described, never tested. Obsidian's
gold rules and the live Obsidian Nasdaq rules were chosen on 2025-2026, so C is in sample for their entries (not for the sizing);
DOM's edge is mostly cost (twice the cost leaves +0.03R a trade on C).

## The six systems (trade lists imported, not re-implemented)

| System | Market | Trades from | From |
|---|---|---|---|
| OBS: Obsidian gold g1, g2, g3 | gold | `gold-systems-drawdown/study.mjs` `obsTrades` | 2021 |
| DOM: H1 dominant zone, 4R | gold | `gold-systems-drawdown/study.mjs` `domList` | 2021 |
| VB: Lyriac's gold breakout T1 | gold | `gold-systems-drawdown/study.mjs` `vbList` | 2020 |
| BOS: M30 BOS pullback in London (candidate) | gold | `gold-systems-drawdown/study.mjs` `bosTrades` | 2020 |
| NQ2: l1 + l5 (book N) | Nasdaq | `nas100-systems-drawdown/study.mjs` `sequence` over its candidate loops, no lever | 2020 |
| ONQ: f1, L8, L9, M1 with the live filters (book O) | Nasdaq | the same, `liveFilter` applied | 2020 |

The Nasdaq study does not export its candidate loops (`candH1`, `cand4`, `cand7`); its source is loaded unchanged with one export
line appended at run time (relative imports pointed at the same files), so its own code builds the lists. Net R per trade =
that study's own `net` (x1 cost) and `net2` (x2 cost); gold = `netOf(t, w, 1 | 2)`.

**Gate (before any scheme is read):** each system's list, unweighted, must reproduce its source study's published baseline on D and
C (n exactly; total net R within 0.05R). If not, the study stops and reports the mismatch.

Costs (as those studies): gold $0.30 a round trip plus a buy's financing `FIN.xau.long` x price a night (`council/fills.mjs`
`nights`, Wednesday triple); Nasdaq 2.7e-5 x price a round trip plus 0.62 a night for a buy. Everything also at twice the cost.

## Periods (fill time)

- early: 2020-01-01 to 2023-12-31, reported only (rule 4); OBS and DOM from 2021 (their harnesses' warm-up).
- D (discovery, the only place a setting is chosen): 2024-01-01 to 2025-06-30.
- C (confirmation, judged, never used to choose): 2025-07-01 to 2026-11-23 (the Nasdaq candles' end; gold trades after it are dropped
  so both markets cover the same span).

## The schemes (a weight w >= 0 for every trade, computed only from what is known at its fill)

"Known at the fill" = trades that CLOSED before the fill time (their R), trades OPEN at the fill time (their existence, system,
market, side and weight), and calendar weeks that ended before the fill's week. Weekly R of a system = the sum of its closed trades'
net R by exit week (Monday 00:00 UTC); a week with none = 0. A system's history is valid once 8 full weeks have passed since its first
exit. Cross-sectional normalisation: at each fill, the six (or fewer valid) systems' raw weights are divided by their mean, so the
average system weight is 1; a system with no valid history gets w = 1.

| Id | Scheme | Setting |
|---|---|---|
| S0 | **Equal risk a trade** (the baseline book): w = 1 for every trade | none |
| S1 | **Equal risk a system by count**: raw = 1 / (the system's fills a week over the trailing 26 full weeks) | none |
| S2 | **Inverse volatility, trailing**: raw = 1 / SD of the system's weekly net R over the trailing 26 full weeks | none |
| S3 | **Inverse volatility, fixed on D**: raw = 1 / SD of the system's weekly net R over all of D (one weight a system, as the gold study's BOOK) | none (D in sample, early uses later data: flagged) |
| S4 | S2 + **cap on total open risk**: a new trade gets min(w, K - open weight); skipped if that is <= 0 | K in {2, 4, 8} (units of the mean system weight), chosen on D |
| S5 | S2 + **equity-curve halving**: every weight x 0.5 while the book's own closed equity is more than m x (SD of its own weekly R over the trailing 26 full weeks) below its peak since the start; full again at a new peak | m in {2, 4, 6}, chosen on D |
| S6 | S2 + **system switch**: a system's weight = 0 while the sum of its own last N closed trades' net R (unweighted, counted also while switched off) is below zero; on while fewer than N have closed | N in {20, 40, 80}, chosen on D |
| S7 | S2 + **correlation limit**: a new trade's weight / (1 + k), k = the number of OTHER systems with an open trade on the same market and side at its fill (gold buys across systems share one position's risk) | none |

A setting is chosen on D by the highest D Calmar (below). With at most one free setting a scheme, there are 7 schemes and 13 cells.

## Measures (per scheme and period; trades in the period by fill time, equity in exit order)

Weights are scaled within each period so the mean weight per signal (every trade of the six lists in the period, taken or not) is 1:
every scheme puts the same average risk on the table, and figures are in R of that average trade. Calmar (return / max drawdown) does
not depend on this scale. Reported: signals, trades taken (w > 0), total net R, net R a signal, buys and sells apart, calendar-month t,
max drawdown in R (closed trades in exit order, peak from 0), **Calmar = total / max drawdown**, worst month (R), longest time under
water (days from a peak to its recovery or the period's end), all also at twice the cost. Each system alone (w = 1) is reported the same way.

## Tests on C (8, Holm together)

- S1, S2, S3 against S0. S4, S5, S6, S7 against S2 (the base they change; also reported against S0).
- T8, the combination itself: the S2 book against the single system with the highest D Calmar alone (w = 1).

p value: paired moving-block bootstrap over C's weeks (blocks of 4 consecutive weeks, drawn with replacement to C's length, each
trade in its exit week, exit order kept inside a week; both sides on the same draw), 2,000 draws, seed fixed; p = share of draws
where the scheme's Calmar <= the comparison's. Holm over the 8 p values.

**A test holds** when all four are true: (a) Calmar on C above the comparison's; (b) Holm p < 0.05; (c) Calmar on C at twice the cost
also above the comparison's at twice the cost; (d) on early, max drawdown (normalised as above) no larger than the comparison's.
**Verdict: PASS** if at least one of S1-S7 holds (T8 holding alone is reported as "the combination holds", not a sizing pass);
otherwise FAIL.

Placebo (reported, not part of the bar): side-flipped twins do not apply to sizing (the entries are fixed). Instead, for each scheme,
its weight ratio to its comparison is shuffled at random among C's trades, 500 times; the share of shuffles with a C Calmar at least
the scheme's is reported.

## Risk per trade (described)

- One scale a scheme over 2020-01 to 2026-11 (mean weight per signal = 1 over that span; a scale fixed with later data, said so).
- **Worst drawdown from 2020 onwards, compounding** (each trade's P/L = r x w x net R of the account at its exit): by bisection, the
  average risk a trade r (% of the account) at which it stays under 15 % and under 25 %, for S0, the best scheme (the one that holds
  with the highest C Calmar; if none holds, the one with the highest D Calmar), and each system alone. The resulting % a trade per
  system (r x its mean weight on C) is given so it can be read system by system.
- **12-month drawdown odds**: 4-week blocks of weeks, 13 blocks a path (52 weeks), 5,000 paths, compounding per trade; pools 2024-01
  to the end and 2020-2023 apart; r in {0.1 %, 0.25 %, 0.5 %}; P(drawdown >= 20 %), P(>= 30 %) and the 95th percentile, for S0 and
  the best scheme.

## Files

`research/edge/systems-book-sizing/book.mjs` (run: `node --max-old-space-size=6000 book.mjs <edge-data dir> <extra gold file>`),
`result.json`, `RESULT.md`; optionally `tests/systems-book-sizing.test.mjs` (offline, synthetic trades) for the scheme functions.
