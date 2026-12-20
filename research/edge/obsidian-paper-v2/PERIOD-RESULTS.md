# Obsidian V2 indicator replay • 20 December 2026

**Paper research only.** Keep V2 unchanged. The strongest retrospective gold filter improved the combined book but lost money in 2015–17 and under doubled costs across 2015–18 December 2026 (−88.07R, adding the two replay windows). No setting passed the [predefined checks](PERIODS.md).

## What changed

Keep V2's gold 20-bar 2σ gate. On the last completed M5 signal candle, use stochastic 21/3/3. Reject longs with smoothed %K ≥ 90 and shorts with %K ≤ 10. This rule does not use %D. Exclude gold fills from 06:00 through 06:59 UTC after directional admission. Keep Nasdaq unchanged. Rebuild the shared single-position portfolio so newly available trades count.

Each R is a unit of initial risk. Net includes modeled costs. DD is maximum realized drawdown. Stress doubles costs on identical admissions. All rows describe gold and Nasdaq together.

### January 2021 through 18 December 2026

| Change from V2 | Closed | Net R | DD R | Stress net R |
|---|---:|---:|---:|---:|
| None | 4122 | 207.30 | 70.52 | 37.51 |
| Skip gold 06 UTC | 4080 | 236.42 | 67.11 | 66.89 |
| Gold stochastic 21 only | 3952 | 276.09 | 66.24 | 101.75 |
| Both | 3912 | 300.65 | 60.05 | 126.32 |

The two changes together added 93.35R. The stochastic rule contributed 64.23R beyond the hourly exclusion. In 2025–26 the combination actually trailed V2 by 4.67R. Over 2018–26 the combined changes returned 385.03R versus 246.84R with DD of 62.07R versus 77.50R.

| Block | V2 net R | Both net R | Both DD R | Both stress net R |
|---|---:|---:|---:|---:|
| 2018–20 | 39.54 | 84.38 | 37.00 | -25.97 |
| 2021–22 | -20.98 | 31.31 | 54.90 | -31.45 |
| 2023–24 | -24.41 | 21.33 | 60.05 | -49.52 |
| 2025–26 | 252.69 | 248.01 | 22.90 | 207.29 |

### Earlier years checked after fixing the finalists

| Setting | 2015 R | 2016 R | 2017 R | Total R | DD R | Stress net R |
|---|---:|---:|---:|---:|---:|---:|
| V2 | -22.60 | -61.26 | -9.54 | -93.40 | 163.47 | -237.42 |
| Skip gold 06 | -21.38 | -62.21 | 2.98 | -80.62 | 154.11 | -224.82 |
| Both | 1.29 | -59.89 | 16.74 | -41.86 | 130.87 | -188.42 |
| Both with 34 bars | 3.10 | -53.68 | 5.25 | -45.33 | 125.27 | -193.92 |
| Training pair below | -17.53 | -54.93 | -15.76 | -88.22 | 134.71 | -166.47 |

The 34-bar alternative also reduced losses. Neither period solved 2016. Removing four incomplete opportunities from every early book left the 21-bar combination at −42.41R versus −93.94R for V2.

### Other indicators

These are the best ordinary net results within each family on the matched 2021–26 sample, **without** the hourly exclusion. Change one market at a time. The comparison is 208.32R. Counts show how many variants beat that baseline. Ranking on the same history biases these maxima upward.

| Indicator | Gold setting | Net R | Beat V2 | Nasdaq setting | Net R | Beat V2 |
|---|---|---:|---:|---|---:|---:|
| EMA | ema_34_89 | 245.85 | 3/7 | ema_5_20 | 230.27 | 1/6 |
| VWAP | vw_96_align | 240.26 | 4/10 | vw_12_align | 218.90 | 3/10 |
| Stochastic | stoch_5_80 | 284.22 | 11/15 | stoch_14_dir | 242.61 | 10/15 |
| Standard deviation | z_10_2 | 257.07 | 7/19 | z_100_1.5 | 216.64 | 1/20 |
| ATR | atr_7_1.5 | 209.02 | 1/9 | atr_28_1.5 | 196.13 | 0/9 |
| VIX | vix_252_75_lo | 207.26 | 0/18 | vix_63_60 | 207.94 | 0/8 |
| RSI | rsi_7_80 | 225.99 | 4/6 | rsi_28_80 | 202.33 | 0/6 |

Stochastic showed the broadest improvement. Nasdaq 14 with %K versus %D warrants a separate forward test. Its individual result cannot be added to the gold result.

### Selection and coverage

The original replay preserved V2 pass-through for three signals without a matching M5 close (gold 2021 × 1, Nasdaq 2023 × 2). The completeness rule left no eligible full-grid variant. The matched replay dropped these signals for all books. The same leader returned 301.67R versus 208.32R. Even on that sample, zero of 316 passed the four-block checks.

The matched 2021–24 selection chose gold stochastic 21/90 and Nasdaq 48-bar countertrend VWAP without an hour exclusion. In 2025–26 this earned 175.74R versus 252.69R, with DD of 19.36R versus 30.45R. Selecting again each year using only two preceding years gave 203.91R versus 208.32R in 2021–26, with DD of 61.12R versus 69.50R and stress net of 100.17R versus 38.55R. The original rolling run earned 195.53R versus 207.30R. Repeated historical testing does not establish forward profitability.

[Grid run](https://github.com/vazxanana/macro-dashboard/actions/runs/50587248325) · [Early run](https://github.com/vazxanana/macro-dashboard/actions/runs/50587492661) · [Full grid](period-grid.csv) · [Controls, annual selections and early results](period-summary.json)

GRID preserves missing observations. MATCH excludes incomplete opportunities. The 158 one-market variants each run with and without the hourly exclusion. The CSV lists closed count, net, DD and doubled-cost net per window. See [settings](PERIODS.md) and [implementation](periods.mjs) for indicator definitions.
