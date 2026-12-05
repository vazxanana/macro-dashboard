# Gold systems: levers that cut the drawdown without touching the entries — FAIL

Pre-registered (PREREGISTRATION.md, committed alone first, b0789a8567). The four gold systems we run or hold as candidates:
Obsidian gold g1 / g2 / g3 (OBS), the H1 dominant zone with a 4R target (DOM), Lyriac's gold breakout T1 (VB) and the candidate
M30 BOS pullback in London (BOS), each from its own study code, plus the four as one book (BOOK, each system weighted by
1 / its monthly SD on D: OBS 0.53, DOM 0.19, VB 1.07, BOS 2.21). Cleaned OANDA mid 5-minute candles to 2026-12-04, $0.30 a round
trip plus long financing, everything also at twice the cost. D = 2024-01 to 2025-06 (choices), C = 2025-07 to the end (judged).
`node --max-old-space-size=6000 study.mjs <edge-data dir> <extra gold file>`.

**Verdict: FAIL: no lever holds on C. Of 33 lever cells (8 changed no trade), only three DOM cells cleared the D gate (break-even at +1.5R, a -2R daily stop, at most 2 open) and all three made DOM worse on C (score 4.85 before, 2.23-2.65 after; month t 2.48 before, 1.42-1.61 after; Holm p 1).**

Gate: walked again with no lever, every one of the 25,729 trades (OBS 5,962, DOM 17,873, VB 1,323, BOS 571, 2020/21 to the
end) gives its study's own R (largest difference 9e-16). Score = total R / max drawdown in R (closed trades in exit order); a lever
had to raise it by 20 % on D without lowering month t to be judged on C.

## What it means

- **No exit or book lever improves these systems.** Break-even and half-off at +1R / +1.5R cut winners as often as losers: on OBS
  and BOS the score was down or flat on D already; VB's break-even at +1.5R was +8 % on D and +5 % on C (under the 20 % bar, too
  small to tell from noise); DOM's break-even looked better on D and gave it all back on C. Daily and
  weekly loss stops and open-trade caps on OBS and BOOK skip trades that end up as good as the rest: on D they lowered the score.
  Skipping the US data / FOMC hours changes nothing that matters (OBS -0.04 score on D, BOOK +0.06).
- **The DOM cells that looked good on D were luck of 2024**: their random-skip twins on C beat them 57-61 % of the time, and in
  2021-23 every one of them lost -0.10 to -0.13R a trade, no better than the rule itself (-0.086R).
- **What does cut the drawdown is the combination itself (described, not tested).** Weekly R of the four systems correlates
  only 0.11-0.34, and only 10-19 % of one system's worst weeks are another's worst weeks. BOOK's max drawdown was 33.9R on D and
  21.0R on C against 92.2R and 53.6R for the same weighted parts summed; BOOK's month t (3.23 on D, 6.22 on C) is at or above the
  best single system's (BOS 2.95 on D, OBS 6.20 on C). The weights were set on D; the C figures are one look, not a test.
- **Risk per trade is the real lever, and 2021-23 is the warning.** OBS, DOM and BOS lost in 2021-23 (OBS -0.061R a trade, n
  2,944, month t -2.57, max DD 229R; DOM -0.086R; BOS -0.063R); only VB made money there (+0.063R, t 1.35). Obsidian's gold
  rules were chosen on 2025, so its strong C (+0.171R, t 6.2) is in sample. A month-block bootstrap of 12-month paths: at 2 % a
  trade, OBS reaches a 50 % drawdown in 21 % of paths drawn from 2024-now and in 99 % of paths drawn from 2021-23; at 0.5 % it is
  0 % and 6 %. VB and BOS are the gentlest (BOS at 1 %: p95 drawdown 10 % / 27 %).
- Nothing live changed; no proposal is written (no lever holds). Obsidian rule names stay in this folder only.

## Each system as it is

| Book | Period | n | Net R a trade | Total R | Month t | Max DD (R) | Longest losing streak | Worst month (R) | Score |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| OBS | 2021-23 | 2944 | -0.0605 | -178.08 | -2.57 | 228.83 | 18 | -33.01 | -0.778 |
| OBS | D | 1480 | +0.0338 | +50.07 | 0.96 | 72.96 | 11 | -16.7 | 0.686 |
| OBS | C | 1538 | +0.171 | +263.02 | 6.2 | 18.49 | 9 | -1.89 | 14.223 |
| OBS | C at 2x cost | 1538 | +0.1512 | +232.48 | 5.32 | 19.86 | 9 | -4.22 | 11.706 |
| DOM | 2021-23 | 8850 | -0.086 | -761.14 | -2.66 | 840.95 | 50 | -115.82 | -0.905 |
| DOM | D | 4617 | +0.0375 | +173.36 | 1.2 | 146.71 | 34 | -58.35 | 1.182 |
| DOM | C | 4406 | +0.0823 | +362.75 | 2.48 | 74.82 | 36 | -21.77 | 4.849 |
| DOM | C at 2x cost | 4406 | +0.0321 | +141.55 | 0.95 | 102.41 | 36 | -45.49 | 1.382 |
| VB | 2020-23 | 747 | +0.0627 | +46.84 | 1.35 | 26.89 | 8 | -8.56 | 1.742 |
| VB | D | 297 | +0.1635 | +48.57 | 1.86 | 12.8 | 7 | -8.18 | 3.796 |
| VB | C | 279 | +0.2024 | +56.46 | 3.41 | 14.03 | 8 | -3.88 | 4.026 |
| VB | C at 2x cost | 279 | +0.1932 | +53.9 | 3.25 | 14.25 | 8 | -4.05 | 3.784 |
| BOS | 2020-23 | 332 | -0.0628 | -20.84 | -0.79 | 33.23 | 10 | -9.7 | -0.627 |
| BOS | D | 133 | +0.2795 | +37.18 | 2.95 | 5.16 | 5 | -1.61 | 7.203 |
| BOS | C | 106 | +0.2949 | +31.26 | 2.48 | 6.54 | 6 | -5.51 | 4.782 |
| BOS | C at 2x cost | 106 | +0.2742 | +29.06 | 2.32 | 6.67 | 6 | -5.6 | 4.36 |
| BOOK | 2020-23 (OBS, DOM from 2021) | 12873 | -0.0709 | -237.25 | -2.09 | 308.4 | 33 | -40.7 | -0.769 |
| BOOK | D | 6527 | +0.0474 | +193.92 | 3.23 | 33.86 | 27 | -14.01 | 5.727 |
| BOOK | C | 6329 | +0.1127 | +339.3 | 6.22 | 21.01 | 25 | -2.42 | 16.146 |
| BOOK | C at 2x cost | 6329 | +0.0722 | +272.92 | 4.9 | 26.89 | 25 | -6.89 | 10.15 |

Buys / sells, net R a trade: OBS D +0.1208 / -0.0663, C +0.2086 / +0.1341; DOM D +0.1518 / -0.1106, C +0.1256 / +0.0334; VB D +0.252 / +0.0483, C +0.1684 / +0.2371; BOS D +0.4395 / +0.0053, C +0.2015 / +0.4266; BOOK D +0.1563 / -0.0909, C +0.148 / +0.0742.

## The levers (best variant on D; the grid of each is in result.json)

BE = stop to break-even net of cost after +x R; PART = half off at +x R; DAY / WEEK = no new fill after -x R closed that UTC day / week; OPEN / SIDE = at most x open (same side); NEWS = no fill from 30 min before to 60 min after CPI, payrolls or FOMC.

| Book | Lever | x chosen on D | Score D before / after | Max DD D | Month t D | To C | Score C before / after | Total C | Max DD C | Month t C | Holm p |
|---|---|---|---|---|---|---|---|---|---|---|---|
| OBS | BE | 1.5 | 0.686 / 0.632 | 72.96 / 76.14 | 0.96 / 0.94 | no | 14.223 / 12.354 | +263.02 / +241.34 | 18.49 / 19.53 | 6.2 / 5.8 |  |
| OBS | PART | 1.5 | 0.686 / 0.228 | 72.96 / 86.17 | 0.96 / 0.41 | no | 14.223 / 10.079 | +263.02 / +199.66 | 18.49 / 19.81 | 6.2 / 5.23 |  |
| OBS | DAY | 4 | 0.686 / 0.567 | 72.96 / 76.71 | 0.96 / 0.81 | no | 14.223 / 12.079 | +263.02 / +248.62 | 18.49 / 20.58 | 6.2 / 5.57 |  |
| OBS | WEEK | 8 | 0.686 / 0.571 | 72.96 / 76.02 | 0.96 / 0.8 | no | 14.223 / 13.329 | +263.02 / +262.81 | 18.49 / 19.72 | 6.2 / 6.09 |  |
| OBS | OPEN | 2 | 0.686 / 0.647 | 72.96 / 65.69 | 0.96 / 0.84 | no | 14.223 / 13.015 | +263.02 / +238.1 | 18.49 / 18.29 | 6.2 / 5.71 |  |
| OBS | SIDE | 2 | 0.686 / 0.668 | 72.96 / 71.54 | 0.96 / 0.94 | no | 14.223 / 12.331 | +263.02 / +230.16 | 18.49 / 18.67 | 6.2 / 5.57 |  |
| OBS | NEWS | 1 | 0.686 / 0.648 | 72.96 / 65.76 | 0.96 / 0.94 | no | 14.223 / 13.016 | +263.02 / +240.69 | 18.49 / 18.49 | 6.2 / 6.26 |  |
| DOM | BE | 1.5 | 1.182 / 1.511 | 146.71 / 129.17 | 1.2 / 1.57 | yes | 4.849 / 2.653 | +362.75 / +225.52 | 74.82 / 85 | 2.48 / 1.61 | 1 |
| DOM | PART | 1.5 | 1.182 / 0.124 | 146.71 / 122.1 | 1.2 / 0.15 | no | 4.849 / 2.447 | +362.75 / +172.84 | 74.82 / 70.65 | 2.48 / 1.59 |  |
| DOM | DAY | 2 | 1.182 / 1.528 | 146.71 / 124.29 | 1.2 / 1.3 | yes | 4.849 / 2.561 | +362.75 / +162.8 | 74.82 / 63.56 | 2.48 / 1.42 | 1 |
| DOM | WEEK | 4 | 1.182 / 1.167 | 146.71 / 82.47 | 1.2 / 0.91 | no | 4.849 / 3.121 | +362.75 / +180.23 | 74.82 / 57.75 | 2.48 / 1.34 |  |
| DOM | OPEN | 2 | 1.182 / 1.437 | 146.71 / 87.24 | 1.2 / 1.27 | yes | 4.849 / 2.23 | +362.75 / +107.18 | 74.82 / 48.07 | 2.48 / 1.49 | 1 |
| DOM | SIDE | 1 | 1.182 / 0.811 | 146.71 / 65.73 | 1.2 / 0.94 | no | 4.849 / 5.641 | +362.75 / +159.57 | 74.82 / 28.29 | 2.48 / 3.9 |  |
| DOM | NEWS | 1 | 1.182 / 1.068 | 146.71 / 142.88 | 1.2 / 1.09 | no | 4.849 / 5.789 | +362.75 / +391.38 | 74.82 / 67.61 | 2.48 / 2.77 |  |
| VB | BE | 1.5 | 3.796 / 4.085 | 12.8 / 11.76 | 1.86 / 2.04 | no | 4.026 / 4.239 | +56.46 / +59.46 | 14.03 / 14.03 | 3.41 / 3.5 |  |
| VB | PART | 1.5 | 3.796 / 2.974 | 12.8 / 10.94 | 1.86 / 1.75 | no | 4.026 / 3.362 | +56.46 / +47.03 | 14.03 / 13.99 | 3.41 / 2.94 |  |
| VB | DAY | changes no trade | | | | no | | | | | |
| VB | WEEK | changes no trade | | | | no | | | | | |
| VB | OPEN | changes no trade | | | | no | | | | | |
| VB | SIDE | changes no trade | | | | no | | | | | |
| VB | NEWS | 1 | 3.796 / 4.19 | 12.8 / 13.15 | 1.86 / 2.19 | no | 4.026 / 3.869 | +56.46 / +50.35 | 14.03 / 13.01 | 3.41 / 2.96 |  |
| BOS | BE | 1.5 | 7.203 / 7.199 | 5.16 / 5.16 | 2.95 / 3.05 | no | 4.782 / 4.807 | +31.26 / +31.43 | 6.54 / 6.54 | 2.48 / 2.53 |  |
| BOS | PART | 1.5 | 7.203 / 6.607 | 5.16 / 5.16 | 2.95 / 2.87 | no | 4.782 / 4.046 | +31.26 / +27.46 | 6.54 / 6.79 | 2.48 / 2.24 |  |
| BOS | DAY | changes no trade | | | | no | | | | | |
| BOS | WEEK | changes no trade | | | | no | | | | | |
| BOS | OPEN | changes no trade | | | | no | | | | | |
| BOS | SIDE | changes no trade | | | | no | | | | | |
| BOS | NEWS | 1 | 7.203 / 7.404 | 5.16 / 5.16 | 2.95 / 3.03 | no | 4.782 / 4.782 | +31.26 / +31.26 | 6.54 / 6.54 | 2.48 / 2.48 |  |
| BOOK | DAY | 2 | 5.727 / 6.266 | 33.86 / 32.11 | 3.23 / 3.57 | no | 16.146 / 12.287 | +339.3 / +323.63 | 21.01 / 26.34 | 6.22 / 5.44 |  |
| BOOK | WEEK | 4 | 5.727 / 7.07 | 33.86 / 23.93 | 3.23 / 3.05 | no | 16.146 / 9.515 | +339.3 / +236.69 | 21.01 / 24.88 | 6.22 / 4.04 |  |
| BOOK | OPEN | 3 | 5.727 / 4.071 | 33.86 / 28.78 | 3.23 / 2.5 | no | 16.146 / 11.202 | +339.3 / +191.42 | 21.01 / 17.09 | 6.22 / 4.89 |  |
| BOOK | SIDE | 1 | 5.727 / 4.288 | 33.86 / 17.34 | 3.23 / 2.78 | no | 16.146 / 7.61 | +339.3 / +71.14 | 21.01 / 9.35 | 6.22 / 4.47 |  |
| BOOK | NEWS | 1 | 5.727 / 5.782 | 33.86 / 33.76 | 3.23 / 3.5 | no | 16.146 / 15.3 | +339.3 / +326.36 | 21.01 / 21.33 | 6.22 / 5.94 |  |

DOM on C: break-even p (bootstrap) 0.90; daily stop p 0.95 (twin 0.61, 2,119 C trades skipped); open cap p 0.90 (twin 0.57,
2,569 skipped). At twice the cost DOM's C score falls from 4.85 to 1.38 (net +0.032R a trade, t 0.95): its edge is mostly cost.

## Risk per trade (described, not tested): 12-month drawdown, month-block bootstrap, compounding, 5,000 paths

95th-percentile drawdown / chance of a 20 % drawdown / chance of a 50 % drawdown. Trades taken one after another (overlapping
trades are treated as sequential), each at the stated share of the balance (BOOK: times its weights).

| Book | Trades | 0.5 %: p95 DD / P(20 %) / P(50 %) | 1 % | 2 % | 2.5 % |
|---|---|---|---|---|---|
| OBS | 2024-now | 19 % / 4 % / 0 % | 36 % / 68 % / 0 % | 61 % / 100 % / 21 % | 70 % / 100 % / 43 % |
| OBS | 2021-23 | 51 % / 90 % / 6 % | 77 % / 100 % / 71 % | 95 % / 100 % / 99 % | 98 % / 100 % / 100 % |
| DOM | 2024-now | 57 % / 100 % / 15 % | 84 % / 100 % / 95 % | 99 % / 100 % / 100 % | 100 % / 100 % / 100 % |
| DOM | 2021-23 | 95 % / 100 % / 98 % | 100 % / 100 % / 100 % | 100 % / 100 % / 100 % | 100 % / 100 % / 100 % |
| VB | 2024-now | 9 % / 0 % / 0 % | 16 % / 1 % / 0 % | 30 % / 31 % / 0 % | 36 % / 60 % / 0 % |
| VB | 2021-23 | 15 % / 0 % / 0 % | 28 % / 24 % / 0 % | 49 % / 84 % / 4 % | 57 % / 94 % / 14 % |
| BOS | 2024-now | 5 % / 0 % / 0 % | 10 % / 0 % / 0 % | 19 % / 4 % / 0 % | 24 % / 13 % / 0 % |
| BOS | 2021-23 | 14 % / 0 % / 0 % | 27 % / 20 % / 0 % | 47 % / 75 % / 3 % | 54 % / 86 % / 9 % |
| BOOK | 2024-now | 18 % / 2 % / 0 % | 33 % / 72 % / 0 % | 56 % / 100 % / 15 % | 64 % / 100 % / 40 % |
| BOOK | 2021-23 | 64 % / 99 % / 39 % | 88 % / 100 % / 93 % | 99 % / 100 % / 100 % | 100 % / 100 % / 100 % |


Caveats: one feed of mid candles; DOM charged the flat $0.30 (its measured-cost study was harsher); the levers re-walk the same
entries (a trade that a skip or an earlier exit would have let in is not added); 2021-23 covers OBS and DOM from 2021 (their
harnesses), VB and BOS from 2020.
