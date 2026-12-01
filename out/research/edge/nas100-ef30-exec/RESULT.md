# The Nasdaq M30 failed-zone lead (L11) at the broker's own bid / ask ticks (result)

**Verdict: PASS on the primary rule (L11); 1 of 1 pass (L11). At the broker's own NAS100 bid and ask, after financing: L11 +0.096R (n 953, month t 4.2142; mid +0.111R).**

Run 2026-12-01 as pre-registered (`PREREGISTRATION.md`, committed and pushed alone first). Paper research only: nothing live
changed, no rule is proposed. The rule was picked on these same years.

## What was run

Every order of each rule, 2025-01-01 to 2026-11-21, entered at the demo broker's NAS100 ask (buy) or bid (sell); stop and target when the
closing side reaches them; else the quote at the time limit. Net = tick R less financing (0.62 points a night on a buy; a sell neither pays nor is credited).

| Rule | Orders | No entry quote | Exit unresolved | Resolved | Won | Mid R | Tick R | Financing R | Net R (month t) | Holm p | Verdict |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| L11 M30 engulf zone (12 candles) fails, traded the way of the failure, stop 1.5 ATR, 2R, 24 candles | 959 | 6 | 0 | 953 | 40.9 % | +0.111 | +0.097 | 0.001 | +0.096 (4.2142) | 0.0000 | PASS |

## 2026 alone (reported, no verdict)

| Rule | n | Net R a trade | Total | Worst drawdown | Month t | Mid R a trade |
|---|---:|---:|---:|---:|---:|---:|
| L11 | 451 | +0.145 | +65.287R | 11.1872R | 5.1157 | +0.160 |

### L11: 2026 month by month, net R (reported, no verdict)

| 01 | 02 | 03 | 04 | 05 | 06 | 07 | 08 | 09 | 10 | 11 |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| +5.803 | +4.504 | +13.184 | +1.353 | +0.376 | +4.809 | +5.464 | +4.734 | +8.967 | +11.248 | +4.844 |

Losing months: 0 of 11; weakest month +0.376R.

Of its 451 resolved 2026 trades, 329 were open at the same time as a Nasdaq trade of any Obsidian rule on the desk's records, and 209 at the same time as one of the live Nasdaq rules (f1, q3).

## Detail by rule

### L11 M30 engulf zone (12 candles) fails, traded the way of the failure, stop 1.5 ATR, 2R, 24 candles

Tick minus mid −0.014R a trade (month t -2.0303); entry spread in R: median 0.0098, 90th percentile 0.0191; 0.2602 nights held on average. Unresolved: {}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 533 | −1.025 | −1.026 | −0.986 |
| target | 278 | +2.000 | +1.999 | +1.973 |
| time | 142 | +0.580 | +0.577 | +0.583 |
| never open over the break | 735 | +0.036 | +0.036 | +0.052 |
| open over the 21:00-22:59 break | 218 | +0.300 | +0.296 | +0.308 |
| 2025 | 502 | +0.052 | +0.051 | +0.066 |
| 2026 | 451 | +0.145 | +0.145 | +0.160 |
| buy | 474 | +0.133 | +0.131 | +0.136 |
| sell | 479 | +0.060 | +0.060 | +0.086 |

## What it means

The rule clears the pre-registered bar at the broker's own quotes: +0.096R a trade after financing (n 953, month t 4.21), against +0.111R on mid candles. The cost is small here (entry spread about 0.01R of the risk, 0.014R a trade lost against mid), because the stop is 1.5 ATR of a 30-minute candle. Every order with an entry quote was resolved; 6 of 959 had no quote at the entry.

Against the owner's bar (no losing month, the lowest drawdown), on 2026 alone: +65.3R on 451 trades, 0 losing months of 11, worst drawdown 11.2R. The margin is thin in places: May made +0.38R and April +1.35R, so a month can lose without anything having changed. No rule guarantees a month, and this one does not either.

What the pass does not answer. The rule was chosen twice on these same years (by the search, then by the monthly screen on 2026), so this is an execution check, not new evidence; every Obsidian rule that was tried on 2021-2024 failed there. 2025 is much weaker than 2026 (+0.051R against +0.145R a trade). Most of the result sits in the 218 trades open over the 21:00-22:59 UTC break (+0.296R a trade) against +0.036R for the 735 that are not, as with its gold twin g1; seen after the result, so not a rule. Buys make about twice what sells make (+0.131R against +0.060R) in a rising Nasdaq.

It is not an independent stream: 209 of its 451 trades in 2026 were open at the same time as a trade of the live Nasdaq rules (f1, q3), and 329 at the same time as some Nasdaq rule on the desk. Worked out after the result on the desk's 2026 records after costs, every trade counted as one unit of risk (the live account sizes gold differently): the live set alone made +355.8R with a worst drawdown of 14.3R; with this rule's broker-tick trades added, +421.1R with a worst drawdown of 14.9R, and every full month higher. So on 2026 it added return without deepening the drawdown, while raising the Nasdaq risk held at once.

A candidate for a forward record at most, never an edge. Adding it to the Obsidian desk as a paper rule is a separate step, and anything live needs the owner.
