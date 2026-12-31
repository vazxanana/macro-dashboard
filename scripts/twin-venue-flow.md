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

## Extended cross-market study, August through November 2026

Run `python scripts/twin-flow-history.py INPUT OUTPUT` with pandas and numpy. INPUT contains gzip files prefixed XAUUSDT, XAGUSDT or QQQUSDT then a hyphen and one of these suffixes.

* bars-YYYY-MM-DD.gz contains the OANDA UTC 1m JSON array for the corresponding chart, in three-day batches.
* flow-YYYY-MM-01.gz contains the Binance USD-M monthly 1m kline CSV.
* depth-YYYY-MM-DD.gz contains daily Binance USD-M bookDepth CSV. Use weekdays only. October 8 is missing for all three venues.

Use the first completed bar back inside the preceding 20-minute extremes after piercing just one side. Require consecutive prices and positive activity. Allow one full minute before entry at the next open. Exit at a fixed 5, 15, 30 or 60 minute close without crossing gaps or months. Keep a nonoverlapping price-only schedule within each market and horizon, then filter that schedule. Rows across horizons and correlated markets are not independent.

Assume round-trip friction of 3 basis points for XAU/USD, 7 for XAG/USD and 2.4 for NAS100, following prior local research. Double each for stress. These assumptions are not observed bid/ask histories. No stops or targets in this study, so do not substitute its averages for a user's trade plan.

Signed pressure uses taker buys less sells relative to total volume, oriented to reclaim direction. Test aligned pressure, five-minute cumulative delta share, divergence from venue price, high opposing pressure without progress, fading opposing volume, a pressure reversal after opposing activity, depth imbalance, visible refill and withdrawal. Depth uses the last available ±0.2% observations from the second half of each minute, with three consecutive readings required. This follows aggregate depth around a moving price. It cannot identify a resting order, a trapped trader or an iceberg.

For each market and horizon, compare nine single filters and 36 pairs using both AND and OR. Rank on August–September only by average after costs minus 1.96 daily clustered standard errors. Require 60 trades, 15 days and improvement over the eligible price-only baseline. Take one top candidate per market and horizon. Check October and test November separately. Require at least 30 observations across 10 days per period, positive lift, positive doubled-cost and trimmed results and positive lower score in each period. Scores are exploratory, not multiple-testing-adjusted confidence bounds. Preliminary data checks included partial results. November was withheld from ranking but is not a pristine prospective test.

The UI uses the resulting historical review for matching weekday reclaims only after the study period. Negative evidence is a caution. No probability adjustment or automatic entry. No live venue feed or trade execution is required.

The optional download command is `python scripts/twin-flow-download.py INPUT flow bars depth` with requests. The reference run used 123 chart batches, 12 monthly flow files and 255 daily depth files. See the archive [data definitions](https://github.com/binance/binance-public-data).

The final run compared 972 market, horizon and filter configurations. None of the 11 shortlisted choices passed. NAS100 at 60 minutes had no training pick and 5-minute gold had only 11 November observations for its pick. November visible refill counts were zero or one per market at the five-minute horizon. No positive or negative inference about individual iceberg orders follows from these counts. Twin flags an unconfirmed reclaim only when the selected filter lost in October and November and the November price-only baseline also lost. This warning is a heuristic. Its effect on the full Twin strategy has not been measured.
