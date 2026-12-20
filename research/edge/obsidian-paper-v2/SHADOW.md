# Obsidian V2 shadow replay

[GitHub run](https://github.com/vazxanana/macro-dashboard/actions/runs/50602658576) · [Strategy](shadow.mjs) · [All 222 results](shadow-results.jsonl) · [Selections](shadow-selection.json)

Research only, 2015 through 18 December 2026. A separate simulated book per market tracks eligible opportunities even when a shared position blocks them or the filter says to wait. Start fresh each January. Before every entry, sum the last N completed outcomes after modeled costs. Only exits strictly before the entry count. Use the existing directional replay upstream and one shared position downstream. The simulated opportunities are not independent trades.

- all includes accepted and rejected opportunities. missed includes only those the portfolio skipped.
- market separates gold from Nasdaq. rule separates setup IDs.
- pause blocks entries while the sum is negative. tight instead requires cost ≤0.04R during negative windows. fade skips positive windows. All allow entries until N observations exist.
- v2 is the standard book. stoch adds the [gold filter and UTC hour exclusion](PERIOD-RESULTS.md). cap7 adds the [0.07R cost ceiling](SLOT.md) to stoch. cap7 shadows include cost-rejected opportunities.
- books preserves prior missing signal handling. matched removes incomplete observations. Doubled costs reprice the same decisions without changing the shadow history. DD uses realized exits.

## Earlier-period selection

Include the control and require ≥50% of control trades and no greater realized DD in 2015–20. Maximize doubled-cost net within each parent. Rolling selection repeats each January on the prior three years, using worst annual DD for eligibility. Earlier research has used these dates. This is a retrospective check.

| Book | Selected | 2021–26 net R | DD R | Double net R | Rolling net R |
|---|---|---:|---:|---:|---:|
| books v2 | all-market-30-pause | 269.84 | 47.64 | 166.79 | 279.39 |
| books stoch | all-market-60-pause | 257.82 | 52.66 | 150.64 | 301.02 |
| books cap7 | all-rule-10-fade | 183.35 | 43.95 | 119.37 | 247.50 |
| matched v2 | all-market-30-pause | 263.26 | 47.64 | 160.37 | 275.21 |
| matched stoch | all-market-60-pause | 261.68 | 52.66 | 154.51 | 301.61 |
| matched cap7 | all-rule-10-fade | 183.32 | 45.00 | 119.31 | 248.73 |

Standard V2 chose a 30-outcome pause. Its net improved by 62.54R in the later sample, but it lagged by 20.35R in 2025–26. Both experimental parents selected rules that reduced later ordinary net. No rule made money at double costs in all five blocks.

## Direct comparison and exploratory transfers

| Parent | Rule | 2021–26 trades | Net R | DD R | Double net R | 2015–26 net R | DD R | Double net R |
|---|---|---:|---:|---:|---:|---:|---:|
| v2 | control | 4122 | 207.30 | 70.52 | 37.51 | 153.44 | 163.47 | -273.69 |
| v2 | all-market-30-pause | 2690 | 269.84 | 47.64 | 166.79 | 271.10 | 47.64 | 14.66 |
| v2 | all-market-30-tight | 3540 | 253.23 | 67.86 | 133.46 | 226.23 | 69.33 | -59.38 |
| v2 | missed-market-30-pause | 3544 | 221.89 | 60.33 | 81.64 | 191.90 | 123.00 | -157.77 |
| stoch | control | 3912 | 300.65 | 60.05 | 126.32 | 343.17 | 130.87 | -88.07 |
| stoch | all-market-30-pause | 2535 | 310.50 | 38.55 | 209.47 | 356.96 | 45.64 | 100.88 |
| stoch | all-market-30-tight | 3270 | 336.72 | 55.32 | 219.87 | 372.90 | 65.18 | 88.48 |
| stoch | missed-market-30-pause | 3395 | 264.22 | 49.16 | 120.65 | 332.43 | 72.30 | -13.09 |
| cap7 | control | 3333 | 293.94 | 38.27 | 192.78 | 216.91 | 133.00 | -3.93 |
| cap7 | all-market-30-pause | 2208 | 293.65 | 31.71 | 231.07 | 213.88 | 112.53 | 85.48 |
| cap7 | all-market-30-tight | 2972 | 328.63 | 42.82 | 247.47 | 250.63 | 112.54 | 89.25 |
| cap7 | missed-market-30-pause | 2773 | 303.58 | 32.00 | 224.42 | 280.00 | 90.86 | 113.90 |

Applying the standard V2 selection to stoch produced positive ordinary net in all five blocks. That transfer was exploratory. The highest recent ordinary net in the grid came from tightening costs on stoch after a negative 30-trade sum. Neither finding justifies automatic promotion.

| Block | Standard V2 | V2 pause | Stoch pause | Stoch pause double |
|---|---:|---:|---:|---:|
| 2015–17 | -93.40 | -18.27 | 17.31 | -68.58 |
| 2018–20 | 39.54 | 19.52 | 29.15 | -40.01 |
| 2021–22 | -20.98 | 32.96 | 49.89 | 20.31 |
| 2023–24 | -24.41 | 4.54 | 24.72 | -10.59 |
| 2025–26 | 252.69 | 232.33 | 235.90 | 199.74 |

Metrics arrays hold closed trades, net R, maximum DD R, double net R, double DD R and gold closed trades. Annual series start in 2015. Rolling totals omit DD. Recreate selections with `node shadow-rank.mjs` in this directory.
