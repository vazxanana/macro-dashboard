# The two USD/CAD auto-6 results at the broker's own bid / ask ticks (result)

**Verdict: PASS on the primary rule (c1); 2 of 2 pass (c1, c2). At the broker's own USDCAD bid and ask, after commission and financing: c1 +0.173R (n 629, month t 4.4464; mid +0.198R); c2 +0.237R (n 332, month t 3.4558; mid +0.260R).**

Run 2026-11-29 as pre-registered (`PREREGISTRATION.md`, committed and pushed alone first). Paper research only: nothing live
changed, no rule is proposed. The rules are the auto-researcher's USD/CAD results, found on these same years.

## What was run

Every order of each rule, 2025-01-01 to 2026-11-21, entered at the demo broker's USDCAD ask (buy) or bid (sell); stop and target when the
closing side reaches them; else the quote at the time limit. Net = tick R less commission (0.0000225 of the price a side) and an ASSUMED financing of 0.5 pip a night on either side (Friday three); the demo's USD/CAD swap is not on file.

| Rule | Orders | No entry quote | Exit unresolved | Resolved | Won | Mid R | Tick R | Financing R | Net R (month t) | Holm p | Verdict |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| c1 M15 CHoCH (3 a side) faded, Mon-Fri, with the 200-candle average, stop 2 ATR, 2R, out after 240 candles | 640 | 11 | 0 | 629 | 42.1 % | +0.198 | +0.244 | 0.0135 | +0.173 (4.4464) | 0.0000 | PASS |
| c2 M15 CHoCH (5 a side) faded, Mon-Fri, with the 200-candle average, busy ATR, stop 1.5 ATR, 2R, out after 48 candles | 334 | 2 | 0 | 332 | 45.8 % | +0.260 | +0.317 | 0.0114 | +0.237 (3.4558) | 0.0003 | PASS |

## Detail by rule

### c1 M15 CHoCH (3 a side) faded, Mon-Fri, with the 200-candle average, stop 2 ATR, 2R, out after 240 candles

Tick minus mid +0.046R a trade (month t 4.0163); entry spread in R: median 0, 90th percentile 0.0093; 0.3672 nights held on average. Unresolved: {}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 364 | −1.035 | −1.102 | −1.050 |
| target | 265 | +2.000 | +1.923 | +1.912 |
| never open over the break | 462 | +0.144 | +0.083 | +0.094 |
| open over the 21:00-22:59 break | 167 | +0.519 | +0.421 | +0.486 |
| 2025 | 328 | +0.181 | +0.113 | +0.138 |
| 2026 | 301 | +0.312 | +0.237 | +0.262 |
| buy | 337 | +0.402 | +0.330 | +0.358 |
| sell | 292 | +0.061 | −0.009 | +0.012 |

### c2 M15 CHoCH (5 a side) faded, Mon-Fri, with the 200-candle average, busy ATR, stop 1.5 ATR, 2R, out after 48 candles

Tick minus mid +0.057R a trade (month t 2.6245); entry spread in R: median 0, 90th percentile 0.0118; 0.253 nights held on average. Unresolved: {}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 171 | −1.031 | −1.105 | −1.036 |
| target | 135 | +2.000 | +1.917 | +1.874 |
| time | 26 | +0.449 | +0.337 | +0.399 |
| never open over the break | 266 | +0.268 | +0.196 | +0.195 |
| open over the 21:00-22:59 break | 66 | +0.519 | +0.401 | +0.522 |
| 2025 | 185 | +0.358 | +0.282 | +0.289 |
| 2026 | 147 | +0.266 | +0.180 | +0.224 |
| buy | 178 | +0.432 | +0.351 | +0.381 |
| sell | 154 | +0.185 | +0.105 | +0.120 |

## What it means

Both rules keep their result at the broker's quotes. The demo is a raw-spread account (median quoted spread 0 at the entries), so the
cost is the commission and the assumed financing (0.5 pip a night either side), together about 0.07-0.08R a trade; tick fills were
slightly better than the mid candles, which carry the engine's cost. Every order with an entry quote was resolved.

What the passes do NOT say:

- Found on these years among billions of tries; c1 and c2 are one idea (fade an M15 CHoCH on the side of the 200-candle trend).
- c1's sells make nothing (-0.009R, n 292): its result is the buys in a rising USD/CAD. c2's sells are positive but smaller.
- The trades held over the 21:00-22:59 UTC break make several times the rest, as in the other results.
- The demo's USD/CAD swap is not on file; the financing is an assumption.

Two candidates for a forward record from 29 Nov 2026, never edges. No variant on these years.
