# Cross-market paper check

Run `node scripts/twin-flow-check.mjs` for a one-time local check of Binance USD-M trades and book snapshots. No account or trading credentials. A full minute must be bracketed by continuous aggregate trade IDs. In busy markets the last 1,000 records can be insufficient. A separate book snapshot supplies bid and ask only. It cannot prove replenishment or identify individual orders.

With a folder argument the script reads cached JSON. long-bars.json has xau and xag objects with bars arrays. flow-nas.json contains the NAS100 bars array. Each contract's SYMBOL.json contains rows [UTC open seconds, volume, taker buy volume, close] from the daily 1m futures archives at https://data.binance.vision/data/futures/um/daily/klines/. Use matching completed UTC minutes.

Observed 9–24 December 2026. Split at 21 December 07:30 UTC. For each new Twin 20-minute reclaim, check if the proxy's taker imbalance opposed the reclaim by at least 20% of volume, volume reached 1.5 times its preceding 20-minute median and the venue close did not advance with that pressure. Wait a full minute, enter the following open, exit after five minutes. Non-overlapping holding windows within each market. Output gives observations, positive changes and mean signed chart price change before costs.

| Proxy | Early mean (count) | Later mean (count) |
|---|---:|---:|
| XAUUSDT | −0.20411 (28) | +0.17682 (11) |
| XAGUSDT | −0.02203 (37) | +0.00540 (16) |
| QQQUSDT for NAS100 | −2.09167 (48) | +1.45172 (29) |

Exploratory thresholds on reused data. No transaction costs, spread or slippage in this run. Small samples, differing trading sessions and basis risk. No production signal or public redistribution.
