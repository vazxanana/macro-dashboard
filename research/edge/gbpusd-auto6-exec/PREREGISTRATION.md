# Pre-registration: gbpusd-auto6-exec (29 Nov 2026)

Paper research only. Nothing live changes, nothing is placed, no rule is proposed. Written and pushed alone, **before any broker tick
of these orders is read**. Owner (28-29 Nov 2026): price the auto-researcher's results at the demo broker's own quotes, **2025
onwards only**.

## Why

The two strongest GBP/USD market-entry groups of the auto-6 worker files (read 29 Nov 2026; no 1-minute rule among GBP/USD's
results), each the group's entry with the highest 2025-now t:

- **p1 (primary)** `gbpusd|1h|choch2+|noctx|mkt|cdl|both|none||4` (worker 3, lane 4): an H1 CHoCH (2 a side, the engine's
  `choch`) FOLLOWED, ATR(14) in its quietest 70 % of 500; market at the next open, stop past the signal candle's far extreme by
  0.1 ATR, target 4R, out after 8 candles. Worker file: n 426, +0.273R after the engine's cost, month t 3.51 (check part n 284,
  t 2.94).
- **p2** `gbpusd|30m|ef96|noctx|mkt|cdl|both|none||0` (worker 2, lane 5): an M30 engulf zone up to 96 candles old fails (the
  engine's `ef`), traded the way of the failure, entry Monday-Friday, quiet ATR (70 %); market at the next open, stop past the
  signal candle by 0.1 ATR, NO target, out after 48 candles. Worker file: n 745, +0.228R, month t 3.07 (check part t 2.17).

Doubts: picked as the best of billions of tries on these years; signal-candle stops are small on GBP/USD (median about 15 and
11 pips, the tenth percentile about 7 and 5 pips), so commission and the spread weigh more than on the ATR-stop rules; p2 has
no target and lives on time exits.

## The rules (unchanged)

`orders.mjs` (`RULES`), equal to the engine's `simulate4` with its GBP/USD cost (0.00008) over 2025-01-01 to 2026-11-21: **p1 422
orders, +0.2575R; p2 735, +0.2443R** (engine identical). No order's time limit runs past the cache.

## The measurement (the `usdjpy-auto6-exec` run.mjs, tags `gu6-*`)

Entry at the broker's GBPUSD ask (buy) / bid (sell) at the entry moment (up to 60 s before); stop and target (p1 only) on the
closing side, looked for on candles moved onto the broker's basis, windows within 0.0002 + 0.0001 a day of a level (0.001 inside
20:55-23:04 UTC); else the closing-side quote at the time limit (up to 3,600 s back). Net = tick R less commission 0.0000225 of the
price a side (0.000045 a round trip) and an ASSUMED financing of 0.5 pip (0.00005) a night on either side, Wednesday three, since
the demo's GBP/USD swap is not on file. Mid R beside it.

## Test and verdict

Per rule, R a trade after costs, t of calendar-month sums, one-sided p, Holm over the two:

- **PASS**: mean > 0, month t >= 2, Holm p < 0.05, at least 100 resolved, exit-unresolved at most 10 % of the entry-resolved.
- **INCONCLUSIVE**: exit-unresolved over 10 %. **TOO FEW**: under 100 resolved. **FAIL** otherwise.

One run. No variant on these years after the result.
