# Six forex pairs, 2024 to today: the structure grid, chosen on the first half, kept only if it holds on the second — pre-registration

Written and committed alone before any result (5 Dec 2026). Owner, 5 Dec 2026: "Keep going, more studies on 2024 onwards". The
pairs of the owner's course watchlist (msnr-direction-sop: XAUUSD, EURUSD, USDCAD, GBPUSD, AUDUSD, USDJPY, GBPJPY) other than gold
(searched in `gold-recent-search`). Only the frozen gold rule was tried on them before (`bos-london-markets`); no grid was.

## Periods and data
OANDA mid M5 candles (research candle cache `<pair>/5m-<year>.json.gz`, to 2026-11-23), cleaned by `gold-robust-search`'s
`clean()`. Discovery D = 2024-01-01 to 2025-06-30 (no candle from 2025-07-01 read), confirmation C = 2025-07-01 to the last candle.

## Costs
Round trips: eurusd 0.00006, gbpusd 0.00008, usdjpy 0.008, audusd 0.00006 (`_lib/edgekit.mjs` `COSTS`, the demo account's), usdcad
0.00007 (edgekit, assumed), gbpjpy 0.014 (`combo-grid-3`, assumed). No financing (forex swaps are not measured here and can go either
way; a limit). Twice the cost for T2. The engine takes no trade whose cost is over 0.5R.

## The grid and the tests
`gold-robust-search`'s grid (19,872 rules) on each pair, `gold-recent-search`'s discovery bar and family rule per pair unchanged (D:
n >= 100, net R > 0, month t >= 2.5, sells net R >= 0 on at least 20; at most 5 finalists a pair, one a family). Finalists of all
pairs committed before C is run. On C, Holm over ALL finalists of all pairs together: T1 net R > 0, month t >= 2, Holm p < 0.05;
T2 twice the cost net R > 0; T3 sells net R >= 0 on at least 10 (and, added here for the trending pairs, buys net R >= 0 on at least
10). Placebo (side-flipped) passes reported per pair. 2020-2023 reported for each finalist. PASS = at least one finalist HOLDS; it
changes no rule (rule 3).
