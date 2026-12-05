# Nasdaq 100, 2024 to today: the structure grid, chosen on the first half, kept only if it holds on the second — pre-registration

Written and committed alone before any result (5 Dec 2026). Owner, 5 Dec 2026: "Only focus 2024 till today", "Keep looking for
studies". The owner's second market. Doubt written first: the Nasdaq rose strongly through 2024-2026, so a rule that mostly buys
can look good for that reason alone; sells must not lose.

## Periods and data
OANDA mid M5 NAS100 (research candle cache `nas100/5m-<year>.json.gz`), cleaned by `gold-robust-search`'s `clean()` (no candle from
Friday 22:00 to Sunday 21:00 UTC, Friday 21:00-21:59 only when flat). Discovery D = 2024-01-01 to 2025-06-30 (no candle from
2025-07-01 read), confirmation C = 2025-07-01 to the last candle of 2026 in the cache.

## Costs
As `obsidian-holdout` for nas100: a round trip of 2.7e-5 of the price (the measured CFD spread), a buy's financing of 0.62 a night
(its `COSTS.nas100`, nights by `council/fills.mjs`); twice both for T2. The engine takes no trade whose cost is over 0.5R.

## The grid and the tests
`gold-robust-search`'s grid (19,872 rules: M15, M30, H1, H4; the same triggers, location, trend, entries, stops, targets; entry
hours any, 07-12, 12-17 UTC; holds 96 / 48 / 48 / 30 candles). Selection and tests are `gold-recent-search`'s, unchanged (D: n >= 100,
net R > 0, month t >= 2.5, sells net R >= 0 on at least 20; at most 5 finalists, one a family; C: T1 net R > 0, month t >= 2, Holm p <
0.05; T2 twice the cost net R > 0; T3 sells net R >= 0 on at least 10). Placebo passes reported. Finalists committed before C is run.
