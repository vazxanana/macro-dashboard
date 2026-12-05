# Opening prices as a premium / discount side on gold and the Nasdaq 100, 2024 onwards: result (5 Dec 2026)

**Verdict: FAIL: 0 of 12 cells pass; on 2025-07 onwards the "aligned" side (buy below the open, sell above it) beat the opposite pairing in 2 of 12 cells, and was worse in 10, clearly worse on the 17:00 daily open (gold engulf -0.143R a trade net, n 1,152, month t -4.21, against -0.011R for buying above / selling below it; Welch t -3.48).**

Pre-registered in `PREREGISTRATION.md` (commit e83f5395fb, alone, before any trade was computed). Research only; nothing live
reads it. ICT stays a separate edge (rule 4): this tests an ICT idea and changes no council or ICT record. `study.mjs` makes
`result.json` in about 3 seconds:
`node study.mjs <cache dir> <scratchpad>/oh/xau-5m-2025-2026.json.gz`. Candles: gold to 4 Dec 2026, Nasdaq 100 CFD to 23 Nov 2026.

## What was tested

Every M15 engulf (EG, `engine.mjs` `egAt`) and every M15 CHoCH (CH, swings 3 a side) in the London (02:00-07:00 New York entries,
out at 08:00) and New York (08:00-15:00 entries, out at 16:00) sessions, entered at the next M15 open, stop beyond the signal's
swing, 1R or 2R target (chosen per cell on D), costs paid (gold $0.30, Nasdaq 2.7e-5 x price a round trip). Each trade is put
on a side of three opens: the New York midnight open (**mid**), the 17:00 New York daily open (**day**), the Sunday weekly open
(**week**). **Aligned** = buys in discount, sells in premium (the ICT reading); **opposite** = the reverse pairing (the control);
**none** = all trades. D = 2024-01 to 2025-06 (choose the target only), C = 2025-07 to the end (judge), before = 2020-2023.

## The 12 cells (net R a trade after costs, n, calendar-month t)

| cell | k | D aligned | D opposite | C aligned | C opposite | C none | Welch C | Holm p | 2020-23 aligned | 2020-23 opposite |
|---|---|---|---|---|---|---|---|---|---|---|
| gold EG mid | 1R | -0.031 (1,152, t -1.14) | -0.100 | -0.076 (1,080, t -3.53) | -0.068 | -0.071 | -0.23 | 1 | -0.153 | -0.138 |
| gold EG day | 1R | -0.077 (1,217, t -2.22) | -0.068 | -0.143 (1,152, t -4.21) | -0.011 | -0.071 | -3.48 | 1 | -0.146 | -0.143 |
| gold EG week | 1R | -0.066 (1,352, t -2.83) | -0.079 | -0.107 (1,149, t -4.30) | -0.042 | -0.071 | -1.70 | 1 | -0.132 | -0.156 |
| gold CH mid | 2R | -0.102 (213, t -1.31) | -0.071 | +0.011 (192, t 0.19) | +0.015 | +0.013 | -0.04 | 1 | -0.009 | -0.020 |
| gold CH day | 2R | -0.159 (301, t -2.27) | -0.025 | -0.041 (293, t -1.11) | +0.070 | +0.013 | -1.44 | 1 | -0.018 | -0.015 |
| gold CH week | 2R | -0.078 (325, t -1.27) | -0.084 | -0.006 (283, t -0.11) | +0.032 | +0.013 | -0.49 | 1 | +0.006 | -0.036 |
| Nasdaq EG mid | 2R | +0.042 (1,115, t 0.92) | -0.017 | -0.079 (1,039, t -1.87) | -0.031 | -0.052 | -0.95 | 1 | -0.028 | +0.021 |
| Nasdaq EG day | 2R | +0.051 (1,203, t 1.23) | -0.027 | -0.107 (1,135, t -2.66) | -0.008 | -0.052 | -2.00 | 1 | +0.006 | +0.001 |
| Nasdaq EG week | 1R | -0.043 (1,272, t -1.22) | +0.021 | -0.063 (1,216, t -2.42) | +0.005 | -0.027 | -1.82 | 1 | +0.002 | -0.024 |
| Nasdaq CH mid | 2R | +0.023 (197, t 0.35) | +0.001 | +0.034 (180, t 0.38) | +0.014 | +0.020 | +0.21 | 1 | +0.124 (t 2.31) | -0.010 |
| Nasdaq CH day | 1R | +0.088 (292, t 1.76) | -0.045 | -0.004 (256, t -0.10) | +0.022 | +0.013 | -0.40 | 1 | +0.030 | -0.011 |
| Nasdaq CH week | 1R | -0.003 (359, t -0.07) | +0.018 | +0.016 (289, t 0.40) | +0.010 | +0.013 | +0.09 | 1 | +0.003 | +0.005 |

Tests on C (all three needed): (1) aligned net R > 0 with Holm-adjusted month-t p < 0.05: no cell (best month t +0.40);
(2) aligned beats opposite with Welch t >= 2: no cell (best +0.21); (3) aligned > 0 at twice the cost: two cells (Nasdaq CH mid
+0.025, CH week +0.007), both with nothing else.

## What the numbers say

- **The open's side adds nothing.** Aligned beat opposite in 7 of 12 cells on D, 2 of 12 on C and 7 of 12 on 2020-2023: a coin.
  Where the gap is large it runs against the ICT reading: on C, buying below the 17:00 open and selling above it was the worst
  half on both markets' engulfs (gold -0.143R vs -0.011R; Nasdaq -0.107R vs -0.008R). That fits a short momentum effect (price
  above the day's open tends to keep going) more than premium / discount, but the opposite side is not positive either and it
  was not the pre-registered question, so it is noted, not claimed.
- **The base entries are not an edge.** Gold's M15 engulf loses after costs in every window (none: D -0.072R, C -0.071R,
  2020-23 -0.144R); its CHoCH and the Nasdaq's are about zero (C none +0.013R to +0.020R, month t under 0.5). A side filter
  cannot turn these into a trade.
- **The one bright row is not repeated.** Nasdaq CH mid aligned made +0.124R (n 529, month t 2.31) on 2020-2023, but +0.023R on
  D and +0.034R on C (t 0.38); its sells-only half on C (+0.200R, n 91) is a split of a split.
- Side-flipped placebo twins (the same aligned entries traded the other way) were between -0.060R and +0.063R on C: as close to
  zero as the real cells, which is what no signal looks like.
- Buys and sells, London and New York apart: no split of any cell has a month t of 2 on C (`result.json` `Cbuys`, `Csells`,
  `CLondon`, `CNewYork`). No trade is held past 16:00 New York, so no financing is charged.

## For the owner

Taking M15 engulf or CHoCH entries only on the "cheap" side of the New York midnight open, the 17:00 daily open or the weekly
open does not improve them on gold or the Nasdaq since 2024; on the daily open it made them worse. Nothing changes on the desk.
