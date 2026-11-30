# Pre-registration: nas100-leads-exec (30 Nov 2026)

Paper research only. Nothing live changes, nothing is placed, no rule is proposed. Written and pushed alone, **before any broker
tick of these orders is read**. Owner (30 Nov 2026): price the auto-6 leads "with highest t".

## What was already seen

The auto-6 report of 30 Nov 2026 (60 worker files, 463 million tries, 1.13 million check looks, 64 leads). A lead: check half
(1 Aug 2025 to now) n >= 100, t >= 2, Holm p < 0.05 over every check look. NAS100 is searched with NO cost (futures were the plan),
so every figure below is before costs, on OANDA mid candles. The eight are the leads' groups with a MARKET entry ranked by the
check half's t, the best entry of each group, leaving out groups already priced at the broker (the M1 engulf-with-the-trend
family of `nas100-1m-exec` n1, which failed; n2; `nas100-auto6-exec` q1-q3; `nas100-eg15-exec` f1 / f2). Limit and middle-of-candle
entries and the other markets are not in this study.

| Rule | Group | Check n, R, t | 2025 to now n, R, t |
|---|---|---|---|
| L1 (primary) | nas100\|1m\|egr48\|1wef48\|mkt\|atr\|short\|none\|3\|3 | 183, +0.089, 17.65 | 301, +0.150, 4.14 |
| L2 | nas100\|1m\|eg\|1wef48\|mkt\|atr\|short\|none\|3\|0.5 | 209, +0.074, 8.79 | 353, +0.061, 3.64 |
| L3 | nas100\|1m\|choch3+\|noctx\|mkt\|atr\|both\|none\|0.75\|4 | 886, +0.268, 5.96 | 1369, +0.240, 4.31 |
| L4 | nas100\|1m\|choch3+\|noctx\|mkt\|atr\|long\|none\|1\|0 | 4722, +0.101, 5.66 | 6793, +0.122, 5.69 |
| L5 | nas100\|1m\|egr12\|30mef48\|mkt\|atr\|both\|none\|2\|0 | 520, +0.311, 5.58 | 743, +0.264, 4.39 |
| L6 | nas100\|5m\|efr48\|noctx\|mkt\|atr\|both\|with\|1.5\|1.5 | 249, +0.255, 5.47 | 379, +0.227, 4.33 |
| L7 | nas100\|15m\|choch5+\|noctx\|mkt\|atr\|both\|with\|3\|0 | 240, +0.253, 5.46 | 344, +0.245, 4.94 |
| L8 | nas100\|5m\|bo2any\|30mef12\|mkt\|atr\|both\|none\|1\|6 | 345, +0.449, 5.39 | 530, +0.390, 5.42 |

Doubts, said before the result: picked out of a million looks on these same two years; five are 1-minute rules, and the earlier
tick studies found the spread and the broker's stop fills take most of a 1-minute Nasdaq rule (L3's stop is 0.75 x the 1-minute
ATR); L1's check t of 17.65 comes from a very small spread of results, not a large effect; most lean long on a rising index.
L1 is primary only because it has the highest t.

## The rules and orders

`orders.mjs` (`RULES`, frozen genomes): the engine's own `simulate4` with no cost, 2025-01-01 to 2026-11-21, orders taken through
its `onTrade` callback (so they are the engine's by construction). Orders whose time limit runs past the candles on file are left
out. A rule with more than 600 orders sends a seeded sample of 600 (mulberry32, seed 20261130) to the broker's ticks.

## The measurement (the method of `nas100-auto6-exec`, tags `nl-*`)

Entry at the demo broker's NAS100 ask (buy) / bid (sell) at the entry minute; stop and target when the closing side reaches them
on the broker's own price basis; else the quote at the time limit. Net = tick R less financing on a buy (0.62 points a night,
Friday three); a sell neither pays nor is credited. Mid R beside it.

## Test and verdict

Per rule, R a trade after financing, t of calendar-month sums, one-sided p, Holm over the eight: **PASS** mean > 0, month t >= 2,
Holm p < 0.05, at least 100 resolved, exit-unresolved at most 10 %; **INCONCLUSIVE** exit-unresolved over 10 %; **TOO FEW** under
100 resolved; **FAIL** otherwise. One run. No variant on these years after the result. A PASS is a candidate for a forward record,
never an edge.
