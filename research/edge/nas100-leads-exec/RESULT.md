# The auto-6 Nasdaq leads at the broker's own bid / ask ticks (result)

**Verdict: FAIL on the primary rule (L1); 3 of 8 pass (L6, L7, L8). At the broker's own NAS100 bid and ask, after financing: L1 +0.057R (n 297, month t 1.478; mid +0.137R); L2 −0.003R (n 353, month t -0.1662; mid +0.060R); L3 −0.587R (n 536, month t -2.6062; mid +0.268R); L4 +0.071R (n 454, month t 0.4077; mid +0.221R); L5 −0.092R (n 469, month t -1.0253; mid +0.032R); L6 +0.178R (n 332, month t 3.0311; mid +0.227R); L7 +0.211R (n 286, month t 3.3329; mid +0.244R); L8 +0.359R (n 412, month t 4.0364; mid +0.401R).**

Run 2026-12-01 as pre-registered (`PREREGISTRATION.md`, committed and pushed alone first). Paper research only: nothing live
changed, no rule is proposed. The rules are the auto-6 NAS100 leads with the highest check t, found on these same years.

## What was run

Every order of each rule, 2025-01-01 to 2026-11-21, entered at the demo broker's NAS100 ask (buy) or bid (sell); stop and target when the
closing side reaches them; else the quote at the time limit. Net = tick R less financing (0.62 points a night on a buy; a sell neither pays nor is credited). Sells pay and are credited nothing.

| Rule | Orders | No entry quote | Exit unresolved | Resolved | Won | Mid R | Tick R | Financing R | Net R (month t) | Holm p | Verdict |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| L1 M1 return to an engulf zone (48 candles) inside a weekly failed zone, sells, quiet ATR, stop 3 ATR, 3R, 48 candles | 301 | 0 | 4 | 297 | 42.8 % | +0.137 | +0.057 | 0 | +0.057 (1.478) | 0.3485 | FAIL |
| L2 M1 engulf inside a weekly failed zone, sells, 01-07 UTC Wed-Fri, stop 3 ATR, 0.5R, 96 candles | 353 | 0 | 0 | 353 | 67.1 % | +0.060 | −0.003 | 0 | −0.003 (-0.1662) | 1.0000 | FAIL |
| L3 M1 CHoCH (3 a side) followed, 04-06 UTC, quiet ATR, stop 0.75 ATR, 4R, 96 candles | 600 | 60 | 4 | 536 | 39.9 % | +0.268 | −0.587 | 0 | −0.587 (-2.6062) | 1.0000 | FAIL |
| L4 M1 CHoCH (3 a side) followed, buys, Mon-Wed, stop 1 ATR, no target, 48 candles | 600 | 108 | 38 | 454 | 31.7 % | +0.221 | +0.074 | 0.0023 | +0.071 (0.4077) | 1.0000 | FAIL |
| L5 M1 return to an engulf zone (12 candles) inside an M30 failed zone, quiet ATR, stop 2 ATR, no target, 48 candles | 600 | 96 | 35 | 469 | 23.7 % | +0.032 | −0.090 | 0.0022 | −0.092 (-1.0253) | 1.0000 | FAIL |
| L6 M5 return to a failed engulf zone (48 candles), 01-09 UTC Mon-Wed, with the trend, quiet ATR, stop 1.5 ATR, 1.5R, 96 candles | 376 | 44 | 0 | 332 | 47.6 % | +0.227 | +0.178 | 0 | +0.178 (3.0311) | 0.0073 | PASS |
| L7 M15 CHoCH (5 a side) followed, with the trend, quiet ATR, stop 3 ATR, no target, 48 candles | 341 | 52 | 3 | 286 | 36.7 % | +0.244 | +0.213 | 0.0022 | +0.211 (3.3329) | 0.0030 | PASS |
| L8 M5 break of the last 2-a-side swing inside an M30 failed zone, stop 1 ATR, 6R, 48 candles | 521 | 101 | 8 | 412 | 22.8 % | +0.401 | +0.360 | 0.0011 | +0.359 (4.0364) | 0.0002 | PASS |

## Detail by rule

### L1 M1 return to an engulf zone (48 candles) inside a weekly failed zone, sells, quiet ATR, stop 3 ATR, 3R, 48 candles

Tick minus mid −0.080R a trade (month t -3.3734); entry spread in R: median 0.0345, 90th percentile 0.0729; 0.0875 nights held on average. Unresolved: {"no quote at the time limit":4}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 148 | −1.099 | −1.099 | −0.976 |
| target | 31 | +3.000 | +3.000 | +2.966 |
| time | 118 | +0.733 | +0.733 | +0.789 |
| never open over the break | 259 | +0.115 | +0.115 | +0.178 |
| open over the 21:00-22:59 break | 38 | −0.339 | −0.339 | −0.140 |
| 2025 | 118 | +0.113 | +0.113 | +0.244 |
| 2026 | 179 | +0.020 | +0.020 | +0.066 |
| sell | 297 | +0.057 | +0.057 | +0.137 |

### L2 M1 engulf inside a weekly failed zone, sells, 01-07 UTC Wed-Fri, stop 3 ATR, 0.5R, 96 candles

Tick minus mid −0.063R a trade (month t -3.3266); entry spread in R: median 0.043, 90th percentile 0.0779; 0 nights held on average. Unresolved: {}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 115 | −1.038 | −1.038 | −0.830 |
| target | 237 | +0.500 | +0.500 | +0.494 |
| time | 1 | −0.151 | −0.151 | −0.127 |
| never open over the break | 353 | −0.003 | −0.003 | +0.060 |
| 2025 | 144 | −0.033 | −0.033 | +0.042 |
| 2026 | 209 | +0.018 | +0.018 | +0.074 |
| sell | 353 | −0.003 | −0.003 | +0.060 |

### L3 M1 CHoCH (3 a side) followed, 04-06 UTC, quiet ATR, stop 0.75 ATR, 4R, 96 candles

Tick minus mid −0.855R a trade (month t -4.2255); entry spread in R: median 0.3206, 90th percentile 0.5772; 0 nights held on average. Unresolved: {"no quote at the time limit":4}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 293 | −2.948 | −2.948 | −0.779 |
| target | 212 | +4.000 | +4.000 | +1.900 |
| time | 31 | −9.638 | −9.638 | −1.000 |
| never open over the break | 536 | −0.587 | −0.587 | +0.268 |
| 2025 | 338 | −0.352 | −0.352 | +0.360 |
| 2026 | 198 | −0.988 | −0.988 | +0.111 |
| buy | 249 | −0.166 | −0.166 | +0.305 |
| sell | 287 | −0.952 | −0.952 | +0.236 |

### L4 M1 CHoCH (3 a side) followed, buys, Mon-Wed, stop 1 ATR, no target, 48 candles

Tick minus mid −0.147R a trade (month t -1.0556); entry spread in R: median 0.1065, 90th percentile 0.2476; 0.0198 nights held on average. Unresolved: {"no quote at the time limit":38}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 268 | −1.509 | −1.512 | −0.945 |
| time | 186 | +2.355 | +2.353 | +1.900 |
| never open over the break | 425 | +0.110 | +0.110 | +0.232 |
| open over the 21:00-22:59 break | 29 | −0.461 | −0.497 | +0.049 |
| 2025 | 290 | +0.132 | +0.128 | +0.345 |
| 2026 | 164 | −0.028 | −0.029 | +0.001 |
| buy | 454 | +0.074 | +0.071 | +0.221 |

### L5 M1 return to an engulf zone (12 candles) inside an M30 failed zone, quiet ATR, stop 2 ATR, no target, 48 candles

Tick minus mid −0.122R a trade (month t -5.8511); entry spread in R: median 0.0807, 90th percentile 0.1618; 0.0768 nights held on average. Unresolved: {"no quote at the time limit":35}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 345 | −1.120 | −1.122 | −0.979 |
| time | 124 | +2.776 | +2.772 | +2.844 |
| never open over the break | 420 | −0.131 | −0.131 | +0.003 |
| open over the 21:00-22:59 break | 49 | +0.260 | +0.238 | +0.284 |
| 2025 | 286 | −0.143 | −0.146 | −0.025 |
| 2026 | 183 | −0.007 | −0.008 | +0.122 |
| buy | 220 | −0.218 | −0.222 | −0.120 |
| sell | 249 | +0.022 | +0.022 | +0.167 |

### L6 M5 return to a failed engulf zone (48 candles), 01-09 UTC Mon-Wed, with the trend, quiet ATR, stop 1.5 ATR, 1.5R, 96 candles

Tick minus mid −0.049R a trade (month t -1.8309); entry spread in R: median 0.0508, 90th percentile 0.0939; 0 nights held on average. Unresolved: {}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 174 | −1.022 | −1.022 | −0.914 |
| target | 158 | +1.500 | +1.500 | +1.484 |
| never open over the break | 332 | +0.178 | +0.178 | +0.227 |
| 2025 | 225 | +0.131 | +0.131 | +0.189 |
| 2026 | 107 | +0.277 | +0.277 | +0.308 |
| buy | 215 | +0.268 | +0.268 | +0.302 |
| sell | 117 | +0.013 | +0.013 | +0.090 |

### L7 M15 CHoCH (5 a side) followed, with the trend, quiet ATR, stop 3 ATR, no target, 48 candles

Tick minus mid −0.031R a trade (month t -1.459); entry spread in R: median 0.0099, 90th percentile 0.0167; 0.4091 nights held on average. Unresolved: {"no quote at the time limit":3}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 164 | −1.052 | −1.052 | −1.003 |
| time | 122 | +1.914 | +1.910 | +1.921 |
| never open over the break | 195 | −0.372 | −0.372 | −0.331 |
| open over the 21:00-22:59 break | 91 | +1.468 | +1.461 | +1.476 |
| 2025 | 184 | +0.173 | +0.171 | +0.216 |
| 2026 | 102 | +0.286 | +0.284 | +0.294 |
| buy | 183 | +0.274 | +0.271 | +0.296 |
| sell | 103 | +0.106 | +0.106 | +0.152 |

### L8 M5 break of the last 2-a-side swing inside an M30 failed zone, stop 1 ATR, 6R, 48 candles

Tick minus mid −0.041R a trade (month t -1.4941); entry spread in R: median 0.047, 90th percentile 0.1034; 0.068 nights held on average. Unresolved: {"no quote at the time limit":8}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 316 | −1.037 | −1.037 | −0.965 |
| target | 69 | +6.000 | +5.999 | +5.899 |
| time | 27 | +2.292 | +2.284 | +2.340 |
| never open over the break | 379 | +0.315 | +0.315 | +0.358 |
| open over the 21:00-22:59 break | 33 | +0.876 | +0.863 | +0.887 |
| 2025 | 285 | +0.238 | +0.237 | +0.286 |
| 2026 | 127 | +0.634 | +0.633 | +0.658 |
| buy | 205 | +0.258 | +0.256 | +0.270 |
| sell | 207 | +0.461 | +0.461 | +0.530 |

## What it means

(to be written)
