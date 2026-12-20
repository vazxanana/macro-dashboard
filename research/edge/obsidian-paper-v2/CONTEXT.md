# Obsidian • Session, liquidity, structure, intermarket and volatility replay

[Run](https://github.com/vazxanana/macro-dashboard/actions/runs/50619351899) · [Code](context.mjs) · [Comparison](context-summary.csv) · [Raw output](context-results.jsonl)

No production changes. The [sweep strategy](SWEEP.md) is the benchmark. The four retrospective standouts improved 2021–18 December 2026 net, doubled-cost net and ordinary realized drawdown on both original and matched inputs. None was selected by the earlier-period screen. Treat them as hypotheses for forward observation.

## Results in initial risk units

Recent starts January 2021. Full starts January 2015. Double recalculates both shadow decisions and trade returns. The first four variants after control were found by inspecting recent outcomes. The next five won earlier selection within their families.

| Rule | Recent closed | Recent net | DD | Double net | Full net | Full DD | Full double net |
|---|---:|---:|---:|---:|---:|---:|---:|
| control | 2309 | 378.76 | 24.95 | 275.48 | 435.04 | 68.64 | 199.96 |
| session/london15 | 2276 | 388.35 | 24.01 | 283.69 | 446.81 | 70.85 | 214.08 |
| session/london30 | 2254 | 396.23 | 24.01 | 289.61 | 450.30 | 71.04 | 222.94 |
| macro/nasdaqConflict3 | 2263 | 384.54 | 24.11 | 282.96 | 445.42 | 63.03 | 223.88 |
| volatility/shock2.5 | 2275 | 383.36 | 22.90 | 279.28 | 431.66 | 68.28 | 193.03 |
| session/london60 | 2196 | 364.21 | 24.62 | 263.26 | 416.37 | 66.33 | 193.98 |
| liquidity/week1 | 2225 | 367.02 | 25.14 | 265.92 | 448.09 | 61.45 | 214.82 |
| structure/gap6 | 2084 | 319.22 | 32.98 | 240.61 | 394.35 | 60.40 | 187.25 |
| macro/goldWeak3 | 2028 | 311.99 | 29.32 | 219.74 | 386.12 | 63.69 | 165.50 |
| volatility/quiet0.5 | 2173 | 328.49 | 26.97 | 231.60 | 379.41 | 66.16 | 160.27 |
| combined | 1501 | 212.41 | 25.54 | 147.52 | 317.63 | 32.04 | 151.44 |

| Period | Sweep | London ±30 min | Nasdaq conflict 3 | Nasdaq conflict 3 doubled |
|---|---:|---:|---:|---:|
| 2015–17 | -10.19 | -18.19 | 4.40 | -73.77 |
| 2018–20 | 66.47 | 72.26 | 56.48 | 14.69 |
| 2021–22 | 77.85 | 80.74 | 85.72 | 71.33 |
| 2023–24 | 53.14 | 56.20 | 59.73 | 23.77 |
| 2025–26 | 247.76 | 259.29 | 239.10 | 187.86 |

London ±30 excludes both markets from 07:30 inclusive to 08:30 exclusive London local time. It added 17.47R recently but increased full drawdown by 2.40R and lost more in 2015–17. The 60-minute version underperformed recently. The Nasdaq filter skips Nasdaq entries when its three-observation change supports the intended trade but SPX500 moves against it. It reduced full drawdown by 5.61R and turned 2015–17 positive at modeled costs, but trailed the benchmark in both 2025 and partial 2026 and lost 73.77R at double cost in 2015–17. No test was positive under double costs in every block.

## Design

Use the original directional books, gold stochastic and hour rules, 20 closed outcomes per market and two-sweep veto. Apply additional vetoes before allocating the shared slot. Keep the upstream opportunity stream fixed. Annual position availability resets, completed shadow outcomes carry forward. Rank within each family by doubled-cost 2015–20 net with ≥75% of control trades and no greater ordinary DD. Include the control. Both samples picked the same five filters. The combination retained only 65% of recent trades. Removing any one filter still left net below the benchmark.

- Session tests exclude fills within ±15, 30 or 60 minutes of London 08:00 or New York 09:30 using local daylight saving.
- Liquidity tests measure space to the prior completed UTC day or Monday-based week high for a long or low for a short. Skip entries with less than 0.5, 1 or 2R of nonnegative space, or separately skip when already beyond the level. Targets themselves remain unchanged.
- Structure uses closing breaks of prior 6 or 12 bars, flips from the last break direction over a 36-bar scan, and three-candle high/low gaps on contiguous M5 bars. Veto opposing breaks or flips in the last six bars, the latest opposing gap in 6 or 12 bars, or both opposing gap and break. These are mechanical approximations.
- Macro uses prior common weekday closes, with latest observation at least 24 hours after its UTC date stamp before use and at most five days old. Compare 1, 3 or 5 intervals. Conflict vetoes own support and comparator opposition. Weak vetoes both opposing. Gold uses an inverted six-pair dollar proxy from the desk, Nasdaq uses SPX500. Daily inputs pinned at 11f582d48f285e1daf8c37fce28fd0f4e4a75df7. No official DXY feed was used.
- Volatility compares mean high-low range over 12 and 96 bars. Skip ratios below 0.5, 0.7 or 0.9, or above 1.5, 2 or 2.5.

Books retains missing-feature opportunities. Matched excludes incomplete indicator inputs. Of 5,455 eligible opportunities at standard costs in each sample, two lacked M5 context in books and none in matched. All had paired daily inputs. Matched recent net was 372.80R for control, 390.27R for London ±30 and 378.81R for Nasdaq conflict 3. Arrays in raw output give count, net and realized drawdown. Blocks and years are net starting in 2015. These histories have been examined repeatedly.
