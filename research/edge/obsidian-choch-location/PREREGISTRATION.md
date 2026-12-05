# Obsidian gold: take a trade only when an M5 CHoCH at a location backs it — pre-registration

Written and committed alone before any result of this question was computed (5 Dec 2026). Owner, 5 Dec 2026, on the Obsidian gold
bot: "before enter why not waiting for m5 line chart choch". On the week of 30 Nov the M5 line chart had already turned the trade's
way at 22 of 24 entries, so the CHoCH alone sorts little; the owner waits for it at a place (the M15 QM or the H1 zone after a
pullback). Owner: "Test the location one".

## The check (fixed here)
At a trade's fill time, on M5 / M15 / H1 candles closed by then only (OANDA mid M5, UTC buckets):
- **M5 line-chart CHoCH with the trade**: swings of M5 CLOSES, 2 a side (a swing is known 2 candles after it); a break = a close
  beyond the last swing close; a CHoCH = a break against the previous break's direction. It must be in the trade's direction and
  on one of the last 12 M5 candles (1 hour) before the fill.
- **Head**: the lowest M5 low (buy) / highest M5 high (sell) of the 24 M5 candles (2 hours) ending at the CHoCH candle.
- **Location** (either):
  (a) **H1 zone**: an H1 engulf zone on the trade's side (`zones()` of `obsidian-m15-target`; a demand for a buy), made within the
      last 480 H1 candles, ready before the head's candle, the head reaching into it (buy: head <= the zone's top), and no H1
      close beyond its far side (buy: below its low) between its ready time and the fill.
  (b) **M15 QM**: the engine's `struct7` on M15 (body swings, 2 a side): the latest M15 CHoCH in the trade's direction, known
      before the head's candle, with its QM and head levels; no M15 break against the trade since; the head reaching the QM
      (buy: head <= QM) and not beyond the M15 head (buy: head > the M15 head's low).
- **KEPT** = the CHoCH with the trade AND its head at (a) or (b). Else **SKIPPED**.

## Trades checked
Obsidian's gold rules g1, g2, g3 on the `obsidian-holdout` harness (frozen rules, `simulate4`, its costs and financing): fills
2021-2024 tested, halves 2021-2022 and 2023-2024; 2025 to 2026-12-04 (the years the rules were found on) reported, not tested.

## Tests (after costs, one unit a trade, 2021-2024)
- T1: KEPT beats SKIPPED, Welch t of the difference of mean net R >= 2, with at least 30 KEPT trades.
- T2: KEPT beats SKIPPED in both halves.
- T3: KEPT alone positive: mean net R > 0 and t of calendar-month sums >= 2.
**PASS = T1, T2 and T3.** Reported, not part of the verdict: (a) alone, (b) alone, the CHoCH with no location, per rule, buys and
sells, twice the costs, the share kept, 2025-2026.

## What a result means
A PASS makes "only with an M5 CHoCH at the H1 zone or M15 QM" a candidate entry condition for the Obsidian gold rules, put to the
owner as a live rule change (rule 3); nothing live changes by itself. A FAIL means this mechanical form does not sort the bot's
trades; it does not judge the owner's own reading. No variant (other windows, swing sizes, zones) is tried on these years. No
owner's trade or level is written here.
