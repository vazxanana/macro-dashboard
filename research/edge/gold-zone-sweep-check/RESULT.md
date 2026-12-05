# Gold: no trade into a zone just tapped, no trade after a sweep — FAIL on both sets

Pre-registered (PREREGISTRATION.md, committed alone first). A trade is BLOCKED when its fill sits in (or within half a stop past)
an opposing M15 engulf zone tapped in the last 2 hours and not broken since (Z), or when an M5 candle in the last hour swept the
latest M5 swing against the trade and closed back (S). After costs, one unit a trade. `node research/edge/gold-zone-sweep-check/study.mjs <candle dir>`.

**Verdict: FAIL on set A (0 of 3) and on set B (0 of 3).** The check blocks three trades in four and the kept trades do no better.

| Set | Trades | Blocked | Kept, net R | Blocked, net R | Welch t |
|---|---:|---:|---:|---:|---:|
| A: `m15-move-gold` trades, 2020-07 to 2026-12-04 | 3,458 | 79 % | -0.209 (n 716) | -0.129 (n 2,742) | -1.05 |
| B: Obsidian g1 g2 g3, 2021-2024 | 3,920 | 74 % | -0.052 (n 1,029) | -0.045 (n 2,891) | -0.13 |

- Set A: kept worse than blocked in both periods (2020-23: -0.204 / -0.118; 2024-26: -0.214 / -0.141). Z alone -0.111R, S alone -0.137R.
- Set B: 2021-22 kept -0.061 / blocked -0.086; 2023-24 kept -0.042 / blocked -0.004. Per rule: g1 -0.050 / -0.026, g2 -0.108 / -0.075,
  g3 -0.009 / -0.049. Twice the costs: kept -0.117R. On 2025-2026 (the years the rules were found on, reported only): kept +0.187R,
  blocked +0.146R.

What it means: on M15 and M5 gold there is almost always a small zone just tapped or a swing just swept near a fill, so as written the
two checks fire on most trades and sort nothing. The owner's three reasons pick out WHICH zone or sweep matters by eye (the zone the
move came from, the low of the move itself); this mechanical form does not. It does not judge his reading. Nothing live changed; no
variant (fewer, larger zones, other windows) is tried on these years.
