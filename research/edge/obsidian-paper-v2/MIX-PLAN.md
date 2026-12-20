# Prospective comparison fixed on 20 December 2026

Primary comparison is LNV against the sweep baseline in paper mode. All eight combinations are retrospective diagnostics only. Historical inputs end 18 December 2026. Start with the first eligible signal at or after 21 December 2026 00:00 UTC. No position at inception. Carry the last 20 closed pre-sweep directional outcomes per market. Use newly available completed candles and prior daily observations, with no backfilled decision changes. Score both portfolios independently with one shared slot each. Do not select among the eight using forward data.

- L skips either instrument from 07:30 inclusive to 08:30 exclusive London local time.
- N skips Nasdaq when the last three common daily close intervals support the intended direction in Nasdaq and oppose it in SPX500.
- V skips a signal when the mean 12-bar M5 range exceeds 2.5 times the 96-bar mean.
- Apply after the existing gold stochastic and hour gates, 20-outcome shadow pause and sweep veto. Reprice shadow decisions independently at doubled modeled cost. No parameter tuning during observation.

First review after both controls have at least 100 closed trades at ordinary cost and at least 20 entry differences, counting distinct entry IDs in the symmetric difference. Require higher ordinary and doubled-cost net, no higher ordinary realized drawdown, and complete inputs for consideration. This is a screening milestone only. No broker or production action.