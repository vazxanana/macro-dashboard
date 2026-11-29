# The two EUR/USD auto-6 results at the broker's own bid / ask ticks (result)

**Verdict: PASS on the primary rule (e1); 2 of 2 pass (e1, e2). At the broker's own EURUSD bid and ask, after commission and financing: e1 +0.185R (n 584, month t 2.6892; mid +0.199R); e2 +0.159R (n 348, month t 2.1363; mid +0.217R).**

Run 2026-11-29 as pre-registered (`PREREGISTRATION.md`, committed and pushed alone first). Paper research only: nothing live
changed, no rule is proposed. The rules are the auto-researcher's EUR/USD results, found on these same years.

## What was run

Every order of each rule, 2025-01-01 to 2026-11-21, entered at the demo broker's EURUSD ask (buy) or bid (sell); stop and target when the
closing side reaches them; else the quote at the time limit. Net = tick R less commission (0.0000225 of the price a side) and an ASSUMED financing of 0.5 pip a night on either side (Wednesday three); the demo's EUR/USD swap is not on file.

| Rule | Orders | No entry quote | Exit unresolved | Resolved | Won | Mid R | Tick R | Financing R | Net R (month t) | Holm p | Verdict |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| e1 M30 engulf zone (96 candles) fails, traded the way of the failure, quiet ATR (lowest 50 %), stop 2 ATR, 6R, out after 24 candles | 589 | 5 | 0 | 584 | 38.9 % | +0.199 | +0.228 | 0.0058 | +0.185 (2.6892) | 0.0072 | PASS |
| e2 M15 CHoCH (2 a side) followed, Wed-Fri, ATR in its busiest 30 %, stop past the signal candle + 0.1 ATR, 3R, out after 24 candles | 349 | 1 | 0 | 348 | 39.1 % | +0.217 | +0.239 | 0.0187 | +0.159 (2.1363) | 0.0163 | PASS |

## Detail by rule

### e1 M30 engulf zone (96 candles) fails, traded the way of the failure, quiet ATR (lowest 50 %), stop 2 ATR, 6R, out after 24 candles

Tick minus mid +0.029R a trade (month t 3.1142); entry spread in R: median 0, 90th percentile 0; 0.1952 nights held on average. Unresolved: {}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 331 | −1.028 | −1.068 | −1.036 |
| target | 20 | +6.000 | +5.955 | +5.953 |
| time | 233 | +1.516 | +1.471 | +1.460 |
| never open over the break | 472 | +0.100 | +0.062 | +0.070 |
| open over the 21:00-22:59 break | 112 | +0.767 | +0.705 | +0.743 |
| 2025 | 308 | +0.186 | +0.149 | +0.166 |
| 2026 | 276 | +0.275 | +0.226 | +0.235 |
| buy | 307 | +0.220 | +0.178 | +0.185 |
| sell | 277 | +0.236 | +0.194 | +0.215 |

### e2 M15 CHoCH (2 a side) followed, Wed-Fri, ATR in its busiest 30 %, stop past the signal candle + 0.1 ATR, 3R, out after 24 candles

Tick minus mid +0.022R a trade (month t 1.2334); entry spread in R: median 0, 90th percentile 0; 0.3046 nights held on average. Unresolved: {}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 186 | −1.031 | −1.099 | −1.017 |
| target | 72 | +3.000 | +2.907 | +2.911 |
| time | 90 | +0.653 | +0.561 | +0.611 |
| never open over the break | 263 | +0.118 | +0.057 | +0.074 |
| open over the 21:00-22:59 break | 85 | +0.612 | +0.476 | +0.660 |
| 2025 | 188 | +0.121 | +0.047 | +0.124 |
| 2026 | 160 | +0.378 | +0.292 | +0.326 |
| buy | 184 | +0.143 | +0.066 | +0.109 |
| sell | 164 | +0.347 | +0.264 | +0.338 |

## What it means

Both rules keep a positive result at the broker's quotes, both just over the bar. The demo is a raw-spread account (median quoted
spread 0 at the entries), so the cost is the commission and the assumed financing (0.5 pip a night either side). Every order with an
entry quote was resolved (6 orders had none).

What the passes do NOT say:

- Found on these same years (2025 onwards) among billions of tries; the tick prices check execution, they are not new evidence.
- e1 earns on its time exits (233 of 584 trades, +1.47R each) and on the trades held over the 21:00-22:59 UTC break (n 112, +0.71R);
  the trades never open over the break make +0.06R. Its 6R target was reached 20 times.
- e2 has a tight stop (median about 10 pips, some under 5): tick minus mid is about -0.06R a trade, and 2025 alone makes +0.05R
  after costs. Its sells (+0.26R) carry it, its buys make +0.07R.
- The demo's EUR/USD swap is not on file; the financing is an assumption (Wednesday counted three nights).

Two candidates for a forward record from 29 Nov 2026, never edges. No variant on these years.
