# Obsidian V3 historical desk comparisons

Run `node research/edge/obsidian-paper-v2/ledger.mjs --desk-audit` from the repository root with the 14 periods files from Actions run 50622828028 (2020 warm-up, 2021 through 18 December 2026 scoring). If the artifacts have expired, regenerate with the pinned ledger workflow at 7beffc0bfea0dfd306f063aea5a5c4eac4504d55. Feed revisions can change the results. The baseline assertions guard against drift.

These explorations reuse the model development history. No independent holdout or forward evidence. The two market splits were inspected after comparing the joint filter. Keep V3 unchanged. The gold split dropped five trades and admitted one replacement. Its largest single positive contribution was 1.033R. The Nasdaq split increased drawdown.

The sweep rule looks for exactly one sweep in six bars against a 12-bar reference and an opposing six-bar structure break. Structure, gap and liquidity fields use the existing signal snapshot. Macro uses the inverse dollar basket for gold and the S&P proxy for Nasdaq. One candidate lacks intraday features and is retained for filters requiring those fields. This is a replay after the existing market books and before the shared slot, with the original annual resets and unchanged shadow history. Double costs rescore identical admissions. Half risk assumes linear costs and no rounding. Drawdown uses closed trades.

All amounts below are in R. The two period columns show changes in net R versus V3.

| Test | Trades | Net | Max DD | 2× net | 2× DD | Δ 2021–24 | Δ 2025–26 |
|---|---:|---:|---:|---:|---:|---:|---:|
| control | 2175 | 405.522 | 21.498 | 319.105 | 25.795 | 0.000 | 0.000 |
| structure | 2112 | 388.817 | 22.473 | 305.465 | 26.546 | -15.430 | -1.275 |
| structureHalf | 2175 | 395.097 | 21.464 | 310.250 | 26.171 | -8.877 | -1.548 |
| reversal | 2143 | 386.982 | 22.084 | 301.959 | 24.331 | -12.838 | -5.702 |
| reversalHalf | 2175 | 396.824 | 21.269 | 311.177 | 25.006 | -4.857 | -3.841 |
| dayRoom | 1905 | 339.309 | 22.650 | 261.094 | 27.925 | -29.716 | -36.497 |
| dayRoomHalf | 2175 | 369.021 | 21.618 | 288.064 | 26.657 | -18.621 | -17.880 |
| weekRoom | 2098 | 386.631 | 22.631 | 301.087 | 25.869 | -26.105 | 7.215 |
| weekRoomHalf | 2175 | 396.750 | 22.064 | 311.586 | 25.831 | -10.377 | 1.605 |
| exhausted | 1993 | 391.553 | 28.283 | 312.082 | 32.913 | -1.159 | -12.810 |
| exhaustedHalf | 2175 | 394.912 | 21.180 | 312.310 | 27.600 | -0.297 | -10.313 |
| macro | 1783 | 293.961 | 22.599 | 220.456 | 25.389 | -27.330 | -84.231 |
| macroHalf | 2175 | 357.633 | 18.352 | 280.005 | 23.078 | -10.248 | -37.641 |
| failedSweep | 2137 | 409.996 | 22.445 | 325.355 | 27.361 | 1.928 | 2.546 |
| failedSweepHalf | 2175 | 407.363 | 21.971 | 321.938 | 26.578 | 1.041 | 0.799 |
| nyOpen | 2095 | 388.216 | 24.209 | 305.780 | 27.438 | -8.650 | -8.656 |
| nyOpenHalf | 2175 | 397.429 | 21.584 | 313.083 | 25.537 | -5.296 | -2.797 |
| cost | 1668 | 267.926 | 16.239 | 228.174 | 18.322 | -72.434 | -65.161 |
| costHalf | 2175 | 329.531 | 18.313 | 266.706 | 20.367 | -42.551 | -33.440 |
| expensive | 2045 | 381.775 | 21.498 | 315.598 | 23.736 | 6.682 | -30.429 |
| expensiveHalf | 2175 | 392.648 | 21.498 | 316.348 | 23.736 | 3.551 | -16.426 |
| quiet | 1761 | 262.203 | 18.962 | 198.435 | 23.354 | -50.507 | -92.812 |
| quietHalf | 2175 | 342.899 | 19.058 | 269.120 | 24.431 | -16.041 | -46.582 |
| fast | 1879 | 391.063 | 25.028 | 312.630 | 30.433 | -7.751 | -6.708 |
| fastHalf | 2175 | 397.879 | 22.910 | 317.356 | 28.862 | -4.018 | -3.625 |
| shock | 2111 | 402.028 | 24.662 | 317.221 | 31.038 | -0.387 | -3.107 |
| shockHalf | 2175 | 404.151 | 20.459 | 318.781 | 25.610 | 2.871 | -4.242 |
| opposing | 2060 | 394.577 | 21.540 | 313.767 | 23.653 | -7.030 | -3.915 |
| opposingHalf | 2175 | 397.926 | 20.997 | 314.442 | 24.507 | -3.934 | -3.662 |
| crowded | 2138 | 395.248 | 26.100 | 310.407 | 28.307 | -3.442 | -6.832 |
| crowdedHalf | 2175 | 399.957 | 23.278 | 314.401 | 25.795 | -2.148 | -3.416 |
| late | 2082 | 389.614 | 21.779 | 305.900 | 30.483 | -15.177 | -0.731 |
| lateHalf | 2175 | 398.509 | 20.537 | 313.665 | 27.145 | -6.488 | -0.525 |
| failedSweep-gold | 2171 | 408.480 | 20.465 | 322.147 | 25.489 | 2.329 | 0.629 |
| failedSweep-nasdaq | 2141 | 407.037 | 23.478 | 322.313 | 27.667 | -0.401 | 1.916 |
