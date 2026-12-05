# Obsidian with the owner's M15 target check, on a holdout — pre-registration

Written and committed before any result of this question was computed (5 Dec 2026, owner: "Use that to help Obsidian so you
know when to trade the trade or not").

## Why
On 5 Dec 2026 the owner explained how he picks a trade's target from the M15 (his 4 Dec gold trades, read with him):
- a trade AGAINST the M15 direction (a reversal of the M15) targets the near edge of the next M15 zone (supply for a buy,
  demand for a sell);
- a trade WITH the M15 direction (a continuation) targets the M15 high (buy) or the M15 low (sell).
An Obsidian trade whose own take-profit lies BEYOND that structural target asks price to go further than the structure says it
will go. This tests, once and mechanically, whether skipping those trades helps, on 2021-2024 (years no Obsidian rule was
selected on). It is the third structure check on these same years (after `obsidian-h1-direction` and `obsidian-tf-chain`, both
FAIL); the bar is unchanged and a pass would still need the forward record before any live use.

## The check (fixed here)
At a trade's fill time, on candles CLOSED by then only, M15 built from the M5 (UTC buckets):
- **M15 direction** = `obsidian-tf-chain`'s fast read on the line chart of M15 closes (swings of 2 closes a side; a close above
  the last swing high makes it up, below the last swing low down). With = continuation; against or none = reversal.
- **Continuation target** = for a buy the nearest M15 swing high (2 closes a side, on closes) above the fill, for a sell the
  nearest M15 swing low below it, among the last 96 M15 candles (one day).
- **Reversal target** = the near edge of the nearest fresh opposing M15 zone among the last 480 M15 candles (five days): a
  supply is an up candle (close >= open) whose low is closed under by one of the next 3 candles before any of them closes above
  its high, zone = that candle's low to high; a demand is the mirror. Fresh = no candle has traded into it since the engulf
  closed. A buy's target is the nearest supply's low above the fill; a sell's the nearest demand's high below it.
- **Blocked** = the trade's own take-profit lies more than 0.1R beyond that target (R = the trade's stop distance).
  **KEEP** every trade that is not blocked, including trades with no target found ahead (unknown = not blocked).

## Data and trades
`obsidian-h1-direction`'s run unchanged otherwise: the same ten rules (f1 f2 q1 q2 q3 g1 g2 g3 c1 c2), the `obsidian-holdout`
harness, OANDA mid M5 from 2020-06, fills 2021-2024, its costs and financing.

## Tests (pooled, after costs, one unit a trade)
- T1: KEPT beats BLOCKED: Welch t of the difference of mean net R >= 2.
- T2: KEPT alone positive: mean net R > 0 and t of calendar-month sums >= 2.
- T3: KEPT beats BLOCKED in both 2021-2022 and 2023-2024.
**PASS = T1, T2 and T3.** Reported, not part of the verdict: win rate, total, worst drawdown, per rule, KEPT at twice the costs,
and the two kinds apart (continuation trades only; reversal trades only).

## What a result means
PASS: a candidate check for the live Obsidian rules, put to the owner (rule 3), then a forward record; nothing changes by itself.
FAIL: the target rule does not sort Obsidian's trades as a mechanical check on these years; no variant (other zone ages, other
tolerances, other timeframes) is tried here. Either way it does not judge the owner's own reading.
