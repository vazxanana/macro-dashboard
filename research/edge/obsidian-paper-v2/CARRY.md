# Shadow history across New Year

[Run 50603857424](https://github.com/vazxanana/macro-dashboard/actions/runs/50603857424) · [Replay](carry.mjs) · [Raw results](carry-results.jsonl) · [Monthly checks](carry-months.json)

## Decision

Keep live V2 unchanged. The prior [shadow replay](SHADOW.md) used January resets. With the gold stochastic filter the 30-trade pause drops from 310.50R to 273.09R in 2021–26 if shadow outcomes carry forward. The corresponding change on plain V2 is only −0.11R. All five single windows on plain V2 improved recent net and realized drawdown against plain V2. Only two improved recent net on the stochastic parent. These are historical comparisons on previously examined data.

## January 2021 through 18 December 2026

Net, realized drawdown and differences in units of initial risk. Double applies twice the modeled execution cost both to shadow decisions and to accepted trades. The model may take different trades. Full covers 2015–26.

| Parent | Rule | Closed | Net | DD | Double net | Full net | Full DD | Full double net | Change vs parent after removing best three relative months |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| v2 | control | 4122 | 207.30 | 70.52 | 37.51 | 153.44 | 163.47 | -273.69 | 0.00 |
| v2 | reset | 2690 | 269.84 | 47.64 | 174.31 | 271.10 | 47.64 | 71.07 | 14.13 |
| v2 | w20 | 2616 | 265.56 | 40.73 | 161.69 | 231.23 | 106.31 | -0.56 | 1.87 |
| v2 | w25 | 2611 | 236.61 | 38.71 | 157.77 | 189.25 | 87.28 | 31.59 | -27.08 |
| v2 | w30 | 2613 | 269.73 | 47.64 | 175.17 | 265.51 | 47.64 | 63.39 | 6.72 |
| v2 | w35 | 2680 | 254.31 | 40.27 | 145.50 | 236.55 | 65.94 | 23.27 | -11.38 |
| v2 | w40 | 2701 | 250.61 | 41.90 | 157.07 | 256.45 | 45.96 | 19.73 | -10.94 |
| v2 | vote | 2648 | 273.30 | 53.00 | 196.82 | 287.92 | 53.00 | 87.65 | 9.53 |
| stoch | control | 3912 | 300.65 | 60.05 | 126.32 | 343.17 | 130.87 | -88.07 | 0.00 |
| stoch | reset | 2535 | 310.50 | 38.55 | 207.61 | 356.96 | 45.64 | 86.85 | -43.40 |
| stoch | w20 | 2403 | 353.40 | 30.44 | 254.33 | 406.58 | 69.15 | 171.76 | -3.26 |
| stoch | w25 | 2423 | 263.72 | 32.39 | 173.25 | 253.44 | 70.68 | 58.98 | -92.53 |
| stoch | w30 | 2457 | 273.09 | 36.46 | 181.31 | 307.60 | 44.17 | 43.60 | -80.81 |
| stoch | w35 | 2532 | 298.45 | 36.76 | 197.49 | 348.30 | 45.47 | 116.58 | -61.09 |
| stoch | w40 | 2518 | 307.50 | 46.61 | 206.09 | 322.76 | 75.13 | 59.80 | -47.91 |
| stoch | vote | 2487 | 288.28 | 43.56 | 219.29 | 356.38 | 46.74 | 101.39 | -67.24 |

## Why the leader needs more evidence

The 20-trade stochastic variant beat its parent in 32 of 72 months. Its gain of 52.76R becomes −3.26R after dropping the three months with the largest paired gains. Its worst month was −10.02R. The matched sample earned 347.44R. The 25-trade variant produced 263.72R. No variant was positive in every block with doubled costs.

| Block | Stochastic 20 | Stochastic 20 double | V2 vote | V2 vote double |
|---|---:|---:|---:|---:|
| 2015–17 | -15.12 | -91.05 | -0.15 | -71.80 |
| 2018–20 | 68.30 | 8.47 | 14.77 | -37.37 |
| 2021–22 | 65.84 | 53.52 | 33.58 | 12.97 |
| 2023–24 | 41.84 | 7.28 | 8.26 | -4.18 |
| 2025–26 | 245.73 | 193.54 | 231.46 | 188.03 |

## Reproduction and limits

Each market independently shadows eligible directional opportunities, including ones blocked by the shared position. At entry, use only exits strictly before that timestamp. A negative trailing sum pauses that market. An incomplete window permits trading. Reset clears 30-trade history each January. The w rows retain the specified window across years. Vote pauses when at least two of 20, 30 and 40 are negative. Only completed shadow outcomes carry across years. The upstream signal replay and shared position still restart annually. No unresolved year-end outcome is imputed.

Stoch uses the previous gold stochastic 21/3/3 chase filter plus 06 UTC gold fill exclusion. Books retains the original missing-signal convention. Matched discards incomplete opportunities. Arrays are closed count, net and realized DD. Monthly totals use UTC exits from January 2015. The final month is partial.

Run `node carry-months.mjs` in this directory. The paired range resamples 24 calendar quarters of monthly differences against the same parent with replacement 10,000 times and shows the central 95% of totals. The range for stochastic 20 spans −71.01R to +172.11R. This diagnostic assumes exchangeable quarters and does not correct for rule selection or guarantee future performance.
