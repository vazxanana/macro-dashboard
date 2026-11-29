# The two gold auto-6 results at the broker's own bid / ask ticks (result)

**Verdict: PASS on the primary rule (g1); 2 of 2 pass (g1, g2). At the broker's own XAUUSD bid and ask, after commission and financing: g1 +0.176R (n 772, month t 4.5018; mid +0.182R); g2 +0.146R (n 579, month t 5.1896; mid +0.148R).**

Run 2026-11-29 as pre-registered (`PREREGISTRATION.md`, committed and pushed alone first). Paper research only: nothing live
changed, no rule is proposed. The rules are the auto-researcher's gold results, found on these same years.

## What was run

Every order of each rule, 2025-01-01 to 2026-11-21, entered at the demo broker's XAUUSD ask (buy) or bid (sell); stop and target when the
closing side reaches them; else the quote at the time limit. Net = tick R less commission (0.000024 of the price a side) and, on a buy, financing (0.000148 of the price a night, Friday three); a sell neither pays nor is credited.

| Rule | Orders | No entry quote | Exit unresolved | Resolved | Won | Mid R | Tick R | Financing R | Net R (month t) | Holm p | Verdict |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| g1 M30 engulf zone (up to 12 candles) fails, trade the failure at the next open, stop 2 ATR, 6R, out after 24 candles | 781 | 9 | 0 | 772 | 42.9 % | +0.182 | +0.193 | 0.0073 | +0.176 (4.5018) | 0.0000 | PASS |
| g2 M5 close beyond the last 2-a-side swing, entry 01-04 UTC, ATR in its top 70 %, stop 3 ATR, 2R, out after 96 candles | 580 | 1 | 0 | 579 | 44.6 % | +0.148 | +0.162 | 0 | +0.146 (5.1896) | 0.0000 | PASS |

## Detail by rule

### g1 M30 engulf zone (up to 12 candles) fails, trade the failure at the next open, stop 2 ATR, 6R, out after 24 candles

Tick minus mid +0.011R a trade (month t 2.3763); entry spread in R: median 0.0039, 90th percentile 0.0102; 0.4585 nights held on average. Unresolved: {}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 387 | −1.011 | −1.024 | −1.022 |
| target | 12 | +6.000 | +5.960 | +5.982 |
| time | 373 | +1.255 | +1.234 | +1.245 |
| never open over the break | 497 | −0.090 | −0.101 | −0.101 |
| open over the 21:00-22:59 break | 275 | +0.705 | +0.675 | +0.694 |
| 2025 | 395 | +0.160 | +0.139 | +0.145 |
| 2026 | 377 | +0.228 | +0.214 | +0.221 |
| buy | 382 | +0.312 | +0.287 | +0.302 |
| sell | 390 | +0.077 | +0.067 | +0.065 |

### g2 M5 close beyond the last 2-a-side swing, entry 01-04 UTC, ATR in its top 70 %, stop 3 ATR, 2R, out after 96 candles

Tick minus mid +0.014R a trade (month t 2.5499); entry spread in R: median 0.0073, 90th percentile 0.0199; 0 nights held on average. Unresolved: {}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 289 | −1.010 | −1.026 | −1.023 |
| target | 169 | +2.000 | +1.983 | +1.970 |
| time | 121 | +0.394 | +0.382 | +0.398 |
| never open over the break | 579 | +0.162 | +0.146 | +0.148 |
| 2025 | 303 | +0.182 | +0.164 | +0.157 |
| 2026 | 276 | +0.140 | +0.128 | +0.138 |
| buy | 301 | +0.132 | +0.116 | +0.111 |
| sell | 278 | +0.195 | +0.179 | +0.187 |

## What it means

Both rules keep their mid-candle result at the broker's own quotes: the demo's gold spread is small against stops of $14-21
(entry spread about 0.004-0.007R), commission takes about 0.015R, and financing matters only to g1's buys. Tick fills were if
anything slightly better than mid (+0.01R a trade).

What the pass does NOT say:

- Both were found on these same years, as the best of billions of tries. This is an execution check, not new evidence.
- g1 earns only on trades held over the 21:00-22:59 UTC break (+0.68R, n 275); the trades that never cross it lose (-0.10R,
  n 497). Its buys made four times its sells, in a rising gold. The same shape as the Nasdaq leads and the gold H1 engulf-failure
  rule of `gold-ef24-exec`; the H4 version of this family failed before 2021 (`gold-h4-ef-holdout`).
- g2 is more even: buys +0.12R, sells +0.18R, both years positive, no trade held overnight. It trades gold's 01-04 UTC hours only,
  and it may overlap the gold breakout of the day (which places its stops in the same Asian morning).

So: two candidates for a forward record from 29 Nov 2026 (both are already on the Obsidian desk), never edges. No variant on these
years.
