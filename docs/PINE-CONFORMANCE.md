# Astraea Pine Conformance Lab

Run `node scripts/pine-conformance.cjs fixture.json` with authorized reference results. Required keys: id, source, bars (OHLC with UTC seconds), baseSec, provenance.origin, reference.plots and/or reference.trades. Supply options (including verified pointValue, mintick, pinned librarySources), external comparison candles and tolerance as needed. Reference trades are ordered objects containing explicitly checked fields, such as i, j, entry, exit, qty, fees and pnl. The runner hashes input source and candles, reports per-field differences and elapsed runtime, and exits nonzero for mismatches.

Analytical fixtures test independently derived results; they are not TradingView reference exports. Actual TradingView comparison requires authorized exports with the exact market, feed, time zone, sessions, timeframe, quantity, commission, slippage and fill settings. Never populate expected output from the implementation under test. A passing subset is not full compatibility. Track unsupported features separately from successful results; no percentage until the reference universe and denominator are defined.

Current gaps: complete static typing and scope, tick rollback, order OCA groups and margin, stopless R metrics, lower-timeframe intrabars, exported library types, protected sources, licensed market data and exact reference execution. The immediate release adds nested function-library dependencies, explicit netting, built-ins and independent higher timeframes. Conservative OHLC execution remains distinct from TradingView's fill path.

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

The engine has an opt-in research/test mode, `MS_SCRIPT.run("pine", source, bars, {baseSec, realtimeTicks})`. Pass ordered historical candles followed by the last chart candle. Supply 1–512 explicit snapshots of that last candle as `{open, high, low, close, volume?, confirmed}`. Only the final snapshot may be confirmed; its OHLC and volume must match the last chart candle. The optional `realtimeTrace` reports numeric plot values per update; the final plot sample may still be provisional if no closing update was supplied. No feed, order, or alert delivery is performed. Standard closed-bar runs omit this option.

Scalar indicator fixtures exercise the historical/realtime boundary, `barstate` flags, rolling calculations, and rollback of ordinary values while `varip` persists. Expectations follow TradingView's [execution model](https://www.tradingview.com/pine-script-docs/language/execution-model/) and [bar-state documentation](https://www.tradingview.com/pine-script-docs/concepts/bar-states/); they are not TradingView exports. This mode is not connected to the chart UI and does not provide streaming across multiple bars. Strategies, external data, library dependencies, alerts, collections, drawings, and user-defined objects are explicitly outside this replay mode.
