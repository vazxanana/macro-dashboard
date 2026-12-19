# Obsidian gold candle replay, 19 December 2026

[Protocol](GOLD-PLAN.md) committed before the comparison at 2dfdad92b68de2474703198881f72e4396396eac. [Successful run](https://github.com/vazxanana/macro-dashboard/actions/runs/50538747331) at 0ebf9e1e39b15ff880f2ab0d29714cb77acad4f9. [Aggregate data and input fingerprints](gold-results.json).

**No alternative passed.** Changing G1 and G3 together to 6R improved the net result every year but increased peak-to-trough loss in each two-year period. Both books lost money across 2021–2024. The 2025–26 figures include years used in developing the strategies. These are exploratory simulations, with annual flat resets and no independent proof of profitability.

## Annual gold returns in R

| Year | Current 2R | 3R | 4R | 6R | 2R without G2 |
|---|---:|---:|---:|---:|---:|
| 2021 | -26.38 | -27.79 | -31.15 | -24.86 | -14.78 |
| 2022 | -39.56 | -35.49 | -38.64 | -37.63 | -58.26 |
| 2023 | -14.65 | -21.25 | -25.22 | -10.08 | -17.92 |
| 2024 | -5.11 | 5.52 | 11.49 | 9.57 | 11.36 |
| 2025 | 60.91 | 77.23 | 83.49 | 91.49 | 34.46 |
| 2026 | 87.03 | 96.46 | 100.63 | 102.42 | 89.25 |
| Total | 62.25 | 94.69 | 100.60 | 130.91 | 44.10 |
| At double costs | -77.80 | -41.60 | -34.48 | -3.79 | -57.95 |

G2 stays at 2R when enabled. The last year covers January 1 through December 18 UTC inclusive. Warm-up starts on December 1 before each year. Across six years the control closed 4833 trades and the 6R alternative closed 4568. Each had 7 open records excluded from realized P&L across resets. Results assume 0.20 USD per ounce in round-trip costs, then 0.40 USD for the stress case. These amounts exclude financing and additional execution costs. Each fill carries equal R.

The 6R book loses 3.79R at double costs. Its historical average gain is only 0.0287R per closed trade. An extra 0.0287R in uniform friction would approximately erase that gain with fills held fixed. The 2R gain is 0.0129R per closed trade.

## Period checks

| Period | Targets | Net | Double costs | Closed drawdown | Without best two |
|---|---|---:|---:|---:|---:|
| 2021–2022 | R2 | -65.94 | -128.96 | 78.96 | -71.40 |
| 2021–2022 | R3 | -63.27 | -124.78 | 74.99 | -69.28 |
| 2021–2022 | R4 | -69.79 | -130.89 | 82.28 | -78.76 |
| 2021–2022 | R6 | -62.50 | -123.58 | 86.35 | -74.45 |
| 2021–2022 | noG2 | -73.04 | -119.53 | 90.37 | -78.50 |
| 2023–2024 | R2 | -19.76 | -76.25 | 61.97 | -23.74 |
| 2023–2024 | R3 | -15.73 | -70.65 | 61.61 | -22.23 |
| 2023–2024 | R4 | -13.73 | -68.00 | 68.90 | -21.70 |
| 2023–2024 | R6 | -0.51 | -54.50 | 67.75 | -12.45 |
| 2023–2024 | noG2 | -6.56 | -47.20 | 44.17 | -10.54 |
| 2025–2026 | R2 | 147.95 | 127.42 | 19.45 | 141.19 |
| 2025–2026 | R3 | 173.69 | 153.83 | 19.92 | 166.83 |
| 2025–2026 | R4 | 184.12 | 164.42 | 19.80 | 176.05 |
| 2025–2026 | R6 | 193.92 | 174.29 | 20.75 | 181.93 |
| 2025–2026 | noG2 | 123.71 | 108.78 | 18.92 | 116.95 |

## Monthly gold returns for 2026

| UTC entry month | Current 2R | 3R | 4R | 6R | 2R without G2 |
|---|---:|---:|---:|---:|---:|
| 1 | 21.97 | 14.68 | 14.43 | 16.59 | 21.14 |
| 2 | 2.99 | 3.41 | 4.41 | 3.20 | 5.78 |
| 3 | 13.34 | 12.83 | 9.65 | 10.82 | 8.17 |
| 4 | 5.88 | 14.95 | 17.41 | 16.95 | 1.39 |
| 5 | 5.99 | 2.69 | 5.42 | 4.75 | 10.46 |
| 6 | 14.20 | 17.78 | 17.02 | 19.68 | 18.30 |
| 7 | 3.86 | 2.85 | 4.61 | 4.49 | 7.29 |
| 8 | -1.32 | 1.13 | 0.33 | 2.33 | -2.32 |
| 9 | 10.21 | 10.59 | 11.05 | 10.59 | 7.81 |
| 10 | -11.99 | -11.19 | -11.07 | -12.02 | -6.88 |
| 11 | 15.30 | 17.55 | 17.48 | 16.06 | 15.91 |
| 12 | 6.60 | 9.18 | 9.88 | 8.98 | 2.21 |

October's 2R book closed 86 trades. G1 lost 14.53R on 36 trades, G2 lost 4.82R on 26 and G3 made 7.37R on 24. Moving to 6R changed the total from −11.99R to −12.02R. The failure was concentrated in entries from the engulf-failure rule. Dropping G2 helped in October but reduced 2025 results. Removing one rule changes which signals can fill.

The earlier monthly replay worked from saved trades with mixed historical gold exits. This analysis regenerates entries from five-minute candles and runs only gold. An exit occupies its side until the end of the bar. Recomputed capacity, signal history and time boundaries can all change the figures. Monthly totals group completed positions by entry time. Monthly drawdown in the JSON is calculated within each entry cohort.

## Reproduction

Run the read-only Obsidian gold candle replay workflow, or run `node research/edge/obsidian-paper-v2/gold.mjs year 2021` from repository root for each year through 2026, then `node research/edge/obsidian-paper-v2/gold.mjs report`. Compare the six coverage hashes before comparing totals. The calculation uses OANDA XAU_USD five-minute OHLC from the site's bars endpoint. The data checks reject malformed candles, non-increasing times and gaps longer than five days, but cannot prove the absence of all missing intraday bars. No live orders, settings or account state are used.
