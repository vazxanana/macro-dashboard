# Our own signal sources as confirmation of each other (result)

**Verdict: FAIL: 0 of 100 tests hold after Holm (placebo shift 3, flip 0). No source picks the better trades of another on both 2021-2024 and 2025-07 onwards; the closest, the council's engine setups on gold taken only after a same-side gold breakout fill in the last 4 hours, made +0.08R vs −0.19R a trade on 2021-2024 (n 294 vs 1,967, Welch t 2.72) and +0.68R vs +0.05R on 2025-07 to 2026-10 (n 72 vs 607, t 2.39), Holm p 0.34 / 0.88.**

Run 5 Dec 2026 exactly as `PREREGISTRATION.md` (committed alone first, commit 74b17b263d; E amended to 2021-2024 before any
result, commit 28da9c9dd3). Research only: nothing live changed, nothing is proposed. Never call any of this an edge.

## What was asked, in plain English

Owner: "the council still takes good trades, and what about mosha, maybe it can be like a confirmation to obsidian ... try different
combinations". This study takes every system we run or record on gold and the Nasdaq and asks, for every pair: if I only took A's
trades when B had just traded the same way, would A's trades be better? The Mosha desk and "OBS confirmed by the council's setups"
are in the sister study `obsidian-mosha-confluence`, not here.

## What was run

- **Sources, all rebuilt with the committed code.** Gold: OBS, DOM, VB, BOS (`systems-book-sizing/lists.mjs`; the gate reproduced
  every published D and C baseline exactly, n and total net R); the Engulfing desk's gold readings (`egTrades`, `methodTrades`,
  `sopTrades3`, `efTrades`: 20,792 closed trades 2020 to Oct 2026); the MSNR desk's gold readings (`msnrTrades`, `snrTrades`: 4,042);
  the council's engine setups (`setups-promote/replay.mjs` run unchanged on the HistData gold one-minute candles of council-data,
  kept with the Trader's 7 Nov filters: 4,066). Nasdaq: ONQ and NQ2 (the same lists). There is no committed engine replay on the
  Nasdaq, so the Nasdaq matrix is ONQ and NQ2 only. No ICT anywhere.
- **The tag.** For every trade of A, the most recent fill of B strictly before A's fill: in the last 4 hours (main) or since the
  start of A's New York trading day. Same side = confirmed, other side = conflict, none = alone. "2+ others agree" = at least two
  other sources' most recent fills on A's side, against no other fill at all.
- **Costs** as the source studies: gold $0.30 a round trip plus a buy's overnight financing; Nasdaq 2.7e-5 x price plus 0.62 a
  night for a buy. Twice the cost is in `result.json` (`real2`); it does not change any conclusion.
- **Tests**: 41 gold pairs + 7 gold "2+ agree" rows + 2 Nasdaq pairs = 50 rows x 2 windows = 100. Welch t of confirmed minus alone;
  Holm over the 100, separately on E (2021-2024) and C (2025-07 to 2026-10 gold, to 2026-11-23 Nasdaq); D (2024-01 to 2025-06) sign.
  Placebos: B moved 3 days later, and B's sides flipped.

## The sources on their own (net R a trade after costs, calendar-month t)

| Source | E 2021-2024 | D 2024-01..2025-06 | C 2025-07 on |
|---|--:|--:|--:|
| OBS | n 3,920, −0.047 (t −2.26) | n 1,480, +0.034 (t 0.96) | n 1,422, +0.165 (t 5.50) |
| DOM | n 11,947, −0.063 (t −2.46) | n 4,617, +0.037 (t 1.20) | n 4,123, +0.085 (t 2.43) |
| VB | n 758, +0.030 (t 0.67) | n 297, +0.164 (t 1.86) | n 259, +0.184 (t 3.24) |
| BOS | n 346, +0.048 (t 0.64) | n 133, +0.280 (t 2.95) | n 99, +0.299 (t 2.36) |
| Engulfing desk | n 11,781, −0.191 (t −8.21) | n 4,344, −0.134 (t −3.79) | n 4,427, −0.160 (t −5.18) |
| MSNR desk | n 2,361, −0.116 (t −2.76) | n 874, −0.027 (t −0.43) | n 819, −0.137 (t −3.12) |
| Council engine | n 2,421, −0.164 (t −3.60) | n 966, −0.207 (t −3.24) | n 738, +0.097 (t 1.04) |
| ONQ | n 3,211, −0.052 (t −1.46) | n 1,222, +0.029 (t 0.50) | n 1,085, +0.295 (t 7.79) |
| NQ2 | n 984, +0.413 (t 5.32) | n 365, +0.417 (t 4.51) | n 319, +0.146 (t 1.09) |

(E includes 2024, so E and D overlap, as pre-registered. OBS's and ONQ's rules were chosen on 2025-2026: C is in sample for their
entries, not for any confirmation split.)

## The matrix (one row a pair; main window 4 hours)

"conf. share" = the share of A's trades with a same-side B fill in the window (for "2+ others agree": among the trades that are
either 2+ agree or have no other fill at all). Net R a trade after costs. t = Welch t of confirmed minus alone. A row would pass
only with t >= 2 and Holm p < 0.05 on BOTH E and C, a positive difference on D, confirmed trades above zero on E and C, and no placebo
passing.

| Trade of | confirmed by | E: conf. share | E: confirmed / alone (net R) | E t | D: diff | C: conf. n | C: confirmed / alone / conflict | C t | same NY day: t E / t C | Holm p E / C (4 h) |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| OBS | DOM | 25 % | −0.06 / −0.00 | −0.95 | +0.00 | 384 | +0.21 / +0.04 / +0.19 | +1.77 | −1.37 / +1.37 | 1.00 / 1.00 |
| OBS | VB | 7 % | −0.03 / −0.04 | +0.15 | +0.05 | 107 | +0.42 / +0.14 / +0.20 | +1.86 | +1.26 / +2.41 | 1.00 / 1.00 |
| OBS | BOS | 2 % | −0.08 / −0.04 | −0.26 | +0.02 | 21 | +0.09 / +0.16 / +0.24 | −0.24 | −1.19 / −0.85 | 1.00 / 1.00 |
| OBS | Engulfing desk | 29 % | −0.06 / −0.07 | +0.14 | +0.15 | 433 | +0.09 / +0.21 / +0.19 | −1.27 | −1.24 / −1.45 | 1.00 / 1.00 |
| OBS | MSNR desk | 16 % | −0.08 / −0.05 | −0.48 | −0.09 | 242 | +0.13 / +0.19 / +0.08 | −0.69 | −0.57 / −0.36 | 1.00 / 1.00 |
| DOM | OBS | 26 % | −0.08 / −0.05 | −0.70 | −0.06 | 985 | +0.22 / +0.07 / −0.01 | +1.89 | +0.33 / +2.43 | 1.00 / 1.00 |
| DOM | VB | 8 % | −0.08 / −0.07 | −0.20 | +0.07 | 256 | +0.05 / +0.10 / −0.10 | −0.41 | −0.02 / +1.24 | 1.00 / 1.00 |
| DOM | BOS | 5 % | −0.09 / −0.06 | −0.36 | −0.07 | 169 | +0.37 / +0.07 / +0.05 | +1.74 | −0.65 / +0.69 | 1.00 / 1.00 |
| DOM | Engulfing desk | 46 % | −0.07 / +0.03 | −1.98 | −0.06 | 1945 | +0.08 / +0.01 / +0.13 | +0.83 | −0.61 / +1.88 | 1.00 / 1.00 |
| DOM | MSNR desk | 17 % | −0.11 / −0.05 | −1.23 | −0.05 | 746 | +0.24 / +0.03 / +0.15 | +2.39 | −0.62 / +3.32 | 1.00 / 0.82 |
| DOM | Council engine | 14 % | +0.01 / −0.07 | +1.52 | +0.11 | 420 | +0.05 / +0.10 / +0.04 | −0.46 | +0.57 / +0.45 | 1.00 / 1.00 |
| VB | OBS | 38 % | +0.03 / +0.03 | +0.02 | −0.12 | 124 | +0.07 / +0.28 / +0.31 | −1.35 | −1.44 / −1.46 | 1.00 / 1.00 |
| VB | DOM | 26 % | −0.06 / +0.08 | −1.05 | −0.56 | 47 | +0.33 / −0.00 / +0.21 | +1.31 | −1.14 / −0.57 | 1.00 / 1.00 |
| VB | BOS | 8 % | −0.11 / +0.04 | −1.08 | +0.09 | 14 | −0.19 / +0.20 / +1.00 | −1.32 | −1.11 / −2.02 | 1.00 / 1.00 |
| VB | Engulfing desk | 32 % | −0.08 / +0.33 | −2.09 | −0.73 | 78 | +0.13 / +0.39 / +0.17 | −0.88 | −3.37 / −1.80 | 1.00 / 1.00 |
| VB | MSNR desk | 18 % | +0.10 / +0.01 | +0.76 | −0.04 | 45 | +0.30 / +0.17 / +0.13 | +0.62 | −1.07 / +0.36 | 1.00 / 1.00 |
| VB | Council engine | 14 % | +0.09 / −0.02 | +0.95 | −0.01 | 24 | +0.06 / +0.22 / +0.03 | −0.77 | +0.95 / −0.96 | 1.00 / 1.00 |
| BOS | OBS | 26 % | −0.00 / +0.03 | −0.22 | −0.46 | 32 | +0.22 / +0.45 / −0.41 | −0.79 | −1.04 / – | 1.00 / 1.00 |
| BOS | DOM | 31 % | +0.22 / −0.09 | +1.50 | +0.19 | 30 | +0.51 / +0.09 / +0.28 | +1.20 | +1.38 / – | 1.00 / 1.00 |
| BOS | VB | 21 % | −0.06 / +0.07 | −0.78 | −0.12 | 15 | +0.83 / +0.21 / – | +1.63 | −0.72 / +2.09 | 1.00 / 1.00 |
| BOS | Engulfing desk | 34 % | −0.08 / +0.04 | −0.49 | −0.41 | 35 | +0.22 / +0.65 / +0.24 | −1.09 | +0.40 / – | 1.00 / 1.00 |
| BOS | MSNR desk | 23 % | +0.04 / +0.04 | −0.00 | +0.08 | 17 | +0.25 / +0.32 / +0.20 | −0.19 | −0.03 / +0.99 | 1.00 / 1.00 |
| BOS | Council engine | 20 % | −0.07 / +0.02 | −0.54 | +0.16 | 16 | +0.30 / +0.21 / +0.69 | +0.24 | −0.75 / −0.53 | 1.00 / 1.00 |
| Engulfing desk | OBS | 25 % | −0.18 / −0.22 | +1.05 | +0.10 | 1168 | −0.13 / −0.17 / −0.17 | +0.81 | +1.52 / +1.50 | 1.00 / 1.00 |
| Engulfing desk | DOM | 38 % | −0.16 / −0.20 | +0.98 | +0.06 | 1675 | −0.17 / −0.18 / −0.14 | +0.17 | +2.13 / +0.39 | 1.00 / 1.00 |
| Engulfing desk | VB | 5 % | −0.09 / −0.20 | +1.75 | +0.20 | 204 | −0.15 / −0.15 / −0.28 | −0.00 | +2.89 / +2.17 | 1.00 / 1.00 |
| Engulfing desk | BOS | 5 % | −0.07 / −0.20 | +1.81 | +0.08 | 127 | −0.00 / −0.17 / −0.04 | +1.19 | +1.38 / −0.01 | 1.00 / 1.00 |
| Engulfing desk | MSNR desk | 20 % | −0.15 / −0.22 | +1.62 | +0.05 | 905 | −0.11 / −0.20 / −0.06 | +1.57 | +2.60 / +2.20 | 1.00 / 1.00 |
| Engulfing desk | Council engine | 13 % | −0.18 / −0.20 | +0.41 | −0.09 | 562 | −0.12 / −0.16 / −0.24 | +0.54 | −0.10 / +0.11 | 1.00 / 1.00 |
| MSNR desk | OBS | 22 % | −0.08 / −0.18 | +1.13 | −0.01 | 235 | −0.06 / −0.15 / −0.19 | +0.71 | −0.02 / −0.50 | 1.00 / 1.00 |
| MSNR desk | DOM | 39 % | −0.16 / −0.14 | −0.25 | −0.15 | 345 | −0.26 / +0.02 / −0.08 | −1.84 | −0.57 / −1.05 | 1.00 / 1.00 |
| MSNR desk | VB | 5 % | −0.43 / −0.10 | −2.60 | −0.37 | 46 | +0.05 / −0.15 / −0.15 | +0.73 | −0.30 / +1.01 | 1.00 / 1.00 |
| MSNR desk | BOS | 3 % | −0.50 / −0.10 | −2.49 | −0.26 | 10 | −0.17 / −0.13 / −0.27 | −0.08 | −0.86 / +1.05 | 1.00 / 1.00 |
| MSNR desk | Engulfing desk | 44 % | −0.15 / +0.02 | −1.70 | −0.09 | 350 | −0.19 / +0.15 / −0.19 | −1.90 | −2.31 / −1.72 | 1.00 / 1.00 |
| MSNR desk | Council engine | 12 % | −0.25 / −0.09 | −1.59 | −0.39 | 73 | −0.40 / −0.07 / −0.38 | −1.89 | −0.01 / −1.47 | 1.00 / 1.00 |
| Council engine | OBS | 24 % | −0.12 / −0.21 | +1.16 | −0.02 | 202 | +0.14 / +0.26 / −0.24 | −0.56 | +0.66 / −0.15 | 1.00 / 1.00 |
| Council engine | DOM | 34 % | −0.18 / −0.19 | +0.05 | +0.08 | 259 | +0.07 / +0.17 / +0.08 | −0.42 | +0.11 / −0.38 | 1.00 / 1.00 |
| Council engine | VB | 12 % | +0.08 / −0.19 | +2.72 | +0.20 | 72 | +0.68 / +0.05 / −0.09 | +2.39 | +0.57 / −0.15 | 0.34 / 0.88 |
| Council engine | BOS | 5 % | −0.25 / −0.17 | −0.41 | +0.25 | 37 | +0.06 / +0.11 / −0.19 | −0.17 | −0.12 / +0.61 | 1.00 / 1.00 |
| Council engine | Engulfing desk | 36 % | −0.19 / −0.15 | −0.40 | +0.43 | 258 | +0.04 / +0.12 / +0.13 | −0.33 | −0.38 / −0.07 | 1.00 / 1.00 |
| Council engine | MSNR desk | 18 % | −0.10 / −0.18 | +0.80 | −0.12 | 103 | −0.16 / +0.23 / −0.28 | −1.84 | −0.09 / −0.36 | 1.00 / 1.00 |
| OBS | 2+ others agree | 84 % | −0.06 / −0.02 | −0.45 | +0.10 | 345 | +0.14 / +0.23 / – | −0.42 | −0.31 / +0.15 | 1.00 / 1.00 |
| DOM | 2+ others agree | 83 % | −0.08 / +0.05 | −1.65 | −0.04 | 1223 | +0.20 / −0.23 / – | +3.30 | −0.60 / +1.34 | 1.00 / 0.05 |
| VB | 2+ others agree | 95 % | +0.01 / +0.81 | −1.63 | −2.03 | 90 | −0.05 / −0.37 / – | +0.78 | −1.70 / +0.49 | 1.00 / 1.00 |
| BOS | 2+ others agree | 99 % | −0.03 / −1.05 | – | +1.12 | 51 | +0.42 / +0.43 / – | −0.01 | – / – | 1.00 / 1.00 |
| Engulfing desk | 2+ others agree | 80 % | −0.14 / −0.30 | +2.04 | +0.05 | 1216 | −0.13 / −0.26 / – | +1.32 | +1.76 / +1.00 | 1.00 / 1.00 |
| MSNR desk | 2+ others agree | 94 % | −0.18 / −0.01 | −0.74 | −0.10 | 316 | −0.16 / +0.50 / – | −1.50 | +0.17 / −1.57 | 1.00 / 1.00 |
| Council engine | 2+ others agree | 91 % | −0.16 / −0.42 | +1.49 | +0.46 | 287 | +0.05 / −0.05 / – | +0.28 | +0.44 / +0.56 | 1.00 / 1.00 |
| ONQ | NQ2 | 7 % | −0.03 / −0.06 | +0.31 | −0.11 | 69 | +0.30 / +0.30 / +0.26 | +0.04 | +0.59 / −0.02 | 1.00 / 1.00 |
| NQ2 | ONQ | 25 % | +0.32 / +0.46 | −0.87 | −0.32 | 90 | −0.17 / +0.28 / −0.03 | −1.99 | +1.25 / −2.05 | 1.00 / 1.00 |

## What the matrix says

- **No pair passes, and none comes close after the correction for 100 tries.** Five tests reach t >= 2 on E, nine on C, three on
  both (independent tries would give about 2.3 a period at t >= 2 by chance; these tests share trades, so a few more is not
  surprising). Of the three, two have confirmed trades that still lose and one fails Holm. The smallest Holm p is 0.20 on E and 0.05 on C.
  Benjamini-Hochberg (q 0.05) keeps none on E and two on C (DOM confirmed by the MSNR desk the same day, DOM with 2+ others
  agreeing), both of which go the WRONG way on E (−0.075R vs −0.048R; −0.080R vs +0.053R).
- **The closest, the council's engine confirmed by the gold breakout (VB) in the last 4 hours**: E +0.080R (n 294) vs −0.193R alone
  (n 1,967), t 2.72; D +0.197R better; C +0.682R (n 72) vs +0.046R (n 607), t 2.39; month t of the confirmed trades 0.83 on E, 2.09
  on C; both placebos flat (C t −0.38 shifted, −0.46 flipped). It fails only the Holm bar (p 0.34 on E, 0.88 on C) and was one of 100
  rows: a lead to watch on a forward record at most, never an edge. The same pair over the New York day is flat (t +0.57 / −0.15),
  which also argues against it.
- **Confirmation does not rescue the losing sources.** The Engulfing desk loses 0.13-0.19R a trade on every period and the MSNR desk 0.03-0.14R, and
  their confirmed trades lose too (Engulfing desk confirmed by VB the same day: −0.093R / −0.040R; by the MSNR desk: −0.164R /
  −0.119R). Three Engulfing-desk rows also pass the shift placebo, which says the difference comes from slow gold trends both sources share,
  not from the timing.
- **The book systems do not confirm each other.** OBS, DOM, VB and BOS trades with a same-side fill of another book system do no
  better on E than those without (t −1.0 to +0.2 for OBS); C looks better in several rows (OBS confirmed by DOM +0.21R vs +0.04R) but
  every one of them is reversed or flat on 2021-2024. Taking a trade only when two or more other sources agree helps no source.
- **Nasdaq**: ONQ trades after a same-side NQ2 fill are the same as the rest (+0.30R vs +0.30R on C); NQ2 trades after a same-side
  ONQ fill were WORSE on C (−0.17R vs +0.28R, t −1.99).

## How this differs from the earlier confluence studies (all FAIL)

- `confluence` asked whether the engine's setups and ICT agreeing helps (ICT may not be mixed in now; rule 4).
- `grid6-confluence` counted ten generic context signals (zones, structure side, premium / discount) around every H1 break.
- `fade-confluence` turned two or three fade rules agreeing into a NEW trade, and it lost more than single signals.
- `cycle-choch-mosha-msnr` read the cycle three ways around every H1 ChoCh.
- This study uses only our own running or recorded systems, keeps every trade exactly as its system takes it (no new entry, stop
  or exit), and only asks whether another of our systems' recent fills on the same side picks the better ones. The answer is the
  same: no.
- Sister study `obsidian-mosha-confluence` (same periods) uses a "lean" (count of same-side minus other-side signals, 1 h and 4 h)
  because the Mosha desk fires about 50 readings a day; here the side of B's most recent fill decides, and the windows are 4 hours
  and the New York day.

## Limits

- The Engulfing desk's readings overlap (the same order can come from two readings); as a confirmer that does not matter, as the
  confirmed source it counts such trades twice. Its one-minute reading is left out (no one-minute candles after 2023).
- The engine replay is on HistData candles (to 2026-10-31), the other sources on OANDA mid candles; a fill time can differ by a candle.
- DOM fires about 3,000 times a year, so "confirmed by DOM" is common (25-46 % of other sources' trades) and says little.

## Files

`study.mjs` (`sources`, `report`), `result.json` (every test: n, net R confirmed / alone / conflict on E, D, C, x1 and x2 cost,
buys and sells apart, month t, both placebos, Holm and BH), `PREREGISTRATION.md`; test `tests/systems-combination-matrix.test.mjs`.
