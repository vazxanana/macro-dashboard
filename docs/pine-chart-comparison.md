# Compare a Pine script with a TradingView chart export

Use a chart CSV containing OHLC and numeric plots from the same script. Keep the CSV, the source and account data local. The comparison runs in Node without sending requests.

1. Match the symbol, exchange, session, interval, script inputs and strategy settings. Use standard candles, a complete warm-up period and closed bars. The simulator starts at the first exported candle.
2. Include numeric plots with distinct titles in the exact source used on both sides. For a strategy, useful observables include the following.

```pine
plot(strategy.position_size, "Position")
plot(strategy.closedtrades, "Trade count")
plot(strategy.position_avg_price, "Average entry")
```

3. In TradingView, export chart data with the time, open, high, low, close and plot columns. Use Unix seconds, milliseconds or ISO timestamps with a zone. Preserve empty cells for missing values. Use decimal points. For volume studies include the volume column.
4. Save the exact Pine script and a JSON configuration. List every numeric plot column in the order the script produces it. Set baseSec to the actual interval. This example assumes five-minute candles.

```json
{
  "id": "strategy-check",
  "origin": "Private five-minute chart export",
  "baseSec": 300,
  "plots": ["Position", "Trade count", "Average entry"],
  "options": {"executionModel": "tradingview-ohlc", "scriptFirst": true}
}
```

5. Run the comparison from the repository root.

```sh
node scripts/pine-chart-export.cjs chart.csv original.pine config.json
```

The report includes the first differing bar and Unix time, up to 100 differences, hashes of the CSV, bars and script, and the total checks. Exit codes are 0 for matching observations, 1 for differences and 2 for invalid inputs or execution errors. A match covers only the supplied observations. Avoid interpreting it as proof of parity across scripts.

Set verified mintick, pointValue, quantityStep and timezone in options when required. For actual fill records use the separate JSON fixture runner in scripts/pine-conformance.cjs. Chart plots can miss multiple fills within one bar. A missing CSV row cannot be distinguished from an ordinary session gap. Calendar session boundaries, realtime rollback and recalculation on fills need separate checks.

## Historical path assumptions

The optional historical path model processes the open first and then moves towards the closer extreme, the other extreme and the close. It uses low first for an exact tie. For Bar Magnifier it uses this rule inside each supplied lower candle. Orders sharing a price have deterministic local ordering. This is an estimate of the price path and cannot reconstruct exchange ticks.

References include the [TradingView strategy documentation](https://www.tradingview.com/pine-script-docs/concepts/strategies/), [Pine v6 migration guide](https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-6/) and [chart export guide](https://www.tradingview.com/support/solutions/43000537255-how-to-export-chart-data/).
