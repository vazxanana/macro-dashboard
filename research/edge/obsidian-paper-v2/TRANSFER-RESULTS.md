# Obsidian V2 desk concepts • 20 December 2026

[Plan](TRANSFER.md) · [Full portfolio replay](https://github.com/vazxanana/macro-dashboard/actions/runs/50586461416) · [Attribution run](https://github.com/vazxanana/macro-dashboard/actions/runs/50556315315) · [Detailed results](transfer-results.json)

**Keep V2 unchanged.** No variation passed all the predeclared conditions. Skipping gold fills from 06:00 to 06:59 UTC deserves prospective observation. It improved all three two-year net results but still lost money on the first two periods. Its realized drawdown in 2023–24 rose from 62.34R to 67.11R. At double costs those two early periods lost 63.71R and 88.70R respectively.

## Capacity replay

The control matched the stored 4,122 closed trade IDs, all annual results and aggregate risk statistics. Dates are January 2021 through 18 December 2026. Returns use equal initial risk per position and estimated costs. Open positions reset at year boundaries. Only realized losses count in drawdown. Replacement counts refer to newly admitted closed IDs absent from the control.

| Variant | Closed | Net R | Double costs R | Drawdown R | 2021–22 | 2023–24 | 2025–26 | Replacements |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| V2 | 4122 | 207.30 | 37.51 | 70.52 | -20.98 | -24.41 | 252.69 | 0 |
| Gold stop > 0.889 hourly ATR | 3977 | 232.53 | 68.74 | 72.51 | 19.89 | -25.63 | 238.26 | 275 |
| Exclude gold 06 UTC | 4080 | 236.42 | 66.89 | 67.11 | -1.44 | -18.85 | 256.71 | 34 |
| G3 time exit without target | 4122 | 205.70 | 35.95 | 70.62 | -21.16 | -24.32 | 251.18 | 1 |
| Nasdaq 2R targets | 4187 | 134.11 | -38.94 | 99.38 | -45.69 | -41.95 | 221.75 | 84 |

The hour exclusion displaced 76 closed trades and admitted 34 replacements. Replacements contributed +15.41R of the +29.13R improvement. The rule models rejecting a fill, so a resting order would need separate execution testing. The hour was already under investigation in [#1987](https://github.com/vazxanana/macro-dashboard/pull/1987). No independent holdout claim.

The [DOM gold study](../dom-gold-quality/RESULT.md) inspired the normalized stop threshold. On the fixed ledger, gold's upper band outperformed the rest on average in each period. When rerun at signal time with replacement trades, the total improved but realized drawdown rose. The [M30 engulf limit](../gold-eg-limit-exec/RESULT.md) already underlies G3. Removing its target barely changed the combined result. Transferring [DOM's 2R exit](../dom-exits/RESULT.md) to Nasdaq reduced total net by 73.19R and made the double-cost test negative.

## Cross-desk evidence

In 2026, 422 gold and 238 Nasdaq V2 fills had unique matching original trades under the [matching protocol](ATTRIBUTION.md). At equal modeled costs the paired difference was +1.98R on gold and less than 0.01R on Nasdaq in absolute terms. Matching selected trades cannot estimate the benefit of the selection rule itself.

DOM, Lyriac, MSNR and NQ2 were checked separately. Only 26 gold and two Nasdaq entries had any qualifying same-market record observed before entry in the four-hour window. Reconstructed agreement was negative on gold (108 trades, −3.13R) and Nasdaq (45 trades, −1.96R). The recorded sample is too thin for an agreement filter. Reconstruction includes observations first recorded later and is descriptive only.

No changes to the site, weekday observation controls, live orders or risk settings.
