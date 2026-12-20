# Sweep filter sensitivity and replacement trades

[GitHub run](https://github.com/vazxanana/macro-dashboard/actions/runs/50610949738) · [Code](sweep.mjs) · [Comparison CSV](sweep-summary.csv) · [Full data](sweep-results.jsonl)

Research only. The original [sweep candidate](SUITE.md) remains the strongest recent return in this grid. We kept the two-sweep threshold and measured stability around the original 12-bar reference and six-bar counting window. A sweep for a long breaches the rolling low then closes above it. For a short it breaches the rolling high then closes below it. Each completed M5 bar has its own preceding reference range. Missing feature bars do not veto. The underlying stochastic and 20-trade shadow rules remain fixed.

## Portfolio impact

Scope indicates where the veto is active. Both markets always compete for a single position. Recent covers January 2021 through 18 December 2026. Full starts in 2015. All returns and realized drawdowns use initial risk units. Double recalculates both shadow decisions and trade returns under doubled costs.

| Scope | Closed | Recent net | DD | Double net | Full net | Full DD | Full double net |
|---|---:|---:|---:|---:|---:|---:|---:|
| control | 2403 | 353.40 | 30.44 | 254.33 | 406.58 | 69.15 | 171.76 |
| 12_6_gold | 2380 | 370.43 | 28.87 | 268.23 | 422.88 | 74.37 | 188.26 |
| 12_6_nasdaq | 2332 | 361.73 | 26.13 | 261.58 | 418.74 | 63.41 | 183.45 |
| 12_6_both | 2309 | 378.76 | 24.95 | 275.48 | 435.04 | 68.64 | 199.96 |

The 25.35R recent improvement decomposes into 109 directly excluded trades worth −7.25R, four other trades displaced by changed availability worth −1.48R, and 19 newly admitted trades worth +16.62R. Replacements accounted for about 66% of the change. Results depend on the shared slot and exact timing. Excluding incomplete features preserved the same improvement, from 347.44R to 372.80R.

## Sensitivity

Each scope has 15 combinations using 8, 10, 12, 14 or 16 prior bars and 4, 6 or 8 counting bars. Better on all three requires higher ordinary and stressed recent net and smaller ordinary drawdown relative to the no-sweep control.

| Scope | Higher recent net | Better on all three | Median recent net | Higher full net |
|---|---:|---:|---:|---:|
| gold | 15/15 | 6/15 | 369.29 | 14/15 |
| nasdaq | 6/15 | 5/15 | 351.39 | 5/15 |
| both | 13/15 | 9/15 | 361.55 | 7/15 |

Gold showed the most consistent net improvement, but gold alone increased full drawdown. Only 7 of 15 joint settings improved full net. One sweep as a veto returned 313.20R recently, three returned 363.01R and a majority of five reference lengths returned 370.14R. The original joint rule lost 10.19R in 2015–17, or 86.50R at doubled costs. No tested filter passed all five blocks at doubled costs.

## Random exclusion comparison

In 1,000 deterministic trials per cost model, randomly skip the same counts as the joint candidate within each year, market, setup and direction after shadow eligibility. Rebuild the single-position book each time. Ordinary median 336.79R, 95th percentile 366.82R, 12 trials at or above 378.76R. Double median 242.55R, 95th percentile 270.22R, 22 trials at or above 275.48R. These comparisons do not adjust for prior searches or match serial clustering. They cannot establish future profitability.

Raw rows use books for original coverage and matched for complete inputs. The m field is the cost multiplier. Recent and full arrays are count, net and realized DD. Blocks are net in 2015–17, 2018–20, 2021–22, 2023–24 and 2025–26. Change gives count and signed net of directly excluded, indirectly displaced and added closed trades. Market totals list gold then Nasdaq for recent years. Annual starts in 2015. Position books restart annually and completed shadow history carries forward.
