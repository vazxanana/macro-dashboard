# V3 shared-slot replay

Keep V3 unchanged. The highest historical net came from blocking an opposite-direction entry in the same market at the exact timestamp a position closed, plus skipping Nasdaq entries opposed by Big Candle Fade over the preceding 60 minutes. Only completed signal bars count. Removing 52 trades and admitting 10 replacements increased net by 25.64R. Annual changes from 2021 to 18 December 2026 were +0.17, +1.07, +4.65, +1.33, +14.98 and +3.45R. Excluding the strongest entry quarter left +18.47R. Drawdown rose by 0.94R. Moving to 75 minutes cut the gain to 12.81R.

This is exploratory. The desk and windows were informed by earlier work on the same history. The 20,000 paired random sign trials use common signs across policies on 24 quarterly net differences grouped by entry time. Each policy sum is divided by the Euclidean norm of its quarterly differences and compared with the largest statistic in each trial. This assumes independent symmetric quarter differences and adjusts only for these 55 alternatives. The lowest adjusted one-sided p was 0.177. The separate percentile ranges in the JSON output are unadjusted. No prospective evidence is claimed.

## Reproduction

Run the ledger with --allocation from the repository root using the original 14 period files and the six Nasdaq signals files documented in intraday.md. Run node --test on allocation.test.mjs. The control must match the frozen trades in order. Single capacity, shadow history, annual resets and closed-trade drawdown follow V3. Double-cost results rescore the same admissions. Position scaling assumes proportional costs.

Priority applies only to simultaneous candidates. Cooldowns are minutes after close, excluding the upper boundary. Repeat and reverse refer to the same market. Switch means a different market. Win and loss use results strictly before entry. Rule, direction and both refer to negative 20-trade shadow sums by rule and rule plus direction. Cooling and recovering test negative market sums over 10 and 40 trades respectively. Flip applies the immediate reversal veto to the named market or both. Big adds the Nasdaq opposition window in minutes. All entries below are portfolio results in R except counts and adjusted p.

| Policy | Trades | Net | DD | 2× net | 2× DD | Δ 2021–24 | Δ 2025–26 | Adjusted p |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| control | 2175 | 405.52 | 21.50 | 319.10 | 25.80 | 0.00 | 0.00 | 1 |
| Nasdaq first | 2175 | 406.21 | 21.50 | 319.63 | 26.81 | -2.34 | 3.03 | 1 |
| Lower cost first | 2173 | 409.12 | 21.50 | 323.09 | 25.80 | 3.60 | 0.00 | 0.973 |
| Stronger history first | 2175 | 405.57 | 21.50 | 319.07 | 25.82 | -0.06 | 0.11 | 1 |
| any 5 | 2131 | 417.09 | 21.50 | 331.87 | 26.63 | -7.50 | 19.06 | 0.997 |
| repeat 5 | 2159 | 405.98 | 21.50 | 320.02 | 24.56 | -1.07 | 1.53 | 1 |
| reverse 5 | 2157 | 416.89 | 21.50 | 330.82 | 25.24 | -2.83 | 14.20 | 0.923 |
| switch 5 | 2167 | 404.54 | 21.50 | 318.45 | 28.42 | -3.60 | 2.61 | 1 |
| any 15 | 2099 | 405.07 | 22.13 | 320.64 | 26.58 | -3.46 | 3.01 | 1 |
| repeat 15 | 2147 | 414.55 | 22.13 | 329.24 | 24.56 | 7.55 | 1.48 | 0.994 |
| reverse 15 | 2145 | 404.45 | 21.50 | 318.54 | 25.24 | -1.48 | 0.41 | 1 |
| switch 15 | 2160 | 401.01 | 21.50 | 314.86 | 28.38 | -2.56 | -1.95 | 1 |
| loss 15 | 2154 | 397.60 | 21.53 | 311.80 | 25.80 | 4.03 | -11.95 | 1 |
| win 15 | 2164 | 407.06 | 22.11 | 320.79 | 25.75 | 6.98 | -5.43 | 1.0 |
| any 30 | 2044 | 367.53 | 21.40 | 285.14 | 23.63 | -7.24 | -30.75 | 1 |
| repeat 30 | 2125 | 406.14 | 22.13 | 321.70 | 24.56 | 7.25 | -6.63 | 1 |
| reverse 30 | 2125 | 386.40 | 20.82 | 300.76 | 23.13 | -0.64 | -18.48 | 1 |
| switch 30 | 2148 | 394.60 | 21.89 | 309.14 | 27.32 | -8.08 | -2.85 | 1 |
| loss 30 | 2115 | 389.70 | 20.79 | 305.55 | 24.04 | 3.50 | -19.31 | 1 |
| win 30 | 2146 | 384.69 | 22.11 | 298.97 | 24.68 | 4.75 | -25.58 | 1 |
| any 60 | 1946 | 312.10 | 21.33 | 234.41 | 22.53 | -28.16 | -65.26 | 1 |
| repeat 60 | 2078 | 365.90 | 21.87 | 284.19 | 24.09 | -6.94 | -32.68 | 1 |
| reverse 60 | 2099 | 387.88 | 20.82 | 302.89 | 22.51 | 0.78 | -18.42 | 1 |
| switch 60 | 2119 | 383.20 | 21.04 | 299.03 | 27.32 | -12.69 | -9.64 | 1 |
| loss 60 | 2050 | 348.16 | 19.24 | 267.63 | 21.45 | -4.56 | -52.80 | 1 |
| win 60 | 2104 | 367.40 | 21.84 | 282.98 | 24.03 | -3.50 | -34.63 | 1 |
| Rule losing | 1536 | 246.09 | 24.18 | 189.57 | 26.61 | -56.22 | -103.21 | 1 |
| Rule losing half | 2175 | 322.71 | 19.36 | 252.63 | 21.38 | -28.91 | -53.91 | 1 |
| Direction losing | 1412 | 238.19 | 20.40 | 184.60 | 33.02 | -87.84 | -79.49 | 1 |
| Direction losing half | 2175 | 313.24 | 19.07 | 245.43 | 21.22 | -49.45 | -42.83 | 1 |
| Both losing | 1731 | 323.90 | 17.27 | 259.29 | 19.53 | -36.40 | -45.23 | 1 |
| Both losing half | 2175 | 354.44 | 19.12 | 279.65 | 21.34 | -22.19 | -28.89 | 1 |
| Market cooling | 1706 | 303.64 | 20.24 | 237.90 | 25.15 | -60.59 | -41.29 | 1 |
| Market cooling half | 2175 | 346.15 | 19.62 | 271.16 | 25.83 | -31.22 | -28.15 | 1 |
| Market recovering | 1875 | 324.85 | 29.61 | 252.37 | 34.24 | -53.18 | -27.50 | 1 |
| Market recovering half | 2175 | 363.57 | 21.08 | 284.84 | 27.18 | -27.97 | -13.99 | 1 |
| Flip gold | 2159 | 416.74 | 21.50 | 330.58 | 25.24 | -1.97 | 13.19 | 0.929 |
| Flip gold and Big 30 | 2145 | 420.30 | 21.50 | 334.74 | 23.74 | 0.06 | 14.72 | 0.919 |
| Flip gold and Big 45 | 2141 | 426.17 | 21.50 | 340.90 | 23.74 | 4.29 | 16.36 | 0.547 |
| Flip gold and Big 60 | 2135 | 431.02 | 22.43 | 346.06 | 24.61 | 8.08 | 17.42 | 0.201 |
| Flip gold and Big 75 | 2130 | 418.19 | 22.43 | 333.35 | 24.61 | -4.79 | 17.45 | 0.991 |
| Flip gold and Big 90 | 2114 | 418.49 | 21.59 | 334.79 | 23.73 | -2.68 | 15.65 | 0.996 |
| Flip gold and Big 120 | 2092 | 421.65 | 20.84 | 338.61 | 22.07 | 4.31 | 11.81 | 0.992 |
| Flip nasdaq | 2173 | 405.67 | 21.50 | 319.35 | 25.80 | -0.86 | 1.01 | 1 |
| Flip nasdaq and Big 30 | 2159 | 409.23 | 21.50 | 323.52 | 23.74 | 1.16 | 2.55 | 0.999 |
| Flip nasdaq and Big 45 | 2155 | 415.11 | 21.50 | 329.68 | 23.74 | 5.40 | 4.19 | 0.938 |
| Flip nasdaq and Big 60 | 2149 | 419.95 | 22.43 | 334.84 | 24.61 | 9.19 | 5.24 | 0.2 |
| Flip nasdaq and Big 75 | 2144 | 407.12 | 22.43 | 322.12 | 24.61 | -3.68 | 5.28 | 1 |
| Flip nasdaq and Big 90 | 2130 | 407.24 | 21.59 | 323.25 | 23.73 | -1.76 | 3.48 | 1 |
| Flip nasdaq and Big 120 | 2108 | 410.40 | 19.32 | 327.08 | 21.48 | 5.24 | -0.36 | 1.0 |
| Flip both and Big 30 | 2143 | 420.45 | 21.50 | 334.99 | 23.74 | -0.81 | 15.73 | 0.904 |
| Flip both and Big 45 | 2139 | 426.32 | 21.50 | 341.15 | 23.74 | 3.42 | 17.38 | 0.507 |
| Flip both and Big 60 | 2133 | 431.16 | 22.43 | 346.31 | 24.61 | 7.22 | 18.43 | 0.177 |
| Flip both and Big 75 | 2128 | 418.33 | 22.43 | 333.59 | 24.61 | -5.65 | 18.47 | 0.99 |
| Flip both and Big 90 | 2113 | 419.50 | 21.59 | 335.82 | 23.73 | -2.68 | 16.67 | 0.994 |
| Flip both and Big 120 | 2091 | 422.66 | 20.84 | 339.64 | 22.07 | 4.31 | 12.82 | 0.99 |
