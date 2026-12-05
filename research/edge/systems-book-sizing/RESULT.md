# How to size the gold and Nasdaq systems as one book — FAIL

Pre-registered (PREREGISTRATION.md, committed alone first, 7e59dc6c6e). Six systems as one book: Obsidian gold (OBS), DOM 4R
(DOM), Lyriac's gold breakout (VB), the M30 BOS London candidate (BOS), NQ2's l1 + l5 (NQ2) and the live Obsidian Nasdaq rules
with the live filters (ONQ). Trade lists built by `gold-systems-drawdown` and `nas100-systems-drawdown`'s own code (`lists.mjs`);
this study only sets the risk each trade carries. Costs as those studies (gold $0.30 + long financing, Nasdaq 2.7e-5 of the price +
0.62 a night), everything also at twice the cost. D = 2024-01 to 2025-06 (choices), C = 2025-07 to 2026-11-23 (judged), early =
2020-2023 (OBS and DOM from 2021). Run: `TMPDIR=<scratch> node --max-old-space-size=6000 book.mjs <edge-data dir> <extra gold file>`.

**Verdict: FAIL: no sizing scheme beats its comparison on C beyond noise. Inverse-volatility weights (S2 trailing, S3 fixed on D) gave a higher return / drawdown than equal risk a trade in all three windows (C 23.5 and 20.9 against 17.5) but the C test gives p 0.06 and 0.05, Holm 0.37 and 0.34; the cap, equity-curve halving, system switch and gold-cluster limit add nothing on top of S2 (Holm p 1).**

Gate: every list, unweighted, reproduces its source study's published n and total net R on D and C exactly (OBS 1,480 / 1,538,
DOM 4,617 / 4,406, VB 297 / 279, BOS 133 / 106, NQ2 365 / 319, ONQ 1,222 / 1,085 trades). 32,701 trades 2020 to 2026-11-23.

## The schemes (weights scaled to one unit a signal in each window; Calmar = total net R / max drawdown, closed trades in exit order)

| Scheme | Setting (chosen on D) | Calmar early | Calmar D | **Calmar C** | Calmar C at 2x cost | Total C (R) | Max DD C (R) | Month t C | Worst month C (R) | Longest under water C (days) | Max DD early (R) | Total early (R) | Max DD D (R) | Trades taken C (of 7,564) |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| S0 equal risk a trade (baseline) | | -0.74 | 3.91 | **17.46** | 9.57 | 1075.4 | 61.6 | 6.30 | +4.8 | 40 | 940.8 | -698.7 | 126.9 | 7,564 |
| S1 equal risk a system (by trade count) | | 2.51 | 12.87 | **14.87** | 10.87 | 1489.9 | 100.2 | 6.51 | -40.0 | 74 | 266.5 | +669.7 | 97.8 | 7,564 |
| S2 inverse volatility, trailing 26 weeks | | -0.07 | 7.72 | **23.49** | 16.98 | 1423.8 | 60.6 | 8.73 | +8.2 | 29 | 527.0 | -37.2 | 105.8 | 7,564 |
| S3 inverse volatility, fixed on D | | -0.28 | 7.21 | **20.94** | 15.11 | 1377.9 | 65.8 | 9.01 | +16.6 | 36 | 604.5 | -170.8 | 107.1 | 7,564 |
| S4 S2 + cap on open risk | K = 8 | -0.03 | 7.73 | **23.47** | 16.96 | 1422.9 | 60.6 | 8.71 | +8.2 | 29 | 530.7 | -15.7 | 105.8 | 7,563 |
| S5 S2 + halve in a drawdown | m = 4 | 0.24 | 10.67 | **23.49** | 16.98 | 1423.8 | 60.6 | 8.73 | +8.2 | 29 | 509.1 | +121.4 | 84.9 | 7,564 |
| S6 S2 + system switch | N = 80 | 1.11 | 11.98 | **14.16** | 10.54 | 1383.9 | 97.7 | 5.77 | -57.6 | 70 | 480.2 | +531.7 | 91.8 | 5,616 |
| S7 S2 + gold-cluster limit | | -0.12 | 6.66 | **25.51** | 17.82 | 1385.8 | 54.3 | 8.80 | -2.3 | 41 | 568.6 | -69.8 | 111.3 | 7,564 |

Buys / sells, net R a trade (weighted): S0 D +0.159 / -0.078, C +0.169 / +0.109; S2 D +0.186 / -0.028, C +0.196 / +0.178;
S1 D +0.254 / -0.028, C +0.179 / +0.226; S3 D +0.189 / -0.046, C +0.187 / +0.176. At twice the cost the equal-risk book loses on D
(Calmar -0.31, -128R) and S2 does not (+2.30, +396R). S5 never halves in C at m = 4 (identical to S2 there); its grid (m 2 / 4 / 6)
and S4's (K 2 / 4 / 8) and S6's (N 20 / 40 / 80) are in `result.json` `grids`. The weights S2 gives on C on average: OBS 1.31,
DOM 0.40, VB 3.84, BOS 4.97, NQ2 1.47, ONQ 1.20 (S3 fixed: OBS 0.77, DOM 0.20, VB 1.51, BOS 2.18, NQ2 0.74, ONQ 0.60).

Each system alone (signals / net R a trade / Calmar): early OBS 2,944 / -0.061 / -0.78, DOM 8,850 / -0.086 / -0.91, VB 747 /
+0.063 / 1.74, BOS 332 / -0.063 / -0.63, NQ2 968 / +0.362 / 15.68, ONQ 3,182 / -0.043 / -0.66; D OBS 0.69, DOM 1.18, VB 3.80,
BOS 7.20, NQ2 7.54, ONQ 0.31; C OBS 13.22, DOM 5.03, VB 4.00, BOS 4.79, NQ2 2.14, ONQ 16.17.

## The tests on C (paired 4-week block bootstrap of weeks, 2,000 draws; Holm over 8)

| Test | Against | Calmar C | Against | p | Holm | p at 2x cost | Shuffle twin | Early max DD (against) | Holds |
|---|---|---:|---:|---:|---:|---:|---:|---|---|
| S1 | S0 | 14.87 | 17.46 | 0.544 | 1 | 0.272 | 0.020 | 266.5 (940.8) | no: lower on C |
| S2 | S0 | 23.49 | 17.46 | 0.062 | 0.372 | 0.029 | 0.002 | 527.0 (940.8) | no: Holm |
| S3 | S0 | 20.94 | 17.46 | 0.049 | 0.343 | 0.013 | 0.002 | 604.5 (940.8) | no: Holm |
| S4 | S2 | 23.47 | 23.49 | 1 | 1 | 1 | 0.700 | 530.7 (527.0) | no |
| S5 | S2 | 23.49 | 23.49 | 1 | 1 | 1 | 1 | 509.1 (527.0) | no: no change on C |
| S6 | S2 | 14.16 | 23.49 | 0.968 | 1 | 0.928 | 0.866 | 480.2 (527.0) | no: lower on C |
| S7 | S2 | 25.51 | 23.49 | 0.253 | 1 | 0.322 | 0.060 | 568.6 (527.0) | no |
| T8 the combination | NQ2 alone (best D Calmar) | 23.49 | 2.14 | 0.000 | 0.000 | 0.000 | | 527.0 (22.3) | no: (d), and early Calmar -0.07 against 15.68 |

Against S0 (described): S4 p 0.06, S5 0.06, S6 0.49, S7 0.02 (raw, not part of the Holm family). Shuffle twin = share of 500 random
reshuffles of the scheme's weight ratio among C's trades whose C Calmar reaches the scheme's (low = the weights' placement matters).

## What it means

- **The weights matter more than any overlay, but C alone cannot prove it.** Equal risk a trade puts 54 % of the book's risk on
  DOM (17,764 of 32,701 trades), the weakest edge (at twice the cost it is +0.03R a trade on C). Scaling each system by 1 / its weekly
  volatility gives a DOM trade about a tenth of the weight of a VB or BOS trade and lifted return / drawdown in every window (early -0.74 to -0.07,
  D 3.9 to 7.7, C 17.5 to 23.5; at twice the cost C 9.6 to 17.0, p 0.03), with lower early drawdown (941R to 527R). The shuffle twins
  (0.002) say the placement of the weights is not luck, but the paired C test is p 0.06 / 0.05, which Holm over eight tests does not
  pass. Read: consistent, not proven.
- **Equal risk a system by count (S1) was the best on D and on 2020-2023, and worse on C.** It loads BOS (10x) and NQ2 (3.4x), which
  were strong on D and weak on C; its C worst month is -40R against +5R for S0. A scheme chosen on its past winners did not carry.
- **Overlays on S2 do nothing useful on C.** The open-risk cap only binds at K 2-4 and then costs return; the drawdown halving never
  fires on C at the setting D chose; the system switch (a system off while its last 80 trades are below zero) helped 2020-2023 and D
  (it parks OBS, DOM and ONQ through their losing years) but cut C's Calmar from 23.5 to 14.2: it stays off through the recoveries.
  The gold-cluster limit (S7) lowered C's drawdown (54R against 61R) and raised its Calmar to 25.5, p 0.25: within noise.
- **The combination itself: on C the book beat the best single system on D by far (Calmar 23.5 against NQ2's 2.1, p 0), but on
  2020-2023 NQ2 alone (Calmar 15.7) was far better than the book (-0.07).** Diversification is real (weekly correlations -0.10 to 0.32;
  Nasdaq against gold -0.10 to 0.16), but a book is only as good as its parts: three of six systems (OBS, DOM, ONQ) lost money from
  2021 to 2023, and their entry rules were chosen on 2025-2026 (C is in sample for them).
- **Risk per trade, not the scheme, decides the drawdown, and 2021-2023 is what limits it** (next section).
- Nothing holds, so no proposal is written. Nothing live changed.

## Risk per trade (described; one scale over 2020-now, compounding, the actual path)

Average risk a signal (% of the account) at which the worst drawdown from 2020 onwards stays under 15 % / 25 %, and what that is
system by system (that average x the scheme's mean weight for the system on C):

| Book | Average a trade, < 15 % | < 25 % | OBS | DOM | VB | BOS | NQ2 | ONQ |
|---|---:|---:|---|---|---|---|---|---|
| S0 equal | 0.017 % | 0.030 % | 0.017 / 0.030 | same | same | same | same | same |
| S1 (the best on D; no scheme holds) | 0.055 % | 0.096 % | 0.041 / 0.072 | 0.014 / 0.025 | 0.22 / 0.39 | 0.55 / 0.96 | 0.19 / 0.32 | 0.055 / 0.095 |
| S2 inverse volatility | 0.030 % | 0.052 % | 0.039 / 0.068 | 0.012 / 0.021 | 0.12 / 0.20 | 0.15 / 0.26 | 0.044 / 0.076 | 0.036 / 0.062 |

Each system alone (< 15 % / < 25 %): OBS 0.071 % / 0.12 %, DOM 0.018 % / 0.032 %, VB 0.51 % / 0.90 %, BOS 0.48 % / 0.83 %, NQ2
0.72 % / 1.27 %, ONQ 0.061 % / 0.11 %. These are small because the book takes about 5,000 trades a year and OBS, DOM and ONQ lost
for three years in a row (2021-2023); at today's 0.5 % a trade a repeat of those years is far beyond 25 % for any of the three.

12-month drawdown odds (4-week blocks, 5,000 paths, compounding): P(>= 20 %) / P(>= 30 %) / 95th percentile drawdown.

| Book, average risk a trade | Weeks of 2024-now | Weeks of 2020-2023 |
|---|---|---|
| S0, 0.10 % | 0 % / 0 % / 15 % | 70 % / 29 % / 40 % |
| S0, 0.25 % | 58 % / 12 % / 34 % | 100 % / 93 % / 73 % |
| S0, 0.50 % | 100 % / 86 % / 57 % | 100 % / 100 % / 93 % |
| S2, 0.10 % | 0 % / 0 % / 12 % | 40 % / 7 % / 32 % |
| S2, 0.25 % | 37 % / 2 % / 27 % | 99 % / 82 % / 62 % |
| S2, 0.50 % | 99 % / 69 % / 47 % | 100 % / 100 % / 87 % |
| S1, 0.10 % | 0 % / 0 % / 12 % | 33 % / 5 % / 30 % |
| S1, 0.25 % | 40 % / 2 % / 28 % | 100 % / 83 % / 60 % |

Caveats: one feed of OANDA mid candles; trades booked at their exit (no marking of open trades, so a drawdown inside a long hold is
not seen); the risk scale is fixed with the whole 2020-now span; DOM was charged the flat $0.30; OBS and ONQ's entries were chosen on
2025-2026; S3's weights read D, so its D and early figures use later data.
