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
