# Obsidian V3 intraday desk replay

Use the original 14 periods files described in desk-audit.md and the 12 signals files from run 50632448272. For regeneration run desk-signals.mjs with market (gold or nasdaq) and year (2021 through 2026) from the repository root. Run the ledger with --intraday. Every annual OANDA M5 hash must match V3. The portfolio control is 2,175 closed trades, +405.522R, 21.498R maximum closed drawdown and +319.105R at twice estimated costs. Annual resets and shared one-position capacity follow the frozen ledger.

Each desk contributes its entry time and direction only. At V3 allocation, count only entries at least five minutes old within the trailing window. Mixed directions abstain. A veto drops a candidate if the desk points against it. Consensus requires at least two opposing desks and none aligned. Nasdaq NQ2 duplicates NQ1 and is excluded from consensus. Half size reduces risk and costs linearly on conflicts while retaining the original slot. Resample 24 paired entry quarters 5,000 times for the descriptive 95% range of total net change, without multiple-testing adjustment.

Mosha uses its monthly desk reader with M5-derived higher timeframes, December warm-up and no M1 bars. Its results are approximate. Other readers use the original M5 desk functions with annual warm-up. Desk internals have not been independently certified against historical live signals. All data was used in earlier development. Treat this as exploration only.

Excluded nasdaq fvg for incomplete signal coverage. Annual counts were [0, 0, 0, 0, 0, 0].

| Market | Desk | Hours | Removed / added | Net R | DD R | 2× net R | Half-size net R | Δ 2021–24 | Δ 2025–26 | Resampled Δ range |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| gold | nq2 | 4 | 36 / 15 | 393.71 | 21.50 | 307.79 | 401.29 | -2.45 | -9.37 | -35.86 to +7.41 |
| gold | fvg | 4 | 150 / 37 | 392.55 | 21.61 | 307.91 | 401.54 | +3.19 | -16.16 | -52.41 to +27.08 |
| gold | fade | 4 | 391 / 126 | 348.08 | 30.86 | 266.97 | 364.81 | -60.19 | +2.75 | -129.46 to +11.66 |
| gold | big | 4 | 166 / 57 | 396.41 | 24.56 | 311.83 | 396.76 | +11.91 | -21.02 | -54.27 to +33.29 |
| gold | lyriac | 4 | 67 / 26 | 404.45 | 21.40 | 318.17 | 403.12 | +8.36 | -9.44 | -30.08 to +21.31 |
| gold | mosha5 | 4 | 159 / 59 | 382.32 | 21.62 | 297.07 | 394.95 | -0.09 | -23.11 | -66.07 to +10.27 |
| gold | consensus | 4 | 96 / 33 | 413.28 | 22.99 | 328.17 | 405.54 | +3.72 | +4.03 | -14.59 to +29.73 |
| gold | nq2 | 1 | 11 / 5 | 396.93 | 21.70 | 310.81 | 402.25 | -9.55 | +0.96 | -19.19 to +0.23 |
| gold | fvg | 1 | 65 / 22 | 409.69 | 21.50 | 323.84 | 408.89 | +6.87 | -2.70 | -17.43 to +24.12 |
| gold | fade | 1 | 318 / 97 | 323.37 | 27.43 | 241.42 | 374.14 | -50.78 | -31.37 | -145.86 to -20.99 |
| gold | big | 1 | 95 / 40 | 395.70 | 23.91 | 309.87 | 401.96 | +4.58 | -14.41 | -34.51 to +15.72 |
| gold | lyriac | 1 | 20 / 12 | 405.90 | 21.50 | 319.47 | 406.21 | -4.26 | +4.64 | -10.56 to +12.86 |
| gold | mosha5 | 1 | 134 / 38 | 397.15 | 25.54 | 312.59 | 399.33 | -8.78 | +0.41 | -38.78 to +22.80 |
| gold | consensus | 1 | 56 / 18 | 391.48 | 24.95 | 305.74 | 400.26 | -11.66 | -2.38 | -33.57 to +4.43 |
| nasdaq | nq2 | 4 | 7 / 2 | 394.41 | 21.50 | 308.19 | 400.89 | -7.28 | -3.83 | -31.34 to +3.68 |
| nasdaq | fade | 4 | 520 / 33 | 279.28 | 20.69 | 219.27 | 342.49 | -36.44 | -89.80 | -206.11 to -52.38 |
| nasdaq | big | 4 | 149 / 11 | 394.65 | 18.87 | 314.73 | 402.86 | -9.46 | -1.41 | -42.66 to +19.76 |
| nasdaq | nq1 | 4 | 19 / 2 | 390.09 | 21.89 | 304.27 | 398.73 | -5.84 | -9.59 | -46.37 to +6.65 |
| nasdaq | zero | 4 | 0 / 0 | 405.52 | 21.50 | 319.10 | 405.52 | +0.00 | +0.00 | +0.00 to +0.00 |
| nasdaq | consensus | 4 | 63 / 3 | 396.96 | 19.94 | 313.43 | 402.69 | -1.62 | -6.95 | -30.99 to +11.87 |
| nasdaq | nq2 | 1 | 0 / 0 | 405.52 | 21.50 | 319.10 | 405.52 | +0.00 | +0.00 | +0.00 to +0.00 |
| nasdaq | fade | 1 | 150 / 9 | 409.26 | 20.62 | 331.51 | 405.68 | +16.20 | -12.46 | -36.77 to +45.42 |
| nasdaq | big | 1 | 25 / 1 | 419.80 | 22.43 | 334.59 | 411.15 | +10.05 | +4.23 | +2.66 to +25.21 |
| nasdaq | nq1 | 1 | 2 / 0 | 399.31 | 21.50 | 312.94 | 402.41 | +0.00 | -6.21 | -18.39 to +0.00 |
| nasdaq | zero | 1 | 0 / 0 | 405.52 | 21.50 | 319.10 | 405.52 | +0.00 | +0.00 | +0.00 to +0.00 |
| nasdaq | consensus | 1 | 4 / 0 | 408.80 | 20.45 | 322.64 | 407.16 | +2.18 | +1.09 | +0.04 to +6.70 |

## Nasdaq Big Candle Fade sensitivity

The one-hour veto removed 25 trades and admitted one replacement. Net increased in each year but by only 0.038R in 2026. A 15-minute extension reduced the full gain to 1.45R. The 45-minute variant held drawdown flat and added 9.44R. These comparisons were chosen after inspecting the results. Keep the existing rules and track the 60-minute conflict prospectively before considering changes.

Delayed controls use earlier signals within the same year. They have no carry-in from December. Net and drawdown are for the whole portfolio.

| Window in minutes | Delay in days | Removed | Net R | DD R | 2× net R | 2026 change R |
|---:|---:|---:|---:|---:|---:|---:|
| 30 | 0 | 14 | 409.08 | 21.50 | 323.27 | +0.40 |
| 45 | 0 | 18 | 414.96 | 21.50 | 329.43 | +0.04 |
| 60 | 0 | 25 | 419.80 | 22.43 | 334.59 | +0.04 |
| 75 | 0 | 32 | 406.97 | 22.43 | 321.88 | -1.00 |
| 90 | 0 | 50 | 406.23 | 21.59 | 322.23 | -8.27 |
| 120 | 0 | 71 | 409.39 | 19.32 | 326.05 | -12.51 |
| 60 | 1 | 34 | 389.22 | 20.52 | 304.41 | -1.57 |
| 60 | 7 | 44 | 384.54 | 24.66 | 300.17 | -0.77 |
