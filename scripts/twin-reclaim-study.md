# Twin paper study — 20-minute rejection

Run `node scripts/twin-reclaim-study.mjs history.json [costs.json]`. Use ascending one-minute bars with a UTC time in seconds, OHLC and positive volume. Output lists state, observations, positive outcomes and average signed price change after any supplied flat cost.

A candle moves beyond one side of the prior 20-minute range and closes inside. The following close must clear that candle's opposite extreme for follow-through. A newer rejection takes precedence. Discard two-sided probes and missing minutes. Compare probe activity with the preceding 20-minute median. High starts at 1.5×, low ends at 0.7×. These exploratory thresholds are uncalibrated.

Use the following open and fifth close, with no overlapping holding periods per market across all classifications. The original history contained 16,008 bars per instrument from 9–24 December 2026 UTC. The final 30% began 21 December at 07:30 UTC. Gold had 60 positive outcomes in 123 follow-through observations, averaging −0.02829 USD. Silver had 61 in 115, averaging −0.00217 USD. No spread, commission, or slippage included. Short, reused history, no independent validation. Do not adjust forecast probabilities.

## Evidence limits

[OANDA candle volume](https://developer.oanda.com/rest-live-v20/instrument-df/) measures price updates. Absorption involves aggressive executions meeting resting liquidity with little price progress. Exhaustion involves a decline in aggressive participation. Neither follows from candle direction. Check executed side, volume at price and the response on a retest before studying either pattern.

[CME order records](https://www.cmegroup.com/articles/faqs/market-by-order-mbo.html) can preserve a native iceberg's order ID when displayed size refreshes. Synthetic replenishment may receive new IDs. [Zotikov and Antonov](https://arxiv.org/abs/1909.09495) describe separate detection approaches. Any futures evidence would need venue, contract, timestamps and a basis check before comparison with spot prices.
