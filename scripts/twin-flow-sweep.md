# Nasdaq pressure research, 2026 preview

A screen of 27,586 settings across XAU/USD, XAG/USD and NAS100 used May–August for discovery, September for checking, October–November for comparison, December 1–8 separately and previously examined December 9–24 separately. These are settings, not independent strategies. Minute prices are OANDA chart prices and volume comes from Binance USD-M proxy markets. The QQQ perpetual is not the Nasdaq futures order book. Absorption means an estimate based on stalled price despite opposing aggressive volume. No hidden orders are identified.

Four 60-minute configurations had a positive average after costs across all five slices. Two had identical gold trades. The exit sweep reused the same data for the three distinct patterns and the union and intersection of the two Nasdaq patterns. Of 1,020 settings, 117 had positive means in each slice. None also passed doubled costs, delayed entry and removing the three largest trades in each of the first three periods. Results are subject to extensive selection bias. No claim of forward profitability or probability calibration.

## Combined Nasdaq paper observation

Use completed minutes ending on five-minute boundaries on weekdays before 20:00 UTC. Require 61 contiguous minutes, with positive proxy volume. Over the latest 30 minutes, the signed taker volume share must reach 18% magnitude and volume must reach 1.5 times the preceding 30-minute median per minute. In that direction, chart price moves more than 0.6 times the mean minute range times the square root of 30. During the last minute the opposite taker imbalance must reach 18% on at least 1.25 times median volume. QQQ must hold or move in the original direction, with the chart retreating less than 0.15 average ranges. Repeated detections have a one-hour cooldown during a continuous Twin session.

Allow one full minute before simulated entry, hold for up to 60 minutes. Test a stop 12 times the prior 30-minute mean range, a 3R target and a stop at entry from the next bar after 1.5R. Stop first on ambiguous bars. Round trips cost 2.4 basis points for Nasdaq, 3 for gold and 7 for silver, doubled for stress. These are assumptions, not historical executions. Fixed exits and the modeled trade plan are separate. The chart note never modifies a user's levels, risk, probability or orders. Only the owner preview with a connected live Nasdaq chart and a 60-minute outlook can request the current check. No proxy data is persisted by the endpoint.

The April comparison is a backward robustness check. No QQQ feed was available January–March. Gold failed its January–April check. The comparison without flow uses chart momentum, the same stop and exit policy, and its own nonoverlapping schedule. Different timing and exposure prevent interpreting the difference as a causal effect.

## Reproduction

Use the gzip files described in twin-venue-flow.md. Add monthly May–July klines for each proxy and earlier January–April XAU and available QQQ klines. Use daily klines for December 1–24 in the same schema. Supply chart bars across those periods. Do not mix monthly and daily archives covering the same dates. With pandas, NumPy and Numba installed, run the following with the scripts together.

    python twin-flow-sweep.py CACHE OUTPUT
    python twin-flow-exits.py CACHE OUTPUT
    python twin-flow-exits.py CACHE OUTPUT/earlier --earlier
    python twin-flow-verify.py CACHE OUTPUT

CSV averages are basis points per completed paper trade. 100 basis points equal 1%. Trades files for the initial screen show fixed exits. Use exit-study.csv for stops, targets and breakeven. Control files are chart-only runs. The verification step generates local inputs for matching historical detections. Raw market records are excluded from the report.
