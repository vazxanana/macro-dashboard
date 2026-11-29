# The two GBP/USD auto-6 results at the broker's own bid / ask ticks (result)

**Verdict: PASS on the primary rule (p1); 2 of 2 pass (p1, p2). At the broker's own GBPUSD bid and ask, after commission and financing: p1 +0.243R (n 420, month t 3.0072; mid +0.265R); p2 +0.175R (n 729, month t 2.1388; mid +0.256R).**

Run 2026-11-29 as pre-registered (`PREREGISTRATION.md`, committed and pushed alone first). Paper research only: nothing live
changed, no rule is proposed. The rules are the auto-researcher's GBP/USD results, found on these same years.

## What was run

Every order of each rule, 2025-01-01 to 2026-11-21, entered at the demo broker's GBPUSD ask (buy) or bid (sell); stop and target when the
closing side reaches them; else the quote at the time limit. Net = tick R less commission (0.0000225 of the price a side) and an ASSUMED financing of 0.5 pip a night on either side (Wednesday three); the demo's GBP/USD swap is not on file.

| Rule | Orders | No entry quote | Exit unresolved | Resolved | Won | Mid R | Tick R | Financing R | Net R (month t) | Holm p | Verdict |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| p1 H1 CHoCH (2 a side) followed, ATR in its quietest 70 %, stop past the signal candle, 4R, out after 8 candles | 422 | 2 | 0 | 420 | 40.9 % | +0.265 | +0.294 | 0.0048 | +0.243 (3.0072) | 0.0026 | PASS |
| p2 M30 engulf zone (96 candles) fails, traded the way of the failure, Mon-Fri, quiet ATR, stop past the signal candle, no target, out after 48 candles | 735 | 6 | 0 | 729 | 22.6 % | +0.256 | +0.257 | 0.0172 | +0.175 (2.1388) | 0.0162 | PASS |

## Detail by rule

### p1 H1 CHoCH (2 a side) followed, ATR in its quietest 70 %, stop past the signal candle, 4R, out after 8 candles

Tick minus mid +0.030R a trade (month t 1.3854); entry spread in R: median 0, 90th percentile 0.005; 0.2024 nights held on average. Unresolved: {}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 215 | −1.056 | −1.108 | −1.046 |
| target | 48 | +4.000 | +3.924 | +3.795 |
| time | 157 | +1.010 | +0.968 | +0.980 |
| never open over the break | 354 | +0.243 | +0.194 | +0.201 |
| open over the 21:00-22:59 break | 66 | +0.572 | +0.507 | +0.607 |
| 2025 | 228 | +0.243 | +0.197 | +0.229 |
| 2026 | 192 | +0.356 | +0.298 | +0.306 |
| buy | 209 | +0.392 | +0.341 | +0.356 |
| sell | 211 | +0.198 | +0.147 | +0.174 |

### p2 M30 engulf zone (96 candles) fails, traded the way of the failure, Mon-Fri, quiet ATR, stop past the signal candle, no target, out after 48 candles

Tick minus mid +0.001R a trade (month t 0.0335); entry spread in R: median 0, 90th percentile 0; 0.4307 nights held on average. Unresolved: {}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 554 | −1.056 | −1.130 | −1.039 |
| time | 175 | +4.414 | +4.306 | +4.355 |
| never open over the break | 485 | −1.038 | −1.109 | −1.075 |
| open over the 21:00-22:59 break | 244 | +2.831 | +2.727 | +2.902 |
| 2025 | 397 | +0.198 | +0.122 | +0.172 |
| 2026 | 332 | +0.328 | +0.238 | +0.356 |
| buy | 379 | +0.407 | +0.325 | +0.387 |
| sell | 350 | +0.094 | +0.013 | +0.114 |

## What it means

Both GBP/USD rules hold at the demo broker's own GBPUSD bid and ask, after commission (0.000045 of the price a round trip) and an
ASSUMED financing of 0.5 pip a night: p1 (H1 CHoCH followed, signal-candle stop, 4R, 8 candles) +0.243R a trade (n 420, month t
3.01) and p2 (M30 engulf-zone failure, signal-candle stop, no target, 48 candles) +0.175R (n 729, month t 2.14). Every order but
eight had an entry quote and every one resolved. The quoted spread at the entries is almost always 0 (a raw-spread account), so
the cost is the commission, which weighs about 0.05-0.08R on these small signal-candle stops (median 11-15 pips).

What the pass does not answer. The rules were found on these same years among billions of tries: this is an execution check, not
new evidence. p2 lives on its time exits held over the 21:00-22:59 UTC break (244 such trades +2.73R each, the other 485 -1.11R);
with no target, a handful of long runs carry it, and the GBP/USD swap is assumed, not measured. Both make more on buys than on sells
(a rising GBP/USD in 2025). p2's month t of 2.14 sits just above the bar. Candidates for a forward record at most, never edges;
no variant on these years. Nothing live changed.
