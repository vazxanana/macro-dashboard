# Gold: no trade into a zone just tapped, no trade after a sweep — pre-registration

Written and committed alone before any result of this question was computed (5 Dec 2026). Owner, 5 Dec 2026, on the three losses
of `m15-move-gold` shown to him: "he tapped demand zone", "no sense selling on the extreme ... he wicked the last low, normally
when this happens he goes up", "trap, recent supply was trap"; then "Yes" to testing the codable parts.

## The check (fixed here)
At a trade's fill time, on candles closed by then only (M15 and M5 built from OANDA mid M5, UTC buckets):
- **Z, zone just tapped**: for a SELL, an M15 demand zone (`zones()` of `obsidian-m15-target`: an engulf zone, made within the last
  480 M15 candles) whose first touch came within the last 8 M15 candles (2 hours), with no M15 close below its low since that
  touch, and the fill inside it or above it by at most half the trade's stop distance. For a BUY the mirror: an M15 supply tapped
  in the last 8 candles, no M15 close above its high since, the fill inside it or below it by at most half the stop distance.
- **S, sweep against the trade**: for a SELL, one of the last 12 M5 candles (1 hour) traded below the latest M5 swing low (on
  lows, 2 candles a side, confirmed before that candle) and closed back above it. For a BUY the mirror on the highs.
- A trade is **BLOCKED** when Z or S fires, else **KEPT**.

## Trades checked
- **Set A**: the taken trades of `m15-move-gold` (its `candidates()` unchanged), entries 2020-07-01 to 2026-12-04, its costs.
  In sample 2020-07 to 2023-12, out of sample 2024-01 to 2026-12-04.
- **Set B**: Obsidian's three gold rules g1, g2, g3 on the `obsidian-holdout` harness (frozen rules, `simulate4`, its costs and
  financing), fills 2021-2024, the years no Obsidian rule was selected on; halves 2021-2022 and 2023-2024. The same rules on
  2025 to 2026-12-04 (the years they were found on) are reported, not tested.

## Tests (after costs, one unit a trade), for each set apart
- T1: KEPT beats BLOCKED: Welch t of the difference of mean net R >= 2.
- T2: KEPT beats BLOCKED in both periods (set A: in sample and out of sample; set B: both halves).
- T3: KEPT alone positive: mean net R > 0 and t of calendar-month sums >= 2.
**A set PASSES with T1, T2 and T3.** Reported, not part of the verdict: Z alone and S alone, buys and sells, twice the costs,
the share blocked, set B on 2025-2026.

## What a result means
A PASS on set B is a candidate check for the Obsidian gold rules, put to the owner as a live rule change (rule 3); a PASS on set A
alone does not make the M15 move a trade (it lost after costs). Nothing live changes by itself. FAIL: the owner's three reasons
do not hold as these mechanical checks; it does not judge his own reading. No variant (other windows, distances, timeframes) is
tried on these years. No owner's trade or level is written here.
