# V3 closed EMA band study

The reference is the deployed 1,871-trade volume and ADX ledger. The gold hourly filter raised historical portfolio net from 483.17R to 504.24R and trimmed closed drawdown from 18.25R to 18.24R. The gain in 2025 through 18 December 2026 was 10.77R. Keep it in research.

For gold longs, skip when the last complete M15 high is above EMA20 of highs, its close is below that band, and the last complete H1 close is below EMA50 of closes. For shorts, skip when the low breaches EMA20 of lows, the close finishes above that band and H1 closes above EMA50. Evaluate at the allocation timestamp. Stale or unavailable observations cannot veto. The single-slot replay removed 67 trades and admitted 20 replacements. Annual changes in R were +3.84, +0.72, +3.92, +1.82, +0.90 and +9.87. Excluding the strongest year leaves +11.20R. Subtracting the three largest individual positive contributions leaves +13.64R.

Use the expanded inputs from vwap.md. Run node research/edge/obsidian-paper-v2/ledger.mjs --band-study. Each of three families tests six rules for M5 and M15 on gold, Nasdaq or both. Select by 2021–24 double-cost net among variants retaining 80% of trade count, improving at least three years, increasing normal and double-cost net and avoiding deeper drawdowns at either cost. Earlier research used all these years. The 2025–26 comparison is retrospective.

| Selected rule | Net R | DD R | Double-cost net R | 2025–26 change R |
|---|---:|---:|---:|---:|
| Gold M15 opposing trend with low efficiency | 497.18 | 16.67 | 428.70 | −6.64 |
| M15 band rejection and weak directional close | 491.43 | 18.25 | 424.70 | −7.89 |
| Gold M15 band rejection against H1 | 504.24 | 18.24 | 433.91 | +10.77 |

The unadjusted paired-quarter 95% resampling range for the gold hourly difference is +2.19R to +41.98R. The one-sided maximum statistic using 20,000 shared random sign flips over 24 entry quarters gives adjusted p = 0.617 across the 108 variants, assuming independently symmetric quarter differences. No forward evidence or search-wide significance is established.

## Follow-up sensitivity

The following lengths were examined after choosing the rule. All 15 settings improved the full-period net and drawdown and later net relative to the reference. The largest result is subject to selection bias.

| M15 | H1 | Net R | Closed DD R | Double-cost net R | Later net R |
|---:|---:|---:|---:|---:|---:|
| 16 | 40 | 503.86 | 16.25 | 433.85 | 299.01 |
| 16 | 50 | 503.48 | 16.25 | 433.38 | 299.01 |
| 16 | 60 | 504.55 | 16.25 | 434.52 | 299.01 |
| 18 | 40 | 505.51 | 17.62 | 435.22 | 304.12 |
| 18 | 50 | 505.52 | 17.62 | 435.25 | 304.12 |
| 18 | 60 | 506.59 | 17.62 | 436.39 | 304.12 |
| 20 | 40 | 504.24 | 18.24 | 433.89 | 307.23 |
| 20 | 50 | 504.24 | 18.24 | 433.91 | 307.23 |
| 20 | 60 | 505.31 | 18.24 | 435.05 | 307.23 |
| 22 | 40 | 495.10 | 18.24 | 424.74 | 299.79 |
| 22 | 50 | 495.10 | 18.24 | 424.76 | 299.79 |
| 22 | 60 | 496.17 | 18.24 | 425.90 | 299.79 |
| 24 | 40 | 493.02 | 18.24 | 422.34 | 298.87 |
| 24 | 50 | 493.03 | 18.24 | 422.37 | 298.87 |
| 24 | 60 | 494.10 | 18.24 | 423.51 | 298.87 |
