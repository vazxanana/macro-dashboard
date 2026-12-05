# Gold: the M15 move traded on its own, against the H4 or with it — pre-registration

Written and committed alone before any result of this question was computed (5 Dec 2026). Owner, 5 Dec 2026: "The gold sell
against H4 worked because M15 was bearish", then "Do studie on this".

## Why
On Fri 4 Dec 2026 two Obsidian gold sells against an H4 uptrend won while the M15 was bearish; buys against the bearish M15 were
stopped. The owner reads a trade as belonging to the M15 move, not the H4. Tested before and NOT this question: "with the M15" as a
filter on Obsidian's own trades (`obsidian-tf-chain`, part reported: -0.023R) and the owner's QM rule with the far H1 target
(`owner-qm`). Here the trade is the owner's own small trade: a new M15 move, entered on the M5, aimed at that move's own target.

## Data
OANDA mid M5 gold candles, 2020-06 to 4 Dec 2026 (the `obsidian-holdout` cache for 2020-2024; the site's `/md/bars` OANDA feed for
2025-2026). M15 and H4 built from them in UTC buckets. Entries from 2020-07-01 (warm-up before).

## The rule (fixed here)
Structure is the fast read on the line chart of closes (`moves()` of `obsidian-tf-chain`, swings of 2 closes a side; a close past
the last swing high makes the read up, past the last swing low down).
1. **The M15 move**: an M15 candle whose read flips (up to down or down to up) starts a move in the new direction d.
2. **Entry**: from that close, for at most 32 M15 candles (8 hours) and while the M15 read is still d: the M5 read must first
   turn against d (the M5 pullback), then turn back to d (the M5 CHoCH). Market entry at the next M5 open. One trade per M15 move.
3. **Stop**: past the M5 pullback's head (the highest M5 high for a sell, lowest low for a buy, from the M5 turn against d to the
   entry candle) by 0.30 (one cost).
4. **Target** (the owner's reversal target, the M15 move starts at a CHoCH): the near edge of the nearest fresh opposing M15 engulf
   zone beyond the fill (`zones()` of `obsidian-m15-target`: ready before the entry, untouched since, within 480 M15 candles); with
   no such zone, the nearest M15 swing beyond the fill within 96 M15 candles; with neither, no trade.
5. **Taken** only when the target is at least 1R from the fill (R = fill to stop).
6. **Exit**: stop or target on M5 highs / lows (both in one candle = stop), else at the close 24 hours after entry.
7. **Costs**: 0.30 a trade in price plus the long-side overnight financing of `obsidian-holdout` (`COSTS.xau`, `nights()`).
8. **H4 at entry**: the H4 fast read at the last H4 candle closed before the entry: WITH d, AGAINST d, or none.

## Tests (after costs, one unit a trade; in sample 2020-07 to 2023-12, out of sample 2024-01 to 2026-12-04)
- T1: the AGAINST-H4 trades, in sample: mean net R > 0 and t of calendar-month sums >= 2.
- T2: the AGAINST-H4 trades, out of sample: mean net R > 0 and month t >= 2.
- T3: the AGAINST-H4 trades are not worse than the WITH-H4 trades, all years: Welch t (against minus with) > -1.
**PASS = T1, T2 and T3.**
Reported, not part of the verdict: all trades and the WITH-H4 group under the same tests, the H1 split, buys and sells apart, the
trades below 1R target, twice the costs, win rate, worst drawdown, how far the target is in R.

## What a result means
PASS: the M15 move against the H4 pays after costs as a mechanical rule; it is put to the owner as a candidate (rule 3), nothing
live changes. FAIL: the Friday reading does not hold as this mechanical rule on 2020-2026; it does not judge the owner's own eye.
No variant (other swing sizes, entries, targets) is tried on these years. No owner's trade or level is written here.
