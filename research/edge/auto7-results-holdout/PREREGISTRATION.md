# The auto-researcher's auto-7 results on a holdout, 2021-2024 (pre-registration, 6 Dec 2026)

Written and committed, with the frozen list `leads.json`, before any candle of the test window was read for these rules.

## Why now
Version auto-7 (the owner's structure skill: the QM after a body-close CHoCH) has searched its whole space. Its worker files on
council-data (6 Dec 2026, 13:35 UTC) hold 20,144 distinct groups; every worker has looked at about 20,000 of them and none has made
a new check look for one to three days (worker 1: last look 07:35 UTC 6 Dec; worker 10: 3 Dec). The report over all 51 worker files:
about 41 billion tries, 921,630 check looks, 1,200 results (t >= 1 in the search, January to July 2025, the check, August 2025 to
now, and the whole of 2025 to now), **0 leads** (Holm over 921,630 looks needs a check t of about 5.4). The best results have a
check t near 4 on 200-400 trades, almost all Nasdaq 5-minute buys from August 2025 on, a rising market.

## Question
Do the same frozen rules make money after costs on 2021-01-01 to 2024-12-31, years the auto-7 search never read?

## The list (`leads.json`, frozen)
The engine's own `report()` order (by the 2025-now t), skipping a result whose search and check figures (n, mean, t, market,
timeframe) are exactly those of an earlier one (the same trades under a filter that did not bind, e.g. the same rule with the
15-minute or the 1-hour structure above). **R01-R25**: the first 25 so kept (NAS100 M5 23, NAS100 M30 1, USD/JPY M5 1).
**G01-G10**: the next 10 gold results so kept (the standing aim is gold and the Nasdaq; gold had none in the first 25).

## Data and method (the method of `auto6-leads-holdout`)
OANDA mid candles 2020-01-01 (warm-up) to 2024-12-31 through the site's candle service, M5 for NAS100, gold and USD/JPY, kept
outside git. The timeframe set is built the engine's own way (`auto6-leads-holdout` `setFor`: M15 from M5, then `setOf`, W1 from
M15, M5 added as read). The engine's own `simulate7` on each market's set; trades whose fill is in 2021-01-01 to 2024-12-31.
Costs and nights exactly as `obsidian-holdout` (`COSTS`, imported): NAS100 2.7e-5 x price a round trip plus 0.62 points a night
on buys; gold $0.30 plus `FIN.xau.long` a night on buys; USD/JPY 0.008 plus an ASSUMED 0.005 a night either side.

## Tests
- **Survives (primary)**: mean R a trade after costs > 0 AND t of calendar-month sums >= 2, Holm over all 35 at 0.05.
- **Held up (second tier, reported, never called a pass)**: mean R after costs > 0, month t >= 1, at least 3 of the 4 years
  positive after costs, still positive at twice the costs, at least 100 trades.
- Everything else: **did not repeat**.
Reported for each, not judged: each year, before costs, twice the costs, trades, buys. Near-copies of one idea are listed by family
(market, timeframe, side); a family counts once.

## Reading
A survivor repeats on years its search never saw: a candidate for the broker's-ticks check and a forward record, never an edge.
2021-2024 had a Nasdaq bear year (2022): a long-only rule that only made money in 2021, 2023 and 2024 is the market, and the year
split shows it. A rule that did not repeat is closed on these years; no variant of it is tested on them. Nothing live changes
from this study (the owner decides). The auto-researcher itself is not changed by this study.
