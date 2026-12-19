# Charts Pro drawing tools

The rail lists **54 implemented drawings**, across six families. This count excludes the cursor, magnet, drawing list, visibility, undo, redo and star controls. In compact layouts the Draw sheet uses the same families. No unavailable tools are shown as if they were usable.

| Family | Implemented |
| --- | --- |
| Lines and channels (13) | Trend line, trend ray, extended line, trend angle, info line, horizontal line, horizontal ray, vertical line, crossline, parallel channel, regression trend, Flat Top/Bottom, Disjoint Channel |
| Fibonacci and pitchfork (11) | Fibonacci retracement, trend-based Fibonacci extension, Fib Channel, Fibonacci time zones, Gann Fan, Gann Box, Pitchfan, classic Andrews Pitchfork, plus Inside, Schiff and Modified Schiff variants |
| Projection and volume (5) | Measured move, Anchored VWAP, Anchored Volume Profile, Fixed Range Volume Profile, ATR band |
| Ranges and positions (5) | Combined price/date range, price range, date range, long position, short position |
| Shapes, arrows and patterns (18) | Rectangle, Rotated Rectangle, Circle, ellipse, triangle, Arc, Curve, Double Curve, Path, Polyline, Brush, Highlighter, arrow, Arrow Marker, Arrow Mark Up, Arrow Mark Down, XABCD Pattern, ABCD Pattern |
| Text and notes (2) | Text and price label |

[TradingView’s official drawing inventory](https://www.tradingview.com/support/solutions/43000703396-drawing-tools-available-on-tradingview/) is broader. Important remaining gaps include additional Fibonacci/Gann tools, harmonic/Elliott/cycle patterns, Forecast/Bars Pattern/Ghost Feed/Sector, and richer annotations/icons. Our existing measured move is not TradingView's Forecast drawing. Drawing synchronisation is local to this browser, not TradingView account or cross-device parity. Anchored VWAP quality depends on the feed's reported volume; these drawing tools do not trade.

The new ray starts at the first anchor and continues in the direction of the second. The extended line continues both ways. Price Range reports price change and percentage; Date Range reports elapsed time and loaded candle count without using the final price as part of the measure.


[Trend-based Fibonacci Extension](https://www.tradingview.com/support/solutions/43000518137-trend-based-fib-extension-drawing-tool/) has three independently editable anchors: move start A, move end B, and pullback end C. At ratio r it projects C + r × (B − A); the log setting instead projects the B/A price ratio from C. Reverse flips the direction from C in the chosen space. Logarithmic projection is a drawing setting, independent of the chart axis mode. Nonpositive anchors or out-of-range log levels do not get silently replaced with linear levels.

[Trend Angle](https://www.tradingview.com/support/solutions/43000791602-trend-angle-drawing-tool/) measures the visual line against the horizontal axis. The degrees are explicitly labelled “on screen”: changing zoom, aspect ratio or chart scale can change the value, unlike a price-per-time measure.


[Fibonacci Time Zones](https://www.tradingview.com/support/solutions/43000518155-fib-time-zone/) plot vertical markers at 0, 1, 2, 3, 5, 8, 13 and later Fibonacci multiples of the two anchors' logical-bar spacing. Chart closures do not count as extra bars; projections beyond available data are chart-space estimates, not a future exchange calendar.

[Regression Trend](https://www.tradingview.com/support/solutions/43000518108-regression-trend-drawing-tool/) fits a least-squares line to 3–5,000 loaded candles between two time anchors. Price source, upper/lower residual-population-deviation multiples, band visibility and extensions are adjustable. This specifies our statistical convention rather than claiming tick-for-tick parity with the TradingView implementation. The calculation does not read candles outside the selected interval.

[Info Line](https://www.tradingview.com/blog/en/new-release-of-stable-charting-library-and-trading-terminal-v1-14-12097/) is a two-anchor segment whose independent labels report signed price and percentage change, spacing in loaded chart bars, elapsed time, and on-screen angle. Bars are not estimated outside loaded data, and a zero starting price does not produce a fabricated percent.

## Fan and profile drawings

[Fib Channel](https://www.tradingview.com/support/solutions/43000791610-fibonacci-channel-drawing-tool/) uses two anchors for its base and one to set a parallel offset. Each enabled ratio draws its own parallel level. Gann Fan uses two anchors to calibrate the signed price change per displayed candle for its 1/1 ray; it does not promise a fixed screen angle across scales.

[Pitchfan](https://www.tradingview.com/support/solutions/43000518143-pitchfan-drawing-tool/) places the trend origin, trend extreme, and correction extreme. Both extremes must lie on the same side of the origin in time. In our convention the median passes through the midpoint of the two extremes in candle-index/price space; the ±1 rays pass through the respective extremes and the other fixed Fibonacci ratios scale the slope around the median. Each nonmedian level has separate visibility, colour, width and stroke. The median has its own controls, with optional shared colour, background fill/opacity, ratio labels, exact prices, loaded-bar coordinates and per-interval visibility. The arithmetic-price rays may curve on log charts. Native TradingView geometry and default ratios are not claimed.

[Anchored Volume Profile](https://www.tradingview.com/support/solutions/43000707989-anchored-volume-profile-drawing-tool/) uses one loaded bar as its start and sums reported chart candle volume from there. Up/Down splits by candle direction; Total and Delta are available. It never invents missing volume. Rows, width, placement, colours, POC, VAH/VAL, and scale labels are configurable. This is explicitly a chart-candle estimate: independent lower-timeframe data, tick-size rows, and developing POC/value-area lines are not supplied. The separate [Fixed Range Volume Profile](https://www.tradingview.com/support/solutions/43000707985-fixed-range-volume-profile-drawing-tool/) has two independently draggable time-only anchors. It includes only the candles between them, inclusive, up to 5,000 loaded candles. Both endpoints must be available. It shares the chart-volume approximation and style controls, not native lower-timeframe or tick-bin calculations; Extend Right is not implemented.

[Gann Box](https://www.tradingview.com/support/solutions/43000518152-gann-box-drawing-tool/) divides a two-anchor time/price box into independently configurable time and price levels. It supports custom ratios and per-level opacity and colours, area fills, optional diagonals, visibility and independently editable anchors. It does not emulate either Gann Square or guarantee native defaults.

## Specialty channel, shape and pitchfork settings

[Flat Top/Bottom](https://www.tradingview.com/support/solutions/43000791603/) uses two anchors for the sloped edge and a third price for its flat edge. [Disjoint Channel](https://www.tradingview.com/support/solutions/43000791604/) starts its parallel edge at the third anchor's time and price and gives it the same span as the first edge. Exact native end placement has not been measured. Both support left/right/both extensions, end markers, a configurable fill, price labels, and attached text.

[Circle](https://www.tradingview.com/support/solutions/43000662172/) stays circular in screen space as the chart scale changes. [Rotated Rectangle](https://www.tradingview.com/support/solutions/43000791738/) uses two anchors to fix the tilted edge and a third to set its perpendicular width. Both support outline and background styling. The three new pitchfork variants use the median constructions in [TradingView's Auto Pitchfork explanation](https://www.tradingview.com/support/solutions/43000657911/). They allow changing the variant, tracing the median and up to nine independently styled symmetric level pairs, extending right and choosing a shared colour. TradingView's standalone Schiff and Auto Pitchfork pages disagree on the time coordinate of the origin; native manual-drawing geometry and exact styling haven't been confirmed.

[Arc](https://www.tradingview.com/support/solutions/43000516989-arc-drawing-tool/) uses a fitted circular segment through three placed points; a collinear draft is not saved. [Curve](https://www.tradingview.com/support/solutions/43000791740-curve-and-double-curve-drawing-tools/) uses a quadratic bend control; fill and applicable extensions can be changed without moving its anchors. Double Curve has four explicit placement points: two endpoints and two independent bend controls. Native placement and visual equivalence have not been established. Path and Polyline keep between 2 and 64 independently editable anchors; Path is open and supports arrowheads, while Polyline can be closed at its first anchor and filled when closed.

The new tools group controls into Style, Text where supported, Coordinates and Visibility. Specialized dialogs support a loaded-bar coordinate picker and precise UTC dates and prices; this is not TradingView's native bar indexing. Mobile position snapping remains the existing chart magnet, not TradingView's separate 45° toggle. Matching tool names and controls do not establish pixel or settings parity.

## Long and short position drawings

The drawings are hypothetical, not orders. Entry, target, stop and right edge are editable; target and stop can also be specified as tick distances. Account size, cash or percent risk, lot size, leverage, point value and display precision are saved per drawing and portable account/risk defaults are remembered for the next drawing of that type. Instrument-specific conversion rates, ticks and contract sizes are not transferred to another market. Tick distances use instrument metadata or an explicit tick size override. Without either, tick fields do not invent a tick size from displayed decimal places. A different account currency needs an explicit quote-to-account rate; missing rates suppress size and balances instead of silently assuming a 1:1 conversion.

The size takes the smaller of the risk and leverage caps, using the [documented TradingView formulas](https://www.tradingview.com/support/solutions/43000475660-how-to-use-long-and-short-position-drawing-tools/). Quantity precision is applied to the label; internal P&L uses the unrounded quantity. Historical outcomes use loaded candles only; an ambiguous intrabar path does not fabricate the order of fills. When there is no simulated fill, the optional open-stat label can instead show a signed price reference from the most recent loaded close at or before the right edge (the last loaded close for a future drawing). A reference is not an open position, a fill, or account-currency P&L. Direct side-by-side TradingView parity, automatic FX conversion and external account synchronization are not verified.

[Long Position](https://www.tradingview.com/support/solutions/43000517002-long-position-drawing-tool/) and [Short Position](https://www.tradingview.com/support/solutions/43000516992-short-position-drawing-tool/) support separate target/stop colours and fill opacity, line colour/weight/style, text colour/size, compact stats, selected-only stats, optional right-axis price labels, and per-drawing timeframe-group visibility. The selected drawing can be configured from Settings, or reopened from the drawings list when hidden. Visual defaults are remembered separately for Long and Short; timeframe visibility is not copied into new drawings. Positions are hypothetical drawings, not orders.

Named templates restore the per-tool options for the same drawing type (including Fibonacci levels, regression bands and Info Line metrics) without changing coordinates. Visibility remains object-specific. Applying a template across families does not import incompatible geometry or per-family settings.

The other 52 drawing tools let you exclude exact supported intervals in **Settings → Visibility**. This uses the instrument’s timeframe menu, so a 1h exclusion does not hide a drawing on 2h and 1m means minutes, not 1M (months). Hidden objects are removed from rendering and pointer hit-testing on that chart, but remain editable from the drawings list. Masks are stored with each drawing or whole drawing set, not applied to new drawings or style templates, and do not affect alerts. Global hide is independent.

[Anchored VWAP](https://www.tradingview.com/support/solutions/43000669764-anchored-vwap-drawing-tool/) uses the documented HLC3 weighted average from the anchor. It ignores zero, missing or invalid volume without using a unit weight; gaps in the weighted samples are not joined on the chart. It shows an unavailable message instead of fabricating an average when no valid weighted bars exist or the anchor predates loaded history. Kraken volume is exchange trade volume; OANDA tick volume is price activity, and the synthetic XAU/CNH tool uses the XAU leg’s tick volume as a proxy. Feed differences mean the same anchor need not yield the same value as TradingView.

[Brush](https://www.tradingview.com/support/solutions/43000516987-brush-drawing-tool/) and [Highlighter](https://www.tradingview.com/support/solutions/43000791735-highlighter-drawing-tool/) are freehand press-and-drag tools. Brush draws a thin, opaque trace by default; Highlighter starts as a broad, translucent marker with a distinct colour. Strokes store bounded price/time samples, with editable Width, Opacity, Colour, endpoints and timeframe visibility. Long strokes reduce sample density before exceeding 192 saved points. These tools do not place orders.


[XABCD](https://www.tradingview.com/support/solutions/43000569909-xabcd-pattern-drawing-tool/) and [ABCD](https://www.tradingview.com/support/solutions/43000570202-abcd-pattern-drawing-tool/) record five and four manually selected pivots respectively. Labels compare absolute price distances, not pixels. Line/fill/labels, exact pivot values and visibility are editable; these drawings do not discover patterns, classify harmonic setups, or issue signals.

## Browser acceptance and known inventory gaps

The deterministic desktop fixture placed all **54** tools, opened each Settings dialog and every tab offered, and verified **162** edits across colour, timeframe visibility and price/time coordinates. Each family persisted through reload. The fixture inventoried **2,536** controls across all dialogs, including repeats; it did not individually exercise every control, combination, or TradingView behavior. The Fib editor has separate horizontal and vertical label and text placement, with a compact-layout browser regression. Position supports independent style fields and numeric visibility ranges where a chart timeframe is available; tick and range-chart visibility can be saved but those chart types are not provided. Position and Fib previews are committed with OK or discarded with Cancel/Escape; positions remain drawings and are never orders.

Build with sh scripts/build.sh, then run node scripts/audit/charts-pro-tool-settings-matrix.browser.cjs for the layout and representative settings audit.

Against [TradingView’s published inventory](https://www.tradingview.com/support/solutions/43000703396-drawing-tools-available-on-tradingview/), the implemented catalog has 52 named counterparts and two AureumDesk extras. Counting the published families consistently leaves 34 named entries without a counterpart in this inventory:

- **Fibonacci / projection (6):** Fib Speed Resistance Fan, Trend-Based Fib Time, Fib Circles, Fib Spiral, Fib Speed Resistance Arcs, Fib Wedge.
- **Gann (2):** Gann Square Fixed, Gann Square.
- **Patterns and cycles (12):** Cypher, Head & Shoulders, Triangle Pattern, Three Drives; Elliott Impulse, Correction, Triangle, Double Combo and Triple Combo; Cyclic Lines, Time Cycles, Sine Line.
- **Forecasts (4):** Position Forecast, Bars Pattern, Ghost Feed, Sector.
- **Annotations (10):** Note, Price Note, Pin, Table, Callout, Comment, Signpost, Image, X Posts and Ideas, and Icons (counted as a family).

This inventory is not a percentage of settings parity. Native snapping, exact styling and defaults, placement geometry, session rules, account sync, and settings behind TradingView access controls are not inferred from matching names.
