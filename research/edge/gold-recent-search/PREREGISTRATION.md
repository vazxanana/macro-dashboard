# Gold, 2024 to today: a structure rule chosen on the first half, kept only if it holds on the second — pre-registration

Written and committed alone before any result of this search was computed (5 Dec 2026). Owner, 5 Dec 2026: "Only focus 2024 till
today", after `gold-robust-search` found no rule that holds through 2010-2026. The owner's window; rule 4's in-sample / out-of-sample
split is kept inside it. Doubt written down first: Obsidian's gold rules were found on a window like this and failed on every other
stretch of years; gold rose strongly through 2024-2026, so a rule that mostly buys can look good for that reason alone.

## Periods
Discovery D = 2024-01-01 to 2025-06-30 (18 months; the discovery run reads no candle from 2025-07-01 on). Confirmation C =
2025-07-01 to 2026-12-04 (17 months). The finalists are committed before the confirmation run.

## Data, costs, grid
As `gold-robust-search` (its `search.mjs`, unchanged: the cleaned OANDA mid M5 gold, the engine's `simulate4`, $0.30 a trade, a
buy's financing with the broker's triple-swap day, no trade whose $0.30 is over 0.5R, every trade with a stop). The same grid of
19,872 rules: the owner's structure entries (engulf, EG return / failure / failed-zone return, BO / BOS / CHoCH, sweeps, breakouts)
on M15, M30, H1, H4, with or without a higher-timeframe zone, the 200 average, a limit entry, three stops, 1-3R, three hour windows.

## Selection on D
A rule passes D with at least 100 trades, mean net R > 0, calendar-month t >= 2.5 (all 18 months, an empty one as 0), and its SELLS
alone not losing (mean net R of its sell trades >= 0, at least 20 sells). Finalists: the passing rules by month t, best first, at
most one from each family (timeframe + trigger kind), at most 5. Reported: how many rules pass, and how many side-flipped twins
(the placebo) pass.

## Tests on the finalists (C, after costs)
- T1: mean net R > 0, month t >= 2, one-sided p Holm-adjusted over the finalists < 0.05.
- T2: at twice the cost and financing: mean net R > 0.
- T3: its sells alone: mean net R >= 0 (at least 10 sells).
**A finalist HOLDS with T1, T2 and T3.** Reported: buys and sells apart, win rate, each month, and the same rule on 2020-2023
(context only, not a test).

## What a result means
A rule that HOLDS is a candidate for a forward paper record, put to the owner (rule 3); nothing live changes by itself. If no rule
passes D, the search reports that and stops. No variant is tried on these years after the run.
