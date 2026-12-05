# The New York cash open on the Nasdaq 100 CFD, 2024 onwards: eleven fixed cells (pre-registration)

Written and committed alone before any trade was computed (5 Dec 2026). Owner, 5 Dec 2026: "focus only on nasdaq and gold",
earlier "Focus only 2024 onwards". Research only: nothing live reads it, no rule, config, job or page changes. A pass is a
candidate for a pre-registered forward paper record that the owner decides on, never a live rule. Not an ICT study and not
mixed into any council or ICT record.

## What is already known, and why these cells are different

- `orb-nas100` (2016 onwards): trade the COLOUR of the first 5-minute candle at the 09:35 open, stop at its other end, 10R
  target, out at the close. FAIL. Not repeated: the cells below enter on a CLOSE beyond the range (a breakout), use 5, 15 and
  30-minute ranges and a 2R target, and add the breakout's failure.
- `nq-open-oos` / `nq-open-exits` / `open-run-breadth*`: the council's open run (a run through the 09:30 PRICE, reclaimed within
  15 minutes, traded with the run). Not repeated: the sweep cells below use the OVERNIGHT high and low, not the 09:30 price.
- `gap-fill`: fade every gap at the open. FAIL. Not repeated: the gap cells below wait for the first hour and trade its
  direction, split by whether it agrees with the gap.
- `fade-at-opens`: forex and gold only. `nas100-recent-search`: structure grid with hour buckets, no open-range, overnight-range
  or gap logic. `nas-vol-breakout-early`, `nq1-leads-exec`, `nas100-brk-long-focus`: volatility / stretch breakouts, not the open.
- The intraday momentum cell (M1) tests a published claim (Gao, Han, Li and Zhou, "Market intraday momentum", Journal of
  Financial Economics 2018: the return from the previous close to 10:00 New York predicts the last half hour, on the S&P 500
  ETF). No figure of the paper is used. Not tested in this repository before (searched `research/edge` for "intraday momentum").
- No trade of any cell below was computed before this file. A data check counted the 2024 candles at 14:30 UTC (259); no price
  move was looked at.

## Data and calendar

- OANDA mid 5-minute NAS100 candles of the research cache (`nas100/5m-<year>.json.gz`, 2019 to 23 Nov 2026), loaded and cleaned
  with `nas100-recent-search`'s `load()`. Candle times are UTC buckets; New York times by `orb-nas100`'s `nyTime` (US daylight
  rules), so 09:30 New York is the candle starting 13:30 UTC in summer time and 14:30 UTC in winter.
- Trading days: Monday to Friday that are neither NYSE full holidays nor early-close days (`orb-nas100` `dayKind` = 'trade').
- A day is used only when its 09:30 candle and its 15:55 candle exist and at least 72 of the 78 candles from 09:30 to 15:55 are
  present; otherwise it is skipped and counted.
- Session candles are the 5-minute candles 09:30 ... 15:55 New York (index 0 ... 77).

## Fills (every cell)

- One trade a cell a day. The signal is a candle's close; the entry is the OPEN of the next session candle (none → no trade).
- Stop and target are checked on every candle from the entry candle on, on its high and low. A candle that holds both → the
  stop. A candle that opens beyond the stop fills at its open; beyond the target fills at the target. Otherwise out at the close
  of the 15:55 candle (16:00 New York).
- R = move / risk, risk = |entry − stop| at entry. Risk ≤ 0 → no trade. A stop is always set (rule 1).
- Costs: a round trip of 2.7e-5 x the entry price (the measured CFD spread, `obsidian-holdout` `COSTS.nas100`), charged in R
  (cost / risk). No trade is held past 16:00 New York, so no financing night is ever charged (the 0.62 a night of a buy never
  applies). A trade whose cost is over 0.5R is not taken (as the research engine). T2 doubles the cost (the 0.5R skip also at
  the doubled cost).

## The eleven cells

Opening range of N minutes: H and L = the highest high and lowest low of the first N/5 session candles (N = 5, 15, 30). The
**first break** = the first session candle after the range, up to and including the 11:55 candle, that closes above H (up) or
below L (down). A day with no such close has no break.

- **B5, B15, B30: opening-range breakout.** At the first break, trade its direction at the next open. Stop: the other side of the
  range (L for a buy, H for a sell). Target 2R. Out at 16:00.
- **F5, F15, F30: failed breakout, fade back inside.** After the first break, the first of the next six candles (30 minutes)
  that closes back inside the range (below H after an up break, above L after a down break) → trade AGAINST the break at the
  next open. Stop: the extreme beyond the range from the break candle through the signal candle (the highest high after an up
  break, the lowest low after a down break). Target: the opposite side of the range (L after an up break, H after a down
  break); entry already at or beyond it → no trade. Out at 16:00.
- **S2R, SMID: overnight sweep, then back inside.** Overnight range ONH / ONL = the highest high and lowest low of the candles in
  the 15.5 hours before 09:30 (from 18:00 New York the evening before; Monday's from Sunday 18:00), at least 100 candles,
  else no trade. The 09:30 open must be inside [ONL, ONH]. The first session candle from 09:30 through 10:25 whose high is above
  ONH or whose low is below ONL sets the side (one that does both → no trade that day). From that candle on, through 10:25, the
  first candle that closes back inside (below ONH after a sweep of the high, above ONL after a sweep of the low) → trade
  against the sweep at the next open. Stop: the extreme of the session so far (highest high from 09:30 through the signal
  candle for a sell, lowest low for a buy). **S2R**: target 2R. **SMID**: target the overnight midpoint (ONH + ONL) / 2; entry
  at or beyond it → no trade. Out at 16:00.
- **G1, G2: the gap and the first hour.** PC = the close of the 15:55 candle of the previous trading day that has one (looked
  for up to 5 calendar days back). Gap = 09:30 open / PC − 1; only days with |gap| ≥ 0.2 %. First hour = candles 09:30 ... 10:25;
  its move = the 10:25 close − the 09:30 open (0 → no trade). Trade the first hour's direction at the 10:30 open. Stop: the first
  hour's low for a buy, its high for a sell. No target; out at 16:00. **G1**: only when the first hour moved WITH the gap (gap and
  go). **G2**: only when it moved AGAINST the gap (the gap fails).
- **M1: intraday momentum.** r = the 09:55 candle's close / PC − 1 (r = 0 → no trade). Trade the sign of r at the 15:30 open, out
  at the 15:55 close. Stop: the first 30 minutes' range (high − low of candles 09:30 ... 09:55) from the entry. No target.

Placebo twin of each cell: the same days, entries, risks and exit times with the side flipped (stop and target mirrored at the
same distances).

## Periods

- **D (choose here)** = trades entered 2024-01-01 to 2025-06-30. The selection reads no candle from 2025-07-01 on (the
  candles are cut before the run of stage `discover`).
- **C (judge here, never used to choose)** = 2025-07-01 to the last candle of the cache (23 Nov 2026).
- **2020-2023** (rule 4): reported for every cell, descriptive only, never part of the bar.
- Month t: the calendar months of the window (an empty month counts as 0), `gold-robust-search` `stats`.

## Selection on D (stage `discover`, written to `chosen.json` and committed before C is run)

A cell is chosen when on D: n ≥ 60, net R a trade > 0, month t ≥ 1.5, and its sells (when at least 15) net R ≥ 0 (the Nasdaq
rose through 2024-26: a cell that only works because it buys must not be chosen). All eleven cells and their placebo twins are
reported on D, with how many twins meet the same bar.

## Tests on C (chosen cells only)

- **T1**: net R a trade > 0, month t ≥ 2, Holm p < 0.05 over the chosen cells (one-sided p from the month t).
- **T2**: net R > 0 at twice the cost.
- **T3**: sells n ≥ 10 and sells net R ≥ 0.
- A cell **holds** when T1, T2 and T3 all pass. **Verdict PASS** when at least one chosen cell holds; **FAIL** otherwise
  (including when no cell is chosen on D; C is then still reported for all cells, descriptive only).

Reported beside: buys and sells apart, by year, exit mix, 2020-2023, placebo twins. Candles are 5-minute mid prices: the order
inside a candle is unknown (stop first), and the real fill is at the bid / ask; a pass would need a check at the broker's own
ticks before any forward record.

## Files

`study.mjs` (stages `discover <cache dir>` → `chosen.json`; `confirm <cache dir>` → `result.json`), `RESULT.md`.

## Amendment 1 (5 Dec 2026, committed alone, still before any trade was computed)

The line above that says intraday momentum was "not tested in this repository before" is wrong: the search was run only after
this file was committed, and it finds `research/edge/intraday-momentum` (the same paper, NAS100 and SPX500, 2016 onwards: FAIL,
NAS100 −0.093R a trade net, before costs +0.003R). **Cell M1 is dropped** as a repeat. The study has **ten cells** (B5, B15, B30,
F5, F15, F30, S2R, SMID, G1, G2); everything else is unchanged, and Holm on C runs over the chosen cells among these ten.
