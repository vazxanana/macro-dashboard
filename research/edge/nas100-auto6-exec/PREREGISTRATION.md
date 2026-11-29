# Pre-registration: nas100-auto6-exec (29 Nov 2026)

Paper research only. Nothing live changes, nothing is placed, no rule is proposed. Written and pushed alone, **before any broker tick
of these orders is read**. Owner (29 Nov 2026): "the more edges pass we got the better", 2025 onwards only.

## Why, and what was already seen

The auto-6 Nasdaq workers search with no cost. Before this pre-registration, on MID candles only, the engine's `simulate4` was run on
all 74 NAS100 5-, 15- and 30-minute market-entry groups with a 2025-now t of 4 or more, at the demo's measured NAS100 spread (2.7e-5 x
price a round trip). That screen chose the three tested here (the three strongest distinct ones without a higher-timeframe zone
context); it is said here because it is a look at these years.

- **q1 (primary)** `nas100|5m|choch8-|noctx|mkt|atr|both|against|1|0`: an M5 CHoCH (8 a side) FADED, entry Tuesday-Thursday,
  against the 200-candle average; market at the next open, stop 1 x ATR(14), no target, out after 96 candles. Mid: 643 orders,
  +0.540R before costs; at the measured spread +0.500R.
- **q2** `nas100|30m|egr12|noctx|mkt|atr|both|none|0.5|6`: an M30 first return to an engulf zone (12 candles), ATR in its busiest 50 %,
  stop 0.5 ATR, 6R, out after 240 candles. Mid: 558 orders, +0.416R; at the spread +0.396R.
- **q3** `nas100|15m|choch2+|noctx|mkt|cdl|short|against||6`: an M15 CHoCH (2 a side) followed, sells only, Tuesday-Thursday, against
  the 200-candle average, stop past the signal candle by 0.1 ATR, 6R, out after 240 candles. Mid: 317 orders, +0.586R; at the spread
  +0.561R.

Doubts: picked as the best of billions of tries and again by the mid-cost screen; q1 wins 13 % of the time with no target, so a few
big trades decide it; all three read one rising index.

## The rules (unchanged)

`orders.mjs` (`RULES`), equal to the engine's `simulate4` with no cost over 2025-01-01 to 2026-11-21 (q1 643, q2 558, q3 317 orders,
means as above). Orders whose time limit runs past the cache are left out (q2 550, q3 314 counted).

## The measurement (the `nas100-1m-exec` run.mjs, tags `na6-*`; a rule with no target asks for no target ticks)

Entry at the broker's NAS100 ask / bid at the entry minute; stop and target on the closing side on the broker's basis; else the quote
at the time limit. Net = tick R less financing on a buy (0.62 points a night, Friday three). Mid R beside it.

## Test and verdict

Per rule, R a trade after financing, t of calendar-month sums, one-sided p, Holm over the three: **PASS** mean > 0, month t >= 2,
Holm p < 0.05, at least 100 resolved, exit-unresolved at most 10 %; **INCONCLUSIVE** exit-unresolved over 10 %; **TOO FEW** under
100 resolved; **FAIL** otherwise. One run. No variant on these years after the result.
