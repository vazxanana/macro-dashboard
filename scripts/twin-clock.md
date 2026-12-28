# Twin order-flow screen, 2026

This is a retrospective paper study of XAU/USD, XAG/USD and NAS100 chart prices. Taker volume comes from separate XAUUSDT, XAGUSDT and QQQUSDT perpetuals. No hidden order or individual market participant is identified. Results are signed price changes per paper trade in basis points, with no leverage or compounding. One basis point equals 0.01% of price.

## How the screen works

Each candidate has one fixed weekday UTC decision time. See the 121 completed minutes ending at the clock boundary. Compare chart price momentum or reversal over 5, 15, 30 or 60 minutes with 14 pressure, surge, divergence or exhaustion filters. Evaluate 72 quarter-hour times from 00:15 to 18:00, four holding periods and six exit settings. 122,974 market settings had at least 40 training fills with no missing active fills in training. These tests are heavily correlated.

The paper entry is one minute after the decision, at the next open. A delayed check waits one additional minute. Stops use multiples of the average high-low range over 30 completed minutes. Stop first for a bar touching both levels, gap through the stop at the worse open. Time exits at the final close. Base round-trip costs are assumed at 3 bps for gold, 7 for silver and 2.4 for Nasdaq. They are not measured bid-ask histories. The comparison uses the same time, side rule, holding period and exit policy without the flow filter. Missing fill counts are tracked. No simultaneous portfolio return is implied.

## Selection and limitations

The first period begins January 2 for gold, January 7 for silver and April 6 for Nasdaq due to data availability. It ends August 31. The second is September–October, the third November through December 24. In each period separately require positive mean net price change after deleting the three highest net returns, positive average with doubled costs, positive average with delayed entry, better average than the price-only comparison, no missing triggered outcomes, and at least 15 trades after the training sample. These are separate checks. Doubling costs AND dropping three winners together was not required and failed in five of the nine selected market-period combinations.

Six settings passed, two per market. Pick the largest minimum trimmed mean across periods for each market. All dates, including the final period, influenced selection. There is no independent holdout or multiple-testing-adjusted evidence here. Apparent profits may be chance. No live positions, orders or adjustment of forecast probabilities. A chart signal can be missed if the owner is away, the feed is late, a risk check pauses the outlook, or the venue cannot be reached.

## Selected paper windows

* 01:15 UTC silver. Fade the prior hour's chart move when taker pressure follows that move and total volume is over 1.25 times the prior hour's volume. Stop and target each four mean ranges away, maximum 30 minutes.
* 05:15 UTC gold. Follow the 15-minute chart move when taker pressure agrees and volume is over 1.25 times the preceding 15 minutes. Time exit at 120 minutes with no protective stop in the simulation.
* 17:15 UTC Nasdaq. Follow the 15-minute chart move when aligned net taker volume is at least 8% of total volume. Stop and target each twelve mean ranges away, maximum 180 minutes.

The preview reports the paper direction inside the existing judgment. It labels the study horizon separately and compares directions only for matching horizons. The rule is evaluated in the first minute after the boundary using the owner's existing live chart. It does not change the trade plan.

## Files and reproduction

overview.csv summarizes per-trade averages. review.csv splits the selected settings by period. replay.csv flags each of the nine removed trades per market. summary.csv includes all six passing settings. The market CSV archives contain all eligible settings with results. The original market feeds and account data are excluded.

Use Python with NumPy, pandas and Numba. Use the gzip cache schema in twin-venue-flow.md for 2026 through December 24. Include available monthly flow files through November, daily files for December 1–24 and OANDA chart batches without duplicated candle timestamps. Run the following in the repository checkout with Node installed.

    python scripts/twin-flow-clock.py CACHE OUTPUT
    python scripts/twin-clock-inputs.py CACHE OUTPUT
    node scripts/twin-clock-replay.mjs OUTPUT

The replay uses the actual preview detector and checks the counts, fills, trimmed averages, doubled costs after trimming and delayed outcomes against the screen. The gold and silver datasets use the earlier-history additions. The QQQ feed was unavailable for January–March.
