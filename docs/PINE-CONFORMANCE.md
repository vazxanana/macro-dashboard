# Astraea Pine Conformance Lab

Run `node scripts/pine-conformance.cjs fixture.json` with authorized reference results. Required keys: id, source, bars (OHLC with UTC seconds), baseSec, provenance.origin, reference.plots, reference.trades, reference.realtimeTrace and/or reference.replayAlertEvents. Supply options (including verified pointValue, mintick, pinned librarySources), external comparison candles and tolerance as needed. Reference trades are ordered objects containing explicitly checked fields, such as i, j, entry, exit, qty, fees and pnl. The runner hashes input source and candles, reports per-field differences and elapsed runtime, and exits nonzero for mismatches.

Analytical fixtures test independently derived results; they are not TradingView reference exports. Actual TradingView comparison requires authorized exports with the exact market, feed, time zone, sessions, timeframe, quantity, commission, slippage and fill settings. Never populate expected output from the implementation under test. A passing subset is not full compatibility. Track unsupported features separately from successful results; no percentage until the reference universe and denominator are defined.

The editors run scripts in open mode since 22 Dec 2026 (`docs/notes/charts.md`, "Pine scripts from TradingView run as they are"); that is about running, not about proven parity. Current gaps: complete static typing and scope, tick rollback, order OCA groups and margin, stopless R metrics, lower-timeframe intrabars, exported library types, protected sources, licensed market data and exact reference execution. The immediate release adds nested function-library dependencies, explicit netting, built-ins and independent higher timeframes. Conservative OHLC execution remains distinct from TradingView's fill path.

## Release claims

Report language and execution coverage separately. Keep separate suites for v5/v6 syntax and types, historical and streaming execution, broker orders and metrics, multi-symbol/intrabar data, and library/drawing/alert behavior. Mark each fixture as independently observed, documentation-derived, or unsupported. Different feeds and history windows are not comparable runs. A script that compiles but produces different trades or plots does not pass.

Use reference material you are authorised to use for this project. TradingView's personal-use MCP service is not a backend or data source for AureumDesk. Keep licensed data, private scripts, and private exports out of this public repository. Protected and invite-only scripts without authorised source are outside the import scope.

Trade fixture rows must name at least one supported expected field, and each expected plot must contain a numeric value or explicit null for every input candle. Empty, malformed, or misspelled output assertions fail before execution.

## Three external inputs, three different claims

| Source | Use | Do not infer |
| --- | --- | --- |
| [PineTS](https://github.com/LuxAlgo/PineTS), experiment pinned to 0.13.1 | Compare Pine syntax, plots and historical fills on identical synthetic bars. Two minimal fixtures passed individually (15-minute timeframe guard and confirmed 1-hour request), but their combination failed in the PineTS probe. Preserve that as a disagreement, not a local acceptance requirement. | That PineTS is TradingView or that a third-party runtime should replace the local engine. |
| [DegenView's independent Rust Pine engine](https://github.com/degenview/degenview/tree/31d800eaeead588f9c042bb39ece5162d12a00ff/crates/pine) | Use the headless crate for a second offline comparison. Its documented session, broker and rollback boundaries are useful for designing streaming fixtures. The pinned Rust engine was reviewed, not run in this pass. | That its output establishes parity. [DegenView documents](https://docs.degenview.app/pine/language) that Bar Magnifier and `calc_on_order_fills` are ignored, so exclude it from assertions for those modes. |
| [Community Pine v6 manual snapshot](https://github.com/codenamedevan/pinescriptv6/blob/main/Pine%20Script%20language%20reference%20manual) | Index of built-ins and overloads to investigate. Confirm behavior against [TradingView's current reference](https://www.tradingview.com/pine-script-reference/v6/), then write original fixtures. | That the July 2025 snapshot is current or that reference text is a runtime result. |

For a local comparison export set `provenance.kind` to `independent-engine`, `engine` to `pinets` or `degenview`, and `version` to the exact release or full commit. Keep candles, warm-up, session, sizing and broker settings identical. The report hashes the settings and external candle inputs as well as the script and chart candles. A pass records only agreement for the asserted outputs. Use a separate fixture for a real TradingView export.

Next: compare position quantities and partial exits on fixed OHLC; then compare confirmed higher-timeframe alignment and intrabar fills separately. For streaming, track committed snapshots and intrabar-persistent state, including orders, collections and realtime alerts, with an explicit tick sequence. Unsupported or incomparable cases stay unverified. Keep these engines outside the production dependency tree; review their licenses before any integration.

## Deterministic indicator update replay

The engine has an opt-in research/test mode, `MS_SCRIPT.run("pine", source, bars, {baseSec, realtimeTicks})`. Pass ordered historical candles followed by the last chart candle. Supply 1–512 explicit snapshots of that last candle as `{open, high, low, close, volume?, confirmed}`. Use `realtimeBars: [updatesForBar1, updatesForBar2, …]` instead (not both) for a suffix of up to 128 consecutive chart bars and 512 total snapshots. Each update group must match its chart candle's final OHLC and volume. A confirmation may appear only at the end of a group and is required before a later bar begins. The optional `realtimeTrace` reports numeric plot values per update; the final plot sample may still be provisional if no closing update was supplied. No feed, order, or alert delivery is performed. Standard closed-bar runs omit this option.

Scalar indicator fixtures exercise the historical/realtime boundary, `barstate` flags, rolling calculations, and rollback of ordinary values while `varip` persists. Expectations follow TradingView's [execution model](https://www.tradingview.com/pine-script-docs/language/execution-model/) and [bar-state documentation](https://www.tradingview.com/pine-script-docs/concepts/bar-states/); they are not TradingView exports. This mode is deterministic batch replay, not an always-on live connection, and is not connected to the chart UI. Scalar arrays, maps, and matrices with ordinary persistence also roll back: aliases retain identity, and each modified collection is snapshotted once per tentative update. Map rollback also restores key order. Later bars see only the closed state. Strategies, external data, library dependencies, alert conditions configured by the user, varip collections, drawings, and user-defined objects are explicitly outside this replay mode. Historical strategy fill-based recalculation does not yet support collection rollback.

Conformance fixtures can assert `reference.realtimeTrace` alongside candle plots. Use ordered rows `{bar, time, confirmed, values}`, with zero-based chart index and candle-opening UTC seconds. Include every observed update and its explicit numeric or null plot values. The runner compares update order, index, candle time and confirmation exactly, and reports the first divergent update/plot even if final candles agree. Reference assertions have their own SHA-256 digest so they cannot silently change without changing the report fingerprint. Use independently determined expected values, never the runtime output under test.


Offline indicator replay can also inspect `alert()` as a separate `replayAlertEvents` stream. Each event includes `{bar, time, update, confirmed, line, message, frequency}`: a zero-based bar and update index, candle opening UTC seconds, and a one-based Pine source line. The first call at each execution site is recorded for once-per-bar, a close-only site records only on the confirmed update, and all-calls sites record every execution. Provisional records are kept when later prices change. These are documentation-derived simulated events, not verified TradingView alert history. No webhooks or alerts are delivered and no source leaves the runner. `alertcondition()` subscriptions and strategy fill alerts remain unsupported in this mode. For conformance, list all expected event fields in order or supply an empty array to assert that no events occur.

## Compare a TradingView chart and historical trade fills offline

1. Set a standard time-based candle chart to the exact symbol/feed, session, time zone and interval; use UTC for timezone-free CSV timestamps. Match Pine source, inputs, available history and strategy properties (quantity, pyramiding, commission, slippage and fill recalculation). Keep Bar Magnifier and Deep Backtesting off for a basic historical OHLC comparison. Keep the last bar closed and use a window with no open trade.
2. Follow TradingView's instructions to [export the chart and its plots](https://www.tradingview.com/support/solutions/43000537255-how-to-export-chart-data/) and [export the Strategy Report's trade list](https://www.tradingview.com/support/solutions/43000613680-how-to-export-strategy-data/) from the **same run**. Use explicit Pine plot titles (e.g. moving average, position size, cumulative closed trades); name them in source order in the chart config.
3. Normalize the trade CSV locally before running the existing chart comparison, using files outside the public repository:

   ```sh
   # Run these from the root of the AureumDesk checkout. Do not commit the exports.
   node scripts/pine-trade-export.cjs /private/trades.csv /private/trade-config.json > /private/fills.json &&
   node scripts/pine-chart-export.cjs /private/chart.csv /private/strategy.pine /private/chart-config.json /private/fills.json
   ```

The trade config can be omitted for explicitly zoned timestamps and default column names. Example for an export captured in UTC with a different price header: `{"zone":"UTC","columns":{"price":"Price USD"}}`. The available column overrides are `id`, `type`, `time`, `price`, and `qty`; map headers as exported, rather than editing trade values. The supported row types are English entry/exit long/short. The normalizer rejects unmatched entries/exits, ambiguous columns, non-UTC timezone-free values, and inconsistent quantities or directions. Open-position rows, localized number formats, aggregate metrics, fees, and realized P/L are not asserted by this normalizer. It prints a digest of the original trade CSV to stderr. Keep that privately with the chart comparison report to track the exact inputs.

Example chart config: `{"id":"historical-same-feed","origin":"TradingView Supercharts and same-run Strategy Report; [record exact feed/session/settings privately]","baseSec":900,"plots":["Moving average","Position size"],"options":{"pointValue":1,"mintick":0.01}}`. Replace example values with the instrument's verified settings. Chart/fill timestamps must designate the same candle openings, and the known trade-list window must agree with the chart history; the tool never silently rounds or drops observations. A zero-difference result is agreement only on the supplied candles, plots, and closed fills. It is not complete TradingView parity. The automated test file uses hand-calculated synthetic observations, not a native TradingView export.

## Reproduce the broker and intrabar checks

From the repository root, run the two public, hand-calculated fixtures together:

```sh
node scripts/pine-conformance.cjs tests/fixtures/pine/broker-timing-costs.json tests/fixtures/pine/magnifier-short-limit.json
```

The timing/cost fixture covers next-open and immediate market exits, adverse slippage and cash-per-order commissions. The intrabar fixture keeps the same 3-minute chart candles but varies the sequence of the underlying 1-minute candles. In the expected path, a short limit entry and its target fill inside one chart candle; disabling Bar Magnifier or putting the low before the entry shifts the exit one chart candle later.

For a native intrabar comparison, record the exact underlying intervals, coverage window, feed, time zone and sessions. [TradingView's Bar Magnifier interval table](https://www.tradingview.com/support/solutions/43000669285-what-is-bar-magnifier-backtesting-mode/) is not the same as a manual selection of an available lower interval. A comparison using different lower intervals or partial coverage is not like-for-like. These two fixtures do not use TradingView's runtime or market data.

In Charts Pro, open Strategy Tester, select **My strategy** and a saved Pine strategy, then choose a **Bar Magnifier lower timeframe**. The default **Off (chart candles)** does not fetch lower data. Available lower intervals depend on the selected feed and must divide the chart interval evenly. The result names the interval used. An explicit magnified test stops on incompatible or incomplete lower candles instead of returning ordinary chart-candle fills under a magnified label.

### Bar Magnifier interval verification boundary

TradingView [maps each chart interval to a particular lower interval](https://www.tradingview.com/support/solutions/43000669285-what-is-bar-magnifier-backtesting-mode/). The 5-minute/30-second and 30-minute/5-minute pairs match hand-calculated broker expectations in the offline harness with supplied synthetic candles. This does not establish that the AureumDesk chart feed offers the interval or that native executions match. The synthetic 3-minute/1-minute sequencing fixture does not test TradingView's interval selection.

The documented 15-minute/2-minute mapping is **not supported** by the current exact-divisor candle validation in AureumDesk. Do not compare it against either 15-minute/1-minute or 15-minute/3-minute data and report parity. A 2-minute candle can span the 15-minute boundary on an aligned session (e.g. 10:14 to 10:16). Before accepting this pair, obtain authorized same-run evidence of how TradingView assigns that boundary and resolves fills there. Do not silently duplicate a crossing candle or reconstruct its two sides from OHLC extrema. Also keep automatic interval selection and behavior outside available lower history separate from the verified synthetic cases.

### Preflight the loaded chart window

Record the first and last **candle-opening** timestamps and total candle count from the reference run, including warm-up. Put those independently recorded values in the chart config, for example `"chartWindow":{"firstTime":1700006400,"lastTime":1700010000,"rows":61}`. If an export clips the chart or omits candles, the CLI reports the first field that differs and exits with status 2 before running Pine. The JSON flag `chartWindowMatched` is true only when the configured bounds and count match; absent bounds produce false. This checks coverage metadata, not feed identity, strategy properties, or actual TradingView execution. Different candle sets may still share bounds and count, so retain the report's candle and settings digests for comparison.

### Diagnose candle differences before comparing trade fills

Run `node scripts/pine-feed-check.cjs reference-chart.csv candidate-chart.csv` with authorized exports from the same symbol, interval, session and chart type. The CSVs need `time,open,high,low,close` columns and may include `volume`. Timestamps must be candle opens in whole Unix seconds, milliseconds, or ISO with an explicit zone. Use the same time range including warm-up. Exit 0 means the supplied timestamps and OHLC agree exactly; any volume present on both sides is also compared. Inspect `volumeFullyCompared` before drawing conclusions about volume. Exit 1 prints the first missing, extra or different candle and its UTC timestamp, including the recorded sides and fields that differ. Exit 2 means invalid input. The utility does not resample, assume a time zone, or round prices. Check the first mismatching candle and provider/session settings before attributing downstream plot and trade differences to Pine. Matching supplied candles alone cannot establish platform parity.

### Compare a Charts Pro run before comparing results

After a successful Charts Pro Strategy Tester run, **Download run receipt (JSON)** saves a local record of the chart interval, first and last candle opens in UTC, candle counts, optional Bar Magnifier interval, tester settings and rated/held-out summaries. The receipt deliberately omits strategy source, names, account identifiers, individual trades and raw candles. Script declarations are not exported with tester settings.

Where Web Crypto is available, the candle fingerprints are SHA-256 over an ordered JSON array of `[time,open,high,low,close,volume]` rows; time is in Unix seconds and non-finite volume is encoded as null. Chart and Bar Magnifier data are fingerprinted separately. Identical receipts are not proof that TradingView uses the same feed, fill model or strategy settings. For a candle-by-candle check, pass two actual candle exports to `scripts/pine-feed-check.cjs`. ChronosTrade's **Export replayed candles (CSV)** limits its export to completed chart candles through the current replay position.

The [Strategy Tester acceptance register](STRATEGY-TESTER-ACCEPTANCE.md) maps the roadmap’s tests and documents the local same-feed gate.

## Calculated lower-timeframe arrays

[TradingView's lower-timeframe example](https://www.tradingview.com/pine-script-docs/concepts/other-timeframes-and-data/#requestsecurity_lower_tf)
evaluates `ta.change(close)` in the requested candle context, not after
downsampling onto the chart. The adapter adds that form and supported tuples
of raw fields, change, EMA, SMA, RSI and ATR. Empty supplied lower data yields
empty arrays, while a missing feed still fails. Short feeds use the existing
indicator warm-up without adding candles. Values come only from observed,
closed lower candles inside each chart window; a strategy signal does not fill
before the next chart open by default.

The focused fixture checks that documented behavior without copying scripts.
The author's [Awesome Pine Script index](https://github.com/pAulseperformance/awesome-pinescript)
points to both language sources and independent runtimes. PineTS 0.14.0
matched 84 points across seven series for the checked raw data, time, change
and SMA cases on complete and sparse feeds. EMA seeds differ across the
engines and are not asserted as matching; neither this check nor DegenView
establishes native TradingView agreement. Arbitrary nested or dynamic request
expressions, live intrabars, and native broker equivalence remain outside
this fixture.

## Pine v6 `once`

The [TradingView conditional-structures guide](https://www.tradingview.com/pine-script-docs/language/conditional-structures/#once-structure)
specifies that a `once` block fires when its optional Boolean condition first
holds, then disables itself after that execution commits at bar close.
Astraea uses the existing rollback-aware call-site state for this flag.
Fixtures cover independent blocks, function call sites, a historical strategy
entry, and successive indicator updates where the condition is briefly true
but false at close. These are documentation-derived checks, not TradingView
exports. Realtime strategy and drawing limitations above are unchanged.

## Fixed chart timeframe metadata

TradingView documents [chart timeframe flags and multipliers](https://www.tradingview.com/pine-script-docs/concepts/chart-information/#chart-timeframe)
and [valid timeframe strings](https://www.tradingview.com/pine-script-docs/concepts/timeframes/#timeframe-string-specifications).
Astraea's fixed-duration chart metadata follows its interval menu: 86,400
seconds is daily and 604,800 is weekly. Pine v5 displays `D`/`W` for one
unit; Pine v6 displays `1D`/`1W`. `timeframe.in_seconds()` accepts the
current chart or a valid fixed second, minute, day, or week interval string
and rejects tick and calendar-month inputs rather than guessing seconds.
No tick or monthly chart/data aggregation changes are included.
