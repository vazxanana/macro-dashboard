# Obsidian V3 combination replay

Keep the five additional exclusions (mask 59) for forward paper comparison. It beat the 16/70 candidate in each of six historical years by 5.06, 6.61, 7.25, 2.33, 15.53 and 10.11R. These years were searched repeatedly and the shortlist was chosen after seeing them. There is no independent performance estimate.

| 2021 through 18 December 2026 | Closed | Net R | Closed DD R | Double-cost net R | Double-cost DD R | 5 min old inputs R | 10 min old inputs R |
|---|---:|---:|---:|---:|---:|---:|---:|
| Deployed V3 reference | 1871 | 483.17 | 18.25 | 412.17 | 19.21 | unchanged | unchanged |
| 16/70 ABC | 1739 | 534.42 | 14.19 | 466.16 | 15.09 | 496.83 | 494.98 |
| 16/70 plus five | 1628 | 581.31 | 12.23 | 515.94 | 13.38 | 508.52 | 506.82 |
| 16/70 plus six | 1606 | 590.02 | 12.23 | 525.79 | 13.38 | 498.01 | 479.88 |

Lag columns age all signals layered on deployed V3. Original entries and their fill prices remain fixed. This measures stale signal risk, not actual order latency. Double costs rescore identical admissions. Drawdowns omit open position excursions.

## Rules

Retain the 16/70 ABC setup from overall.md. Skip before single-slot allocation if any of these conditions occur. Descriptions use longs. Reverse for shorts. Use the latest complete M5, M15 or H1 candles, including the previous candle for a comparison. VWAP uses the last 48 M5 typical prices weighted by quote volume.

- Bit 1, gold M5. High exceeds the previous 12-bar high, close falls back below it and lies within 0.75 standard deviations of the 20-close mean.
- Bit 2, gold H1. Inside candle including equal boundaries and M5 close more than 1.5 weighted standard deviations above VWAP.
- Bit 8, Nasdaq M15. Close lower than the previous close and within the bottom quarter of its range with RSI(14) below 50. The threshold on the quarter is strict. RSI exactly 50 never triggers.
- Bit 16, gold M5. Same weak candle with the close below VWAP.
- Bit 32, Nasdaq H1. Failed break above the preceding six highs with a bearish stochastic crossover (14,3,3).

The sixth rule, bit 4, skips Nasdaq M15 after a sweep and recovery of the six-bar low with RSI at least 50 for longs or at most 50 for shorts. The five-rule selection removes 138 closed trades and admits 27 replacements versus 16/70. Removing the three largest positive contributions still leaves +32.38R, as an attribution check without reallocating again.

## Reproduction and sensitivity

Use the same private volume inputs as overall.md. Run ledger.mjs with each flag separately.

- --confluence-grid tested 364 market, timeframe and price-action combinations with at least 15 matching opportunities. 38 improved net and avoided deeper drawdown at both costs.
- --stacks tried every nonempty subset of six handpicked rules. With only the extra rules delayed, 13 of 63 improved net without increasing drawdown at both costs for all three timings. Mask 59 had the highest ordinary net of those 13.
- --stack-check also delayed the underlying 16/70 and opening filters and varied the 12-bar lookback to 10/12/14, six to 5/6/7 and VWAP to 40/48/56. All 27 five-rule variants beat the matching 16/70 baseline at every timing. Ordinary net ranged from 558.25 to 582.37R with median 568.73R. The six-rule peak reached 595.25R but zero of 27 beat 16/70 at ten minutes of lag.
- --a77-grid ran 324 Nasdaq additions, 30 directional filters and 180 nearby settings with some repeated configurations. As in slot-study.md, the A77 simulation relies on estimated opens and a frozen independent book. The half-size 08–16 UTC variant with ATR rank at most 30%, 96 bars and no target reached 560.76R, with 19.94R of its 26.34R improvement coming from 2025. No tested setting improved both nets without deeper drawdown across all three open assumptions. The five-rule selection uses no A77 proxy prices.

Freeze the five-rule choice before collecting new paper signals, including their availability times, skipped entries and realized costs. No deployment change.
