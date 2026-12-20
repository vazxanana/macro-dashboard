# Obsidian priority research

[Replay run](https://github.com/vazxanana/macro-dashboard/actions/runs/50618755692) · [Logic](priority.mjs) · [Comparison](priority-summary.csv) · [Raw results](priority-results.jsonl)

**Retain the [sweep baseline](SWEEP.md) for paper testing.** Only 11 entry timestamps in 2021 through 18 December 2026 offered a choice while flat, including 10 with both markets. The prior sweep gains arose mostly from later replacements. Simultaneous ranking has little room to help and future arrivals are uncertain.

| Policy | Closed | Net R | Realized DD R | Double net R | 2015–26 net R |
|---|---:|---:|---:|---:|---:|
| control | 2309 | 378.76 | 24.95 | 275.48 | 435.04 |
| cheapest | 2307 | 382.36 | 24.95 | 276.85 | 437.78 |
| direction20 | 2308 | 384.12 | 26.61 | 277.21 | 445.03 |
| rule40reserve0.15 | 2020 | 255.88 | 36.80 | 190.26 | 345.30 |
| session80reserve0.3 | 2237 | 365.58 | 22.16 | 256.92 | 413.58 |

Only cheapest improved recent ordinary and stressed net without increasing ordinary DD. It changed two initial choices, removing four closed trades worth −1.43R and admitting two worth +2.18R after downstream changes. Of the 3.60R gain, 3.55R came in 2024. The highest recent net came from ranking within setup and direction using 20 past comparisons, but it increased drawdown and changed only seven choices. Both results are retrospective.

## Earlier-period choice

From 42 policies including control, maximize 2015–20 doubled-cost net while retaining at least 75% of control trades with no increase in ordinary drawdown. Both original and matched inputs selected rule40reserve0.15. This improved training stress from −75.52R to −38.40R on the original sample. In 2021–26 it left 416 available timestamps unused, removed 413 closed trades worth +121.54R and added 124 worth −1.34R. All 27 reservation rules underperformed ordinary recent control net on both samples. No policy earned positive stressed net in all five historical blocks.

## Mechanics

Use the prior sweep and 20-outcome shadow rules. Resolve equal entry timestamps by market then ID unless a ranking rule applies. A simultaneous setup competes only when flat. Cheapest uses modeled cost divided by initial risk. Net ranks trailing setup outcomes. For each eligible historical candidate compare its return against the first strictly later eligible opportunity it would have blocked, or zero when none occurred. If the alternative had a tie, use baseline order. Exclude unresolved comparisons. Update only after both exits strictly precede the current entry. Use 20, 40 or 80 complete comparisons within setup, setup plus six-hour UTC interval, or setup plus direction. Incomplete history scores zero. Reserve skips negative mean differences if the fraction blocking a later opportunity reaches 0%, 15% or 30%. This measures the first alternative only. The final replay rebuilds every later admission. Doubling costs recalculates both decisions and outcomes.

History carries forward across years. Position availability restarts each January. These are simulated M5 fill opportunities. Simultaneous fills may not be selectable before execution. Historical data have been reused across studies. No forward profitability claim.

Books uses original coverage. Matched excludes incomplete inputs. Metrics arrays are count, net and realized DD. Training covers 2015–20, recent covers 2021–26. Annual net begins in 2015. Blocks cover 2015–17, 2018–20, 2021–22, 2023–24 and 2025–26. Counts and changes refer to recent years. The change array gives removed count, removed signed net, added count and added signed net.
