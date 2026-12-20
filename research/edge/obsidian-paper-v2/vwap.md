# VWAP on Obsidian paper entries

Keep the live rules unchanged. The strongest full-history result was a gold-only filter identified after reviewing the comparison. It improved the 456.51R candidate by 14.94R but its paired quarterly bootstrap range for the difference includes zero (−8.89R to +38.07R). It removed 78 closed trades and allowed 21 replacements. Net changed by −4.92, +9.03, +1.57, +0.50, +3.23 and +5.52R from 2021 through 18 December 2026. Recent closed drawdown rose from 14.15R to 14.61R even though full-period drawdown fell.

Use the most recent 48 completed M5 bars. Compute the typical price (high + low + close)/3 weighted by OANDA tick volume, with the population standard deviation using the same weights. For a long, skip if the preceding close was at or above its upper two-deviation band and the latest close is below its own upper band. Mirror this for shorts at the lower band. The test uses the most recent completed candle at slot allocation. If the preceding five-minute candle is unavailable, leave the baseline decision alone. OANDA tick volume is a quote activity proxy. These data provide no exchange volume.

## Historical comparison

Both early screens picked the 48-bar rule on both markets. Neither improved later net. The gold-only result was selected retrospectively and is a paper research lead.

| Portfolio | Trades | Net R | Closed DD R | Double-cost net R | Double-cost DD R | 2025–26 net R |
|---|---:|---:|---:|---:|---:|---:|
| V3 | 2175 | 405.52 | 21.50 | 319.10 | 25.80 | 244.21 |
| V3 plus both-market VWAP | 2100 | 418.45 | 22.12 | 333.84 | 24.33 | 243.87 |
| EMA and Nasdaq 65/35 candidate | 2084 | 456.51 | 20.84 | 373.78 | 22.53 | 280.85 |
| Candidate plus both-market VWAP | 2010 | 464.31 | 19.49 | 383.52 | 20.68 | 276.95 |
| Candidate plus gold-only VWAP | 2027 | 471.45 | 19.49 | 389.69 | 20.68 | 289.61 |

## Reproduction

Use the same 14 period files and six Nasdaq signals as the oscillator replay. Use expanded ema-gold.json and ema-nasdaq.json from workflow run 50641308081 or regenerate with ema-input.mjs at fbf248a. Run node research/edge/obsidian-paper-v2/ledger.mjs --vwap. Baseline assertions and the 14 input hashes guard against drift. Run node --test on the sibling vwap.test.mjs. There were 494,307 gold and 491,921 Nasdaq bars including 2020 warm-up, all with positive volume. 15 gold and one Nasdaq candidate lacked the current 48-bar reading.

Each baseline has 273 comparisons across three market scopes, 13 rules, rolling 12/48/96 bars and daily resets at midnight UTC, London 08:00, New York 09:30 or New York 17:00 local time. Session windows need six bars. Ranking requires at least 80% of control count, improvement in three or more years, higher net and no greater closed drawdown under normal and double costs over 2021–24. Rank qualifying variants by double-cost net. Both screens qualified 13 variants. Later years have been used in prior development. Unadjusted bootstrap intervals are descriptive. The final 15 runs check sensitivity including a repeat of the selected gold setting.

## Gold-only sensitivity

The equal-weight control replaces positive volume with one in both mean and deviation. All figures below are portfolio R.

| M5 bars | Band | Net | Closed DD | Equal-weight net | Later net |
|---:|---:|---:|---:|---:|---:|
| 36 | 1.75 | 449.42 | 20.00 | 437.10 | 272.90 |
| 36 | 2 | 458.88 | 18.47 | 441.78 | 285.77 |
| 36 | 2.25 | 445.49 | 19.82 | 423.81 | 274.49 |
| 42 | 1.75 | 442.15 | 19.49 | 427.23 | 273.30 |
| 42 | 2 | 456.10 | 18.98 | 428.03 | 277.38 |
| 42 | 2.25 | 448.76 | 19.82 | 433.51 | 280.22 |
| 48 | 1.75 | 432.38 | 21.45 | 424.21 | 270.76 |
| 48 | 2 | 471.45 | 19.49 | 458.34 | 289.61 |
| 48 | 2.25 | 453.99 | 18.98 | 445.12 | 283.67 |
| 54 | 1.75 | 436.46 | 19.36 | 423.67 | 272.51 |
| 54 | 2 | 465.79 | 19.49 | 451.75 | 283.57 |
| 54 | 2.25 | 446.03 | 19.57 | 445.59 | 281.94 |
| 60 | 1.75 | 440.15 | 21.92 | 407.38 | 283.26 |
| 60 | 2 | 468.06 | 19.49 | 459.59 | 286.98 |
| 60 | 2.25 | 455.11 | 19.28 | 456.62 | 277.21 |
