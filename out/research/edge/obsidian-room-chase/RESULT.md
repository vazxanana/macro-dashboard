# Obsidian gold: skip a trade with no room, a chased entry or a low / high already taken — FAIL (2 of 4)

Pre-registered (PREREGISTRATION.md, committed alone first). Obsidian's gold rules g1, g2, g3 on the `obsidian-holdout` harness,
fills 2021-2024, after its costs and financing. SKIPPED when a fresh opposite H1 / H4 zone sits within 1R ahead of the fill (R),
the entry candle is at least 2x the mean true range and runs with the trade (C), or the previous day's low (for a sell) / high
(for a buy) was taken at least 30 minutes before and the fill is near or past it (L).
`node research/edge/obsidian-room-chase/study.mjs <candle dir>`.

**Verdict: FAIL, 2 of 4 (T2 and T3 pass, T1 and T4 fail).** The direction is right in both halves, but the gap is small and not
reliably more than noise.

| Group | Trades | Net R a trade | Win | Total | Month t |
|---|---:|---:|---:|---:|---:|
| All | 3,920 | -0.047 | 38.3 % | -184.9R | -2.26 |
| Kept | 1,976 | -0.025 | 39.4 % | | -0.72 |
| Skipped | 1,944 | -0.070 | 37.1 % | | -2.27 |

- T1 kept minus skipped: Welch t 1.07 (bar 2), fails. T2 kept better in both halves: 2021-22 -0.068 / -0.092, 2023-24 +0.020 /
  -0.048, passes. T3 skipped loses (-0.070R), passes. T4 win rate kept 39.4 % vs skipped 37.1 %: z 1.50 (bar 2), fails.
- Each part alone (kept / skipped net R, Welch t, Holm p): R -0.037 / -0.073 (n 1,106 skipped), t 0.79, Holm 1; C -0.041 /
  -0.098 (n 416), t 0.79, win 38.7 % / 34.4 %, Holm 1; L -0.051 / -0.029 (n 722), t -0.41 (L picks the BETTER trades), Holm 1.
- Per rule (kept / skipped): g1 +0.008 / -0.073, g2 -0.070 / -0.098, g3 -0.033 / -0.046. Buys -0.021 / -0.025; sells -0.028 /
  -0.118 (reported, not tested). Twice the costs: kept -0.090R.
- 2025-2026 (the years the rules were found on, reported only): kept +0.133R (n 945, win 45 %), skipped +0.177R (n 1,097, win
  47 %): the skipped trades did better there.
- The check flags the worked losing trade of Tue 1 Dec 2026 (g2 sell) on all three parts.

What it means: half the bot's gold trades carry at least one of the three faults of that loss, and they did a little worse on
2021-2024 (0.045R a trade, 2 points of win rate), but not enough to tell from chance, and the opposite on 2025-2026. Selling or
buying past an already-taken previous-day extreme is NOT a fault on these trades: those did slightly better. Nothing live changed;
no variant (sells only, C alone, other sizes) is tried on these years.
