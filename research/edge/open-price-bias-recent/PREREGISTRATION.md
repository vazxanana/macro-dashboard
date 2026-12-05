# Opening prices as a premium / discount side on gold and the Nasdaq 100, 2024 onwards (pre-registration)

Written and committed alone before any trade was computed (5 Dec 2026). Owner, 5 Dec 2026: "focus only on nasdaq and gold",
"Focus only 2024 onwards", "Keep going, find more studies". Research only: nothing live reads it; no rule, config, job, page or
note changes. ICT stays a separate edge (CLAUDE.md rule 4): this is an ICT idea tested as research, never mixed into a council
system, filter or report. A pass is a candidate for a pre-registered forward paper record the owner decides on, never a live rule.

## The question

ICT reads an opening price (the New York midnight open, the 17:00 New York daily open, the weekly open) as the line between
premium and discount: buy below it, sell above it. Does taking only the M15 entries on the "right" side of such an open add
anything over the same entries without the filter, on gold and the Nasdaq 100 CFD, 2024 onwards, after costs?

## What is already known, and why this is different

- `fade-at-opens` (10 forex / metals markets pooled, 2005-2026, before costs): a close across an open, faded or followed.
  FAIL. Here the open is not the trigger; it is a side filter on unrelated entries (an engulf, a CHoCH), on gold and the Nasdaq
  only, 2024 onwards, after costs, against the same entries unfiltered.
- `gold-weekly-open`, `gold-quarter-open`, `gold-h4-day-open`, `gold-gap-open`: the open as a level or a direction on gold
  (touch, break, magnet, first H4). FAIL. Not a premium / discount filter on intraday entries.
- `gold-premium-discount`: the 20-day dealing range's quarters on daily gold. FAIL. Not an opening price, not intraday.
- `ict-*` (ict-concepts NWOG / NDOG fill, ict-sessions, ict-filters, ict-macro ...): the ICT desk's iFVG A-setups and their
  filters; no opening-price side filter on engulf / CHoCH entries. `nas100-ny-open-recent`: the 09:30 cash open range, the
  overnight range and the gap. `nq-open-*`: the council's open run through the 09:30 price.
- No trade of any cell below was computed before this file.

## Data

- OANDA mid 5-minute candles of the research cache: gold `xau/5m-<year>.json.gz` plus the extra file
  `oh/xau-5m-2025-2026.json.gz` (to 4 Dec 2026), loaded and cleaned with `gold-robust-search` `load()`; Nasdaq 100 CFD
  `nas100/5m-<year>.json.gz` (to 23 Nov 2026) with `nas100-recent-search` `load()`. Candles from 2019 (warm-up).
- M15 candles = UTC 15-minute buckets of the 5-minute candles (`auto-researcher/engine.mjs` `build`, at least 2 of 3 present).
- New York time with `_lib/edgekit.mjs` `nyOffsetH` (US daylight rules).

## The three opening prices (each the OPEN of a 5-minute candle; known before any entry that reads it)

- **mid**: the New York midnight open: the 5-minute candle that starts at 00:00 New York of the entry's New York day. If that
  candle is missing, the day has no `mid` level (no trade for `mid` cells that day).
- **day**: the 17:00 New York daily open: the first 5-minute candle starting at or after 17:00 New York of the previous New York
  calendar day (after the daily break; for a Monday this is the Sunday reopen).
- **week**: the weekly open: the first 5-minute candle starting at or after 17:00 New York on the Sunday that begins the
  entry's trading week (the Sunday reopen).

## Entries (the base stream; every signal is a trade, trades may overlap)

- Triggers on closed M15 candles:
  - **EG**: `engine.mjs` `egAt` (a close beyond the high / low of the last opposite-coloured candle within 3 back, the first
    such close). Stop: beyond the pattern's swing = the lowest low (buy) / highest high (sell) of the candles from that base
    candle to the signal candle.
  - **CH**: a CHoCH on M15 by `engine.mjs` `struct` logic with P = 3 (a close beyond the last confirmed 3-a-side swing against
    the prevailing structure direction). Stop: the origin of the break = the lowest low (buy) / highest high (sell) from the
    broken swing's candle to the signal candle.
- Entry: at market, the OPEN of the next M15 candle (it must start exactly 15 minutes after the signal candle). Risk = |entry -
  stop|; no trade if risk is not above zero or the round-trip cost is over 0.5R (same trades kept at twice the cost).
- Sessions (by the entry time, New York time): **London** entries from 02:00 to before 07:00, time exit at 08:00; **New York**
  entries from 08:00 to before 15:00, time exit at 16:00. Nothing else is traded. No trade is held past 16:00 New York, so no
  overnight financing is ever due (charged by `council/fills.mjs` `nights` anyway; it is 0).
- Exits on the 5-minute candles from the entry candle on: a candle that reaches both stop and target = the stop; a candle that
  opens beyond the stop fills at its open; target = entry +/- k x risk, k = 1 or 2 (1R / 2R); otherwise out at the open of the
  first 5-minute candle at or after the time exit (or the close of the last candle before it).
- Costs: gold $0.30 a round trip in price; Nasdaq 2.7e-5 x the entry price a round trip; buys pay financing per night held (none
  here). Net R = gross R - cost / risk. Every figure is also given at twice the cost.

## The side of a trade against an open

At the signal candle's close c: **discount** if c < level, **premium** if c > level (equal: neither; kept in the control only).
- **aligned** (the ICT reading): buys in discount, sells in premium.
- **opposite** (the control pairing): buys in premium, sells in discount.
- **none** (no filter): every trade of the base stream.

## Cells (12 judged)

2 markets (xau, nas100) x 2 triggers (EG, CH) x 3 levels (mid, day, week); each cell = the **aligned** stream, London and New
York sessions pooled, at the target k chosen on D.

## Periods

- **D** (discovery, choose here): entries 2024-01-01 to 2025-06-30. The ONLY choice made: per cell, the target k in {1, 2}
  with the higher net R a trade of the aligned stream on D (a tie goes to 2R).
- **C** (confirmation, judge here, never used to choose): 2025-07-01 to the end of the data (gold 4 Dec 2026, Nasdaq 23 Nov 2026).
- **Before** (rule 4, reported, not judged): 2020-01-01 to 2023-12-31.
- Month t: the calendar-month sums of net R, every month of the period counted (an empty month = 0).

## Tests (on C, each cell)

1. The aligned stream's net R a trade at 1x cost is above 0 and its month-t one-sided p (t distribution, months - 1 degrees of
   freedom), Holm-adjusted over the 12 cells, is below 0.05.
2. The open adds something: aligned net R a trade minus opposite net R a trade above 0 with a trade-level Welch t of at least 2.
3. The aligned stream's net R a trade at 2x cost is above 0.

A cell passes when all three hold. **The study passes when at least one cell passes.**

## Reported beside (never part of the bar)

For every cell and both targets: the none (no filter) and opposite streams on D, C and Before; buys and sells apart; London and
New York apart; 2x cost; the **side-flipped placebo twin** of each chosen cell (the same entries traded the other way: same
risk distance and k, stop and target mirrored around the entry), which should lose if the cell is real. n, net R a trade,
win rate, month t on every row.
