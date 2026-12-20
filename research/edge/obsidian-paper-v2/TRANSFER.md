# Transferring desk mechanics into V2

Paper research only. 2021 through 18 December 2026 have been examined. The earlier fixed ledger ATR screen passed on relative mean returns, yet the upper band still lost in 2021–22. Reconstruct the gold and Nasdaq streams with normal V2 filters, first admitting within a market and direction, then enforcing one position across both markets. Match the entire original single-slot baseline and count replacement trades. 

Four individual variations, each compared with unchanged V2. No combinations.

* Gold ATR tests the DOM gold quality high band, stop distance over 0.889 of 14-bar hourly ATR. Use the last completed hour at signal time, including limit placement. Filter before directional and shared admission. The earlier diagnostic used fill time.
* Gold hour tests the #1987 idea of excluding the 06 UTC fill hour before shared admission only. A capacity simulation, no claim of cancelling a resting order.
* Gold time restores the gold-eg-limit-exec G3 limit setup's original eight-candle time exit without a profit target. Keep the protective stop and G1/G2 rules.
* Nasdaq 2R transfers the DOM exit comparison into the Nasdaq rules. Regenerate each rule with a 2R target before applying prior VIX, EMA and L8 filtering. 

No entry from a skipped same-rule trade is regenerated for a portfolio gate. Compare ordinary and doubled costs with identical fills. Require higher net, positive and higher stressed net, no higher realized drawdown and at least half the control trades across every two-year block. Verify each market's candle hashes and baseline. Report annual resets and count closed trades only for returns.
