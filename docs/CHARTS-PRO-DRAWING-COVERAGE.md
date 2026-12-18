# Charts Pro drawing tools

The rail lists **29 implemented drawings**, across six families. This count excludes the cursor, magnet, drawing list, visibility, undo, redo and star controls. In compact layouts the Draw sheet uses the same families. No unavailable tools are shown as if they were usable.

| Family | Implemented |
| --- | --- |
| Lines and channels (11) | Trend line, trend ray, extended line, trend angle, info line, horizontal line, horizontal ray, vertical line, crossline, parallel channel, regression trend |
| Fibonacci and pitchfork (4) | Fibonacci retracement (including editable levels and optional targets), trend-based Fibonacci extension, Fibonacci time zones, classic Andrews pitchfork |
| Projection and volume (3) | Measured move, anchored VWAP, ATR band |
| Ranges and positions (5) | Combined price/date range, price range, date range, long position, short position |
| Shapes and arrows (4) | Rectangle, ellipse, triangle, arrow |
| Text and notes (2) | Text and price label |

[TradingView’s official drawing inventory](https://www.tradingview.com/support/solutions/43000703396-drawing-tools-available-on-tradingview/) is broader. Important remaining gaps include other specialty channels, pitchfork variants, other Fibonacci and Gann tools, harmonic/Elliott/cycle patterns, fixed/anchored volume profiles, bar/ghost forecasts, advanced brush/shape tools, and richer annotations/icons. Our existing measured move is not TradingView's Forecast drawing. Drawing synchronisation is local to this browser, not TradingView account or cross-device parity. Anchored VWAP quality depends on the feed's reported volume; these drawing tools do not trade.

The new ray starts at the first anchor and continues in the direction of the second. The extended line continues both ways. Price Range reports price change and percentage; Date Range reports elapsed time and loaded candle count without using the final price as part of the measure.


[Trend-based Fibonacci Extension](https://www.tradingview.com/support/solutions/43000518137-trend-based-fib-extension-drawing-tool/) has three independently editable anchors: move start A, move end B, and pullback end C. At ratio r it projects C + r × (B − A); the log setting instead projects the B/A price ratio from C. Reverse flips the direction from C in the chosen space. Logarithmic projection is a drawing setting, independent of the chart axis mode. Nonpositive anchors or out-of-range log levels do not get silently replaced with linear levels.

[Trend Angle](https://www.tradingview.com/support/solutions/43000791602-trend-angle-drawing-tool/) measures the visual line against the horizontal axis. The degrees are explicitly labelled “on screen”: changing zoom, aspect ratio or chart scale can change the value, unlike a price-per-time measure.


[Fibonacci Time Zones](https://www.tradingview.com/support/solutions/43000518155-fib-time-zone/) plot vertical markers at 0, 1, 2, 3, 5, 8, 13 and later Fibonacci multiples of the two anchors' logical-bar spacing. Chart closures do not count as extra bars; projections beyond available data are chart-space estimates, not a future exchange calendar.

[Regression Trend](https://www.tradingview.com/support/solutions/43000518108-regression-trend-drawing-tool/) fits a least-squares line to 3–5,000 loaded candles between two time anchors. Price source, upper/lower residual-population-deviation multiples, band visibility and extensions are adjustable. This specifies our statistical convention rather than claiming tick-for-tick parity with the TradingView implementation. The calculation does not read candles outside the selected interval.

[Info Line](https://www.tradingview.com/blog/en/new-release-of-stable-charting-library-and-trading-terminal-v1-14-12097/) is a two-anchor segment whose independent labels report signed price and percentage change, spacing in loaded chart bars, elapsed time, and on-screen angle. Bars are not estimated outside loaded data, and a zero starting price does not produce a fabricated percent.
