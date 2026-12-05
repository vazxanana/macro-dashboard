# Obsidian with the owner's timeframe-chain check, on a holdout — pre-registration

Written and committed before any result of this question was computed (4 Dec 2026, owner: "test it").

## Why
On 4 Dec 2026 the owner's reading of the day's Obsidian trades on gold and Nasdaq (by the timeframe chain: an M15 CHoCH starts
the H1 move and its target is the H1 high / low) kept every winner and dropped 9 of 10 losers. One day, read after the fact.
This tests the reading once, mechanically, on 2021-2024, years no Obsidian rule was selected on.

## The check (fixed here)
At a trade's fill time, on candles CLOSED by then only:
- **The move** = the M15 structure on the line chart of closes, the fast read: swings of 2 closes a side; a close above the last
  swing high makes it up, below the last swing low down (the last such break wins).
- **The target** = the H1 structure's next swing in the trade's direction: for a buy the nearest H1 swing high (2 closes a side,
  on closes) above the fill; for a sell the nearest H1 swing low below it, among the last 120 H1 candles.
- **Keep** the trade when it goes WITH the M15 move AND the H1 target is at least 1R away (R = the trade's own stop distance).
  No H1 swing ahead (price beyond every one) counts as room (target unknown). Everything else is DROPPED.

## Data and trades
`obsidian-h1-direction`'s run unchanged otherwise: the same ten rules (f1 f2 q1 q2 q3 g1 g2 g3 c1 c2), the `obsidian-holdout`
harness, OANDA mid M5 from 2020-06, fills 2021-2024, its costs and financing; M15 and H1 built from the same M5 (UTC buckets).

## Tests (pooled, after costs, one unit a trade)
- T1: KEPT beats DROPPED: Welch t of the difference of mean net R >= 2.
- T2: KEPT alone positive: mean net R > 0 and t of calendar-month sums >= 2.
- T3: KEPT beats DROPPED in both 2021-2022 and 2023-2024.
**PASS = T1, T2 and T3.** Reported, not part of the verdict: win rate, total, worst drawdown, per rule, KEPT at twice the costs,
and the two parts of the check apart (with M15 only; room only).

## What a result means
PASS: a candidate check for the live Obsidian rules, put to the owner (rule 3); nothing changes by itself. FAIL: the 4 Dec
reading does not hold as a mechanical rule on these years; no variant (other swing sizes, other timeframes) is tried here.
