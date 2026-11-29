# The two USD/JPY auto-6 results at the broker's own bid / ask ticks (result)

**Verdict: PASS on the primary rule (j1); 2 of 2 pass (j1, j2). At the broker's own USDJPY bid and ask, after commission and financing: j1 +0.116R (n 329, month t 5.0944; mid +0.118R); j2 +0.111R (n 334, month t 3.9007; mid +0.125R).**

Run 2026-11-29 as pre-registered (`PREREGISTRATION.md`, committed and pushed alone first). Paper research only: nothing live
changed, no rule is proposed. The rules are the auto-researcher's USD/JPY results, found on these same years.

## What was run

Every order of each rule, 2025-01-01 to 2026-11-21, entered at the demo broker's USDJPY ask (buy) or bid (sell); stop and target when the
closing side reaches them; else the quote at the time limit. Net = tick R less commission (0.0000225 of the price a side) and an ASSUMED financing of 0.5 pip a night on either side (Friday three); the demo's USD/JPY swap is not on file.

| Rule | Orders | No entry quote | Exit unresolved | Resolved | Won | Mid R | Tick R | Financing R | Net R (month t) | Holm p | Verdict |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| j1 H1 engulf against the 200-candle average, ATR in its busiest 70 %, stop 3 ATR, 0.5R, out after 24 candles | 339 | 10 | 0 | 329 | 72.3 % | +0.118 | +0.131 | 0.0047 | +0.116 (5.0944) | 0.0000 | PASS |
| j2 M30 return to an engulf zone (12 candles), against the 200-candle average, busy ATR, stop 3 ATR, 0.5R, out after 240 candles | 341 | 7 | 0 | 334 | 75.8 % | +0.125 | +0.131 | 0.005 | +0.111 (3.9007) | 0.0000 | PASS |

## Detail by rule

### j1 H1 engulf against the 200-candle average, ATR in its busiest 70 %, stop 3 ATR, 0.5R, out after 24 candles

Tick minus mid +0.013R a trade (month t 1.6295); entry spread in R: median 0, 90th percentile 0.0038; 0.6231 nights held on average. Unresolved: {}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 60 | −1.014 | −1.029 | −1.014 |
| target | 228 | +0.500 | +0.486 | +0.474 |
| time | 41 | −0.246 | −0.265 | −0.207 |
| never open over the break | 165 | +0.235 | +0.225 | +0.205 |
| open over the 21:00-22:59 break | 164 | +0.026 | +0.007 | +0.030 |
| 2025 | 174 | +0.156 | +0.143 | +0.137 |
| 2026 | 155 | +0.103 | +0.085 | +0.096 |
| buy | 164 | +0.145 | +0.132 | +0.128 |
| sell | 165 | +0.117 | +0.100 | +0.107 |

### j2 M30 return to an engulf zone (12 candles), against the 200-candle average, busy ATR, stop 3 ATR, 0.5R, out after 240 candles

Tick minus mid +0.006R a trade (month t 0.9705); entry spread in R: median 0, 90th percentile 0.005; 0.4551 nights held on average. Unresolved: {}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 81 | −1.021 | −1.042 | −0.992 |
| target | 253 | +0.500 | +0.480 | +0.483 |
| never open over the break | 212 | +0.216 | +0.201 | +0.200 |
| open over the 21:00-22:59 break | 122 | −0.015 | −0.045 | −0.005 |
| 2025 | 180 | +0.117 | +0.101 | +0.122 |
| 2026 | 154 | +0.148 | +0.123 | +0.129 |
| buy | 169 | +0.134 | +0.115 | +0.129 |
| sell | 165 | +0.128 | +0.107 | +0.121 |

## What it means

Both rules keep their mid-candle result at the broker's quotes; the spread is small against a 3-ATR stop, and the assumed financing
(0.5 pip a night either side) costs about 0.005R a trade. Every order with an entry quote was resolved.

What the pass does NOT say:

- Found on these same years as the best of billions of tries: an execution check, not new evidence. j1 and j2 are one idea (fade an
  engulf against the 200-candle trend with a wide stop and a small target).
- A 0.5R target wins about three trades in four and a stop loses a full R, so a short run of stops costs months of gains; the result
  rests on that win rate holding.
- Unlike the gold and Nasdaq results, it does NOT live on trades held over the 21:00-22:59 UTC break (those are about zero); it is
  even by side (buys +0.13 / +0.12R, sells +0.10 / +0.11R) and both years are positive.
- The demo's USD/JPY swap is not on file; the financing is an assumption.

Two candidates for a forward record from 29 Nov 2026, never edges. No variant on these years.
