# Obsidian cross-market replay

Paper simulation from January 2021 through 18 December 2026. Returns use units of initial trade risk (R) after estimated trading costs. Double costs subtract the same costs again. Drawdown includes realized outcomes only. Partial 2026 and all earlier years were already used in development.

[Frozen protocol](CROSS-PLAN.md) · [Verification run](https://github.com/vazxanana/macro-dashboard/actions/runs/50545532215) · [Full data](cross-results.json)

## Decision

Keep all changes in research. The single-position candidate lost 45.39R over 2021–24 before making 252.69R in 2025–26. Doubling costs leaves 37.51R overall with a 190.24R realized drawdown. The cap rejected 2,133 opportunities. It materially changes the trade mix.

London gold (08:00 to noon local time) retained 59.79R of the original 62.25R with 669 of 4,833 trades and substantially lower realized drawdown. Nasdaq divergence (prior Nasdaq move against the trade and S&P move with it) kept 32.20R on just 225 trades. Both fell below the 25% retention threshold and failed to beat the control across every period. Treat these as hypotheses for future observations. The rolling gold gain came entirely from limiting losses in 2023. Nasdaq never switched.

The dollar proxy uses prior matched daily closes, not intraday index quotes. Sweep inputs were missing on one gold signal and two Nasdaq signals. Day totals use UTC exits, so both markets can lose on the same day even with a single slot. The cap applies to filled positions, excluding pending orders. Neither open losses nor broker-specific fills are measured.

## Gold vs inverse six-pair dollar proxy

Filters passing all three two-year comparisons — none. Missing inputs pass through and disqualify the affected filter from selection.

| Rule | Closed | Net R | Double costs R | Drawdown R | Missing | Net 21–22 | Net 23–24 | Net 25–26 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| base | 4833 | 62.25 | -77.80 | 126.84 | 0 | -65.94 | -19.76 | 147.95 |
| confirm | 2475 | 47.65 | -25.82 | 60.21 | 0 | -0.08 | -28.55 | 76.28 |
| diverge | 812 | -19.85 | -44.46 | 33.22 | 0 | 6.36 | -15.81 | -10.40 |
| veto | 2475 | 47.65 | -25.82 | 60.21 | 0 | -0.08 | -28.55 | 76.28 |
| conflict | 4068 | 13.09 | -105.28 | 121.40 | 0 | -60.51 | -45.16 | 118.76 |
| daily | 690 | 16.60 | -4.16 | 49.19 | 1 | -34.77 | 10.55 | 40.83 |
| weekly | 246 | 4.80 | -1.48 | 24.24 | 1 | -4.89 | -2.37 | 12.06 |
| avoidSweep | 4257 | 17.58 | -105.70 | 154.77 | 1 | -100.53 | -29.20 | 147.30 |
| london | 669 | 59.79 | 41.50 | 19.92 | 0 | 23.49 | -0.32 | 36.61 |
| ny | 666 | -2.41 | -16.57 | 19.79 | 0 | -1.36 | 1.50 | -2.55 |
| sessions | 1323 | 50.44 | 18.23 | 23.26 | 0 | 19.16 | -2.46 | 33.74 |

### Rolling two-year selection

| Year | Selected | Net R | Control R |
|---|---|---:|---:|
| 2023 | sessions | -2.75 | -14.65 |
| 2024 | base | -5.11 | -5.11 |
| 2025 | base | 60.91 | 60.91 |
| 2026 | base | 87.03 | 87.03 |

| 2023–26 | Closed | Net R | Double costs R | Drawdown R |
|---|---:|---:|---:|---:|
| Selected | 2657 | 140.09 | 88.10 | 61.97 |
| Control | 3209 | 128.19 | 51.17 | 61.97 |

## Nasdaq 100 vs SPX500

Filters passing all three two-year comparisons — none. Missing inputs pass through and disqualify the affected filter from selection.

| Rule | Closed | Net R | Double costs R | Drawdown R | Missing | Net 21–22 | Net 23–24 | Net 25–26 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| base | 3884 | 33.18 | -232.46 | 270.89 | 0 | -54.86 | -172.12 | 260.16 |
| confirm | 2377 | 49.43 | -110.35 | 145.65 | 0 | -32.69 | -82.30 | 164.42 |
| diverge | 225 | 32.20 | 13.37 | 33.03 | 0 | -6.56 | 30.26 | 8.50 |
| veto | 2383 | 45.45 | -114.60 | 145.65 | 0 | -32.69 | -82.30 | 160.44 |
| conflict | 3603 | 50.41 | -194.60 | 233.44 | 0 | -50.78 | -141.93 | 243.11 |
| daily | 261 | 1.83 | -13.46 | 27.73 | 2 | 5.67 | -20.63 | 16.79 |
| weekly | 90 | 14.15 | 7.82 | 20.21 | 2 | 11.86 | -1.74 | 4.03 |
| avoidSweep | 3474 | 31.62 | -213.97 | 265.38 | 2 | -85.35 | -146.84 | 263.81 |
| london | 486 | -18.80 | -58.38 | 77.57 | 0 | 2.11 | -42.78 | 21.86 |
| ny | 382 | 4.80 | -10.89 | 45.88 | 0 | -11.22 | -20.96 | 36.98 |
| sessions | 867 | -12.97 | -68.22 | 100.48 | 0 | -9.11 | -63.73 | 59.87 |

### Rolling two-year selection

| Year | Selected | Net R | Control R |
|---|---|---:|---:|
| 2023 | base | -70.97 | -70.97 |
| 2024 | base | -101.15 | -101.15 |
| 2025 | base | 91.61 | 91.61 |
| 2026 | base | 168.55 | 168.55 |

| 2023–26 | Closed | Net R | Double costs R | Drawdown R |
|---|---:|---:|---:|---:|
| Selected | 2537 | 88.04 | -96.48 | 215.79 |
| Control | 2537 | 88.04 | -96.48 | 215.79 |

## Combined portfolio

The candidate pair uses the [earlier filters](FILTERS-RESULTS.md), gold R6z2 and Nasdaq qEMA09. Single limits the combined book to one position after each individual market has allocated its own trades. Skipped entries do not generate replacements. Equal R per position allows total risk to vary. Open trades at annual resets have no realized P&L.

| Book | Closed | Open | Max slots | Net R | Drawdown R | Double costs R | Stressed drawdown R | Both lost days | Joint loss R | Worst day UTC | R |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---:|
| base | 8717 | 8 | 4 | 95.42 | 354.88 | -310.25 | 654.19 | 464 | -1574.10 | 2024-10-22 | -8.38 |
| baseSingle | 5164 | 6 | 1 | 139.43 | 136.09 | -65.07 | 283.67 | 312 | -858.72 | 2024-06-25 | -7.48 |
| candidate | 6253 | 7 | 4 | 277.97 | 153.30 | -4.54 | 353.17 | 413 | -1262.61 | 2024-02-14 | -7.64 |
| candidateSingle | 4122 | 5 | 1 | 207.30 | 70.52 | 37.51 | 190.24 | 266 | -689.81 | 2025-04-29 | -6.24 |

| Year | Control R | Candidate R | Candidate double costs R | Candidate single R | Single double costs R |
|---|---:|---:|---:|---:|---:|
| 2021 | -101.58 | -83.09 | -142.98 | -51.24 | -88.78 |
| 2022 | -19.22 | 38.31 | -1.63 | 30.26 | 5.33 |
| 2023 | -85.62 | -1.44 | -60.14 | -2.66 | -39.01 |
| 2024 | -106.26 | -63.38 | -120.71 | -21.75 | -55.22 |
| 2025 | 152.52 | 178.36 | 136.38 | 127.50 | 104.76 |
| 2026 | 255.59 | 209.22 | 184.54 | 125.19 | 110.43 |
