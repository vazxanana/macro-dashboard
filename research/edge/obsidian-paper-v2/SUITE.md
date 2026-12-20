# Obsidian V2 • Five entry and risk studies

[Replay](https://github.com/vazxanana/macro-dashboard/actions/runs/50605890655) · [Code](suite.mjs) · [All results](suite-results.jsonl) · [Prior baseline](CARRY.md)

Paper research through 18 December 2026. Keep live rules unchanged. The two sweep variants below are candidates for forward observation. Every candidate had at least one losing block at doubled costs.

## Earlier-period choices and later performance

Each change applies independently to the stochastic plus 20-trade shadow baseline unless marked combined. Metrics are net of modeled costs in initial risk units. DD is realized drawdown. Double reprices both shadow decisions and admitted trades. Recent spans 2021–26 and full spans 2015–26.

| Rule | Recent trades | Net | DD | Double net | Full net | Full DD | Full double net |
|---|---:|---:|---:|---:|---:|---:|---:|
| control | 2403 | 353.40 | 30.44 | 254.33 | 406.58 | 69.15 | 171.76 |
| sweeps/avoidRepeat48 | 2286 | 357.03 | 28.85 | 262.45 | 415.54 | 59.95 | 201.60 |
| momentum/chase0.75 | 1889 | 252.45 | 27.45 | 193.72 | 307.21 | 36.53 | 139.89 |
| memory/gold40fast15slow | 2456 | 339.46 | 52.82 | 253.27 | 418.57 | 66.13 | 176.58 |
| setup/agree20 | 1919 | 277.90 | 26.49 | 177.89 | 308.40 | 61.06 | 118.99 |
| defense/weak80cap0.03 | 2036 | 310.75 | 26.28 | 205.63 | 373.41 | 48.27 | 129.17 |
| sweeps/avoidExhaustion12 | 2309 | 378.76 | 24.95 | 275.48 | 435.04 | 68.64 | 199.96 |
| combined | 1320 | 186.58 | 40.02 | 126.21 | 200.82 | 40.02 | 101.29 |

Only the two sweep variations improved recent net, DD and doubled-cost net together among 45 individual rules. The 48-bar repeated failure rule was selected on 2015–20. It trailed the baseline in each of 2021–24 before gains in 2025–26. The 12-bar exhaustion rule was identified after comparing recent returns. It gained 25.35R versus the baseline and improved each year from 2021 to 2025. It trailed by 3.50R in partial 2026. The analogous 48-bar exhaustion rule gained only 2.38R. These dates have been used in prior research.

| Period | Base | Repeated failure 48 | Exhaustion 12 | Exhaustion 12 double | All five | All five double |
|---|---:|---:|---:|---:|---:|---:|
| 2015–17 | -15.12 | -4.01 | -10.19 | -86.50 | 0.71 | 1.73 |
| 2018–20 | 68.30 | 62.52 | 66.47 | 10.98 | 13.53 | -26.65 |
| 2021–22 | 65.84 | 61.66 | 77.85 | 64.50 | 52.23 | 35.93 |
| 2023–24 | 41.84 | 37.07 | 53.14 | 19.68 | -11.23 | -24.25 |
| 2025–26 | 245.73 | 258.30 | 247.76 | 191.30 | 145.58 | 114.53 |

## What the five tests measured

1. **Sweeps and failed breakouts.** For each of six completed M5 bars ending at the signal, compare to that bar’s preceding 12 or 48 bars. A high breach closing below the old high is an upward failure. A low breach closing above the old low is a downward failure. The selected 48-bar rule vetoes longs after at least two upward failures and shorts after two downward failures. The exploratory 12-bar rule vetoes longs after two downward failures and shorts after two upward failures. The moving levels need not be identical.
2. **Displacement and momentum.** Use signed candle body, three-bar change and twelve-bar direction. Normalize by mean high-low range over the preceding 20 bars. These are price proxies with no participant attribution. The selected chase0.75 veto starts at 1.5 mean ranges in the intended direction over three bars. Removing it from the combination recovered 82.29R in 2021–26.
3. **Adaptive shadow periods.** For one market at a time, vary the window with the ratio of 20-bar to 100-bar average range. The selected rule uses 40 outcomes on gold at ratios ≥1 and 15 otherwise. Nasdaq stays at 20. This improved the 2015–17 double-cost outcome from −91.05R to −43.84R but raised recent ordinary DD to 52.82R.
4. **Pre-entry loss filters.** Compare completed shadow outcomes by setup and direction or setup and volatility regime. The selected rule requires both 20-outcome sums to be negative before vetoing. Missing history does not veto. It rejected too many profitable opportunities in aggregate.
5. **Weak-period protection.** Test estimated cost ceilings of 0.03R, 0.05R and 0.07R after negative 40- or 80-outcome market histories, with and without requiring quiet conditions. The selected ceiling was 0.03R after a negative 80. Across all individual families, setup/direction60 had the smallest 2015–17 double-cost loss (−29.76R), but recent ordinary net fell to 231.96R.

## Selection and coverage

Require at least 65% of control trades and no worse ordinary DD in 2015–20 per family. Include the control. Maximize doubled-cost net plus the worse of the two doubled-cost training blocks minus ordinary DD. Both samples chose the same five rules. Combining them retained only 55% of recent trades. AllFamilies duplicates combined because every family beat the control score. The five omission checks remove one rule at a time.

The clock uses signal-time closes. Only shadow exits strictly earlier than entry update history, including opportunities rejected by the portfolio. The entry filters operate after the original directional replay and before the shared slot. Completed history carries into January while the underlying directional and shared books restart each year. Books retains five opportunities without feature bars using neutral defaults for candle gates. Matched excludes incomplete inputs. On matched data recent net was 347.44R for control, 353.13R for repeated failure 48, 372.80R for exhaustion 12 and 186.12R combined.

Each JSON line records one policy and sample under both cost models. Metrics arrays are count, net and realized DD. Years are annual net from 2015. Blocks follow the table above. This is exploratory historical evidence and provides no independent forward validation.
