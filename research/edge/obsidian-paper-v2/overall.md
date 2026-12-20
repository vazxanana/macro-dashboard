# Obsidian V3 overall comparison

Keep 16/70 ABC as a paper challenger. It earns 2.04R less than the highest historical total while reducing maximum closed drawdown by 1.37R. No runtime changes.

| Replay, 2021 through 18 December 2026 | Closed trades | Net R | Closed DD R | Double-cost net R | Double-cost DD R | Five-minute lag net R | 2025–26 net R |
|---|---:|---:|---:|---:|---:|---:|---:|
| V3 | 1871 | 483.17 | 18.25 | 412.17 | 19.21 | 483.17 | 296.46 |
| Opening ranges alone | 1802 | 510.73 | 16.19 | 441.48 | 17.09 | 492.03 | 310.35 |
| Prior 20/50 ABC | 1753 | 531.99 | 16.18 | 463.46 | 17.05 | 495.68 | 321.32 |
| 16/60 ABC | 1739 | 533.12 | 14.19 | 464.86 | 15.09 | 496.83 | 313.92 |
| 16/70 ABC | 1739 | 534.42 | 14.19 | 466.16 | 15.09 | 496.83 | 313.92 |
| 18/70 ABC | 1746 | 536.46 | 15.56 | 468.03 | 16.37 | 496.48 | 319.04 |

## What changed

Keep the V3 allocation and replay every skip before filling the shared slot. For gold longs, skip a completed M15 candle whose high exceeded the 16-period EMA of highs but closed below it when the last completed H1 close was below its 70-period EMA. Mirror using lows for shorts.

Use New York 09:30 opening ranges within the first eight hours. For longs, apply these skips and mirror for shorts.

- A skips Nasdaq when any of the last six post-range M5 bars dipped below the 15-minute floor and the latest close is above the floor.
- B skips Nasdaq on a fresh M5 close above the 30-minute ceiling from at or below it.
- C skips gold when the M5 close exceeds the 30-minute ceiling by more than half the range width.

## How to interpret the ranking

Run node ledger.mjs --overall from the prepared private input directory using the script's full path. The 288 cases include the baseline, 35 EMA pairs plus disabled, and eight subsets of ABC. Of these, 141 increased annual net in every year, retained at least 90% of baseline trades in ordinary replay and improved net without raising drawdown under both cost settings and both signal timings. Lag uses five-minute older inputs for the new rules only. Entry fills remain unchanged for identical trades.

Rank eligible cases by their lowest double-cost net divided by closed drawdown across both timings and each single-year omission. The 16/60, 16/70 and 16/80 ABC cases tied at 18.53858. After observing ties we used 2021–24 double-cost return over drawdown, then full net. The 16/70 lead over 16/60 comes entirely from 2022. Its annual gains over V3 were 10.10, 3.44, 4.51, 15.74, 10.45 and 7.01R. Removing any year left at least 35.51R of added ordinary net. It removed 171 trades and admitted 39 replacements.

Varying A by five minutes either way and B and C independently by the same amount gave 27 windows per pair. For 16/70, all 27 beat V3 in ordinary net, 25 improved every year and 23 beat V3 with lag. Median ordinary net was 525.91R. Lagged median was 488.47R and the worst was 477.57R.

The prior 20/50 beat both finalists in 2025–26. The full sample has been searched repeatedly. Year omissions measure concentration and cannot establish forward performance. Closed drawdown omits intratrade exposure. Freeze the rules and compare timestamped paper signals with V3 on new data before considering a switch.
