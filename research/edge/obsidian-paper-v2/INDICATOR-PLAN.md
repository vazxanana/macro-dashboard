# Indicator diagnostic protocol, frozen 19 December 2026

Use the existing gold 2R and four-rule mixed-target Nasdaq research books, frozen candle hashes, same costs and intervals as the six-year replays. No live order path. Compare each filter alone and one fixed combination. At the desk's recorded signal close, before the fill, use only completed M5 candles. For resting limit orders never use bars formed after placement. Apply the filter to the desk's candidate stream before recomputing same-side occupancy. Rejected orders cannot unlock additional, unrecorded same-rule signals.

- EMA trend: long if EMA20 > EMA50, short if reversed. Seed from first warm-up close.
- VWAP trend: long above, short below UTC-day cumulative HLC3 weighted by OANDA quote counts. This is a proxy for exchange VWAP.
- Stochastic: 14-bar raw K, smoothed over three, D over three smoothed K values. Long K > D, short K < D.
- VIX: previous published trading day's close below 20 versus at least 20 as separate tests. Use only dates strictly before the UTC signal date and no older than five calendar days. Leave signals unfiltered during missing data, disclose coverage and do not shortlist a VIX variant with incomplete coverage.
- STDV: z = (latest close − 20-close mean) / population standard deviation of those closes. Test (i) avoid an extended chase, signed z < 2, (ii) pullback, signed z <= −1, (iii) breakout, signed z >= 2. Sign is +1 for buys and −1 for sells. Flat windows are undefined.
- Combination: EMA and VWAP agree with the order and signed z < 2.

Missing indicators pass through as the control, with affected candidate counts reported. Report net R, double costs, closed drawdown and omission of the largest two wins. Only shortlist for replication if every era (2021–22, 2023–24, 2025–26) improves total net and double-cost net over control, stays positive after double costs, does not increase drawdown, retains at least a quarter of closed trades and has complete indicator coverage. All years previously studied. No automated promotion.
