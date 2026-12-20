# Obsidian V2 • Cross-market order and cost tests

[Replay run](https://github.com/vazxanana/macro-dashboard/actions/runs/50590895294) · [All results](slot-results.json) · [Rules](slot.mjs)

Paper only. Compare 24 filters plus control on V2 and the [gold stochastic and hour experiment](PERIOD-RESULTS.md), each with original and complete-case inputs. Data ends 18 December 2026. Controls reproduce both prior recent net totals.

## What stood out

After a fill opportunity in the other market within the preceding four hours, skip this opportunity if its estimated cost in initial risk units exceeds the median of this market's previous 40 opportunities. Use only strictly earlier times. Allow the first 40 each year. Track both directional books even while the shared position is occupied. These are simulated opportunities, including ones never accepted into the joint portfolio. Rebuild the one-slot portfolio after filtering. Cost equals 0.20 for gold or 0.000054 times entry for Nasdaq, divided by stop distance. The model cannot identify real spread changes.

| 2021–26 | Trades | Net R | Realized DD R | Double cost net R |
|---|---:|---:|---:|---:|
| v2 control | 4122 | 207.30 | 70.52 | 37.51 |
| v2 avoidOpposite30 | 4113 | 217.86 | 66.53 | 47.92 |
| v2 avoidExpensiveFollower240 | 3913 | 249.94 | 50.57 | 93.27 |
| v2 cap0.05 | 3275 | 184.33 | 50.39 | 100.00 |
| v2 cap0.07 | 3629 | 236.87 | 48.03 | 129.67 |
| stoch control | 3912 | 300.65 | 60.05 | 126.32 |
| stoch avoidOpposite30 | 3905 | 312.63 | 59.18 | 137.87 |
| stoch avoidExpensiveFollower240 | 3723 | 298.92 | 62.98 | 137.53 |
| stoch cap0.05 | 2947 | 217.07 | 43.92 | 140.60 |
| stoch cap0.07 | 3333 | 293.94 | 38.27 | 192.78 |

The four-hour rule improved standard V2 in seven of twelve years. In 2023–24 it changed −24.41R to +20.14R. In 2025–26 it reduced +252.69R to +238.94R. Across 2015–26 its +236.80R fell to −160.80R under doubled costs. Shortening the window to 30 or 90 minutes gave just 206.87R or 207.47R in 2021–26 versus 207.30R without it. Complete cases retained the four-hour uplift (250.96R versus 208.32R). Adding it to the stochastic experiment reduced recent net by 1.73R.

The 30-minute opposite-direction veto on the stochastic version improved net with only seven fewer closed trades. The 90-minute variant instead reduced net to 264.12R. Treat both window findings as exploratory. The 0.07R cap on that version lowered recent drawdown substantially but lost 77.03R in 2015–20.

## Selection check

Rank by 2015–20 doubled-cost net subject to retaining at least half the total closed trades and no higher worst calendar-year realized DD than the respective control. This compares annual drawdowns, not continuous multi-year drawdown. Include the control. Both original books selected a 0.05R cost cap. It improved recent stress results but earned less at ordinary costs. The matched stochastic selection added the 1.5 times median ceiling. The history has been examined previously. No variant stayed positive at doubled costs in every block. Keep all candidates in research.

## Data key

Metrics arrays contain closed count, net R, realized drawdown R, doubled-cost net R, doubled-cost drawdown R and gold closed count. Annual rows start in 2015. Blocks cover 2015–17, 2018–20, 2021–22, 2023–24 and 2025–26. Recent starts in 2021. Training arrays contain count, net, worst annual DD and doubled-cost net. Books uses the prior missing-data convention and matched drops incomplete signals. Filter suffixes are minutes for arrivals, multiples for relative costs, and R for fixed caps. Reserve allows either the cap or cost at or below median. Budget requires both the cap and cost no higher than 1.5 times median.
