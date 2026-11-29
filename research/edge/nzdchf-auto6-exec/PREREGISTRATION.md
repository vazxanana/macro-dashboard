# Pre-registration: nzdchf-auto6-exec (29 Nov 2026)

Paper research only. Nothing live changes, nothing is placed, no rule is proposed. Written and pushed alone, **before any broker
tick of these orders is read**. Owner (28-29 Nov 2026): price the auto-researcher's results at the demo broker's own quotes, **2025
onwards only**.

## Why

The strongest market-entry group of each market in the auto-6 worker files (read 29 Nov 2026, council-data `research/auto/`),
each the group's entry with the highest 2025-now t:

- **n1 (primary)** `nzdusd|1h|egr96|noctx|mkt|atr|both|none|1.5|2` (worker 4): an H1 first return to an engulf zone up to 96 candles
  old that closes back out, signal on a Monday, Tuesday or Wednesday; market at the next open, stop 1.5 x ATR(14), target 2R, out
  after 8 candles. Worker file: n 394, +0.099R after the engine's cost, month t 2.89 (check part n 262, t 1.73).
- **c1** `usdchf|1h|eg|noctx|mkt|atr|both|none|3|3` (worker 3, lane 2): an H1 engulf followed, entry hour 08-14 UTC; stop 3 x ATR, 3R,
  out after 8 candles. Worker file: n 339, +0.143R, month t 3.14 (check part n 238, t 2.04).

Passed over on purpose: the top USD/CHF group by t (`usdchf|5m|choch3-|…`, t 5.24) and NZD/USD's `5m|choch3-` both enter only at
21-23 UTC on 5-minute ATR stops, inside the rollover where both earlier USD/CHF leads died at the broker (`usdchf-blk-exec`,
`usdchf-fade-exec`); 1-minute and limit / middle entries are left out by the task's rule. The rollover split is reported for both
rules.

Doubts: picked as the best of billions of tries on these years; with an 8-candle limit most trades are time exits, so a few stops
decide the result; the two rules are different ideas on different markets.

## The rules (unchanged)

`orders.mjs` (`RULES`), equal to the engine's `simulate4` with its cost (0.00007 a round trip) over 2025-01-01 to 2026-11-21:
**n1 391 orders, +0.0975R; c1 336, +0.1366R** (gate: the engine gives the same n and mean). Median stop 13.6 pips (n1), 29.1 pips (c1).

## The measurement (`council/tick-probe.mjs`, the `usdcad-auto6-exec` run.mjs with tags `nc6-*`)

Entry at the broker's ask (buy) / bid (sell) at the entry moment (up to 60 s before); stop and target on the closing side, looked
for on candles moved onto the broker's basis, windows of 5-minute candles within 0.0002 + 0.0001 a day of a level (0.001 inside
20:55-23:04 UTC); else the closing-side quote at the time limit (up to 3,600 s back). Net = tick R less commission 0.0000225 of the
price a side (0.000045 a round trip) and an ASSUMED financing of 0.5 pip (0.00005) a night on either side, Wednesday three, since
the demo's swaps are not on file. Mid R beside it. Reported apart: trades open over the 21:00-22:59 UTC break against the rest.

## Test and verdict

Per rule, R a trade after costs, t of calendar-month sums, one-sided p, Holm over the two:

- **PASS**: mean > 0, month t >= 2, Holm p < 0.05, at least 100 resolved, exit-unresolved at most 10 % of the entry-resolved.
- **INCONCLUSIVE**: exit-unresolved over 10 %. **TOO FEW**: under 100 resolved. **FAIL** otherwise.

One run. No variant on these years after the result.
