# NAS100 5-minute results of the auto-researcher at the demo's measured spread (pre-registered 29 Nov 2026)

Written before any cost was charged on these rules. Owner: "only 2025 onwards"; "keep researching".

## Question
The auto-6 researcher found 1,747 distinct NAS100 5-minute rules that clear its result bar (t >= 1 in search, check and
2025 to now). It ran them with NO cost (the owner: futures). A 5-minute stop on the Nasdaq is small, so the cost may decide
them. Does the strongest one survive the demo broker's measured spread?

## Rules (frozen in `family.json`, read from the council-data worker files of 29 Nov 2026 08:xx UTC)
- **Primary**: the family's best rule by its own 2025-now t: `nas100|5m|choch2-|noctx|mid12|atr|both|none|1.5|0`
  (fade a 2-a-side CHoCH, limit at the signal candle's middle for 12 candles, stop 1.5 x ATR(14), no target, out after 12
  candles; worker 10). Chosen by the search's own t before any cost was looked at.
- **Family**: all 1,747 rules (descriptive only, no verdict).

## Data and harness
OANDA mid M5 of NAS100 (the engine's `loadSet6`: 15m from 2020 for warm-up, M5 from 2024-12-01), the engine's own
`simulate4` unchanged, window 2025-01-01 to 2026-11-21 (search part to 2025-08-01, check part after).

## Cost
- **C1**: one round trip = 2.7e-5 x price (the demo's NAS100 spread, the same in every hour: `index-vol-breakout-hourcost`),
  through the engine's `D.costRel`. No commission on the demo's NAS100. Overnight financing is not charged (under 0.01R a trade
  in `nq1-leads-exec`; these trades last at most a day).
- **C2**: twice C1 (slippage and wider spreads at news).

## Bar (primary)
PASS only when, at C1: mean R > 0 on 2025-now with month-sum t >= 2, mean > 0 in both the search and the check part, and
mean > 0 at C2. Else FAIL.

## Reported, no verdict
The share of the 1,747 rules with mean > 0 and with month t >= 2 at C1; the median R a trade lost to C1.

## Limits said now
Every month here was read by the search (in sample): a PASS is a candidate for a tick test, never an edge. The rules overlap
heavily (one effect found many times). A limit at mid on mid candles fills more easily than at the broker's bid / ask.
