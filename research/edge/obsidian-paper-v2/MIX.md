# Eight combinations on the Obsidian sweep benchmark

[Run](https://github.com/vazxanana/macro-dashboard/actions/runs/50621057591) · [Frozen comparison](MIX-PLAN.md) · [CSV](mix-summary.csv) · [Raw output](mix-results.jsonl)

L excludes fills from 07:30 inclusive until 08:30 exclusive London local time. N excludes Nasdaq when the last three common daily close intervals support the intended direction in Nasdaq and oppose it in SPX500. V excludes either market when the last 12 completed M5 bars average more than 2.5 times the 96-bar mean range. See [context tests](CONTEXT.md) for all input conventions. Each portfolio starts from the same stochastic, shadow and sweep rules. Double reprices the shadow history and accepted trades.

## Historical results

Recent runs from January 2021 through 18 December 2026. Full starts in January 2015. Values in units of initial risk after modeled costs. DD is realized drawdown. Trimmed change removes the three largest positive monthly differences versus sweep from each recent paired comparison.

| Filters | Recent closed | Net | DD | Double net | Full net | Full DD | Full double net | Trimmed change |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| sweep | 2309 | 378.76 | 24.95 | 275.48 | 435.04 | 68.64 | 199.96 | 0.00 |
| L | 2254 | 396.23 | 24.01 | 289.61 | 450.30 | 71.04 | 222.94 | 5.04 |
| N | 2263 | 384.54 | 24.11 | 282.96 | 445.42 | 63.03 | 223.88 | -2.01 |
| LN | 2209 | 400.92 | 22.99 | 297.10 | 461.95 | 65.43 | 245.71 | 8.92 |
| V | 2275 | 383.36 | 22.90 | 279.28 | 431.66 | 68.28 | 193.03 | -0.83 |
| LV | 2220 | 400.83 | 22.52 | 293.42 | 442.69 | 70.68 | 211.92 | 8.52 |
| NV | 2229 | 389.14 | 22.28 | 286.77 | 442.11 | 61.55 | 217.54 | 1.12 |
| LNV | 2175 | 405.52 | 21.50 | 300.90 | 454.41 | 63.94 | 235.27 | 11.18 |

LNV led recent ordinary and stressed net with the smallest recent DD. It beat sweep in 39 of 72 months and had 52 positive months, the same count as sweep. Excluding incomplete indicator inputs left 399.79R against 372.80R. The full-period return leader was LN. Comparing the five blocks shows LNV trailed sweep in 2018–20 and 2025–26. No filter combination earned positive stressed net in all five blocks. Historical selection of the component rules makes these figures exploratory.

| Block | Sweep net | LNV net | LNV DD | LNV double net |
|---|---:|---:|---:|---:|
| 2015–17 | -10.19 | -8.09 | 63.94 | -79.41 |
| 2018–20 | 66.47 | 56.98 | 60.83 | 13.77 |
| 2021–22 | 77.85 | 89.39 | 21.50 | 74.13 |
| 2023–24 | 53.14 | 71.92 | 18.96 | 30.40 |
| 2025–26 | 247.76 | 244.21 | 19.89 | 196.37 |

## Paper evaluation

The [plan](MIX-PLAN.md) was committed before the replay. No independent results yet. The available council-data ledger ended 18 December 2026 at 22:00 UTC. The prospective scorer is offline and requires a complete event stream. No feed subscription, trading, scheduled execution or deployment was added.

Run `node --test mix-paper.test.mjs` and `node mix-paper.mjs events.jsonl` from this directory. The seed contains the previous 20 closed outcomes for each market in exit-time order as UTC seconds, ordinary net R and cost R. The scorer starts flat on 21 December 2026. Use one chronological event per line. Record all eligible directional opportunities after the gold stochastic and hour gates, before shadow, sweep or slot exclusion. Include exit events for skipped opportunities. At equal times put exits first then entries ordered by market and ID. Outcomes at the entry timestamp free the slot but enter shadow history only at a later timestamp.

Entry fields are type (entry), globally unique id, market (gold or nasdaq), signal and fill t in UTC seconds, cost in R, sweeps as the 12-bar reference count over six completed bars, vol as the range ratio, and for Nasdaq own3 and other3 as signed changes relative to the intended direction in {-1,0,1}. Exit fields are type (exit), id, t and grossR. Use the same completed-bar timestamps and daily pairing as context.mjs. Review is a numeric screening flag only. Independently audit completeness and timestamps before interpreting it. The scorer cannot detect omitted events.
