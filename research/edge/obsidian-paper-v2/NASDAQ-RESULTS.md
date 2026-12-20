# Obsidian Nasdaq 100 replay, 19 December 2026

[Protocol](NASDAQ-PLAN.md) frozen in 33468815164e6931944634c7fc824973fecb3d83. [Verified six-year workflow](https://github.com/vazxanana/macro-dashboard/actions/runs/50540537696) at f3fbaacf54cc07d39bd447bb2eb84d5df475178d. [Full aggregate results and candle fingerprints](nasdaq-results.json).

**No challenger passed all three periods.** The most consistent change was the 09 UTC L8 exclusion. Its advantage of 43.15R covered six years, including both earlier losing periods. It still lost 197.09R across 2021–24 at modelled costs. The hour was identified in prior research on overlapping data. Treat this as replication on a different simulation of the same years, not an independent forward result.

This is the four-rule Nasdaq research book. The targets are F1 3R, L8 6R, L9 2R and M1 4R. M1 here is a five-minute limit rule. The noM1 column isolates the three rules from the earlier tracker. No account-specific settings are included. Years start flat after December warm-up. Exit candles hold capacity until the next candle, and open trades contribute no realised P&L. 2026 ends on December 18 UTC inclusive. All results are in risk units, R.

## Annual results

| Year | Current | Skip L8 09 UTC | Without F1 | Uniform 6R | Without M1 | Current drawdown | Skip-hour drawdown |
|---|---:|---:|---:|---:|---:|---:|---:|
| 2021 | -75.20 | -70.77 | -47.29 | -77.08 | -57.67 | 94.85 | 85.35 |
| 2022 | 20.34 | 25.57 | 40.03 | 38.08 | 7.93 | 44.06 | 41.98 |
| 2023 | -70.97 | -63.23 | -56.29 | -71.76 | -57.26 | 112.12 | 104.38 |
| 2024 | -101.15 | -88.65 | -77.62 | -85.29 | -102.09 | 139.93 | 129.61 |
| 2025 | 91.61 | 102.46 | 84.84 | 90.44 | 71.83 | 17.79 | 17.79 |
| 2026 | 168.55 | 170.95 | 165.53 | 189.34 | 137.79 | 12.69 | 11.67 |

## Full comparison

| Variant | Closed | Winners | Net R | Twice costs | Change vs control |
|---|---:|---:|---:|---:|---:|
| current | 3884 | 1235 | 33.18 | -232.46 | 0.00 |
| R2 | 3994 | 1560 | -100.62 | -374.35 | -133.80 |
| R3 | 3913 | 1352 | -3.80 | -271.94 | -36.97 |
| R4 | 3872 | 1228 | -31.22 | -295.46 | -64.39 |
| R6 | 3819 | 1126 | 83.73 | -177.16 | 50.55 |
| skip09 | 3820 | 1231 | 76.33 | -183.31 | 43.15 |
| noF1 | 3322 | 1114 | 109.21 | -107.12 | 76.03 |
| noL8 | 2562 | 1008 | 23.51 | -117.35 | -9.67 |
| noL9 | 3426 | 958 | 48.06 | -224.41 | 14.88 |
| noM1 | 3135 | 883 | 0.52 | -228.98 | -32.65 |

Each alternative reruns capacity after skipped signals. Uniform targets also regenerate rule entries. Removing F1 improves all of 2021–24 but gives up 9.78R across 2025–26. Uniform 6R helps in 2026 yet trails the control in 2021, 2023 and 2025. None is profitable over the full period with doubled costs.

## Period stress checks

| Period | Variant | Closed | Net | Double cost | Drawdown | Without top two |
|---|---|---:|---:|---:|---:|---:|
| 2021–2022 | current | 1347 | -54.86 | -135.97 | 107.68 | -66.83 |
| 2021–2022 | R2 | 1378 | -78.10 | -160.87 | 86.49 | -82.80 |
| 2021–2022 | R3 | 1353 | -67.57 | -149.03 | 96.20 | -73.55 |
| 2021–2022 | R4 | 1344 | -75.03 | -155.67 | 123.84 | -83.01 |
| 2021–2022 | R6 | 1327 | -39.00 | -118.60 | 110.89 | -50.98 |
| 2021–2022 | skip09 | 1331 | -45.20 | -124.81 | 97.57 | -57.17 |
| 2021–2022 | noF1 | 1167 | -7.27 | -74.41 | 79.23 | -19.24 |
| 2021–2022 | noL8 | 881 | -54.26 | -96.43 | 80.73 | -62.18 |
| 2021–2022 | noL9 | 1182 | -94.29 | -176.49 | 156.54 | -106.26 |
| 2021–2022 | noM1 | 1093 | -49.75 | -120.15 | 104.37 | -61.72 |
| 2023–2024 | current | 1272 | -172.12 | -283.02 | 215.79 | -184.05 |
| 2023–2024 | R2 | 1307 | -158.17 | -272.46 | 183.86 | -162.21 |
| 2023–2024 | R3 | 1280 | -154.70 | -266.56 | 184.90 | -161.79 |
| 2023–2024 | R4 | 1267 | -171.20 | -281.37 | 198.19 | -179.41 |
| 2023–2024 | R6 | 1256 | -157.05 | -266.54 | 193.09 | -168.99 |
| 2023–2024 | skip09 | 1250 | -151.88 | -260.77 | 196.63 | -163.81 |
| 2023–2024 | noF1 | 1084 | -133.90 | -222.16 | 186.86 | -145.83 |
| 2023–2024 | noL8 | 823 | -80.52 | -139.01 | 94.79 | -88.55 |
| 2023–2024 | noL9 | 1123 | -139.85 | -254.32 | 172.62 | -151.78 |
| 2023–2024 | noM1 | 1037 | -159.35 | -257.19 | 199.79 | -171.28 |
| 2025–2026 | current | 1265 | 260.16 | 186.54 | 17.79 | 248.18 |
| 2025–2026 | R2 | 1309 | 135.65 | 58.98 | 26.92 | 131.66 |
| 2025–2026 | R3 | 1280 | 218.47 | 143.65 | 19.71 | 212.49 |
| 2025–2026 | R4 | 1261 | 215.01 | 141.58 | 17.98 | 207.03 |
| 2025–2026 | R6 | 1236 | 279.78 | 207.98 | 23.94 | 267.80 |
| 2025–2026 | skip09 | 1239 | 273.41 | 202.27 | 17.79 | 261.43 |
| 2025–2026 | noF1 | 1071 | 250.38 | 189.45 | 21.75 | 238.39 |
| 2025–2026 | noL8 | 858 | 158.30 | 118.09 | 13.83 | 150.37 |
| 2025–2026 | noL9 | 1121 | 282.20 | 206.40 | 20.01 | 270.22 |
| 2025–2026 | noM1 | 1005 | 209.62 | 148.36 | 18.25 | 197.64 |

## 2026 by UTC entry month

| Month | Current | Skip L8 09 UTC | No F1 | Uniform 6R | No M1 |
|---|---:|---:|---:|---:|---:|
| 1 | 13.30 | 11.24 | 3.90 | 10.74 | 12.83 |
| 2 | 18.19 | 18.19 | 21.91 | 14.88 | 18.99 |
| 3 | 15.63 | 15.63 | 19.46 | 13.92 | 10.59 |
| 4 | 2.17 | 2.17 | 8.62 | 7.80 | -0.37 |
| 5 | 22.17 | 22.17 | 16.51 | 27.22 | 25.33 |
| 6 | 15.26 | 16.35 | 12.77 | 20.41 | 12.50 |
| 7 | 31.82 | 33.94 | 32.81 | 46.69 | 24.72 |
| 8 | 8.11 | 9.19 | 13.61 | 10.93 | 3.32 |
| 9 | 21.70 | 21.70 | 19.03 | 17.68 | 14.63 |
| 10 | 6.34 | 3.38 | 2.88 | 16.56 | 4.67 |
| 11 | 8.98 | 11.06 | 10.73 | -1.38 | 3.34 |
| 12 | 4.89 | 5.94 | 3.30 | 3.89 | 7.24 |

The hour exclusion hurt January and October. October’s 58 current-book closes netted 6.34R. F1 contributed 3.46R, L8 1.59R, L9 −0.38R and M1 1.68R. A higher annual total does not imply a benefit every month.

## Reproduction and limits

Run the Obsidian nasdaq candle replay workflow, or run `node research/edge/obsidian-paper-v2/nasdaq.mjs year 2021` for each year through 2026 followed by `node research/edge/obsidian-paper-v2/nasdaq.mjs report`. Compare coverage fingerprints before comparing totals. These are OANDA NAS100_USD five-minute candles, not CME futures fills. The feed checks reject invalid candles, duplicates and gaps above five days. Smaller gaps may remain. Modelled costs are 0.000054 times price per round trip, divided by initial risk distance. No additional financing, spread variation, slippage, broker sizing or execution latency is simulated. The earlier desk-record replay used a different cohort and timing model. All years have been examined in prior research. No account or order changes.
