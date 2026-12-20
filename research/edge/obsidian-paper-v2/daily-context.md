# Daily Edge Lab context on Obsidian V3

Keep the baseline. All 18 exclusions either reduced total net R or increased drawdown. Gold against three consecutive closes gained 7.69R overall but lost 11.11R versus baseline in 2026 through December 18. The 158 removed trades netted −9.27R and the 54 replacements netted −1.58R. This is exploratory reuse of the same historical data.

Use the same 14 input artifacts described in desk-audit.md and the ledger workflow's history checkout (11f582d48f285e1daf8c37fce28fd0f4e4a75df7). Run `node research/edge/obsidian-paper-v2/ledger.mjs --daily-context`. The control must match 2175 trades, 405.522R and 21.49753R closed-trade drawdown. Run the sibling daily-context.test.mjs with node --test.

The council weekend fold and completed UTC daily bars supply context at V3 slot allocation. No intraday trigger, original desk exit or live trade is reproduced. Each row skips one condition before reallocating the shared slot. Half and quarter sizing variants keep all admissions and scale P&L and costs linearly. Double costs use fixed admissions.

- gold-ibs and index-ibs inspire reversal and continuation vetoes at the outside fifths of the daily range.
- gold-streak supplies three close-to-close moves. Chase means with the moves and fight means against them.
- nr7-breakout supplies the narrowest range of seven days.
- Lyriac and index-vol-breakout inspire prior-day closes beyond half the preceding range from the open. This cannot identify the first intraday touch.
- ZERO inspires blocking Tuesday shorts after a Monday drop over 1% using UTC closes instead of the New York exchange calendar.
- gold-haven-shock inspires prior returns below minus two trailing standard deviations over 20 preceding returns, on the market itself or on the S&P for gold shorts.

| Market and exclusion | Removed | Replacements | Net R | DD R | Double-cost net R | Δ 2021–24 | Δ 2025–26 |
|---|---:|---:|---:|---:|---:|---:|---:|
| gold reversal | 284 | 91 | 349.86 | 19.10 | 267.59 | -30.92 | -24.75 |
| gold continuation | 258 | 85 | 367.89 | 23.93 | 284.19 | -7.58 | -30.05 |
| gold chaseStreak | 149 | 41 | 393.53 | 22.19 | 309.99 | -6.15 | -5.84 |
| gold fightStreak | 158 | 54 | 413.21 | 24.28 | 328.82 | +6.92 | +0.78 |
| gold narrow | 170 | 36 | 355.20 | 22.38 | 271.66 | -17.63 | -32.69 |
| gold priorBreakAgainst | 271 | 107 | 361.94 | 22.47 | 277.15 | -6.91 | -36.67 |
| gold priorBreakWith | 273 | 80 | 350.08 | 22.19 | 268.13 | -34.63 | -20.81 |
| gold shock | 54 | 11 | 401.45 | 23.93 | 315.70 | -6.64 | +2.57 |
| gold havenShort | 33 | 11 | 402.11 | 21.18 | 316.13 | -6.14 | +2.73 |
| nasdaq reversal | 347 | 26 | 319.46 | 20.22 | 250.60 | -26.45 | -59.61 |
| nasdaq continuation | 156 | 6 | 315.25 | 18.86 | 237.20 | -35.15 | -55.12 |
| nasdaq chaseStreak | 187 | 12 | 381.38 | 20.85 | 306.45 | -9.85 | -14.29 |
| nasdaq fightStreak | 99 | 4 | 376.37 | 21.99 | 295.55 | -9.07 | -20.08 |
| nasdaq narrow | 139 | 6 | 389.66 | 24.13 | 312.88 | -18.24 | +2.38 |
| nasdaq priorBreakAgainst | 148 | 8 | 337.46 | 21.57 | 259.01 | -33.22 | -34.84 |
| nasdaq priorBreakWith | 277 | 22 | 307.43 | 19.68 | 235.63 | -58.48 | -39.61 |
| nasdaq tuesdayShort | 12 | 1 | 399.79 | 20.65 | 313.83 | -9.92 | +4.19 |
| nasdaq shock | 42 | 2 | 372.12 | 21.15 | 287.27 | -17.20 | -16.20 |

Gold against the streak with reduced exposure, tested after the exclusions

- 25% risk retained gave 410.69R with 22.80R drawdown.
- 50% risk retained gave 408.97R with 22.37R drawdown.
- 75% risk retained gave 407.25R with 21.93R drawdown.
