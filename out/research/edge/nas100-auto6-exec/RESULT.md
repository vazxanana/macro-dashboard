# The Nasdaq 5-, 15- and 30-minute results at the broker's own bid / ask ticks (result)

**Verdict: PASS on the primary rule (q1); 3 of 3 pass (q1, q2, q3). At the broker's own NAS100 bid and ask, after financing: q1 +0.518R (n 643, month t 3.8511; mid +0.540R); q2 +0.400R (n 541, month t 3.7391; mid +0.435R); q3 +0.559R (n 313, month t 4.2663; mid +0.606R).**

Run 2026-11-29 as pre-registered (`PREREGISTRATION.md`, committed and pushed alone first). Paper research only: nothing live
changed, no rule is proposed. The rules are the auto-researcher's NAS100 5-, 15- and 30-minute results, found on these same years.

## What was run

Every order of each rule, 2025-01-01 to 2026-11-21, entered at the demo broker's NAS100 ask (buy) or bid (sell); stop and target when the
closing side reaches them; else the quote at the time limit. Net = tick R less financing (0.62 points a night on a buy; a sell neither pays nor is credited). Sells pay and are credited nothing.

| Rule | Orders | No entry quote | Exit unresolved | Resolved | Won | Mid R | Tick R | Financing R | Net R (month t) | Holm p | Verdict |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| q1 M5 CHoCH (8 a side) faded, Tue-Thu, against the 200-candle average, stop 1 ATR, no target, out after 96 candles | 643 | 0 | 0 | 643 | 13.7 % | +0.540 | +0.519 | 0.0009 | +0.518 (3.8511) | 0.0001 | PASS |
| q2 M30 return to an engulf zone (12 candles), busy ATR, stop 0.5 ATR, 6R, out after 240 candles | 550 | 9 | 0 | 541 | 20.5 % | +0.435 | +0.402 | 0.002 | +0.400 (3.7391) | 0.0001 | PASS |
| q3 M15 CHoCH (2 a side) followed, sells only, Tue-Thu, against the 200-candle average, stop past the signal candle, 6R, out after 240 candles | 314 | 1 | 0 | 313 | 23.3 % | +0.606 | +0.559 | 0 | +0.559 (4.2663) | 0.0000 | PASS |

## Detail by rule

### q1 M5 CHoCH (8 a side) faded, Tue-Thu, against the 200-candle average, stop 1 ATR, no target, out after 96 candles

Tick minus mid −0.021R a trade (month t -1.1089); entry spread in R: median 0.039, 90th percentile 0.0925; 0.0918 nights held on average. Unresolved: {}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 555 | −1.046 | −1.046 | −0.997 |
| time | 88 | +10.391 | +10.387 | +10.235 |
| never open over the break | 570 | +0.356 | +0.356 | +0.372 |
| open over the 21:00-22:59 break | 73 | +1.796 | +1.788 | +1.852 |
| 2025 | 328 | +0.355 | +0.354 | +0.392 |
| 2026 | 315 | +0.690 | +0.690 | +0.695 |
| buy | 294 | +0.380 | +0.378 | +0.391 |
| sell | 349 | +0.637 | +0.637 | +0.666 |

### q2 M30 return to an engulf zone (12 candles), busy ATR, stop 0.5 ATR, 6R, out after 240 candles

Tick minus mid −0.033R a trade (month t -1.1222); entry spread in R: median 0.0232, 90th percentile 0.0413; 0.2163 nights held on average. Unresolved: {}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 430 | −1.043 | −1.044 | −0.969 |
| target | 111 | +6.000 | +5.996 | +5.874 |
| never open over the break | 454 | +0.179 | +0.179 | +0.249 |
| open over the 21:00-22:59 break | 87 | +1.564 | +1.551 | +1.405 |
| 2025 | 266 | +0.575 | +0.573 | +0.615 |
| 2026 | 275 | +0.234 | +0.233 | +0.261 |
| buy | 272 | +0.340 | +0.336 | +0.361 |
| sell | 269 | +0.465 | +0.465 | +0.509 |

### q3 M15 CHoCH (2 a side) followed, sells only, Tue-Thu, against the 200-candle average, stop past the signal candle, 6R, out after 240 candles

Tick minus mid −0.047R a trade (month t -1.9209); entry spread in R: median 0.0222, 90th percentile 0.0609; 0.2684 nights held on average. Unresolved: {}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 239 | −1.027 | −1.027 | −0.959 |
| target | 69 | +6.000 | +6.000 | +6.000 |
| time | 5 | +1.312 | +1.312 | +0.980 |
| never open over the break | 245 | +0.291 | +0.291 | +0.314 |
| open over the 21:00-22:59 break | 68 | +1.527 | +1.527 | +1.659 |
| 2025 | 176 | +0.568 | +0.568 | +0.595 |
| 2026 | 137 | +0.548 | +0.548 | +0.621 |
| sell | 313 | +0.559 | +0.559 | +0.606 |

## What it means

All three keep most of their mid-candle result at the broker's quotes: their stops are wide enough (median 21-36 points) that the
spread is 0.02-0.04R and the broker's own fills cost a further 0.02-0.05R. Every order with an entry quote was resolved.

What the passes do NOT say:

- Found on these years among billions of tries, then picked again by a mid-cost screen before this test: execution checks, not new
  evidence.
- q1 (no target) loses 555 of 643 trades and lives on 88 time exits averaging +10.4R: a handful of runs decides it.
- q2 and q3 (6R targets) hit the target on about one trade in five; their trades held over the 21:00-22:59 UTC break make several
  times the rest (the same shape as the Nasdaq leads and gold g1).
- Both sides and both years are positive in all three; q3 is sells only, against the 200-candle trend, in a rising index.

Candidates for a forward record from 29 Nov 2026, never edges. No variant on these years.
