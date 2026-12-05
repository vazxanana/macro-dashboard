# Obsidian gold: skip a trade that goes with a fast push into a fresh H1 zone — pre-registration

Written and committed alone before any result of this question was computed (5 Dec 2026). Owner, 5 Dec 2026: "Price coming from
fvg normaly fails", meaning (his answer, "The second one") a push that leaves FVGs into a zone fails there and the zone holds;
`gold-fvg-fails` found such H1 zones hold better than after a quiet arrival. Then "Yes, run it" to testing it as a skip filter on
Obsidian's gold trades.

## The check (fixed here)
At a trade's fill time, on candles closed by then only (M5 OANDA mid; M15 and H1 built from it in UTC buckets):
- **Zone**: an H1 engulf zone (`zones()` of `obsidian-m15-target`) made within the last 480 H1 candles, OPPOSITE to the trade
  (an H1 demand for a sell, an H1 supply for a buy). Its first touch = the first M5 candle trading into it after it is ready.
- **Fast push in**: at least one M15 FVG in the direction of the approach (down into a demand, up into a supply) closed in the 8
  M15 candles before that first touch. FVG as in `gold-fvg-fails` (candles i-2, i-1, i; gap at least 0.2 x ATR(14) of M15).
- **BLOCKED** when such a zone was first touched within the 16 M15 candles (4 hours) before the fill, no M15 candle has closed
  beyond its far side since the touch (below a demand's low, above a supply's high), and the fill is inside the zone or beyond its
  near side by at most half the trade's stop distance (for a sell: from the demand's low up to its high + 0.5 x stop distance).
  Else **KEPT**.

## Trades checked
Obsidian's three gold rules g1, g2, g3 on the `obsidian-holdout` harness (frozen rules, `simulate4`, its costs and financing), as
in `gold-zone-sweep-check` set B: fills 2021-2024 (the years no Obsidian rule was selected on) are tested, halves 2021-2022 and
2023-2024; 2025 to 2026-12-04 (the years the rules were found on) reported, not tested.

## Tests (after costs, one unit a trade, 2021-2024)
- T1: KEPT beats BLOCKED, Welch t of the difference of mean net R >= 2, with at least 30 BLOCKED trades.
- T2: KEPT beats BLOCKED in both halves.
- T3: BLOCKED alone loses: mean net R < 0.
**PASS = T1, T2 and T3.** Reported, not part of the verdict: per rule, buys and sells, twice the costs, the share blocked, the same
check with H4 zones, the same check with QUIET arrivals (no FVG; the control: is it the gaps that matter or any first touch),
2025-2026.

## What a result means
A PASS makes this a candidate skip filter for Obsidian's gold rules, put to the owner as a live rule change (rule 3); nothing
live changes by itself. A FAIL means this mechanical form does not sort Obsidian's trades; it does not judge the owner's reading
or the `gold-fvg-fails` result. No variant (other windows, distances, timeframes) is tried on these years. No owner's trade or
level is written here.
