# The New York cash open on the Nasdaq 100 CFD, 2024 onwards: result

**Verdict: FAIL: none of the 4 cells chosen on 2024-01 to 2025-06 holds on 2025-07 onwards; best G2 (first hour against a gap of 0.2 % or more) +0.069R a trade net (n 137, month t +0.55, Holm p 1.00); the other three lose (B15 −0.027R, S2R −0.047R, G1 −0.009R).**

Pre-registered in `PREREGISTRATION.md` (committed alone, then amendment 1 dropped the intraday momentum cell as a repeat of
`research/edge/intraday-momentum`, both before any trade was computed). The cells chosen on discovery (`chosen.json`) were
committed before the confirmation run. Research only: nothing live reads this, no rule or setting changed. Not ICT.

## What was tested

OANDA mid 5-minute NAS100 candles, NYSE full trading days (holidays and early closes skipped; 6 days skipped for missing
candles), 09:30 New York on the US daylight clock. Entry at the next candle's open, stop first when a candle holds both, out at
16:00 New York. Cost: a round trip of 2.7e-5 x the price (the measured CFD spread); no trade is held overnight, so no financing.
Ten cells:

- **B5 / B15 / B30**: the first 5-minute close beyond the 5, 15 or 30-minute opening range (by 11:55), traded with the break;
  stop the other side of the range, target 2R.
- **F5 / F15 / F30**: that first break closes back inside the range within 30 minutes, traded against it; stop the break's
  extreme, target the other side of the range.
- **S2R / SMID**: in the first hour price trades beyond the overnight high or low (18:00-09:30) and closes back inside, traded
  against the sweep; stop the session's extreme, target 2R or the overnight midpoint.
- **G1 / G2**: on days with a gap of 0.2 % or more from the previous 16:00 close, trade the first hour's direction at 10:30;
  stop the first hour's other extreme, out at 16:00. G1 = the first hour went with the gap, G2 = against it.

D = 2024-01-01 to 2025-06-30 (choose), C = 2025-07-01 to 23 Nov 2026 (judge), 2020-2023 descriptive (rule 4). Month t over
calendar months (an empty month counts 0). A cell was chosen when on D: n ≥ 60, net R > 0, month t ≥ 1.5, sells not losing.

## All ten cells

| Cell | Chosen on D | D n | D net R | D month t | D placebo net R (t) | C n | C net R | C month t | C buys n / net R | C sells n / net R | C at 2x cost | C placebo net R | 2020-23 n | 2020-23 net R | 2020-23 month t |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| B5 | no | 370 | +0.083 | +1.14 | −0.110 (−1.45) | 348 | +0.013 | +0.18 | 182 / −0.027 | 166 / +0.057 | +0.006 | +0.008 | 994 | +0.013 | +0.33 |
| B15 | yes | 365 | +0.108 | +1.81 | −0.148 (−3.44) | 345 | −0.027 | −0.55 | 180 / −0.028 | 165 / −0.026 | −0.033 | +0.017 | 985 | +0.074 | +2.85 |
| B30 | no | 351 | +0.040 | +0.73 | −0.073 (−1.79) | 316 | +0.015 | +0.32 | 168 / −0.005 | 148 / +0.037 | +0.010 | −0.012 | 916 | +0.040 | +1.54 |
| F5 | no | 222 | −0.022 | −0.36 | +0.068 (+0.88) | 207 | −0.026 | −0.41 | 101 / −0.028 | 106 / −0.024 | −0.038 | +0.025 | 562 | +0.035 | +0.92 |
| F15 | no | 207 | −0.066 | −0.83 | +0.107 (+1.38) | 212 | −0.071 | −0.85 | 107 / +0.010 | 105 / −0.152 | −0.085 | +0.032 | 558 | +0.092 | +1.39 |
| F30 | no | 202 | −0.160 | −2.28 | +0.056 (+0.62) | 177 | +0.120 | +0.99 | 87 / +0.246 | 90 / −0.002 | +0.102 | −0.094 | 531 | +0.105 | +1.12 |
| S2R | yes | 219 | +0.147 | +1.54 | −0.079 (−1.13) | 219 | −0.047 | −0.55 | 115 / −0.070 | 104 / −0.022 | −0.062 | −0.043 | 609 | −0.029 | −0.49 |
| SMID | no | 218 | +0.086 | +0.89 | +0.001 (+0.01) | 217 | −0.017 | −0.18 | 115 / −0.006 | 102 / −0.030 | −0.032 | +0.077 | 604 | −0.077 | −1.15 |
| G1 | yes | 135 | +0.188 | +2.12 | −0.154 (−1.80) | 117 | −0.009 | −0.09 | 68 / −0.096 | 49 / +0.110 | −0.015 | −0.093 | 353 | +0.107 | +1.59 |
| G2 | yes | 138 | +0.239 | +1.97 | −0.318 (−5.56) | 137 | +0.069 | +0.55 | 59 / −0.132 | 78 / +0.221 | +0.062 | −0.002 | 391 | +0.096 | +1.37 |

No side-flipped placebo twin met the discovery bar (0 of 10), against 4 of 10 real cells.

## The four chosen cells on C

| Cell | D buys n / net R | D sells n / net R | D exits stop / target / time | C exits stop / target / time | C gross R | C by year (sum R) | Holm p | T1 | T2 | T3 |
|---|---|---|---|---|---|---|---|---|---|---|
| B15 | 180 / +0.119 | 185 / +0.097 | 165 / 71 / 129 | 139 / 39 / 167 | −0.021 | 2025 +3.2, 2026 −12.5 | 1.00 | fail | fail | fail |
| S2R | 99 / +0.260 | 120 / +0.053 | 128 / 81 / 10 | 143 / 66 / 10 | −0.026 | 2025 −15.4, 2026 +5.1 | 1.00 | fail | fail | fail |
| G1 | 82 / +0.224 | 53 / +0.134 | 49 / 0 / 86 | 43 / 0 / 74 | −0.004 | 2025 −5.9, 2026 +4.8 | 1.00 | fail | fail | pass |
| G2 | 59 / +0.245 | 79 / +0.234 | 42 / 0 / 96 | 51 / 0 / 86 | +0.075 | 2025 +6.3, 2026 +3.1 | 1.00 | fail | pass | pass |

T1 = C net R > 0, month t ≥ 2 and Holm p < 0.05 over the four; T2 = net R > 0 at twice the cost; T3 = sells (n ≥ 10) not losing.

## Reading

- **The opening range breakout** (B15) looked good on 2024 to mid-2025 and on 2020-2023 (+0.074R, month t 2.85, n 985), then
  lost on its unseen months (−0.027R, both sides). The 5 and 30-minute ranges were never better than flat. With the earlier
  `orb-nas100` FAIL, the Nasdaq's opening range does not give a dependable breakout trade in either form.
- **Fading a failed breakout** loses on discovery at every range length. F30 is positive on C (+0.120R, t 0.99), from the buys
  only, after losing −0.160R on D: noise around zero, not a lead.
- **The overnight sweep at the open** (S2R) made +0.147R on D and lost on C (−0.047R) and on 2020-2023 (−0.029R): a discovery
  fluke. The midpoint target is flat everywhere.
- **Trading the first hour's direction on gap days** is the only family positive in all three windows: G2 +0.239R / +0.069R /
  +0.096R, G1 +0.188R / −0.009R / +0.107R. But on C the edge is small and not significant (G2 month t 0.55), and G2's C buys
  lose (−0.132R) while its sells win: no stable shape. It is not a candidate; at most a family to re-examine with more data,
  under a new pre-registration.
- The 5-minute mid candles do not know the order inside a candle (stop first is assumed) and the real fills are at bid / ask.
  Nothing here passed, so no tick check was run.

## Files

`PREREGISTRATION.md`, `study.mjs` (`node study.mjs discover <cache dir>`, then `confirm <cache dir>`), `chosen.json` (the D
choice, committed before C), `result.json` (every cell by window, side, exit mix, placebo, year).
