# Obsidian target and volatility comparison

[Fixed plan](FILTERS-PLAN.md) at 41056723a2c4ae3404a6deb84e8eef6d57f242d6. [Verified workflow](https://github.com/vazxanana/macro-dashboard/actions/runs/50543483207) at 38e8e9650b752fcc0aeea9575940c77fa42d40ee. [Raw summary](filter-results.json).

## Interpretation

No variant passed the three-period screen. Keep all settings in research. These six years have been examined repeatedly, so the top result is especially susceptible to selection bias.

- **Gold**. A 6R target on G1 and G3 combined with a 2σ entry restriction produced 159.99R, with 69.43R of closed drawdown. Widening the band to 2.5σ added 7.53R but added 37.88R of drawdown. The 2σ variant lost 23.88R in 2021–22 and earned 168.92R in 2025–26. It also trailed the 2026 control by 15.91R. Switching between 6R and 2R on extended entries underperformed simply skipping the extended entries in this sample.
- **Nasdaq 100**. The highest net total, 117.98R, came from accepting either an upper-quartile VIX reading or an aligned EMA trend and excluding 09 UTC L8 entries. The doubled-cost result was −67.02R. The strategy lost 100.68R across 2021–24 at ordinary costs and earned 218.66R in 2025–26. The simple L8 exclusion alone performed better in those last two years at 273.41R.
- **Stability**. The 2σ gold version stayed positive at double costs over the entire period, but both earlier two-year blocks were negative at that cost. On Nasdaq the simple VIX ≥20 filter achieved positive full-period doubled-cost R with fewer closes. It also surrendered much of the recent return.

## Methods

All returns are simulated units of initial risk after modelled round-trip costs. The prior [gold](GOLD-PLAN.md) and [Nasdaq](NASDAQ-PLAN.md) replay assumptions apply, including annual flat resets and the cutoff after December 18, 2026 UTC. Drawdown uses closed trades only. The six-year drawdown series carries forward cumulative results across year boundaries. Input candle hashes and prior controls were checked before the comparison. The adaptive gold engine reproduced both constant target books trade by trade before applying its signal-dependent target. G2 always uses 2R.

The price filter uses the direction-adjusted distance from the 20-close M5 mean in population standard deviations at signal time. For a buy it rejects prices at or above the upper band and for a sell it rejects prices at or below the lower band. The adaptive rule shortens the target to 2R on those signals instead. Missing readings keep the existing trade in the filtered book, or use 2R in the adaptive book.

VIX uses the latest [Cboe daily close](https://www.cboe.com/tradable_products/vix/vix_historical_data) strictly before the UTC signal date, at most five calendar days old. Rising and falling compare against five observations earlier. Upper quartile uses the 189th sorted value among the preceding 252 observations, excluding the observation being ranked. EMA alignment compares 20 and 50 completed-bar exponential averages in the direction of the order. The L8 exclusion removes entries from 09:00 through 09:59 UTC only. The filters never read future bars while a limit order is resting.

Matched Δ subtracts the annual control net scaled to the same number of closes, summed over years. It is descriptive and does not adjust for trade duration or changing market exposure. Missing counts refer to signal readings, including candidates that may subsequently be blocked. Rounding can create differences of 0.01R. No live trading, broker settings or position sizes are changed.

## Gold

| Rule | Closed | Net | Double cost | Drawdown | Without top two | Matched Δ | Missing |
|---|---:|---:|---:|---:|---:|---:|---:|
| Control | 4833 | 62.25 | -77.80 | 126.84 | 55.44 | 0.00 | 0 |
| 2R below 1.5σ | 2043 | 55.93 | -2.29 | 50.79 | 51.56 | 28.01 | 1 |
| 2R below 2σ | 3499 | 105.25 | 4.96 | 72.73 | 99.64 | 60.12 | 1 |
| 2R below 2.5σ | 4385 | 101.19 | -25.03 | 104.31 | 94.38 | 43.90 | 1 |
| 2R below 3σ | 4715 | 66.20 | -69.60 | 120.00 | 59.39 | 5.67 | 1 |
| 6R | 4568 | 130.91 | -3.79 | 134.20 | 118.92 | 73.15 | 0 |
| 6R below 1.5σ | 1977 | 31.68 | -25.23 | 63.34 | 19.72 | 4.95 | 1 |
| 6R below 2σ | 3360 | 159.99 | 62.49 | 69.43 | 148.01 | 116.90 | 1 |
| 6R below 2.5σ | 4156 | 167.52 | 45.90 | 107.30 | 155.53 | 114.52 | 1 |
| 6R below 3σ | 4454 | 122.14 | -8.51 | 119.08 | 110.15 | 66.35 | 1 |
| Adaptive target | 4660 | 101.83 | -34.44 | 131.47 | 89.84 | 41.55 | 1 |

| Net R | 2021 | 2022 | 2023 | 2024 | 2025 | 2026 through Dec 18 |
|---|---:|---:|---:|---:|---:|---:|
| Control | -26.38 | -39.56 | -14.65 | -5.11 | 60.91 | 87.03 |
| 2R below 1.5σ | -15.44 | -14.12 | 1.31 | 5.68 | 45.23 | 33.27 |
| 2R below 2σ | -30.60 | -2.36 | 6.11 | -13.54 | 75.34 | 70.29 |
| 2R below 2.5σ | -19.87 | -40.76 | 6.66 | -5.22 | 62.24 | 98.15 |
| 2R below 3σ | -28.54 | -41.86 | -3.08 | -13.77 | 61.51 | 91.94 |
| 6R | -24.86 | -37.63 | -10.08 | 9.57 | 91.49 | 102.42 |
| 6R below 1.5σ | -32.51 | -17.01 | 4.07 | -0.38 | 39.87 | 37.64 |
| 6R below 2σ | -22.61 | -1.27 | 11.53 | 3.43 | 97.80 | 71.12 |
| 6R below 2.5σ | -15.30 | -37.79 | 9.73 | 3.72 | 94.89 | 112.27 |
| 6R below 3σ | -29.11 | -38.73 | 4.32 | -0.81 | 85.89 | 100.58 |
| Adaptive target | -15.75 | -42.85 | -3.40 | -1.55 | 78.41 | 86.98 |

| Net / double cost / drawdown | 2021–22 | 2023–24 | 2025–26 |
|---|---:|---:|---:|
| Control | -65.94 / -128.96 / 78.96 | -19.76 / -76.25 / 61.97 | 147.95 / 127.42 / 19.45 |
| 2R below 1.5σ | -29.57 / -55.33 / 37.39 | 7.00 / -16.70 / 34.68 | 78.50 / 69.74 / 14.99 |
| 2R below 2σ | -32.96 / -78.17 / 42.98 | -7.43 / -47.82 / 52.64 | 145.63 / 130.94 / 17.42 |
| 2R below 2.5σ | -60.63 / -117.77 / 70.56 | 1.44 / -48.89 / 60.81 | 160.38 / 141.63 / 17.40 |
| 2R below 3σ | -70.40 / -131.29 / 78.65 | -16.85 / -71.85 / 68.52 | 153.45 / 133.53 / 17.43 |
| 6R | -62.50 / -123.58 / 86.35 | -0.51 / -54.50 / 67.75 | 193.92 / 174.29 / 20.75 |
| 6R below 1.5σ | -49.52 / -74.68 / 57.27 | 3.69 / -19.53 / 34.56 | 77.51 / 68.98 / 16.35 |
| 6R below 2σ | -23.88 / -67.74 / 52.24 | 14.96 / -24.39 / 44.19 | 168.92 / 154.62 / 18.61 |
| 6R below 2.5σ | -53.08 / -108.50 / 75.52 | 13.45 / -34.84 / 62.81 | 207.16 / 189.25 / 17.78 |
| 6R below 3σ | -67.84 / -126.98 / 81.93 | 3.50 / -48.98 / 63.39 | 186.47 / 167.45 / 18.72 |
| Adaptive target | -58.60 / -120.15 / 88.44 | -4.96 / -59.61 / 68.74 | 165.39 / 145.33 / 19.00 |

## Nasdaq 100

| Rule | Closed | Net | Double cost | Drawdown | Without top two | Matched Δ | Missing |
|---|---:|---:|---:|---:|---:|---:|---:|
| Control | 3884 | 33.18 | -232.46 | 270.89 | 21.20 | 0.00 | 0 |
| VIX ≥20 | 1304 | 64.64 | 9.11 | 53.47 | 52.66 | 24.04 | 0 |
| VIX rising | 1797 | 17.44 | -94.75 | 105.42 | 5.46 | -10.95 | 0 |
| VIX upper quartile | 936 | 34.07 | -4.05 | 94.10 | 22.08 | -21.96 | 0 |
| VIX ≥20 or EMA | 3060 | 75.52 | -119.85 | 159.58 | 63.54 | 38.89 | 2 |
| Upper quartile or EMA | 2944 | 83.45 | -106.15 | 154.64 | 71.46 | 45.65 | 2 |
| VIX ≥20 or falling | 2781 | 19.28 | -161.82 | 199.94 | 7.29 | -11.11 | 0 |
| Upper quartile or falling | 2673 | 5.04 | -171.43 | 205.74 | -6.95 | -35.22 | 0 |
| Skip L8 at 09 UTC | 3820 | 76.33 | -183.31 | 236.41 | 64.34 | 43.96 | 0 |
| VIX ≥20 or EMA, skip L8 at 09 | 3012 | 110.83 | -80.21 | 137.27 | 98.85 | 74.93 | 2 |
| Upper quartile or EMA, skip L8 at 09 | 2893 | 117.98 | -67.02 | 129.07 | 105.99 | 80.84 | 2 |

| Net R | 2021 | 2022 | 2023 | 2024 | 2025 | 2026 through Dec 18 |
|---|---:|---:|---:|---:|---:|---:|
| Control | -75.20 | 20.34 | -70.97 | -101.15 | 91.61 | 168.55 |
| VIX ≥20 | -11.94 | 29.65 | -10.53 | -8.93 | 25.80 | 40.60 |
| VIX rising | -49.97 | 20.05 | -20.09 | -32.70 | 40.59 | 59.56 |
| VIX upper quartile | -7.26 | 42.70 | -12.19 | -59.27 | 33.88 | 36.21 |
| VIX ≥20 or EMA | -64.74 | 21.34 | -18.43 | -66.83 | 67.45 | 136.74 |
| Upper quartile or EMA | -61.60 | 34.36 | -16.21 | -78.21 | 68.35 | 136.75 |
| VIX ≥20 or falling | -39.00 | 23.76 | -68.04 | -78.47 | 63.05 | 117.98 |
| Upper quartile or falling | -29.30 | 26.38 | -55.42 | -112.81 | 68.10 | 108.10 |
| Skip L8 at 09 UTC | -70.77 | 25.57 | -63.23 | -88.65 | 102.46 | 170.95 |
| VIX ≥20 or EMA, skip L8 at 09 | -62.58 | 26.56 | -15.19 | -59.74 | 79.65 | 142.13 |
| Upper quartile or EMA, skip L8 at 09 | -60.49 | 39.59 | -12.97 | -66.81 | 80.56 | 138.10 |

| Net / double cost / drawdown | 2021–22 | 2023–24 | 2025–26 |
|---|---:|---:|---:|
| Control | -54.86 / -135.97 / 107.68 | -172.12 / -283.02 / 215.79 | 260.16 / 186.54 / 17.79 |
| VIX ≥20 | 17.71 / -17.21 / 36.28 | -19.46 / -27.46 / 47.47 | 66.39 / 53.78 / 15.49 |
| VIX rising | -29.92 / -60.80 / 67.77 | -52.79 / -101.97 / 77.18 | 100.15 / 68.02 / 20.91 |
| VIX upper quartile | 35.44 / 24.57 / 19.05 | -71.47 / -82.78 / 76.32 | 70.09 / 54.16 / 17.56 |
| VIX ≥20 or EMA | -43.40 / -109.68 / 91.44 | -85.26 / -161.16 / 124.51 | 204.19 / 150.99 / 21.15 |
| Upper quartile or EMA | -27.23 / -84.38 / 88.78 | -94.42 / -172.74 / 135.34 | 205.10 / 150.97 / 21.15 |
| VIX ≥20 or falling | -15.24 / -80.24 / 70.03 | -146.51 / -213.79 / 184.46 | 181.03 / 132.21 / 16.37 |
| Upper quartile or falling | -2.93 / -58.87 / 66.58 | -168.23 / -237.08 / 199.45 | 176.19 / 124.53 / 17.56 |
| Skip L8 at 09 UTC | -45.20 / -124.81 / 97.57 | -151.88 / -260.77 / 196.63 | 273.41 / 202.27 / 17.79 |
| VIX ≥20 or EMA, skip L8 at 09 | -36.02 / -101.06 / 82.89 | -74.93 / -149.45 / 115.25 | 221.78 / 170.30 / 19.97 |
| Upper quartile or EMA, skip L8 at 09 | -20.90 / -76.86 / 81.99 | -79.78 / -156.46 / 121.78 | 218.66 / 166.30 / 19.97 |
