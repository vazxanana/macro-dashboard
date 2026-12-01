# The Obsidian paper rules L9 and L10 at the broker's own bid / ask ticks (result)

**Verdict: PASS on the primary rule (L9); 2 of 2 pass (L9, L10). At the broker's own NAS100 bid and ask, after financing: L9 +0.163R (n 333, month t 3.2872; mid +0.223R); L10 +0.166R (n 358, month t 2.7426; mid +0.217R).**

Run 2026-12-01 as pre-registered (`PREREGISTRATION.md`, committed and pushed alone first). Paper research only: nothing live
changed, no rule is proposed. Both rules were picked on these same years.

## What was run

Every order of each rule, 2025-01-01 to 2026-11-21, entered at the demo broker's NAS100 ask (buy) or bid (sell); stop and target when the
closing side reaches them; else the quote at the time limit. Net = tick R less financing (0.62 points a night on a buy; a sell neither pays nor is credited).

| Rule | Orders | No entry quote | Exit unresolved | Resolved | Won | Mid R | Tick R | Financing R | Net R (month t) | Holm p | Verdict |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| L9 M5 return to an engulf zone (48 candles), with the 200-candle average, 02-05 UTC, stop 3 ATR, 2R, 48 candles | 362 | 0 | 29 | 333 | 47.4 % | +0.223 | +0.163 | 0 | +0.163 (3.2872) | 0.0010 | PASS |
| L10 M15 engulf zone (24 candles) fails, sells, 21-05 UTC, stop past the signal candle, 3R, 12 candles | 386 | 5 | 23 | 358 | 37.1 % | +0.217 | +0.166 | 0 | +0.166 (2.7426) | 0.0030 | PASS |

## 2026 alone (reported, no verdict)

| Rule | n | Net R a trade | Total | Worst drawdown | Month t | Mid R a trade |
|---|---:|---:|---:|---:|---:|---:|
| L9 | 140 | +0.275 | +38.437R | 6.0332R | 3.1245 | +0.326 |
| L10 | 163 | +0.149 | +24.277R | 11.6293R | 1.5188 | +0.197 |

## Detail by rule

### L9 M5 return to an engulf zone (48 candles), with the 200-candle average, 02-05 UTC, stop 3 ATR, 2R, 48 candles

Tick minus mid −0.060R a trade (month t -2.6319); entry spread in R: median 0.0202, 90th percentile 0.041; 0 nights held on average. Unresolved: {"no quote at the time limit":29}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 148 | −1.013 | −1.013 | −0.906 |
| target | 77 | +2.000 | +2.000 | +2.000 |
| time | 108 | +0.466 | +0.466 | +0.505 |
| never open over the break | 333 | +0.163 | +0.163 | +0.223 |
| 2025 | 193 | +0.082 | +0.082 | +0.148 |
| 2026 | 140 | +0.275 | +0.275 | +0.326 |
| buy | 195 | +0.147 | +0.147 | +0.224 |
| sell | 138 | +0.186 | +0.186 | +0.222 |

### L10 M15 engulf zone (24 candles) fails, sells, 21-05 UTC, stop past the signal candle, 3R, 12 candles

Tick minus mid −0.051R a trade (month t -3.0161); entry spread in R: median 0.0261, 90th percentile 0.0636; 0.0531 nights held on average. Unresolved: {"no quote at the time limit":23}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 200 | −1.033 | −1.033 | −0.962 |
| target | 65 | +3.000 | +3.000 | +3.000 |
| time | 93 | +0.764 | +0.764 | +0.806 |
| never open over the break | 299 | +0.244 | +0.244 | +0.295 |
| open over the 21:00-22:59 break | 59 | −0.232 | −0.232 | −0.182 |
| 2025 | 195 | +0.180 | +0.180 | +0.233 |
| 2026 | 163 | +0.149 | +0.149 | +0.197 |
| sell | 358 | +0.166 | +0.166 | +0.217 |

## What it means

Both rules clear the pre-registered bar at the broker's own quotes: L9 +0.163R a trade (n 333, month t 3.29) and L10 +0.166R (n 358, month t 2.74), after about 0.05-0.06R a trade lost against mid candles (the spread at the entry and the broker's stop fills).

What the pass does not answer. Both rules were chosen twice on these same years (by the search, then by the combination search on 2026), so this is an execution check, not new evidence; every Obsidian rule that was tried on 2021-2024 failed there. The time exits could not be read for 29 (L9) and 23 (L10) orders (no broker quote within an hour of the time limit), under the 10 % limit.

L9 is the steadier of the two: buys and sells make about the same, no trade is held over the daily break, and 2026 alone is +0.275R a trade (n 140, worst drawdown 6.0R). Its 2025 is much weaker (+0.082R).

L10's result sits in the trades that are never open over the 21:00-22:59 UTC break (+0.244R, n 299); the 59 that are open over it lose (−0.232R). Seen after the result, so not a rule. 2026 alone is +0.149R a trade with a month t of 1.52 and a worst drawdown of 11.6R: weaker than the assumed-cost figure it was picked on.

Candidates for a forward record at most, never edges. Both stay paper only on the Obsidian desk until the owner says otherwise.
