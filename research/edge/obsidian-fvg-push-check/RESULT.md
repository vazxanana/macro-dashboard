# Obsidian gold: skip a trade that goes with a fast push into a fresh H1 zone — FAIL (0 of 3)

Pre-registered (PREREGISTRATION.md, committed alone first). A trade is BLOCKED when, in the 4 hours before its fill, price first
touched a fresh H1 engulf zone opposite to it after a push that left M15 FVGs, the zone has not been closed through, and the fill
sits in it or within half a stop past it. Obsidian's gold rules g1, g2, g3 on the `obsidian-holdout` harness, after costs, one
unit a trade. `node research/edge/obsidian-fvg-push-check/study.mjs <candle dir>`.

**Verdict: FAIL, 0 of 3.** The trades the filter would skip did not do worse; they did a little better.

| 2021-2024 | Trades | Net R | Month t |
|---|---:|---:|---:|
| All | 3,920 | -0.047 | -2.26 |
| Kept | 3,589 | -0.052 | -2.16 |
| Blocked (8 %) | 331 | +0.001 | +0.02 |

- Welch t (kept minus blocked) -0.65. 2021-22: kept -0.086 / blocked -0.004; 2023-24: kept -0.016 / blocked +0.006.
- Per rule: g1 -0.042 / +0.069, g2 -0.076 / -0.170, g3 -0.047 / +0.043. Buys -0.023 / -0.019, sells -0.082 / +0.020.
- Twice the costs: kept -0.117, blocked -0.062. H4 zones instead: kept -0.051, blocked +0.038 (n 164). Quiet arrivals (the
  control): kept -0.061, blocked +0.006 (n 811).
- 2025 to 2026-12-04 (the years the rules were found on, reported only): kept +0.161 (n 1,898), blocked +0.100 (n 144, t 0.92).

What it means: Obsidian's trades that go with a fast push into a fresh H1 zone are not worse than its other trades, so this is not a
skip filter for its rules. It agrees with `gold-fvg-fails` (the effect there is about 0.05R, too small to sort a rule's trades) and
does not judge the owner's reading. Nothing live changed; no variant is tried on these years.
