# TradingView Pine documentation audit

This is a runtime compatibility checklist, not a percent-complete estimate.
A documented expectation exercised by a synthetic fixture is not a native
TradingView match. For fills and plots, compare authorized exports with the
same source, chart feed, chart settings, timeframe, and warm-up window. See
[Pine conformance](PINE-CONFORMANCE.md).

| Area | Evidence and remaining work |
| --- | --- |
| [Operators](https://www.tradingview.com/pine-script-docs/language/operators/) | Regressions cover floored modulo with negative operands, modulo assignment, and relational versus equality precedence. Missing-value handling and full static type checking are separate. |
| [v6 migration](https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-6/) | Repeated named arguments now retain the first argument in v5 and are rejected in v6. Positional-plus-named duplicates need signature-specific checks. Missing Boolean history returns false in v6 for tested variable, bar-state, parameter and expression paths; v5 retains na. v5 integer literal arithmetic now truncates division; v6, float literals, input and series arithmetic retain fractions. Qualifier inference through named declarations and calls is still open. |
| [Timeframes](https://www.tradingview.com/pine-script-docs/concepts/timeframes/) | Fixed chart metadata and seconds conversion are tested in the bundled worker. Tick and calendar-month conversion are not verified. |
| [Execution model](https://www.tradingview.com/pine-script-docs/language/execution-model/) | Historical fill and deterministic indicator-replay fixtures exist; native realtime strategy and order traces remain open. |
| [Strategy orders and risk](https://www.tradingview.com/pine-script-docs/concepts/strategies/) | Unambiguous literal entry-direction rules apply from the start regardless of conditional placement. Computed rules and other risk commands need more coverage. For price entries placed in the same calculation, fixtures cover simultaneous limit, stop and stop-limit fills beyond the pyramiding cap. Staggered fills and orders placed separately keep the ordinary cap; broader native parity remains open. |
| [Other data and timeframes](https://www.tradingview.com/pine-script-docs/concepts/other-timeframes-and-data/) | Existing fixtures cover selected confirmed higher-timeframe and lower-timeframe expressions. Arbitrary nested requests and unsupported data feeds remain open. |
| [Libraries](https://www.tradingview.com/pine-script-docs/concepts/libraries/), [collections](https://www.tradingview.com/pine-script-docs/language/arrays/), [visuals](https://www.tradingview.com/pine-script-docs/visuals/overview/), [alerts](https://www.tradingview.com/pine-script-docs/concepts/alerts/) | Audit by feature and supported data path; do not infer coverage from the categories above. |
