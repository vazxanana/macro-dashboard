# Pre-registration: eurusd-auto6-exec (29 Nov 2026)

Paper research only. Nothing live changes, nothing is placed, no rule is proposed. Written and pushed alone, **before any broker tick
of these orders is read**. Owner (28-29 Nov 2026): price the auto-researcher's results at the demo broker's own quotes, **2025
onwards only**.

## Why

The two strongest EUR/USD market-entry groups of the auto-6 worker files (read 29 Nov 2026; 13 EUR/USD results in all, 5 groups),
each the group's entry with the highest 2025-now t. The third group (`ef24`) is the same engulf-failure idea as e1 and is left out;
no 1-minute rule exists for this market.

- **e1 (primary)** `eurusd|30m|ef96|noctx|mkt|atr|both|none|2|6` (worker 1, lane 6): an M30 engulf zone up to 96 candles old fails
  (the engine's `ef`), traded the way of the failure, ATR(14) in its quietest 50 % of 500; market at the next open, stop 2 x ATR,
  target 6R, out after 24 candles. Worker file: n 596, +0.193R after the engine's cost, month t 3.05 (check part n 424, t 2.39).
- **e2** `eurusd|15m|choch2+|noctx|mkt|cdl|both|none||3` (worker 11, lane 2): an M15 CHoCH (2 a side) followed, entry on a
  Wednesday-Friday, ATR in its busiest 30 %; market at the next open, stop past the signal candle's far extreme by 0.1 ATR, 3R,
  out after 24 candles. Worker file: n 352, +0.218R, month t 2.93 (check part n 235, t 2.75).

Doubts: picked as the best of billions of tries on these years; e2's candle stop is about 10 pips (10th percentile under 5), so
the spread and commission matter more there.

## The rules (unchanged)

`orders.mjs` (`RULES`), equal to the engine's `simulate4` with its EUR/USD cost (0.00006) over 2025-01-01 to 2026-11-21: **e1 589
orders, +0.1953R; e2 349, +0.2125R** (engine identical). No order's time limit runs past the cache.

## The measurement (the `usdcad-auto6-exec` run.mjs, tags `eu6-*`)

Entry at the broker's EURUSD ask (buy) / bid (sell) at the entry moment (up to 60 s before); stop and target on the closing side
(windows within 0.0002 + 0.0001 a day of a level, 0.001 inside 20:55-23:04 UTC, on the broker's basis); else the closing-side quote
at the time limit (up to 3,600 s back). Net = tick R less commission 0.0000225 of the price a side (0.000045 a round trip) and an
ASSUMED financing of 0.5 pip (0.00005) a night on either side, Wednesday three, since the demo's EUR/USD swap is not on file. Mid R
beside it.

## Test and verdict

Per rule, R a trade after costs, t of calendar-month sums, one-sided p, Holm over the two: **PASS** mean > 0, month t >= 2, Holm
p < 0.05, at least 100 resolved, exit-unresolved at most 10 %; **INCONCLUSIVE** exit-unresolved over 10 %; **TOO FEW** under 100
resolved; **FAIL** otherwise. Primary = e1. One run. No variant on these years after the result.
