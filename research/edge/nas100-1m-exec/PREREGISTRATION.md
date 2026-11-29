# Pre-registration: nas100-1m-exec (29 Nov 2026)

Paper research only. Nothing live changes, nothing is placed, no rule is proposed. Written and pushed alone, **before any broker tick
of these orders is read**. Owner (28-29 Nov 2026): price the auto-researcher's results at the demo broker's own quotes, **2025
onwards only** ("keep researching").

## Why, and what was already seen

The auto-6 Nasdaq workers search with no cost (futures were the plan), so their 1-minute results say nothing about a CFD. Before this
pre-registration, on MID candles only, the engine's own `simulate4` was run on four of the strongest NAS100 1-minute groups at the
demo's measured NAS100 spread (2.7e-5 x price a round trip, `index-vol-breakout-hourcost`): the H4-zone CHoCH limit (+0.338R before
costs, n 2,954) fell to +0.009R, the 2-ATR engulf (+0.068R) to +0.000R; two kept part of it and are tested here. That look was on
mid candles, not ticks; it chose WHICH rules are tested, so it is said here.

- **n1 (primary)** `nas100|1m|eg|noctx|mkt|atr|both|with|1.5|6` (worker 4, lane 1): an M1 engulf (the engine's `eg`), entry candle
  22:00-06:00 UTC, on the side of the 200-candle average; market at the next open, stop 1.5 x ATR(14) of M1, 6R, out after 240
  candles. Mid: n 5,312, +0.167R before costs; at the measured spread +0.084R.
- **n2** `nas100|1m|choch2-|noctx|mkt|atr|both|with|3|3` (worker 10, lane 6): an M1 CHoCH (2 a side) FADED, entry 01:00-07:00 UTC,
  with the 200-candle average, ATR in its quietest 70 %; stop 3 x ATR, 3R, out after 240 candles. Mid: n 1,738, +0.175R; at the
  measured spread +0.127R.

Doubts: picked as the best of billions of tries on these years, then picked again by the mid-cost look above; stops are a few
points (n1 median 9.1 points, n2 16.8), so the spread and any slippage are a large share of 1R; both are Asian-hours readings of
one rising index.

## The rules (unchanged)

`orders.mjs` (`RULES`), equal to the engine's `simulate4` with no cost over 2025-01-01 to 2026-11-21: **n1 5,312 orders,
+0.1666R; n2 1,738 orders, +0.1752R** (engine identical).

## Sample (fixed now)

The broker's tick history is read a few hundred quotes a run. n2 is taken whole; n1 is a **random sample of 1,500 of its 5,312
orders** (seeded shuffle, seed 20261129, the first 1,500 by the shuffled order; `run.mjs` `sampleOf`), so 3,238 orders in all. The
sample changes nothing else: the one-at-a-time chain was already applied on mid candles to choose the orders.

## The measurement (`council/tick-probe.mjs`, `nas100-eg15-exec`'s run.mjs unchanged but for the tags `n1m-*`)

Entry at the broker's NAS100 ask (buy) or bid (sell) at the entry minute (up to 60 s before it); stop and target on the broker's
closing side (looked for on candles moved onto the broker's basis b0, `queriesOf`); else the quote at the time limit (up to 3,600 s
before it). Net = tick R less financing on a buy (0.62 points a night, Friday three); a sell pays nothing. Mid R beside it.

## Test and verdict

Per rule, R a trade after financing, t of calendar-month sums, one-sided p, Holm over the two:

- **PASS**: mean > 0, month t >= 2, Holm p < 0.05, at least 100 resolved, exit-unresolved at most 10 % of the entry-resolved.
- **INCONCLUSIVE**: exit-unresolved over 10 %. **TOO FEW**: under 100 resolved. **FAIL** otherwise.

One run. No variant on these years after the result. Deliverables: `run.mjs`, the query files, `RESULT.md`, `MEANING.md`,
`result.json`, `tests/nas100-1m-exec.test.mjs`.
