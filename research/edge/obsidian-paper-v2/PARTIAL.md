# Partial profit-taking on Obsidian V2

[Replay run](https://github.com/vazxanana/macro-dashboard/actions/runs/50605237995) · [Implementation](partial.mjs) · [Results](partial-results.jsonl) · [Ranking](partial-ranking.json)

Keep the existing exits for the [stochastic plus 20-trade shadow experiment](CARRY.md). No change to production. All 36 variants returned less than holding the full position in 2021–18 December 2026 at ordinary and doubled costs. Eleven reduced realized drawdown at ordinary costs. The baseline also had the highest net on 2015–26 at ordinary costs. Prior studies have examined this history.

## Selection

Select the highest doubled-cost net on 2015–20 among rules with ordinary drawdown no higher than the unmodified control, including the control. The winner on both samples took half off after a closing peak of at least 2R followed by a 0.5R retracement. Its training stress loss was 47.12R versus 82.58R for the control. In 2021–26 its ordinary net fell 80.34R short and its drawdown rose 11.36R. Removing incomplete signals gave 270.14R versus 347.44R. The control still lost 15.12R in 2015–17, or 91.05R under doubled costs.

## Original sample

Net and maximum realized drawdown (DD) in initial risk units. Recent starts in 2021 and full starts in 2015. The remaining rows after the control are sorted by recent net, for comparison only.

| Trigger | Fraction | Market | Recent net | DD | Double net | Double DD | Full net | Full DD |
|---|---:|---|---:|---:|---:|---:|---:|---:|
| control | 0 | both | 353.40 | 30.44 | 254.33 | 35.10 | 406.58 | 69.15 |
| take3 | 0.25 | gold | 345.55 | 33.64 | 249.59 | 34.44 | 389.27 | 71.55 |
| pull2 | 0.25 | gold | 345.31 | 30.45 | 243.04 | 38.80 | 388.09 | 69.79 |
| pull3 | 0.25 | gold | 342.37 | 34.85 | 244.74 | 34.31 | 388.36 | 67.93 |
| take2 | 0.25 | gold | 342.18 | 28.46 | 246.38 | 37.62 | 397.05 | 71.01 |
| pull2 | 0.25 | nasdaq | 335.09 | 31.96 | 234.94 | 34.94 | 389.85 | 60.98 |
| pull3 | 0.5 | gold | 334.90 | 34.88 | 236.82 | 34.70 | 378.21 | 69.83 |
| take3 | 0.25 | nasdaq | 332.99 | 29.90 | 219.21 | 37.13 | 395.93 | 58.77 |
| take3 | 0.5 | gold | 332.28 | 35.54 | 243.94 | 35.98 | 375.34 | 72.19 |
| pull3 | 0.25 | nasdaq | 330.14 | 29.78 | 239.01 | 35.75 | 386.34 | 65.39 |
| pull2 | 0.25 | both | 327.78 | 33.16 | 223.65 | 38.64 | 372.14 | 61.62 |
| take2 | 0.25 | nasdaq | 326.95 | 27.08 | 224.53 | 36.43 | 367.93 | 61.02 |
| take3 | 0.25 | both | 326.71 | 34.29 | 214.70 | 36.47 | 381.21 | 60.15 |
| pull1 | 0.25 | gold | 324.87 | 39.34 | 225.78 | 35.93 | 362.49 | 66.95 |
| take2 | 0.5 | gold | 324.39 | 28.41 | 213.21 | 40.37 | 380.14 | 70.84 |
| take1 | 0.25 | gold | 323.95 | 42.57 | 230.83 | 37.29 | 383.61 | 57.82 |
| pull2 | 0.5 | nasdaq | 319.93 | 31.00 | 195.13 | 36.26 | 381.09 | 51.15 |
| take1 | 0.25 | nasdaq | 319.27 | 28.84 | 227.79 | 35.11 | 358.46 | 54.17 |
| pull3 | 0.25 | both | 319.11 | 34.19 | 229.41 | 34.95 | 368.12 | 64.17 |
| take2 | 0.25 | both | 317.70 | 26.93 | 216.80 | 38.63 | 360.39 | 62.88 |
| take3 | 0.5 | nasdaq | 315.15 | 38.22 | 186.42 | 33.43 | 381.45 | 51.26 |
| pull1 | 0.5 | gold | 314.17 | 41.78 | 209.92 | 32.05 | 360.73 | 58.31 |
| pull3 | 0.5 | nasdaq | 311.91 | 35.34 | 212.50 | 35.20 | 385.23 | 48.70 |
| pull1 | 0.25 | nasdaq | 311.72 | 28.75 | 238.17 | 33.26 | 347.77 | 59.52 |
| pull2 | 0.5 | gold | 303.90 | 39.90 | 207.56 | 41.33 | 351.67 | 70.70 |
| pull1 | 0.5 | nasdaq | 301.26 | 31.71 | 183.80 | 35.37 | 329.35 | 54.20 |
| take3 | 0.5 | both | 298.74 | 44.51 | 180.27 | 34.31 | 358.42 | 52.03 |
| pull3 | 0.5 | both | 293.23 | 40.98 | 197.73 | 34.79 | 356.68 | 50.09 |
| take1 | 0.25 | both | 290.40 | 41.46 | 201.96 | 37.30 | 338.96 | 41.46 |
| take2 | 0.5 | nasdaq | 288.61 | 27.46 | 172.97 | 44.35 | 326.58 | 52.19 |
| pull1 | 0.25 | both | 283.56 | 39.18 | 208.40 | 36.13 | 305.95 | 55.83 |
| take1 | 0.5 | gold | 276.59 | 49.62 | 192.91 | 41.67 | 337.29 | 49.62 |
| pull2 | 0.5 | both | 273.06 | 41.79 | 149.31 | 42.49 | 327.35 | 51.07 |
| take1 | 0.5 | nasdaq | 270.44 | 27.47 | 191.68 | 36.27 | 297.05 | 47.89 |
| take2 | 0.5 | both | 264.93 | 26.04 | 132.99 | 49.99 | 299.97 | 53.52 |
| pull1 | 0.5 | both | 259.32 | 45.46 | 140.62 | 40.02 | 285.36 | 45.46 |
| take1 | 0.5 | both | 199.82 | 46.25 | 129.57 | 44.33 | 241.66 | 46.25 |

## Simulation

- Take signals on the first eligible M5 close at or above the numeric threshold in R. Pull signals require a closing peak at least that high, then a loss of at least 0.5R from the peak while still above entry in signed R.
- Execute once at the next contiguous M5 open. Give the original order priority if the open is at or beyond the stop or target. Keep the remaining position until its original exit. Entry bars matched for all opportunities. Four unresolved year-end opportunities per sample get no realized credit.
- Add 10% of the original round-trip charge for a split exit. This is a modeling assumption. Aggregate both legs at final close for drawdown, monthly results and shadow decisions. Intratrade drawdown and earlier partial cash flows are outside the calculation.
- Recalculate shadow decisions independently under doubled costs with the last 20 closed outcomes per market. Shadow history carries across January. The underlying opportunity generation and shared portfolio restart annually.
- Books preserves prior coverage handling. Matched excludes incomplete signals. Metrics arrays are count, net and realized DD. Blocks cover 2015–17, 2018–20, 2021–22, 2023–24 and 2025–26. Monthly rows start in January 2015. Run `node partial-rank.mjs` here to reproduce the ranking.
