# Obsidian V3 rule contribution and sensitivity

For paper comparison, keep the 581.31R reference and track the two extra M15 exclusions separately. They improved ordinary net in all six historical years, although 2026 gained just 0.24R. The highest observed total lost 1.46R versus the reference in 2022. All picks reuse development history. No untouched holdout or live performance has been established.

| Historical replay 2021 to 18 Dec 2026 | Closed | Net R | Closed DD R | Double-cost R | Double-cost DD R | 5 min stale R | 10 min stale R |
|---|---:|---:|---:|---:|---:|---:|---:|
| Deployed V3 | 1871 | 483.17 | 18.25 | 412.17 | 19.21 | unchanged | unchanged |
| Seven rules | 1675 | 571.99 | 14.19 | 505.51 | 14.98 | 511.61 | 510.61 |
| Nine rules | 1628 | 581.31 | 12.23 | 515.94 | 13.38 | 508.52 | 506.82 |
| Nine plus two M15 rules | 1575 | 598.76 | 11.59 | 535.18 | 12.32 | 531.09 | 512.67 |
| Nine plus two M15 and one H1 | 1552 | 603.46 | 11.59 | 540.39 | 12.32 | 532.68 | 515.74 |
| Highest net in sensitivity grid | 1534 | 610.26 | 12.13 | 547.96 | 12.86 | 535.06 | 516.71 |

Only inputs added to deployed V3 are aged. The existing entry timestamps stay fixed. The ten-minute case for the two new M15 rules has 14.95R closed drawdown versus 14.03R for the nine-rule control. Estimated costs are doubled on the same admitted trades. Each veto runs before the one-position allocation. Drawdown excludes open losses.

## Additional exclusions

Start from the five exclusions plus 16/70 ABC in combinations.md. For longs skip the following, with mirrored shorts.

- Gold M15 breaks the previous six-bar high, closes below that high and finishes less than 0.75 standard deviations from the 20-close mean.
- Nasdaq M15 closes below the previous close in the bottom quarter of the bar while the smoothed stochastic K(14,3) exceeds 80. Shorts use the top quarter and K below 20.
- Optional gold H1 breaks the previous 24-bar high and closes below it with K above 80.

The highest net case changed the two lookbacks to seven and 20 and the stochastic levels to 75/25. The seven-rule variant drops the Nasdaq fresh 30-minute breakout and gold 30-minute extension exclusions from the nine-rule control.

## Reproduction

Use the frozen volume study inputs described in combinations.md and run ledger.mjs with each flag separately.

- --subsets runs all 512 subsets under each signal age. The last record gives average marginal net across every rule ordering. The gold EMA band added 22.97R on average with fresh signals but just 0.60R at five minutes. The Nasdaq opening sweep added 12.18R fresh and 9.18R at ten minutes. The Nasdaq weak close against RSI added 10.75R fresh and 8.44R at ten minutes.
- --thresholds varies close location, distance from the mean, extension from VWAP, RSI and VWAP alignment. The original thresholds had the highest fresh net among 243 settings. Median fresh net was 558.68R.
- --residual tries 345 additional exclusions matching at least 15 potential entries. Ten beat the control on net at every signal age. Four were shortlisted after inspecting outcomes and combined in 15 subsets. Masks 9 and 13 give the two and three extra rules respectively.
- --residual-check tests M15 lookbacks 5/6/7, H1 lookbacks 20/24/28 and stochastic levels 75/25, 80/20 and 85/15. All nine two-rule settings and 25 of 27 three-rule settings improved net over the matching reference at all three ages. Fresh median net was 598.06R and 602.04R respectively.

These are overlapping comparisons selected after extensive search. Freeze rules and log signal availability, costs, vetoes and replacements on new data before considering a release.
