# Charts Pro: native Pine execution

Paste a Pine v5 or v6 script into **Pine Editor** and click **Add to chart**. Charts Pro runs the script locally using its bounded Pine interpreter. There is no JavaScript export step or external inference. Unsupported calls report a line-level diagnostic rather than pretending to draw or trade.

## Complex indicators
- Scalars retain historical state across candles; early and undefined dynamic lookbacks return the appropriate undefined value. Scalar function locals have independent histories at each call site.
- v6 explicit boolean bindings and fields reject invalid values; a missing default for a v6 UDT boolean is false. This is not a full compiler type checker.
- Basic arrays, UDTs, maps, methods, Pine session windows, cached confirmed higher-timeframe requests, and drawing lifecycles run in the existing engine. Sessions use the specified zone or the configured engine default, not a proprietary exchange calendar. Lower-timeframe and comparison symbols need the correct data and are not supplied automatically here.
- Chart settings expose supported number, boolean, string, timeframe, session, color and chart-price source inputs. External indicator-series source bindings are not implemented.

## Strategy simulation
- Chart markers read the native broker replay results, not chart color or a synthetic risk score. Entries are deduplicated by ticket, partial exits are represented, and an open position is not turned into a fictitious final exit. All markers are simulation only.
- Header settings include capital, size, commission, slippage and pyramiding. The simulator processes supported entry, close, bracket, trail and cancel instructions against historical bars. Candle-path inference is not observed tick execution.
- Enter verified point value and minimum tick in Strategy Tester when required by monetary results and order settings. No point value is inferred from price display precision. Monetary equity and drawdown are left undefined without that evidence. The summary tracks drawdown from candle-close marked equity and does not claim native intrabar drawdown.
- The opening-range browser fixture is representative, not the original private NQ OP4H script. Full TradingView compatibility is not claimed.

## Historical and explicit-update execution

The historical emulator follows the [documented proximity rules](https://www.tradingview.com/pine-script-docs/concepts/strategies/#broker-emulator): when the open is nearer the high, walk O → H → L → C; when nearer the low, walk O → L → H → C. Charts Pro chooses low-first on an exact tie because the published text does not specify ties. There are no inferred intra-candle gaps; when a stop is crossed between candles, execution starts from the next open (before applicable slippage). A position is only exposed to subsequent path prices, never a high or low reached before its entry or after its final exit.

The realised-peak intrabar estimate samples open equity at modeled path turns and fills, including adverse intrabar movement that recovers before the close. The separate marked-peak estimate also counts unrealised peaks. Neither should be read as a native TradingView report comparison for multi-leg positions; fees, partial closes, and observed price ordering can change the comparison. Without verified contract value, monetary drawdown remains unavailable. [TradingView intrabar definition](https://www.tradingview.com/support/solutions/43000681690-max-drawdown-intrabar/).

`process_orders_on_close` with `calc_on_order_fills` runs one rollback-aware callback after actual closing fills. Its new orders wait for the next modeled tick. It does not reuse that candle's high or low and it does not attempt same-close fill chains. Current immediate-close and margin combinations still have explicit limitations.

Historical bars are not tick sequences: `calc_on_every_tick` by itself still runs the historical script at bar close. The internal engine additionally accepts `realtimeStrategy: true` with validated `realtimeTicks` or `realtimeBars` for market orders only, preserving varip state and filling at the next supplied price. This explicit replay is not wired to an exchange tick stream in Charts Pro. Order brackets, instant closes, margin, close processing, fill recalculation and Bar Magnifier are unavailable in that replay. Missing or unordered observations are rejected, never invented; fills are timestamped by chart bar, not by an unavailable exchange timestamp.
