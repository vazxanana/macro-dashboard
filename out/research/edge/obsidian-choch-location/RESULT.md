# Obsidian gold: take a trade only when an M5 CHoCH at a location backs it — FAIL (0 of 3)

Pre-registered (PREREGISTRATION.md, committed alone first). A trade is KEPT when, in the hour before its fill, the M5 line chart
(swings of closes, 2 a side) made a CHoCH with it whose head (the 2-hour extreme before it) reached an H1 engulf zone of the
trade's side that had not been closed through, or the M15 QM of the latest M15 CHoCH with the trade. Obsidian's gold rules g1, g2,
g3 on the `obsidian-holdout` harness, after costs, one unit a trade. `node research/edge/obsidian-choch-location/study.mjs <candle dir>`.

**Verdict: FAIL, 0 of 3.** The trades backed by a CHoCH at a location did not do better; they did a little worse.

| 2021-2024 | Trades | Net R | Month t |
|---|---:|---:|---:|
| All | 3,920 | -0.047 | -2.26 |
| Kept (44 %) | 1,742 | -0.066 | -2.05 |
| Skipped | 2,178 | -0.033 | -1.11 |

- Welch t (kept minus skipped) -0.77. 2021-22: kept -0.071 / skipped -0.087 (kept better); 2023-24: kept -0.060 / skipped +0.023.
- By location: the H1 zone -0.062 (n 1,696), the M15 QM +0.064 (n 149, month t 0.44, too few to tell). A CHoCH away from a
  location +0.012 (n 1,059); no CHoCH in the hour -0.075 (n 1,119).
- Per rule: g1 -0.076 / +0.006, g2 -0.123 / -0.051, g3 -0.004 / -0.064. Buys -0.032 / -0.015, sells -0.102 / -0.050.
- Twice the costs: kept -0.130, skipped -0.098. 2025 to 2026-12-04 (the years the rules were found on, reported only): kept
  +0.142 (n 875), skipped +0.168 (n 1,167).

What it means: as written the H1-zone location is too common (it backs 44 % of the trades), and the stricter M15 QM location backs
too few trades (about 4 %) to judge. The M5 CHoCH at a place, read mechanically, does not sort the bot's gold trades. It does not
judge the owner's reading. Nothing live changed; no variant is tried on these years.
