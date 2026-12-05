# Gold: a rule that holds in every period — none found (structure grid and published effects)

Two pre-registered families (PREREGISTRATION.md and PREREGISTRATION-family2.md, each committed alone first; two amendments, from
a data check and a code review, recorded before any run). OANDA mid M5 gold 2009-2026, cleaned; $0.30 a trade plus a buy's
overnight financing; every trade has a stop. Discovery 2010-2019, confirmation 2020-2024 and 2025-01-01 to 2026-12-04.
`node search.mjs discover <cache> <0-3>`, `node search.mjs pick`; `node family2.mjs <cache> <extra file>`.

**Verdict: no rule holds.** Family 1: none of 19,872 rules passes the 2010-2019 bar, so nothing reached confirmation. Family 2:
none of the seven published effects passes its five tests.

## Family 1: the owner's structure entries (engulf, its return and failure, BO / BOS / CHoCH, sweeps, breakouts)
M15 to H4, with or without a higher-timeframe zone, the 200 average, a limit entry, three stops, 1-3R, three entry-hour windows.
The bar on 2010-2019: at least 300 trades, net R > 0, month t >= 3, at least 7 of 10 years up.

| 2010-2019 | Rules (n >= 300) | Net > 0 | Month t >= 2 | Month t >= 3 | 7+ years up | Median net R | Best month t |
|---|---:|---:|---:|---:|---:|---:|---:|
| The rules | 11,275 | 646 | 3 | 0 | 152 | -0.115 | 2.43 |
| Placebo (same signals, other side) | 10,166 | 510 | 3 | 0 | 110 | -0.117 | 2.11 |

The real rules look like their own side-flipped twins: about as many are positive, the best are about as strong. That is what a
grid with no edge in it gives. The nearest misses were H1 CHoCH breaks with 5-candle swings (with the 200 average, 1.5 ATR stop,
2R: 719 trades, +0.133R, month t 2.43, 8 of 10 years), below the bar and within reach of the placebo's best (2.11). Most of the
grid loses its costs: the median rule is -0.115R a trade, worst on M15 (-0.155R).

## Family 2: published gold effects, tested as written
| Rule | 2010-19 net R (month t) | 2020-24 | 2025-26 | Fails |
|---|---|---|---|---|
| A1 trend, 63 days, weekly | -0.012 (-0.37) | +0.021 | +0.137 | T1, T4, T5 |
| A2 trend, 252 days, weekly | +0.020 (0.60) | +0.033 | +0.126 | T1, T4 |
| B1 long in Asian hours | -0.013 (-1.68) | +0.009 | +0.039 | T1, T4, T5 |
| B2 short in US hours | -0.015 (-1.32) | -0.002 | +0.002 | T1, T2, T4, T5 |
| C1 fade a day beyond 2 sd | -0.081 (-1.51) | -0.246 | -0.140 | all five |
| C2 fade a day beyond 2.5 sd | -0.056 (-0.60) | -0.143 | +0.071 | T1, T2, T4, T5 |
| D1 Monday short | -0.011 (-0.36) | -0.026 | -0.107 | all five |

The long-term trend (A2) is positive in every period, carried by its buys (+0.031, +0.068, +0.126), but small: month t 0.60 on
2010-2019, Holm p 0.61 over all years. Fading a large day LOSES on gold (C1, month t -3.4 over all years), the opposite of the
published effect. "Gold up in Asian hours, down in US hours" is about zero after costs.

## What it means
On mid candles and a $0.30 cost, none of the owner's structure entries in their plain mechanical forms, and none of the published
gold effects, holds through 2010-2019, 2020-2024 and 2025-2026. Gold's strong years since 2020 make many long-leaning rules look
good on recent data only; that is the pattern Obsidian's rules showed too. Nothing live changed. No variant is tried on these
years: the H1 CHoCH and the long-term trend are leads at most, and a new test of either would need its own pre-registration and
fresh data (the forward record).
