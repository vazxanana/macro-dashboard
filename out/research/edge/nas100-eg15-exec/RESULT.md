# The Nasdaq 15-minute engulf results at the broker's own bid / ask ticks (result)

**Verdict: PASS on the primary rule (f1); 2 of 2 pass (f1, f2). At the broker's own NAS100 bid and ask, after financing: f1 +0.226R (n 511, month t 4.6958; mid +0.292R); f2 +0.208R (n 838, month t 3.5783; mid +0.276R).**

Run 2026-11-29 as pre-registered (`PREREGISTRATION.md`, committed and pushed alone first). Paper research only: nothing live
changed, no rule is proposed. The rules are the auto-researcher's NAS100 15-minute engulf results, found on these same years; they overlap.

## What was run

Every order of each rule, 2025-01-01 to 2026-11-21, entered at the demo broker's NAS100 ask (buy) or bid (sell); stop and target when the
closing side reaches them; else the quote at the time limit. Net = tick R less financing (0.62 points a night on a buy; a sell neither pays nor is credited). f1 and f2 share most of their entries. Sells pay and are credited nothing.

| Rule | Orders | No entry quote | Exit unresolved | Resolved | Won | Mid R | Tick R | Financing R | Net R (month t) | Holm p | Verdict |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| f1 M15 engulf, entry 03-07 UTC, with the 200-candle average, stop past the signal candle, 3R, out after 96 candles | 511 | 0 | 0 | 511 | 31.1 % | +0.292 | +0.226 | 0 | +0.226 (4.6958) | 0.0000 | PASS |
| f2 M15 engulf, entry 01-07 UTC, stop past the signal candle, 4R, out after 240 candles | 838 | 0 | 0 | 838 | 24.6 % | +0.276 | +0.208 | 0.0001 | +0.208 (3.5783) | 0.0002 | PASS |

## Detail by rule

### f1 M15 engulf, entry 03-07 UTC, with the 200-candle average, stop past the signal candle, 3R, out after 96 candles

Tick minus mid −0.065R a trade (month t -3.1619); entry spread in R: median 0.0339, 90th percentile 0.0799; 0.0059 nights held on average. Unresolved: {}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 352 | −1.027 | −1.027 | −0.932 |
| target | 159 | +3.000 | +3.000 | +3.000 |
| never open over the break | 510 | +0.229 | +0.229 | +0.294 |
| open over the 21:00-22:59 break | 1 | −1.001 | −1.024 | −1.000 |
| 2025 | 279 | +0.195 | +0.195 | +0.276 |
| 2026 | 232 | +0.264 | +0.264 | +0.310 |
| buy | 278 | +0.231 | +0.231 | +0.309 |
| sell | 233 | +0.221 | +0.221 | +0.270 |

### f2 M15 engulf, entry 01-07 UTC, stop past the signal candle, 4R, out after 240 candles

Tick minus mid −0.068R a trade (month t -3.6296); entry spread in R: median 0.0299, 90th percentile 0.0684; 0.0274 nights held on average. Unresolved: {}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 632 | −1.028 | −1.028 | −0.937 |
| target | 206 | +4.000 | +4.000 | +4.000 |
| never open over the break | 829 | +0.191 | +0.191 | +0.260 |
| open over the 21:00-22:59 break | 9 | +1.775 | +1.762 | +1.778 |
| 2025 | 462 | +0.100 | +0.100 | +0.179 |
| 2026 | 376 | +0.341 | +0.341 | +0.396 |
| buy | 447 | +0.131 | +0.130 | +0.230 |
| sell | 391 | +0.297 | +0.297 | +0.329 |

## What it means

The broker's own quotes cost these two rules about a quarter of their mid-candle result and leave the rest: filled at Fusion's
NAS100 ask (buy) or bid (sell), stopped and closed at the other side, f1 makes +0.226R a trade against +0.292R on mid (n 511,
month t 4.70) and f2 +0.208R against +0.276R (n 838, month t 3.58). Every order had an entry quote and every exit was resolved.
Unlike the slower Nasdaq leads, the cost is not small here: the stop sits past one 15-minute candle (median about 24 points), so
the entry spread is about 0.03R and a stop-out books about -1.03R; tick minus mid is about -0.07R a trade, month t -3.2.

Unlike those leads, these are not long-only and do not live on the overnight break: nearly every trade closes inside the
session, and sells make about as much as buys (f1 +0.221R / +0.231R; f2 +0.297R / +0.131R), so the result is not simply the
Nasdaq's rise held overnight. Both years are positive (f1 2025 +0.195R, 2026 +0.264R).

What this does and does not show. It is an execution measurement on years the search itself read: 2025-2026 is inside the
auto-6 windows where these rules were chosen out of hundreds of millions of tries, so it says the mid-candle figure was not an
artefact of the candle feed, not that the rules work. f1 and f2 share most of their entries (one idea, two exits), and a 15-minute
engulf at 01-07 UTC on one market was found by looking. A candidate for a pre-registered forward paper record at most, never an
edge; nothing live changed.
