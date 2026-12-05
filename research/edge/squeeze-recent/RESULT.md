# Quiet candle, then the break, on gold and the Nasdaq 100, 2024 onwards: result (5 Dec 2026)

**Verdict: FAIL: none of the 12 cells meets the discovery bar on 2024-01 to 2025-06 (best: gold H4 NR7 2R, n 214, +0.133R a trade net, month t 1.21; the bar was t >= 2.0), so nothing was chosen and nothing is judged on the confirmation months.**

Pre-registered in `PREREGISTRATION.md` (commit 36192be5fa, alone, before any trade was computed); the code and the discovery run
(`chosen.json`, both markets: no cell chosen) were committed before the confirmation figures were computed. `node study.mjs discover
<cache> <extra gold file>`, then `node study.mjs confirm ...`. Every figure is in `result.json`. Research only: nothing live reads this
folder, nothing is proposed, no rule, job or account changed.

## What was tested
A quiet candle and a break of its box, both sides, one cancels the other, stop at the box's other side, 1R or 2R target, else a time
exit; walked on cleaned OANDA mid M5 candles. Three quiet candles: the **D1 NR4** day (next day's break, out at the end of the day
after), the **H4 NR7** candle (orders 8 hours, out after 24 hours), the **H1 Bollinger squeeze** (width the lowest of 120 H1 candles;
box of the last 6 H1 candles; orders 6 hours, out after 12 hours). Gold ($0.30 a round trip, a buy's financing with the triple
Wednesday) and the NAS100 CFD (2.7e-5 of the price, 0.62 a night for a buy). Net R after costs throughout.

## Discovery (2024-01 to 2025-06), the bar: n >= 50, net > 0, month t >= 2.0

| Cell | n | Net R | Month t | Buys n / net | Sells n / net | Net at 2x cost | Side-flipped twin net (t) |
|---|---:|---:|---:|---|---|---:|---|
| Gold D1 NR4, 1R | 76 | −0.032 | −0.33 | 46 / +0.191 | 30 / −0.374 | −0.052 | −0.033 (−0.33) |
| Gold D1 NR4, 2R | 76 | +0.009 | 0.08 | 46 / +0.268 | 30 / −0.386 | −0.017 | −0.070 (−0.45) |
| Gold H4 NR7, 1R | 228 | +0.092 | 1.13 | 132 / +0.133 | 96 / +0.037 | +0.039 | −0.199 (−2.46) |
| Gold H4 NR7, 2R | 214 | +0.133 | 1.21 | 126 / +0.192 | 88 / +0.047 | +0.077 | −0.206 (−1.79) |
| Gold H1 squeeze, 1R | 69 | +0.117 | 1.15 | 39 / +0.056 | 30 / +0.195 | +0.081 | −0.188 (−1.77) |
| Gold H1 squeeze, 2R | 68 | +0.035 | 0.24 | 38 / +0.084 | 30 / −0.029 | −0.004 | −0.170 (−1.66) |
| NAS100 D1 NR4, 1R | 71 | −0.057 | −0.43 | 41 / −0.046 | 30 / −0.072 | −0.061 | +0.051 (0.38) |
| NAS100 D1 NR4, 2R | 71 | −0.154 | −0.95 | 41 / −0.147 | 30 / −0.163 | −0.158 | +0.108 (0.77) |
| NAS100 H4 NR7, 1R | 230 | −0.067 | −0.90 | 129 / −0.007 | 101 / −0.142 | −0.081 | +0.038 (0.52) |
| NAS100 H4 NR7, 2R | 229 | −0.036 | −0.35 | 128 / +0.087 | 101 / −0.191 | −0.050 | +0.119 (1.11) |
| NAS100 H1 squeeze, 1R | 61 | −0.349 | −3.42 | 28 / −0.260 | 33 / −0.425 | −0.357 | **+0.273 (2.22)** |
| NAS100 H1 squeeze, 2R | 61 | −0.239 | −1.58 | 28 / −0.145 | 33 / −0.320 | −0.247 | +0.353 (1.86) |

0 of 12 cells meet the bar; 1 of 12 side-flipped twins does (the Nasdaq H1 squeeze FADED, 1R): about what chance gives in 24 tries.

## Not judged: the same cells on the confirmation months and on 2020-2023 (rule 4)

| Cell | C (2025-07 to the end) n / net / month t | C buys / sells | 2020-2023 n / net / month t |
|---|---|---|---|
| Gold D1 NR4, 1R | 81 / +0.041 / 0.43 | −0.034 / +0.126 | 220 / −0.007 / −0.13 |
| Gold D1 NR4, 2R | 81 / +0.093 / 0.90 | +0.105 / +0.080 | 220 / +0.013 / 0.17 |
| Gold H4 NR7, 1R | 229 / −0.042 / −0.93 | −0.133 / +0.046 | 616 / −0.165 / −3.93 |
| Gold H4 NR7, 2R | 210 / −0.098 / −1.01 | −0.153 / −0.042 | 595 / −0.154 / −2.54 |
| Gold H1 squeeze, 1R | 64 / −0.036 / −0.41 | −0.106 / +0.073 | 182 / −0.111 / −1.74 |
| Gold H1 squeeze, 2R | 64 / −0.116 / −1.17 | −0.101 / −0.141 | 182 / −0.187 / −2.31 |
| NAS100 D1 NR4, 1R | 70 / −0.077 / −0.73 | −0.193 / +0.053 | 221 / +0.071 / 1.16 |
| NAS100 D1 NR4, 2R | 70 / −0.158 / −1.97 | −0.224 / −0.084 | 221 / +0.076 / 0.97 |
| NAS100 H4 NR7, 1R | 225 / −0.038 / −0.56 | −0.008 / −0.074 | 598 / +0.099 / 2.69 |
| NAS100 H4 NR7, 2R | 221 / −0.019 / −0.18 | −0.005 / −0.036 | 587 / +0.078 / 1.44 |
| NAS100 H1 squeeze, 1R | 54 / −0.137 / −1.09 | −0.106 / −0.175 | 194 / −0.007 / −0.12 |
| NAS100 H1 squeeze, 2R | 53 / −0.212 / −1.43 | −0.114 / −0.331 | 193 / −0.040 / −0.52 |

The gold H4 NR7 break that led discovery lost on the confirmation months (−0.098R at 2R) and on 2020-2023 (−0.154R, t −2.54). The
Nasdaq H4 NR7 break made +0.099R (t 2.69) on 2020-2023 but lost on both halves of 2024 onwards. The Nasdaq H1 squeeze fade (the one
twin over the bar) made +0.12R on C (t 0.97), not significant, and was not a pre-registered cell.

## What it means
A quiet candle on gold or the Nasdaq does not tell which way, or whether, the next move breaks in a way that pays after costs in
2024-2026: the same answer the long-window studies gave (`nr7-breakout`, `gold-h4-inside-bar`, `gold-squeeze`). No variant is tried on
these years after this run. Data: gold to 2026-12-04, NAS100 to 2026-11-23.
