# NAS100 5-minute results at the demo's measured spread: result (29 Nov 2026)

Pre-registered in `PREREGISTRATION.md` (committed alone first). Engine `simulate4` unchanged; OANDA mid M5, 2025-01-01 to 2026-11-21.
Gate: before cost the primary gives n 4,681, +0.1049R a trade (the worker file: n 4,731, +0.1051R to a later end date).

## Verdict: PASS on the pre-registered bar (in-sample years: a candidate for a tick test, never an edge)

Primary `nas100|5m|choch2-|noctx|mid12|atr|both|none|1.5|0` (fade a 2-a-side CHoCH, limit at the signal candle's middle for 12
candles, stop 1.5 x ATR(14), out after 12 candles):

| Cost | 2025-now (n, R a trade, month t) | search to Aug 2025 | check Aug 2025-now |
|---|---|---|---|
| none | 4,681, +0.105R, t 4.91 | +0.169R, t 6.22 | +0.076R, t 2.98 |
| C1 (spread 2.7e-5 x price) | 4,681, **+0.078R, t 3.69** | +0.141R, t 5.57 | +0.049R, t 1.92 |
| C2 (twice) | 4,681, +0.051R, t 2.42 | +0.114R, t 4.72 | +0.022R, t 0.85 |

The spread takes about 0.027R a trade. What is weak: the check half alone is t 1.92 at C1 and 0.85 at C2, and the rule is
fading: +0.17R in the first seven months, +0.05R since.

## Family (descriptive)
1,747 rules: 1,728 still positive at C1, 996 with month t >= 2; median R lost to the spread 0.027R, median net +0.097R. They
overlap heavily: one Nasdaq 5-minute effect found many times, not 1,747 edges.

## What it does not answer
A limit at the candle's middle fills on mid candles whenever the mid touches it; at the broker a buy fills only when the ASK
reaches it. That queue effect is the likely cost, larger than the spread; only the broker's own ticks answer it (the next step,
as `nas100-eg15-exec`). Every month here was read by the search. Nothing live changed.
