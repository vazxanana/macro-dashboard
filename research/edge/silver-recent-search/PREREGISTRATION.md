# Silver, 2024 to today: the structure grid, chosen on the first half, kept only if it holds on the second — pre-registration

Written and committed alone before any result (5 Dec 2026). Owner, 5 Dec 2026: "Keep going, more studies on 2024 onwards".
Silver is gold's closest market and the one rule that holds on gold since 2024 lost on silver (`bos-london-markets`), so silver gets
its own search. Doubt written first: silver rose strongly through 2024-2026, so a rule that mostly buys can look good for that
reason alone; sells must not lose.

## Periods and data
OANDA mid M5 silver (research candle cache `xag/5m-<year>.json.gz`, to 2026-11-23), cleaned by `gold-robust-search`'s `clean()`.
Discovery D = 2024-01-01 to 2025-06-30 (no candle from 2025-07-01 read), confirmation C = 2025-07-01 to the last candle in the cache.

## Costs
$0.03 a round trip (`_lib/edgekit.mjs` `COSTS.xag`). Silver's financing is not measured at the broker: a buy pays gold's measured
rate as a share of price (`FIN.xau.long` 0.000148 x price a night, `council/fills.mjs` nights). Twice both for T2. The engine takes
no trade whose cost is over 0.5R.

## The grid and the tests
`gold-robust-search`'s grid (19,872 rules), with `gold-recent-search`'s selection and tests unchanged (D: n >= 100, net R > 0,
month t >= 2.5, sells net R >= 0 on at least 20; at most 5 finalists, one a family; C: T1 net R > 0, month t >= 2, Holm p < 0.05;
T2 twice the cost net R > 0; T3 sells net R >= 0 on at least 10). Placebo (side-flipped) passes reported. Finalists committed
before C is run. 2020-2023 reported for each finalist. PASS = at least one finalist HOLDS; it changes no rule (rule 3).
