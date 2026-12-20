# Obsidian indicator comparison

[Protocol](INDICATOR-PLAN.md) frozen at f70d9c05f6b5279982f3e8644f4d0d224dea8a01. [GitHub checks](https://github.com/vazxanana/macro-dashboard/actions/runs/50542538872). [Aggregate results](indicator-results.json). The original gold and Nasdaq candle fingerprints and control statistics are checked before accepting a slice.

## Findings

- Gold returned 105.25R when avoiding buys at or above the upper two-standard-deviation band and sells at or below the lower band. The baseline made 62.25R. The difference came from limiting older losses. In 2025–26, the filter earned 145.63R compared with 147.95R for the baseline.
- Nasdaq with the prior VIX close at least 20 returned 64.64R on 1,304 closes, against 33.18R on 3,884 closes. The smaller drawdown came with substantially less time trading. In 2025–26 the filter earned only 66.39R versus 260.16R. It retained only 150 of 1,272 closes in 2023–24, below the 25% minimum, and remained negative in that period.
- These two filters stayed positive over the whole sample when doubling costs, but both lost money at doubled costs in each of the first two eras. Neither met the advance criteria. Reduced exposure alone can lower drawdown. This comparison does not isolate a causal indicator advantage.

## Reading the results

All values are simulated in units of initial trade risk. The replay starts each year flat, excludes open P&L, and groups closed trades by exit for drawdown. Prices come from OANDA five-minute bars. VWAP weights HLC3 by [OANDA price counts](https://developer.oanda.com/rest-live-v20/instrument-df/), a proxy for volume. VIX uses [Cboe daily closes](https://www.cboe.com/tradable_products/vix/vix_historical_data) strictly before the UTC signal date. Standard deviation is the population deviation of 20 completed M5 closes. Direction is evaluated at order placement, including resting limits. Filters run before same-side capacity is assigned. Skipping a trade can free capacity for another rule.

Missing counts are candidate signals without a valid reading. They pass through unchanged, which prevents shortlisting the affected filters. One gold and two Nasdaq signals lacked a technical reading. Gold's sole pullback trade was a missing-data pass-through. There is no evidence for that setup. A year ahead can simply be a year with fewer trades and smaller losses. The cumulative drawdown here spans the full six years and is distinct from the earlier two-year drawdowns.

## Gold

The screen shortlisted no filter. 6341 eligible signals were evaluated.

| Filter | Closed | Net R | Change vs control | Double cost R | Closed DD | Without top two | Years ahead | Missing |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Control | 4833 | 62.25 | 0.00 | -77.80 | 126.84 | 55.44 | — | 0 |
| EMA 20/50 | 3314 | 19.95 | -42.30 | -74.58 | 86.45 | 13.50 | 3/6 | 1 |
| UTC VWAP proxy | 3997 | 83.40 | 21.15 | -38.21 | 107.13 | 76.64 | 3/6 | 1 |
| Stochastic 14/3/3 | 3726 | 59.98 | -2.27 | -55.78 | 113.69 | 53.16 | 2/6 | 1 |
| VIX below 20 | 3196 | 86.88 | 24.63 | -7.90 | 69.80 | 80.12 | 4/6 | 0 |
| VIX at least 20 | 1659 | -20.27 | -82.52 | -66.41 | 95.03 | -25.93 | 2/6 | 0 |
| Avoid chasing 2σ | 3499 | 105.25 | 43.00 | 4.96 | 72.73 | 99.64 | 3/6 | 1 |
| Pullback 1σ | 1 | -1.02 | -63.27 | -1.04 | 1.02 | -1.02 | 4/6 | 1 |
| Breakout 2σ | 1822 | -8.19 | -70.44 | -63.43 | 78.56 | -15.01 | 3/6 | 1 |
| EMA + VWAP + avoid | 2180 | 60.74 | -1.51 | -2.00 | 51.35 | 56.37 | 4/6 | 1 |

| Net R | 2021 | 2022 | 2023 | 2024 | 2025 | 2026 through Dec 18 |
|---|---:|---:|---:|---:|---:|---:|
| Control | -26.38 | -39.56 | -14.65 | -5.11 | 60.91 | 87.03 |
| EMA 20/50 | -0.05 | -24.11 | -20.81 | 8.02 | 22.49 | 34.40 |
| UTC VWAP proxy | -22.78 | -15.55 | -23.69 | 16.24 | 47.90 | 81.29 |
| Stochastic 14/3/3 | -28.29 | -42.55 | -15.97 | -2.92 | 56.83 | 92.87 |
| VIX below 20 | -3.79 | 0.88 | -14.15 | 14.15 | 38.21 | 51.59 |
| VIX at least 20 | -23.40 | -40.71 | 2.44 | -17.28 | 24.64 | 34.05 |
| Avoid chasing 2σ | -30.60 | -2.36 | 6.11 | -13.54 | 75.34 | 70.29 |
| Pullback 1σ | -1.02 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| Breakout 2σ | -7.91 | -30.34 | -29.53 | 16.27 | 14.31 | 29.01 |
| EMA + VWAP + avoid | -11.47 | -4.16 | -0.11 | 7.87 | 21.92 | 46.68 |

| Net R / doubled costs / closed drawdown | 2021–22 | 2023–24 | 2025–26 |
|---|---:|---:|---:|
| Control | -65.94 / -128.96 / 78.96 | -19.76 / -76.25 / 61.97 | 147.95 / 127.42 / 19.45 |
| EMA 20/50 | -24.16 / -67.49 / 38.92 | -12.78 / -50.40 / 58.78 | 56.89 / 43.31 / 31.78 |
| UTC VWAP proxy | -38.33 / -93.37 / 54.28 | -7.45 / -56.69 / 58.14 | 129.18 / 111.84 / 19.49 |
| Stochastic 14/3/3 | -70.84 / -122.71 / 77.46 | -18.89 / -65.55 / 49.32 | 149.71 / 132.48 / 14.67 |
| VIX below 20 | -2.91 / -31.20 / 25.26 | -0.00 / -50.18 / 55.56 | 89.79 / 73.48 / 19.45 |
| VIX at least 20 | -64.12 / -99.36 / 78.23 | -14.84 / -21.38 / 21.73 | 58.69 / 54.33 / 11.67 |
| Avoid chasing 2σ | -32.96 / -78.17 / 42.98 | -7.43 / -47.82 / 52.64 | 145.63 / 130.94 / 17.42 |
| Pullback 1σ | -1.02 / -1.04 / 1.02 | 0.00 / 0.00 / 0.00 | 0.00 / 0.00 / 0.00 |
| Breakout 2σ | -38.25 / -63.03 / 55.19 | -13.26 / -35.41 / 41.08 | 43.32 / 35.01 / 19.13 |
| EMA + VWAP + avoid | -15.63 / -44.61 / 26.22 | 7.76 / -17.33 / 34.97 | 68.61 / 59.94 / 13.22 |

## Nasdaq 100

The screen shortlisted no filter. 4766 eligible signals were evaluated.

| Filter | Closed | Net R | Change vs control | Double cost R | Closed DD | Without top two | Years ahead | Missing |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Control | 3884 | 33.18 | 0.00 | -232.46 | 270.89 | 21.20 | — | 0 |
| EMA 20/50 | 2621 | 62.08 | 28.90 | -113.69 | 164.87 | 50.10 | 3/6 | 2 |
| UTC VWAP proxy | 3031 | 49.95 | 16.77 | -160.45 | 257.24 | 37.97 | 3/6 | 2 |
| Stochastic 14/3/3 | 3574 | 0.77 | -32.41 | -253.66 | 311.63 | -11.22 | 2/6 | 2 |
| VIX below 20 | 2580 | -31.46 | -64.64 | -241.57 | 270.57 | -43.42 | 3/6 | 0 |
| VIX at least 20 | 1304 | 64.64 | 31.46 | 9.11 | 53.47 | 52.66 | 4/6 | 0 |
| Avoid chasing 2σ | 3199 | -17.92 | -51.10 | -227.33 | 269.49 | -29.90 | 3/6 | 2 |
| Pullback 1σ | 133 | 9.80 | -23.38 | 3.39 | 11.85 | 4.39 | 3/6 | 2 |
| Breakout 2σ | 877 | 24.98 | -8.20 | -46.37 | 76.97 | 13.01 | 3/6 | 2 |
| EMA + VWAP + avoid | 1937 | 35.28 | 2.10 | -91.20 | 160.53 | 23.29 | 3/6 | 2 |

| Net R | 2021 | 2022 | 2023 | 2024 | 2025 | 2026 through Dec 18 |
|---|---:|---:|---:|---:|---:|---:|
| Control | -75.20 | 20.34 | -70.97 | -101.15 | 91.61 | 168.55 |
| EMA 20/50 | -52.09 | -5.90 | -8.50 | -65.26 | 56.07 | 137.75 |
| UTC VWAP proxy | -37.23 | -12.75 | -51.89 | -92.43 | 79.57 | 164.68 |
| Stochastic 14/3/3 | -106.09 | -6.19 | -71.52 | -88.81 | 113.94 | 159.44 |
| VIX below 20 | -63.26 | -9.31 | -60.44 | -92.22 | 65.81 | 127.96 |
| VIX at least 20 | -11.94 | 29.65 | -10.53 | -8.93 | 25.80 | 40.60 |
| Avoid chasing 2σ | -82.65 | 38.85 | -64.67 | -130.66 | 93.21 | 128.00 |
| Pullback 1σ | -0.78 | 12.02 | 4.61 | -9.09 | -0.25 | 3.28 |
| Breakout 2σ | 5.39 | -31.12 | -16.53 | 17.95 | -0.35 | 49.65 |
| EMA + VWAP + avoid | -58.12 | 7.91 | -1.56 | -82.48 | 63.84 | 105.69 |

| Net R / doubled costs / closed drawdown | 2021–22 | 2023–24 | 2025–26 |
|---|---:|---:|---:|
| Control | -54.86 / -135.97 / 107.68 | -172.12 / -283.02 / 215.79 | 260.16 / 186.54 / 17.79 |
| EMA 20/50 | -57.99 / -111.53 / 112.08 | -73.76 / -147.27 / 113.78 | 193.83 / 145.11 / 32.99 |
| UTC VWAP proxy | -49.98 / -111.37 / 115.75 | -144.32 / -234.62 / 190.15 | 244.25 / 185.55 / 26.93 |
| Stochastic 14/3/3 | -112.28 / -188.78 / 150.04 | -160.33 / -267.74 / 201.40 | 273.37 / 202.86 / 17.01 |
| VIX below 20 | -72.57 / -118.76 / 102.18 | -152.66 / -255.56 / 175.69 | 193.77 / 132.76 / 20.50 |
| VIX at least 20 | 17.71 / -17.21 / 36.28 | -19.46 / -27.46 / 47.47 | 66.39 / 53.78 / 15.49 |
| Avoid chasing 2σ | -43.80 / -108.01 / 105.94 | -195.34 / -282.55 / 229.15 | 221.21 / 163.23 / 21.81 |
| Pullback 1σ | 11.25 / 9.02 / 7.85 | -4.48 / -7.53 / 9.73 | 3.03 / 1.90 / 5.79 |
| Breakout 2σ | -25.73 / -47.39 / 51.52 | 1.41 / -29.66 / 37.77 | 49.30 / 30.69 / 24.06 |
| EMA + VWAP + avoid | -50.21 / -86.82 / 84.87 | -84.04 / -137.72 / 112.60 | 169.53 / 133.33 / 19.55 |

