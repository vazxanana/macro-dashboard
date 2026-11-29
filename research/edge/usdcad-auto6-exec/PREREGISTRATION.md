# Pre-registration: usdcad-auto6-exec (29 Nov 2026)

Paper research only. Nothing live changes, nothing is placed, no rule is proposed. Written and pushed alone, **before any broker tick
of these orders is read**. Owner (28-29 Nov 2026): price the auto-researcher's results at the demo broker's own quotes, **2025
onwards only**.

## Why

The two strongest USD/CAD market-entry groups of the auto-6 worker files (read 29 Nov 2026; worker 3, lane 2), each the group's
entry with the highest 2025-now t:

- **c1 (primary)** `usdcad|15m|choch3-|noctx|mkt|atr|both|with|2|2`: an M15 CHoCH (3 a side, the engine's `choch`) FADED, entry on
  Monday-Friday, on the side of the 200-candle average; market at the next open, stop 2 x ATR(14), 2R, out after 240 candles.
  Worker file: n 648, +0.188R after the engine's cost, month t 4.17 (check part n 458, t 3.62).
- **c2** `usdcad|15m|choch5-|noctx|mkt|atr|both|with|1.5|2`: the same with 5 a side, ATR in its busiest 70 %, stop 1.5 ATR, 2R, out
  after 48 candles. Worker file: n 337, +0.249R, month t 3.74.

Doubts: picked as the best of billions of tries on these years; c1 and c2 are one idea; c1's hold is up to 60 hours, so financing
(not on file for the demo's USD/CAD) matters.

## The rules (unchanged)

`orders.mjs` (`RULES`), equal to the engine's `simulate4` with its USD/CAD cost (0.00007) over 2025-01-01 to 2026-11-21: **c1 642
orders, +0.2000R; c2 334, +0.2608R** (engine identical). Orders whose time limit runs past the cache are left out (c1 640 counted).

## The measurement (the `usdjpy-auto6-exec` run.mjs, tags `uc6-*`)

Entry at the broker's USDCAD ask / bid at the entry moment (up to 60 s before); stop and target on the closing side (windows within
0.0002 + 0.0001 a day of a level, 0.001 inside 20:55-23:04 UTC, on the broker's basis); else the quote at the time limit. Net = tick
R less commission 0.0000225 of the price a side and an ASSUMED financing of 0.5 pip (0.00005) a night on either side, Wednesday
three. Mid R beside it.

## Test and verdict

Per rule, R a trade after costs, t of calendar-month sums, one-sided p, Holm over the two: **PASS** mean > 0, month t >= 2, Holm
p < 0.05, at least 100 resolved, exit-unresolved at most 10 %; **INCONCLUSIVE** exit-unresolved over 10 %; **TOO FEW** under 100
resolved; **FAIL** otherwise. One run. No variant on these years after the result.
