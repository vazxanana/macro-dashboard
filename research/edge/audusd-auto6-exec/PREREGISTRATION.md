# Pre-registration: audusd-auto6-exec (29 Nov 2026)

Paper research only. Nothing live changes, nothing is placed, no rule is proposed. Written and pushed alone, **before any broker tick
of these orders is read**. Owner (28-29 Nov 2026): price the auto-researcher's results at the demo broker's own quotes, **2025
onwards only**.

## Why

The two strongest AUD/USD market-entry groups of the auto-6 worker files (council-data `research/auto/`, read 29 Nov 2026; 19
AUD/USD results in all, 1-minute rules none), each the group's entry with the highest 2025-now t (the best group overall,
`audusd|15m|choch2-|noctx|mid3|…`, is a limit at the candle's middle, not a market entry, and is left out):

- **a1 (primary)** `audusd|5m|choch2-|noctx|mkt|atr|both|against|3|1` (worker 4, also worker 8): an M5 CHoCH (2 a side, the
  engine's `choch`) FADED, entry hour 19-22 UTC, against the 200-candle average; market at the next open, stop 3 x ATR(14), 1R,
  out after 96 candles. Worker file: n 389, +0.133R after the engine's cost, t 3.15 (check part n 277, t 2.50).
- **a2** `audusd|15m|egr12|noctx|mkt|atr|both|none|2|6` (worker 6, also worker 6 lane 4): an M15 first return to an engulf zone up
  to 12 candles old that closes back out, entry hour 11-14 UTC, no trend filter; market at the next open, stop 2 ATR, 6R, out after
  4 candles (an hour: about 4 in 5 end on the time limit). Worker file: n 323, +0.145R, t 2.98.

Doubts: picked as the best of billions of tries on these years. a1's stop is small (median 5.7 pips, 10th percentile 3.5) and 163 of
its 387 entries fall in the 21:00 UTC hour, the rollover, when the raw-spread account's spread widens and quotes can be missing: the
cost may decide it. a2's 6R target is rarely reached in an hour: its result lives on time exits.

## The rules (unchanged)

`orders.mjs` (`RULES`), equal to the engine's `simulate4` with its AUD/USD cost (0.00006) over 2025-01-01 to 2026-11-21: **a1 387
orders, +0.1293R; a2 319, +0.1458R** (engine identical: n and mean). No order's time limit runs past the cache.

## The measurement (the `usdjpy-auto6-exec` / `usdcad-auto6-exec` run.mjs, tags `au6-*`)

Entry at the broker's AUDUSD ask (buy) / bid (sell) at the entry moment (up to 60 s before); stop and target on the closing side
(windows of 5-minute candles within 0.0002 + 0.0001 a day of a level, 0.001 inside 20:55-23:04 UTC, on the broker's basis); else the
closing-side quote at the time limit (up to 3,600 s back). Net = tick R less the demo's commission 0.0000225 of the price a side
(0.000045 a round trip) and an ASSUMED financing of 0.5 pip (0.00005) a night on either side, Wednesday three, since the demo's
AUD/USD swap is not on file. Mid R beside it.

## Test and verdict

Per rule, R a trade after costs, t of calendar-month sums, one-sided p, Holm over the two:

- **PASS**: mean > 0, month t >= 2, Holm p < 0.05, at least 100 resolved, exit-unresolved at most 10 % of the entry-resolved.
- **INCONCLUSIVE**: exit-unresolved over 10 %. **TOO FEW**: under 100 resolved. **FAIL** otherwise.

The primary rule's verdict is the study's headline. One run. No variant on these years after the result. A pass is a candidate
for a forward record, never an edge.
