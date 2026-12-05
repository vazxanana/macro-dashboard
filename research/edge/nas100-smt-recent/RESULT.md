# SMT divergence at session extremes on the Nasdaq 100, 2024 onwards (result, 5 Dec 2026)

**Verdict: FAIL: 0 of 9 cells met the discovery bar (2024-01 to 2025-06), so none was judged; on 2025-07 onwards every divergence cell lost after costs (Nasdaq-only sweep at 1R −0.173R a trade, n 33, month t −0.76; S&P-only sweep at 1R −0.157R, n 40, t −1.06) while the same sweeps without divergence were about flat (+0.023R, n 83).**

Research only (rule 4: ICT is a separate edge). Nothing is proposed, no desk or job file changed.

## What was tested

`PREREGISTRATION.md` (committed alone first, 41fe69e79a) fixes everything below; `study.mjs` follows it with no change.

- **Levels** (each index on its own candles): the previous day's high / low (Globex day), the Asia range (20:00-23:55 New York) and
  the London range (02:00-04:55 New York). A level is used only when neither index has traded beyond it since it was made and the
  window opens inside it on both.
- **Windows**: London (02:00-04:55 New York; Asia range and previous day) and New York (08:30-10:55; London range and previous day).
- **Setup**: the first window candle where either index takes its level; then, within 2 hours, a Nasdaq M5 CHoCH back the other
  way (a close beyond the last unbroken 3-a-side swing made before the sweep's extreme). Entry at that close, stop at the Nasdaq's
  sweep extreme. At the entry the setup is classed by which index had taken its level: **NQ** (the Nasdaq only: SMT), **ES** (the
  S&P only: the reverse SMT) or **BOTH** (control: the plain sweep). One trade a window a side.
- **Exits**: 1R, 2R, or the opposite side of the swept level's range (OPP, only when at least 1R away); everything closed at the
  15:55 New York close, so no financing night. NAS100 cost 2.7e-5 x price a round trip; also at twice the cost.
- **Periods**: discovery D 2024-01-01 to 2025-06-30 (choose: n >= 60, net > 0, month t >= 1.5), confirmation C 2025-07-01 to
  2026-11-23 (judge), 2020-2023 reported. OANDA mid 5-minute candles of NAS100 and SPX500 on their shared times.

## Results (net R a trade after costs; month t on calendar-month sums)

Setups: D NQ 51, ES 39, BOTH 117; C NQ 33, ES 40, BOTH 83; 2020-23 NQ 143, ES 131, BOTH 220 (about 11 a month: most windows
have no fresh level taken and turned within 2 hours).

| cell | D n | D net | D t | chosen | C n | C net | C t | C at 2x | 2020-23 n | 2020-23 net | 2020-23 t |
|---|---|---|---|---|---|---|---|---|---|---|---|
| NQ-1R | 51 | +0.150 | 1.44 | no (n) | 33 | −0.173 | −0.76 | −0.181 | 143 | −0.073 | −0.90 |
| NQ-2R | 51 | −0.068 | −0.53 | no | 33 | −0.081 | −0.34 | −0.090 | 143 | −0.044 | −0.47 |
| NQ-OPP | 21 | +0.305 | 0.84 | no | 15 | −0.368 | −1.07 | −0.378 | 43 | −0.173 | −0.90 |
| ES-1R | 39 | +0.094 | 0.95 | no | 40 | −0.157 | −1.06 | −0.169 | 131 | +0.010 | 0.10 |
| ES-2R | 39 | +0.036 | 0.22 | no | 40 | −0.027 | −0.16 | −0.039 | 131 | +0.016 | 0.14 |
| ES-OPP | 9 | +0.075 | 0.23 | no | 14 | −0.640 | −2.65 | −0.657 | 39 | −0.133 | −0.47 |
| BOTH-1R | 117 | +0.059 | 0.76 | no | 83 | +0.023 | 0.24 | +0.016 | 220 | −0.093 | −1.45 |
| BOTH-2R | 117 | +0.139 | 1.20 | no | 83 | +0.092 | 0.61 | +0.085 | 220 | −0.052 | −0.66 |
| BOTH-OPP | 31 | +0.653 | 1.84 | no (n) | 27 | +0.035 | 0.14 | +0.025 | 72 | +0.057 | 0.28 |

Buys and sells (C, net R a trade): NQ-1R buys −0.249 (19) / sells −0.069 (14); ES-1R −0.274 (20) / −0.039 (20); BOTH-1R +0.019
(47) / +0.029 (36); BOTH-2R −0.018 (47) / +0.236 (36). Windows (C, 1R): NQ London +0.076 (11) / New York −0.297 (22); ES −0.267
(16) / −0.083 (24); BOTH −0.082 (28) / +0.077 (55). Costs are small here (gross is 0.01R above net): the stops sit at session
extremes, about 70 Nasdaq points away at the median.

**Placebo** (each cell side-flipped, same entries and distances): no twin was chosen on D either; all nine twins lost on D
(−0.08R to −0.39R).

## The question asked: does the divergence add anything?

Difference to the control with the same exit (net R a trade, Welch t on trades):

| | D | C | 2020-23 |
|---|---|---|---|
| NQ − BOTH, 1R | +0.091 (0.58) | −0.196 (−1.02) | +0.021 (0.20) |
| NQ − BOTH, 2R | −0.207 (−1.00) | −0.174 (−0.70) | +0.008 (0.06) |
| NQ − BOTH, OPP | −0.349 (−0.71) | −0.403 (−1.01) | −0.230 (−0.81) |
| ES − BOTH, 1R | +0.035 (0.20) | −0.180 (−1.00) | +0.103 (0.97) |
| ES − BOTH, 2R | −0.103 (−0.42) | −0.119 (−0.49) | +0.067 (0.48) |
| ES − BOTH, OPP | −0.579 (−1.09) | −0.675 (−1.85) | −0.190 (−0.59) |

No. In none of the three periods is a difference positive with t near 2; on the confirmation months all six are negative. The
Nasdaq-only sweep (the textbook SMT) was no better than the plain sweep of both indices on 2020-23 (+0.02R at 1R) and worse
on 2025-07 onwards. The plain sweep itself (BOTH) is near zero after costs in every period and never met the bar.

## What it means for the owner

On the Nasdaq, 2024 onwards, a session-extreme sweep turned on an M5 CHoCH has no edge after costs, and checking that the S&P
did not also take its level (SMT) does not help: the divergence trades did worse, not better. This agrees with `ict-smt` and
`ict-smt-2008` (SMT at the H1 A-setups' sweeps). SMT stays a discretionary review tag at most, not a filter.

## Files

`PREREGISTRATION.md`, `study.mjs` (`discover` wrote `chosen.json` from candles before 2025-07-01 only; `confirm` re-checked D and
wrote `result.json`), `chosen.json`, `result.json`.
