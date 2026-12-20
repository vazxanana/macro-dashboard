# Obsidian V3 closed-bar oscillator review

Keep live V3 unchanged. Of 486 policy comparisons on two baselines, the strongest qualifying combination on the EMA candidate vetoes a Nasdaq long when the last completed M15 close is at or above the upper 20-period Bollinger band (two population standard deviations) and Wilder RSI(14) is at least 70. For shorts use the lower band and RSI at or below 30. Applied before allocation, it removed eight closed trades and allowed one replacement. Net increased by 9.20R, of which 6.11R came from 2022. Removing the largest positive individual contribution leaves 7.31R. The later period contributed only 1.01R.

Moving the RSI thresholds to 65/35 after seeing those results improved full net to 456.51R and reduced maximum closed drawdown to 20.84R. It removed 33 trades and admitted two replacements. The change lost 9.59R relative to the EMA candidate in 2024. The paired quarterly resampling range for the six-year difference runs from −17.38R to +33.68R. These are exploratory comparisons on previously studied history with no search adjustment. Neither rule has forward confirmation.

## Reproduction

Use the 14 period files, six Nasdaq desk signal files and two expanded EMA inputs from Actions run 50639254863. The EMA input generator at 5ee46e3 includes time, close, high and low. Run the research ledger with --oscillators and the sibling test file with node --test. Both baseline score arrays are asserted. The EMA control includes the immediate reversal veto, Nasdaq Big Candle Fade and the 10/3 closed H1 EMA windows from ema-review.md.

M5, M15 and H1 features use uninterrupted UTC bars closed at or before slot allocation. Data starts in 2020 for warm-up. Stochastic uses 14 or 21 periods with 3/3 smoothing. Bollinger uses 20 or 30 closes. RSI uses 14 periods. V3 already includes a gold stochastic rule. These filters measure incremental changes. Single-slot capacity, annual resets, costs and the frozen book history are unchanged.

The 2021–24 screen requires higher net in at least three years, at least 80% of control count, higher total net and no deeper drawdown under ordinary and doubled costs. Rank qualifying candidates by double-cost net. Where zero qualify the table shows the highest double-cost net for diagnosis only. Later results span 2025 to 18 December 2026.

| Control | Family | Passed / tried | Filter | Net R | DD R | 2× net R | Later Δ R |
|---|---|---:|---|---:|---:|---:|---:|
| V3 | stochastic | 0 / 72 | nasdaq M5 extreme14 | 389.44 | 22.46 | 306.54 | -21.84 |
| V3 | bollinger | 8 / 72 | both M15 stretch30 | 372.59 | 17.53 | 293.59 | -40.83 |
| V3 | rsi | 0 / 27 | nasdaq M60 high | 377.87 | 21.37 | 297.15 | -27.65 |
| V3 | combined | 6 / 72 | both M15 stretchSlow | 383.38 | 19.19 | 301.48 | -27.61 |
| EMA | stochastic | 4 / 72 | nasdaq M5 extreme14 | 428.69 | 21.41 | 347.46 | -23.96 |
| EMA | bollinger | 9 / 72 | both M15 stretch30 | 411.29 | 16.52 | 334.17 | -42.61 |
| EMA | rsi | 0 / 27 | gold M5 extreme | 445.64 | 22.60 | 361.33 | -3.09 |
| EMA | combined | 4 / 72 | nasdaq M15 exhaustion | 455.21 | 21.41 | 370.86 | +1.01 |

## Follow-up sensitivity

Nasdaq rows specify upper RSI and band distance in standard deviations, with symmetric short thresholds. Band risk rows retain the indicated fraction of exposure on both markets when stretched two deviations over 30 M15 bars in the trade direction, after the Nasdaq 70/30 rule. The stochastic version requires directional K(21) at least 80 for longs or at most 20 for shorts. Scaling assumes proportional costs and unchanged slot occupancy.

| Policy | Net R | DD R | 2× net R | 2026 Δ vs EMA |
|---|---:|---:|---:|---:|
| Nasdaq 65 1.75 | 450.49 | 20.84 | 368.83 | +5.58 |
| Nasdaq 65 2 | 456.51 | 20.84 | 373.78 | +9.13 |
| Nasdaq 65 2.25 | 452.07 | 21.41 | 368.61 | +6.39 |
| Nasdaq 70 1.75 | 450.17 | 21.41 | 366.39 | -1.38 |
| Nasdaq 70 2 | 455.21 | 21.41 | 370.86 | +1.01 |
| Nasdaq 70 2.25 | 453.01 | 22.43 | 368.58 | +1.01 |
| Nasdaq 75 1.75 | 442.75 | 22.43 | 358.35 | -0.94 |
| Nasdaq 75 2 | 448.18 | 22.43 | 363.74 | +1.01 |
| Nasdaq 75 2.25 | 448.05 | 22.43 | 363.60 | +1.01 |
| Band risk 0.25 | 426.00 | 17.81 | 348.13 | -21.21 |
| Band risk 0.25 with stochastic | 435.90 | 20.84 | 355.56 | -18.49 |
| Band risk 0.5 | 435.74 | 19.01 | 355.70 | -13.80 |
| Band risk 0.5 with stochastic | 442.33 | 20.84 | 360.66 | -11.99 |
| Band risk 0.75 | 445.47 | 20.21 | 363.28 | -6.39 |
| Band risk 0.75 with stochastic | 448.77 | 20.84 | 365.76 | -5.49 |
| Band risk 1 | 455.21 | 21.41 | 370.86 | +1.01 |
| Band risk 1 with stochastic | 455.21 | 21.41 | 370.86 | +1.01 |
