# Two claims from trading books: stand aside when the VIX is high, and price reaches the median line (10 Dec 2026)

**Verdict: FAIL on both claims. The VIX filter helps none of 8 books and the median line is reached 45-49 % of the time on 2024 onwards, as often as the same shape at a random time. A, stand aside when the VIX is above its 90th percentile: FAIL on all 8 books (no OOS difference reaches Holm p < 0.05; the nearest, the Obsidian gold book, t -1.47, Holm 0.86, and its IS sign is the other way). B, price reaches the Andrews median line about 80 % of the time: FAIL in substance; the touch rate within 20 candles is 45-49 % (not 80 %), and the same fork shape placed at a random time is touched as often (OOS excess -3.4 to +1.1 points, t -1.1 to 0.9); only against a random line through the P2-P3 box does it pass, on H4 (+7.6 points gold, +9.8 points Nasdaq, t 8.5 / 7.1), which says the midpoint is closer to price than a random point, not that price seeks the line. The trade toward the line fails in every cell (OOS month t 0.73, 0.47, -0.20, -2.58).**

Paper research only; nothing live changed and no proposal is written. Pre-registered in `PREREGISTRATION.md` (committed alone
first, d7d4a73ae5); every setting below was fixed there. Run (about 2 minutes once the candles are cached):
`TMPDIR=<scratch> node --max-old-space-size=6000 research/edge/book-vix-median/run.mjs <edge-data dir>` (5-minute OANDA mid candles of
gold and the NAS100 CFD, 2019-01-01 to 2026-12-10, through the site's candle proxy; FRED `VIXCLS` to 2026-12-09, keyless, SHA-256 in
`result.json`). IS = fills 2020-2023, OOS = fills 2024 to 10 Dec 2026. Holm over the 16 primary OOS tests (8 of A, 8 of B).

## A. The VIX stand-aside filter (Chiente Hsu, "Rule Based Investing")

High = the last VIX close before the fill's UTC date is above the 90th percentile of the 252 closes before it. 10.3 % of IS days and
14.2 % of OOS days were High. The six system lists are those of `systems-book-sizing` (gate on 2024-01 to 2025-06: every list
reproduced its published n and total exactly). LG / LN = a buy every weekday at 00:00 UTC, out at the day's last candle, stop 1 x
daily ATR(14), costs and a buy's financing included.

Net R a trade at x1 cost; difference = High minus the rest; t = Welch on trades (day-cluster t beside it).

| Book | Window | n High / rest | High | Rest | Difference | t (day t) | Holm p | Max drawdown all → High skipped | Total R all → skipped |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| OBS, Obsidian gold book | IS | 238 / 2,706 | +0.025 | -0.068 | +0.093 | 1.09 (1.01) | | 227.7 → 233.5 | -178.1 → -183.9 |
| | OOS | 451 / 2,587 | +0.020 | +0.114 | -0.094 | -1.47 (-1.48) | 0.86 | 71.9 → 43.5 | 302.8 → 293.8 |
| DOM, gold | IS | 797 / 8,053 | -0.074 | -0.087 | +0.013 | 0.18 | | 838.8 → 779.8 | -761.1 → -702.2 |
| | OOS | 1,219 / 7,848 | +0.044 | +0.061 | -0.017 | -0.27 (-0.25) | 1 | 148.8 → 158.8 | 536.4 → 482.2 |
| VB, gold breakout | IS | 78 / 669 | +0.235 | +0.043 | +0.192 | 1.22 | | 26.9 → 26.9 | 46.8 → 28.5 |
| | OOS | 76 / 502 | +0.122 | +0.187 | -0.065 | -0.43 | 1 | 14.0 → 12.8 | 103.0 → 93.7 |
| BOS, gold candidate | IS | 36 / 296 | -0.035 | -0.066 | +0.031 | 0.15 | | 33.2 → 31.5 | -20.8 → -19.6 |
| | OOS | 31 / 209 | +0.647 | +0.231 | +0.415 | 1.67 | 1 | 6.5 → 6.2 | 68.4 → 48.3 |
| NQ2, Nasdaq leads | IS | 57 / 911 | -0.029 | +0.386 | -0.415 | -1.60 (-2.01) | | 23.4 → 23.4 | 350.1 → 351.8 |
| | OOS | 79 / 612 | +0.499 | +0.249 | +0.250 | 1.01 | 1 | 26.4 → 21.7 | 191.7 → 152.3 |
| ONQ, Obsidian Nasdaq book | IS | 336 / 2,846 | +0.022 | -0.050 | +0.072 | 0.75 | | 204.6 → 199.2 | -135.5 → -142.8 |
| | OOS | 349 / 2,001 | +0.066 | +0.168 | -0.101 | -0.95 (-0.82) | 1 | 115.4 → 87.5 | 358.7 → 335.5 |
| LG, long gold daily | IS | 106 / 930 | -0.041 | +0.017 | -0.058 | -0.76 | | 25.5 → 20.5 | 11.2 → 15.6 |
| | OOS | 108 / 658 | +0.036 | +0.069 | -0.034 | -0.44 | 1 | 19.9 → 17.1 | 49.5 → 45.6 |
| LN, long NAS100 daily | IS | 106 / 932 | +0.019 | +0.045 | -0.026 | -0.34 | | 20.7 → 21.5 | 43.9 → 41.9 |
| | OOS | 108 / 659 | +0.067 | +0.021 | +0.045 | 0.54 | 1 | 10.9 → 10.5 | 21.1 → 13.9 |

**Reading.** No book's High trades are reliably worse. The sign of the difference flips between IS and OOS for six of the eight
books (OBS, DOM, VB, ONQ: better in High in IS, worse in OOS; NQ2 and LN the other way). Skipping High days lowers the OOS max drawdown in seven of eight books (DOM rises), but the High trades were profitable on OOS in all eight, so skipping them cut total R in all eight; in IS skipping helped DOM and hurt OBS, ONQ and VB. The two benchmarks, the purest test of the book's claim, show nothing (t -0.76 / -0.44 for gold, -0.34 / +0.54 for the
Nasdaq). Twice the cost changes no sign (`result.json`, `net2`).

## B. The median line (Patrick Mikula on Alan Andrews)

Forks from 5-bar fractals (alternating, a same-kind pivot replaces the last only when more extreme), a new fork at each appended
pivot, confirmed two candles after P3; touch = a candle's range contains the line (or opens past it) within 20 candles. R1 = a line
from P1 through a random point in the P2-P3 box (50 draws); R2 = the same fork shape moved to a random candle of the same window,
scaled by ATR (50 draws). t = month-clustered paired difference.

| Cell | Window | Forks | Touch rate | R1 | Excess vs R1 (t) | R2 | Excess vs R2 (t) | Holm (R1 / R2) | 80 % matched? |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| Gold D1 | IS | 219 | 43.8 % | 39.0 % | +4.9 (2.09) | 45.9 % | -2.1 (-0.84) | | no |
| | OOS | 144 | 45.1 % | 40.0 % | +5.1 (1.80) | 48.6 % | -3.4 (-1.11) | 0.53 / 1 | no |
| Gold H4 | IS | 1,239 | 46.7 % | 38.6 % | +8.2 (8.33) | 45.8 % | +1.0 (0.90) | | no |
| | OOS | 911 | 47.4 % | 39.8 % | **+7.6 (8.52)** | 46.9 % | +0.5 (0.54) | < 0.0001 / 1 | no |
| NAS100 D1 | IS | 209 | 57.9 % | 40.8 % | +17.1 (7.22) | 53.6 % | +4.3 (2.05) | | no |
| | OOS | 156 | 46.8 % | 40.7 % | +6.1 (1.95) | 48.6 % | -1.9 (-0.62) | 0.42 / 1 | no |
| NAS100 H4 | IS | 1,193 | 47.9 % | 39.9 % | +8.0 (7.16) | 47.2 % | +0.7 (0.57) | | no |
| | OOS | 885 | 48.9 % | 39.1 % | **+9.8 (7.11)** | 47.9 % | +1.1 (0.89) | < 0.0001 / 1 | no |

**Reading.** About 80 % is not matched anywhere: the line is reached within 20 candles 44-58 % of the time (the 95 % band around 80 %
is roughly 74-87 % for these counts). By the pre-registered letter B partly passes (2 of 8: H4 against R1, both markets). But the
stronger baseline, R2, keeps the fork's geometry and moves it to a random time, and it is touched just as often (no cell beats it on
OOS; best t 0.89). So the extra touches against R1 come from the geometry of the construction itself (a line through the middle of the P2-P3 box is
reached more easily than one through a random point of it), not from price seeking the median line after real pivots. Not an edge.

### Secondary: a trade toward the line (Holm over the 4 OOS cells)

Entry at the open after confirmation toward the line, stop 0.1 ATR beyond P3, target the line, out after 20 candles; costs included.

| Cell | IS n, net R, month t | OOS n, net R, month t | OOS at 2x cost | OOS win share | Holm p | Pass |
|---|---|---|---:|---:|---:|---|
| Gold D1 | 188, -0.133, -1.25 | 119, +0.111, 0.73 | +0.075 | 42 % | 0.94 | no |
| Gold H4 | 1,063, -0.046, -0.88 | 775, +0.030, 0.47 | -0.002 | 43 % | 0.96 | no |
| NAS100 D1 | 170, +0.057, 0.55 | 123, -0.023, -0.20 | -0.032 | 40 % | 1 | no |
| NAS100 H4 | 985, +0.075, 1.40 | 742, -0.122, -2.58 | -0.129 | 39 % | 1 | no |

None passes; IS and OOS disagree in sign in every cell.

## Notes and limits

- VIX came from FRED (`VIXCLS`); Cboe's own file host is refused by this environment, as in `vix-term`. The signal reads only the
  previous US session's close or earlier.
- The always-in benchmarks are a daily long with a 1-ATR stop, not a buy-and-hold: a stop is on every trade (rule 1).
- High-VIX days cluster (March 2020, 2022, April 2025), so the trade-level t overstates the independent evidence; the day-cluster t
  is beside it and tells the same story.
- Obsidian's books appear only as two aggregate trade lists (gold, Nasdaq); no rule is named here.
