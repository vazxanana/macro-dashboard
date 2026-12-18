# Charts Pro drawing tools

The rail lists **26 implemented drawings**, across six families. This count excludes the cursor, magnet, drawing list, visibility, undo, redo and star controls. In compact layouts the Draw sheet uses the same families. No unavailable tools are shown as if they were usable.

| Family | Implemented |
| --- | --- |
| Lines and channels (9) | Trend line, trend ray, extended line, trend angle, horizontal line, horizontal ray, vertical line, crossline, parallel channel |
| Fibonacci and pitchfork (3) | Fibonacci retracement (including editable levels and optional targets), trend-based Fibonacci extension, classic Andrews pitchfork |
| Projection and volume (3) | Measured move, anchored VWAP, ATR band |
| Ranges and positions (5) | Combined price/date range, price range, date range, long position, short position |
| Shapes and arrows (4) | Rectangle, ellipse, triangle, arrow |
| Text and notes (2) | Text and price label |

[TradingView’s official drawing inventory](https://www.tradingview.com/support/solutions/43000703396-drawing-tools-available-on-tradingview/) is broader. Important remaining gaps include dedicated info lines, regression and other channels, pitchfork variants, other Fibonacci and Gann tools, harmonic/Elliott/cycle patterns, fixed/anchored volume profiles, bar/ghost forecasts, advanced brush/shape tools, and richer annotations/icons. Our existing measured move is not TradingView's Forecast drawing. Drawing synchronisation is local to this browser, not TradingView account or cross-device parity. Anchored VWAP quality depends on the feed's reported volume; these drawing tools do not trade.

The new ray starts at the first anchor and continues in the direction of the second. The extended line continues both ways. Price Range reports price change and percentage; Date Range reports elapsed time and loaded candle count without using the final price as part of the measure.


[Trend-based Fibonacci Extension](https://www.tradingview.com/support/solutions/43000518137-trend-based-fib-extension-drawing-tool/) has three independently editable anchors: move start A, move end B, and pullback end C. At ratio r it projects C + r × (B − A); the log setting instead projects the B/A price ratio from C. Reverse flips the direction from C in the chosen space. Logarithmic projection is a drawing setting, independent of the chart axis mode. Nonpositive anchors or out-of-range log levels do not get silently replaced with linear levels.

[Trend Angle](https://www.tradingview.com/support/solutions/43000791602-trend-angle-drawing-tool/) measures the visual line against the horizontal axis. The degrees are explicitly labelled “on screen”: changing zoom, aspect ratio or chart scale can change the value, unlike a price-per-time measure.
