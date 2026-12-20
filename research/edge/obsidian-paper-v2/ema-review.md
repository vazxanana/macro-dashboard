# Closed 90/200 EMA research

Retain V3. The strongest exploratory combination earned 446.01R on the historical portfolio, 40.49R above V3. The EMA contribution versus the prior two-rule combination was 14.84R, including +9.23R in 2025 and −3.04R in 2026 through December 18. The extra rules removed 37 trades and admitted 19 others. Results depend heavily on the window. The previously studied years cannot serve as independent validation.

## Method

Use the inputs described in allocation.md plus ema-gold.json and ema-nasdaq.json from Actions run 50637448784. Rebuild these with ema-input.mjs and the seven annual cache files per market if needed. From the repository root run node research/edge/obsidian-paper-v2/ledger.mjs --ema-review. Optional separate sensitivity runs add --ema-shorter, --ema-longer or --session-partials. Output arrays give closed count, net R, closed drawdown R, double-cost net R and double-cost drawdown R.

All 14 input hashes must match. Seed each EMA from the first 2020 close, carry it over year boundaries and require at least 200 observations for the main pair. M15 and H1 use complete UTC buckets of M5 closes. Only bars closed by slot allocation are visible. Cross age zero denotes the most recent completed bar. Exact additionally requires the close timestamp to equal the V3 entry timestamp. The study gates existing opportunities and does not generate standalone EMA entries.

The combination blocks immediate same-market reversals and opposing Nasdaq Big Candle Fade signals from the prior hour. Each baseline had 99 EMA policies across M5, M15, H1, three market scopes and multi-timeframe gates. For 2021–24 require 80% of control count, higher net and no higher drawdown at normal and double costs. Rank by double-cost net. Seven qualified on V3 and eight on the combination.

The V3 winner, skipping Nasdaq M15 entries against EMA direction when price was on the trade side of EMA200, lost 24.09R relative to V3 in 2025–26. The combination winner blocked gold against the most recent H1 crossover for ten closed bars including the cross. It gained 2.01R in 2025–26. The paired quarterly resampling interval for the six-year change was −8.40R to +30.89R before search adjustment.

## Follow-up tests

Exact close entries on V3 gave 12 trades at −2.48R for M5, four at −0.17R for M15 and none for H1. The split window below was selected after inspecting results. It blocks opposing gold entries for ten closed H1 bars and Nasdaq entries for three. No confirmation from future observations yet.

| Portfolio or sensitivity | Trades | Net R | DD R | Double-cost net R | Double-cost DD R |
|---|---:|---:|---:|---:|---:|
| V3 | 2175 | 405.52 | 21.50 | 319.10 | 25.80 |
| V3 training selection | 2065 | 384.84 | 20.88 | 303.88 | 23.10 |
| Combo | 2133 | 431.16 | 22.43 | 346.31 | 24.61 |
| Combo training selection | 2119 | 441.83 | 22.43 | 357.17 | 24.61 |
| Combo + split 90/200 | 2115 | 446.01 | 22.43 | 361.51 | 24.61 |
| Combo + split 80/180 | 2104 | 434.14 | 20.67 | 349.89 | 22.47 |
| Combo + split 100/220 | 2111 | 420.98 | 22.43 | 336.71 | 24.74 |
| Combo + split 90/200 with partial sessions | 2116 | 446.02 | 22.43 | 361.49 | 24.61 |

Gold window sensitivity with Nasdaq held at three bars

- 6 gold bars gave 429.96R.
- 8 gold bars gave 431.89R.
- 10 gold bars gave 446.01R.
- 12 gold bars gave 438.18R.
- 15 gold bars gave 432.07R.
