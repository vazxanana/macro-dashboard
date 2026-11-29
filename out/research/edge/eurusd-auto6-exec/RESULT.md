# The two EUR/USD auto-6 results at the broker's own bid / ask ticks (result)

**Verdict: INCONCLUSIVE on the primary rule (e1); 0 of 2 pass. At the broker's own EURUSD bid and ask, after commission and financing: e1 −0.668R (n 351, month t -6.4278; mid −0.638R); e2 +0.019R (n 258, month t 0.2066; mid +0.079R).**

Run 2026-11-29 as pre-registered (`PREREGISTRATION.md`, committed and pushed alone first). Paper research only: nothing live
changed, no rule is proposed. The rules are the auto-researcher's EUR/USD results, found on these same years.

## What was run

Every order of each rule, 2025-01-01 to 2026-11-21, entered at the demo broker's EURUSD ask (buy) or bid (sell); stop and target when the
closing side reaches them; else the quote at the time limit. Net = tick R less commission (0.0000225 of the price a side) and an ASSUMED financing of 0.5 pip a night on either side (Wednesday three); the demo's EUR/USD swap is not on file.

| Rule | Orders | No entry quote | Exit unresolved | Resolved | Won | Mid R | Tick R | Financing R | Net R (month t) | Holm p | Verdict |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| e1 M30 engulf zone (96 candles) fails, traded the way of the failure, quiet ATR (lowest 50 %), stop 2 ATR, 6R, out after 24 candles | 589 | 5 | 233 | 351 | 5.7 % | −0.638 | −0.627 | 0.0027 | −0.668 (-6.4278) | 1.0000 | INCONCLUSIVE |
| e2 M15 CHoCH (2 a side) followed, Wed-Fri, ATR in its busiest 30 %, stop past the signal candle + 0.1 ATR, 3R, out after 24 candles | 349 | 1 | 90 | 258 | 27.9 % | +0.079 | +0.094 | 0.0078 | +0.019 (0.2066) | 0.8363 | INCONCLUSIVE |

## Detail by rule

### e1 M30 engulf zone (96 candles) fails, traded the way of the failure, quiet ATR (lowest 50 %), stop 2 ATR, 6R, out after 24 candles

Tick minus mid +0.010R a trade (month t 1.0718); entry spread in R: median 0, 90th percentile 0; 0.0855 nights held on average. Unresolved: {"no quote at the time limit":233}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 331 | −1.028 | −1.068 | −1.036 |
| target | 20 | +6.000 | +5.955 | +5.953 |
| never open over the break | 321 | −0.657 | −0.695 | −0.666 |
| open over the 21:00-22:59 break | 30 | −0.314 | −0.381 | −0.328 |
| 2025 | 184 | −0.721 | −0.756 | −0.731 |
| 2026 | 167 | −0.524 | −0.570 | −0.534 |
| buy | 191 | −0.595 | −0.637 | −0.605 |
| sell | 160 | −0.666 | −0.705 | −0.676 |

### e2 M15 CHoCH (2 a side) followed, Wed-Fri, ATR in its busiest 30 %, stop past the signal candle + 0.1 ATR, 3R, out after 24 candles

Tick minus mid +0.015R a trade (month t 0.66); entry spread in R: median 0, 90th percentile 0; 0.0969 nights held on average. Unresolved: {"no quote at the time limit":90}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 186 | −1.031 | −1.099 | −1.017 |
| target | 72 | +3.000 | +2.907 | +2.911 |
| never open over the break | 233 | +0.047 | −0.018 | +0.001 |
| open over the 21:00-22:59 break | 25 | +0.531 | +0.368 | +0.810 |
| 2025 | 141 | −0.063 | −0.132 | −0.048 |
| 2026 | 117 | +0.284 | +0.202 | +0.232 |
| buy | 145 | −0.002 | −0.077 | −0.033 |
| sell | 113 | +0.217 | +0.143 | +0.223 |

## What it means

(to be written)
