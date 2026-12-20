# Obsidian trend and volume review

Keep live V3 unchanged. The more consistent finding was lower closed-trade drawdown. All 15 volume-only sensitivity settings reduced it, but only seven increased net R. The 50% volume rule added 7.82R to the VWAP candidate overall and 6.83R in 2025 through 18 December 2026. It lost 10.64R relative to that candidate in 2022.

The two independently selected rules together produced 483.17R with 18.25R drawdown. Trend filtering added only 0.013R beyond the volume rule in the later period. The post-selection peak at 40% volume plus trend gave 485.72R but underperformed the VWAP candidate in 2026. The 50% combination's paired quarterly resampling range for the difference spans −30.17R to +47.29R. It is exploratory, with no adjustment for multiple testing and no unseen forward evidence.

## Method

Use the same expanded inputs as vwap.md and run the ledger with --trend-volume. Run node --test on trend-volume.test.mjs. The VWAP candidate is asserted at 2027 trades, 471.45143R net and 19.48981R maximum closed drawdown. Keep the frozen upstream history and reallocate the single slot after each rejection. Cost stress scores the same admissions.

Use only completed M5, M15 and H1 intervals. Missing or stale intervals do not veto. The relative volume rule skips Nasdaq entries if the latest closed M5 bar has less than half the mean OANDA tick volume of the preceding 20 observations at the same UTC clock time. This is quote activity, not central exchange volume. The ADX rule skips either market if Wilder ADX(14) is at least 25 and rising on M5 and directional movement opposes the trade. Additional tests include MACD(12,26,9), ATR extension and volume with range or momentum.

Each family ranks by 2021–24 double-cost net after requiring at least 80% trade retention, three improved years, higher total net and no deeper maximum drawdown at ordinary and double costs. The three winners were selected separately. Combining the first two and varying settings are follow-up checks. The joint family winner was a different rule, skipping M15 Nasdaq entries stretched at least one ATR from EMA12 on relative volume below 75%. Its later net fell 21.22R.

| Rule | Trades | Net R | DD R | 2× net | 2× DD | Later net | Later DD |
|---|---:|---:|---:|---:|---:|---:|---:|
| VWAP control | 2027 | 471.45 | 19.49 | 389.69 | 20.68 | 289.61 | 14.61 |
| accelerating | 2018 | 476.87 | 19.49 | 395.41 | 20.68 | 289.62 | 14.61 |
| thin | 1881 | 479.27 | 18.25 | 407.92 | 19.21 | 296.44 | 13.52 |
| weakBreak | 1974 | 463.63 | 17.40 | 385.69 | 20.26 | 268.39 | 14.84 |
| Volume + ADX | 1871 | 483.17 | 18.25 | 412.17 | 19.21 | 296.46 | 13.52 |

## Sensitivity across observation counts and relative volume thresholds

| Lookback / threshold / ADX | Trades | Net R | DD R | 2× net | 2× DD | Later net | Later DD |
|---|---:|---:|---:|---:|---:|---:|---:|
| 10 / 40% / False | 1952 | 468.30 | 18.25 | 392.42 | 20.26 | 286.81 | 14.61 |
| 10 / 40% / True | 1942 | 472.20 | 18.25 | 396.66 | 19.62 | 286.82 | 14.61 |
| 10 / 45% / False | 1927 | 475.81 | 18.25 | 401.42 | 19.21 | 289.47 | 14.61 |
| 10 / 45% / True | 1917 | 479.70 | 18.25 | 405.66 | 19.21 | 289.48 | 14.61 |
| 10 / 50% / False | 1902 | 467.36 | 18.25 | 394.54 | 20.14 | 287.99 | 13.52 |
| 10 / 50% / True | 1892 | 471.26 | 18.25 | 398.79 | 20.14 | 288.00 | 13.52 |
| 10 / 55% / False | 1875 | 455.11 | 18.09 | 384.54 | 20.14 | 280.23 | 13.54 |
| 10 / 55% / True | 1865 | 459.01 | 18.09 | 388.79 | 20.14 | 280.24 | 13.54 |
| 10 / 60% / False | 1842 | 454.92 | 18.09 | 387.03 | 20.14 | 273.77 | 15.00 |
| 10 / 60% / True | 1831 | 459.86 | 18.09 | 392.36 | 20.14 | 274.83 | 15.00 |
| 20 / 40% / False | 1930 | 481.82 | 18.25 | 407.25 | 20.26 | 291.02 | 14.61 |
| 20 / 40% / True | 1920 | 485.72 | 18.25 | 411.50 | 19.62 | 291.03 | 14.61 |
| 20 / 45% / False | 1912 | 473.12 | 18.25 | 399.78 | 20.26 | 290.25 | 14.61 |
| 20 / 45% / True | 1902 | 477.02 | 18.25 | 404.03 | 19.62 | 290.26 | 14.61 |
| 20 / 50% / False | 1881 | 479.27 | 18.25 | 407.92 | 19.21 | 296.44 | 13.52 |
| 20 / 50% / True | 1871 | 483.17 | 18.25 | 412.17 | 19.21 | 296.46 | 13.52 |
| 20 / 55% / False | 1850 | 453.46 | 18.25 | 384.53 | 19.21 | 287.12 | 13.52 |
| 20 / 55% / True | 1840 | 457.36 | 18.25 | 388.78 | 19.21 | 287.13 | 13.52 |
| 20 / 60% / False | 1813 | 460.94 | 18.25 | 394.81 | 19.21 | 287.76 | 12.40 |
| 20 / 60% / True | 1802 | 465.88 | 18.25 | 400.15 | 19.21 | 288.81 | 12.40 |
| 40 / 40% / False | 1913 | 477.60 | 18.26 | 404.40 | 20.26 | 291.06 | 14.61 |
| 40 / 40% / True | 1903 | 481.50 | 18.26 | 408.65 | 19.62 | 291.07 | 14.61 |
| 40 / 45% / False | 1897 | 476.45 | 17.96 | 404.30 | 20.25 | 294.55 | 14.61 |
| 40 / 45% / True | 1887 | 480.35 | 17.96 | 408.55 | 19.67 | 294.56 | 14.61 |
| 40 / 50% / False | 1872 | 471.37 | 17.96 | 401.13 | 19.67 | 288.71 | 14.61 |
| 40 / 50% / True | 1862 | 475.27 | 17.96 | 405.38 | 19.67 | 288.73 | 14.61 |
| 40 / 55% / False | 1836 | 479.01 | 18.25 | 411.05 | 19.21 | 288.85 | 13.52 |
| 40 / 55% / True | 1826 | 482.91 | 18.25 | 415.29 | 19.21 | 288.86 | 13.52 |
| 40 / 60% / False | 1811 | 463.56 | 18.25 | 397.23 | 19.21 | 285.25 | 16.12 |
| 40 / 60% / True | 1801 | 467.46 | 18.25 | 401.48 | 19.21 | 285.27 | 16.12 |
