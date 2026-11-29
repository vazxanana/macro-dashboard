# The Nasdaq 1-minute results at the broker's own bid / ask ticks (result)

**Verdict: FAIL on the primary rule (n1); 1 of 2 pass (n2). At the broker's own NAS100 bid and ask, after financing: n1 +0.017R (n 1489, month t 0.187; mid +0.169R); n2 +0.087R (n 1734, month t 2.1065; mid +0.176R).**

Run 2026-11-29 as pre-registered (`PREREGISTRATION.md`, committed and pushed alone first). Paper research only: nothing live
changed, no rule is proposed. The rules are the auto-researcher's NAS100 1-minute results, found on these same years (n1 a seeded sample of 1,500 of its orders).

## What was run

Every order of each rule, 2025-01-01 to 2026-11-21, entered at the demo broker's NAS100 ask (buy) or bid (sell); stop and target when the
closing side reaches them; else the quote at the time limit. Net = tick R less financing (0.62 points a night on a buy; a sell neither pays nor is credited). n1 is a seeded sample of 1,500 of its 5,312 orders. Sells pay and are credited nothing.

| Rule | Orders | No entry quote | Exit unresolved | Resolved | Won | Mid R | Tick R | Financing R | Net R (month t) | Holm p | Verdict |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| n1 M1 engulf, entry 22-06 UTC, with the 200-candle average, stop 1.5 ATR, 6R, out after 240 candles | 1500 | 5 | 6 | 1489 | 20.3 % | +0.169 | +0.017 | 0 | +0.017 (0.187) | 0.4258 | FAIL |
| n2 M1 CHoCH (2 a side) faded, entry 01-07 UTC, with the 200-candle average, quiet ATR, stop 3 ATR, 3R, out after 240 candles | 1738 | 0 | 4 | 1734 | 29.5 % | +0.176 | +0.087 | 0 | +0.087 (2.1065) | 0.0352 | PASS |

## Detail by rule

### n1 M1 engulf, entry 22-06 UTC, with the 200-candle average, stop 1.5 ATR, 6R, out after 240 candles

Tick minus mid −0.152R a trade (month t -3.7487); entry spread in R: median 0.0862, 90th percentile 0.1918; 0 nights held on average. Unresolved: {"window not read":6}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 1154 | −1.226 | −1.226 | −0.917 |
| target | 252 | +6.000 | +6.000 | +5.000 |
| time | 83 | −0.868 | −0.868 | +0.604 |
| never open over the break | 1280 | −0.006 | −0.006 | +0.152 |
| open over the 21:00-22:59 break | 209 | +0.157 | +0.157 | +0.276 |
| 2025 | 791 | −0.117 | −0.117 | +0.056 |
| 2026 | 698 | +0.168 | +0.168 | +0.297 |
| buy | 784 | −0.019 | −0.019 | +0.138 |
| sell | 705 | +0.057 | +0.057 | +0.203 |

### n2 M1 CHoCH (2 a side) faded, entry 01-07 UTC, with the 200-candle average, quiet ATR, stop 3 ATR, 3R, out after 240 candles

Tick minus mid −0.088R a trade (month t -5.1681); entry spread in R: median 0.0491, 90th percentile 0.1045; 0 nights held on average. Unresolved: {"window not read":4}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 1216 | −1.028 | −1.028 | −0.903 |
| target | 429 | +3.000 | +3.000 | +2.991 |
| time | 89 | +1.281 | +1.281 | +1.348 |
| never open over the break | 1734 | +0.087 | +0.087 | +0.176 |
| 2025 | 924 | −0.014 | −0.014 | +0.109 |
| 2026 | 810 | +0.203 | +0.203 | +0.251 |
| buy | 983 | +0.107 | +0.107 | +0.193 |
| sell | 751 | +0.061 | +0.061 | +0.154 |

## What it means

The spread and the broker's own fills take most of a 1-minute Nasdaq rule: tick minus mid -0.15R a trade on n1 (stop 9 points) and
-0.09R on n2 (stop 17 points). Stops fill worse on ticks than on candles (n1 stops -1.23R against -0.92R on mid), and the entry
spread alone is 0.05-0.09R. Every order with an entry quote but 10 was resolved.

- **n1 fails**: +0.017R a trade after costs (n 1,489, month t 0.19). The mid-candle +0.169R is not there at the broker.
- **n2 passes the bar, barely**: +0.087R (n 1,734, month t 2.11), but 2025 is -0.014R and 2026 +0.203R: one year carries it.

What the pass does NOT say: n2 was found on these years among billions of tries and picked again by a mid-cost screen before this
test; a month t of 2.1 with one losing year is the weakest pass so far. A candidate for a forward record at most, never an edge;
1-minute rules on a CFD with a few-point stop are mostly cost. No variant on these years.
