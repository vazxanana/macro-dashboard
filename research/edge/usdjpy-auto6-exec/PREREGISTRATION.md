# Pre-registration: usdjpy-auto6-exec (29 Nov 2026)

Paper research only. Nothing live changes, nothing is placed, no rule is proposed. Written and pushed alone, **before any broker tick
of these orders is read**. Owner (28-29 Nov 2026): price the auto-researcher's results at the demo broker's own quotes, **2025
onwards only**.

## Why

The two strongest USD/JPY market-entry groups of the auto-6 worker files (read 29 Nov 2026), each the group's entry with the highest
2025-now t:

- **j1 (primary)** `usdjpy|1h|eg|noctx|mkt|atr|both|against|3|0.5` (worker 8, lane 2): an H1 engulf (the engine's `eg`) AGAINST the
  200-candle average, ATR(14) in its busiest 70 % of 500; market at the next open, stop 3 x ATR, target 0.5R, out after 24 candles.
  Worker file: n 343, +0.124R after the engine's cost, month t 5.74 (check part n 238, t 4.85), 72 % won.
- **j2** `usdjpy|30m|egr12|noctx|mkt|atr|both|against|3|0.5` (worker 1, lane 1): an M30 first return to an engulf zone up to 12
  candles old that closes back out, against the 200-candle average, busy ATR, stop 3 ATR, 0.5R, out after 240 candles. Worker
  file: n 348, +0.118R, month t 4.05.

Doubts: picked as the best of billions of tries on these years; a wide stop and a small target win often and lose big, so a few
stops decide the result; j1 and j2 are the same "fade an engulf against the trend" idea.

## The rules (unchanged)

`orders.mjs` (`RULES`), equal to the engine's `simulate4` with its USD/JPY cost (0.008) over 2025-01-01 to 2026-11-21: **j1 341
orders, +0.1218R; j2 346, +0.1143R**. Orders whose time limit runs past the cache are left out (j1 339, j2 341 counted).

## The measurement (`council/tick-probe.mjs`, the `gold-auto6-exec` run.mjs with tags `uj6-*`)

Entry at the broker's USDJPY ask (buy) / bid (sell) at the entry moment (up to 60 s before); stop and target on the closing side,
looked for on candles moved onto the broker's basis, windows of 5-minute candles within 0.02 + 0.01 a day of a level (0.10 inside
20:55-23:04 UTC); else the closing-side quote at the time limit (up to 3,600 s back). Net = tick R less commission 0.0000225 of the
price a side and an ASSUMED financing of 0.5 pip (0.005) a night on either side, Wednesday three, since the demo's USD/JPY swap is
not on file. Mid R beside it.

## Test and verdict

Per rule, R a trade after costs, t of calendar-month sums, one-sided p, Holm over the two:

- **PASS**: mean > 0, month t >= 2, Holm p < 0.05, at least 100 resolved, exit-unresolved at most 10 % of the entry-resolved.
- **INCONCLUSIVE**: exit-unresolved over 10 %. **TOO FEW**: under 100 resolved. **FAIL** otherwise.

One run. No variant on these years after the result.
