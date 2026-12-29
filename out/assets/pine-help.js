// Suggestions and help while a script is typed (24 Dec 2026, owner: "Keep improving Pine"), in the Charts Pro Pine Editor and on the Astraea page.
// The list below holds only what the site's own engine runs (tests/pine-help.test.cjs calls every function in it). `suggest` and `signature` are pure;
// `attach` is the page part. Nothing is sent anywhere.
(function (root, make) { const api = make(); if (typeof module === 'object' && module.exports) module.exports = api; else root.PineHelp = api; }(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // name(parameters)|what it does. A trailing … means more of the same; [x] may be left out
  const F = `
indicator(title, [shorttitle], [overlay], [precision], [max_bars_back], [max_lines_count], [max_labels_count], [max_boxes_count])|Says this script is an indicator. overlay=true draws it on the price
strategy(title, [shorttitle], [overlay], [pyramiding], [default_qty_type], [default_qty_value], [initial_capital], [commission_type], [commission_value], [slippage], [process_orders_on_close])|Says this script is a strategy, with its account settings
plot(series, [title], [color], [linewidth], [style], [offset], [display])|Draws a line of values
plotshape(series, [title], [style], [location], [color], [offset], [text], [textcolor], [size])|Draws a mark on each candle where the series is true
plotchar(series, [title], [char], [location], [color], [offset], [text], [textcolor], [size])|Draws a character on each candle where the series is true
plotarrow(series, [title], [colorup], [colordown])|Draws an arrow: up for a positive value, down for a negative one
plotcandle(open, high, low, close, [title], [color], [wickcolor], [bordercolor])|Draws candles from four series
plotbar(open, high, low, close, [title], [color])|Draws bars from four series
hline(price, [title], [color], [linestyle], [linewidth])|Draws a fixed horizontal line
fill(plot1, plot2, [color], [title])|Colours the space between two plots or two hlines
bgcolor(color, [offset], [title])|Colours the background of a candle
barcolor(color, [offset], [title])|Colours the price candles
alertcondition(condition, [title], [message])|Names a condition you can switch on in Alerts
alert(message, [freq])|Sends a message when this line runs
nz(source, [replacement])|The value, or 0 (or the replacement) when there is none
na(x)|True when there is no value
fixnan(source)|Fills a missing value with the last one before it
max_bars_back(var, num)|Sets how far back a series may be read
timestamp(year, month, day, [hour], [minute], [second])|The time, in milliseconds, of a date
time(timeframe, [session], [timezone])|The opening time of the candle, or na outside the session
time_close(timeframe, [session], [timezone])|The closing time of the candle, or na outside the session
year(time, [timezone])|The year of a time
month(time, [timezone])|The month of a time, 1 to 12
dayofmonth(time, [timezone])|The day of the month
dayofweek(time, [timezone])|The day of the week, 1 is Sunday
hour(time, [timezone])|The hour of a time
minute(time, [timezone])|The minute of a time
ta.sma(source, length)|Simple moving average
ta.ema(source, length)|Exponential moving average
ta.rma(source, length)|The average RSI and ATR use (Wilder)
ta.wma(source, length)|Weighted moving average
ta.vwma(source, length)|Moving average weighted by volume
ta.hma(source, length)|Hull moving average
ta.swma(source)|Weighted average of the last 4 candles
ta.alma(series, length, offset, sigma, [floor])|Arnaud Legoux moving average
ta.linreg(source, length, offset)|The end of the best straight line through the last candles
ta.rci(source, length)|Rank correlation index from -100 to 100. Tied prices share their average rank.
ta.rsi(source, length)|Relative strength index, 0 to 100
ta.atr(length)|Average true range: how far price usually moves in a candle
ta.tr([handle_na])|True range of the candle, gaps included
ta.macd(source, fastlen, slowlen, siglen)|MACD: gives [line, signal, histogram]
ta.stoch(source, high, low, length)|Stochastic: where the close sits in the range, 0 to 100
ta.cci(source, length)|Commodity channel index
ta.mfi(series, length)|Money flow index: RSI with volume
ta.mom(source, length)|The change over a number of candles
ta.roc(source, length)|The change over a number of candles, in percent
ta.cmo(series, length)|Chande momentum oscillator
ta.tsi(source, short_length, long_length)|True strength index
ta.wpr(length)|Williams %R, -100 to 0
ta.dmi(diLength, adxSmoothing)|Directional movement: gives [DI+, DI-, ADX]
ta.supertrend(factor, atrPeriod)|Supertrend: gives [line, direction]; -1 is up
ta.sar(start, inc, max)|Parabolic SAR
ta.bb(series, length, mult)|Bollinger bands: gives [middle, upper, lower]
ta.bbw(series, length, mult)|Width of the Bollinger bands
ta.kc(series, length, mult, [useTrueRange])|Keltner channels: gives [middle, upper, lower]
ta.kcw(series, length, mult, [useTrueRange])|Width of the Keltner channels
ta.vwap(source, [anchor], [stdev_mult])|Volume-weighted price since session open or a custom reset. A multiplier adds upper and lower bands.
ta.cog(source, length)|Centre of gravity
ta.stdev(source, length, [biased])|Standard deviation
ta.variance(source, length, [biased])|Variance
ta.dev(source, length)|Average distance from the mean
ta.correlation(source1, source2, length)|How alike two series move, -1 to 1
ta.median(source, length)|The middle value
ta.mode(source, length)|The most frequent value
ta.range(source, length)|Highest minus lowest
ta.percentrank(source, length)|Share of the last values below this one
ta.percentile_linear_interpolation(source, length, percentage)|The value at a percentile, between two values if needed
ta.percentile_nearest_rank(source, length, percentage)|The value at a percentile, always one of the values
ta.highest(source, length)|The highest value of the last candles
ta.lowest(source, length)|The lowest value of the last candles
ta.highestbars(source, length)|How far back the highest value is, as 0 or a negative number
ta.lowestbars(source, length)|How far back the lowest value is, as 0 or a negative number
ta.max(source)|The highest value so far
ta.min(source)|The lowest value so far
ta.crossover(source1, source2)|True when the first crosses above the second
ta.crossunder(source1, source2)|True when the first crosses below the second
ta.cross(source1, source2)|True when the two cross, either way
ta.change(source, [length])|This value minus the one before
ta.cum(source)|The running total
ta.rising(source, length)|True when it has risen for this many candles
ta.falling(source, length)|True when it has fallen for this many candles
ta.barssince(condition)|Candles since the condition was last true
ta.valuewhen(condition, source, occurrence)|The value when the condition was true; 0 is the latest time
ta.pivothigh(source, leftbars, rightbars)|A swing high, known only after the right candles have closed
ta.pivot_point_levels(type, anchor, [developing])|Returns an array of 11 pivot, resistance and support levels. Woodie requires developing=false.
ta.pivotlow(source, leftbars, rightbars)|A swing low, known only after the right candles have closed
math.abs(number)|The number without its sign
math.max(number0, number1, …)|The largest
math.min(number0, number1, …)|The smallest
math.avg(number0, number1, …)|The average
math.sum(source, length)|The sum of the last candles
math.round(number, [precision])|Rounds to whole, or to a number of decimals
math.round_to_mintick(number)|Rounds to the market's smallest price step
math.floor(number)|Rounds down
math.ceil(number)|Rounds up
math.sign(number)|1, 0 or -1
math.sqrt(number)|Square root
math.pow(base, exponent)|Power
math.exp(number)|e to a power
math.log(number)|Natural logarithm
math.log10(number)|Logarithm in base 10
math.sin(angle)|Sine, in radians
math.cos(angle)|Cosine, in radians
math.tan(angle)|Tangent, in radians
math.random([min], [max], [seed])|A random number
str.tostring(value, [format])|A value as text
str.tonumber(string)|Text as a number
str.format(formatString, arg0, …)|Text with {0}, {1} filled in
str.format_time(time, [format], [timezone])|A time as text
str.length(string)|How many characters
str.contains(source, str)|True when the text holds the other
str.startswith(source, str)|True when the text begins with the other
str.endswith(source, str)|True when the text ends with the other
str.pos(source, str)|Position of the first match, starting at zero
str.trim(source)|Removes spaces at both ends
str.match(source, regex)|First match for a regular expression
str.repeat(source, repeat, [separator])|Repeats text with an optional separator
str.replace(source, target, replacement, [occurrence])|Replaces one match, starting at occurrence zero
str.replace_all(source, target, replacement)|Replaces every match
str.split(string, separator)|Cuts text into an array
str.substring(source, begin_pos, [end_pos])|A part of the text
str.upper(source)|Capitals
str.lower(source)|Small letters
input.int(defval, [title], [minval], [maxval], [step], [tooltip], [inline], [group], [options])|A whole number you can change in the settings
input.float(defval, [title], [minval], [maxval], [step], [tooltip], [inline], [group], [options])|A number you can change in the settings
input.bool(defval, [title], [tooltip], [inline], [group])|An on / off switch in the settings
input.string(defval, [title], [options], [tooltip], [inline], [group])|A text or a choice in the settings
input.source(defval, [title], [tooltip], [inline], [group])|A price series you can choose in the settings
input.color(defval, [title], [tooltip], [inline], [group])|A colour in the settings
input.timeframe(defval, [title], [options], [tooltip], [inline], [group])|A timeframe in the settings
input.session(defval, [title], [options], [tooltip], [inline], [group])|Trading hours in the settings
input.symbol(defval, [title], [tooltip], [inline], [group])|A market in the settings
input.time(defval, [title], [tooltip], [inline], [group])|A date in the settings
input.price(defval, [title], [tooltip], [inline], [group])|A price in the settings
input.text_area(defval, [title], [tooltip], [group])|A long text in the settings
request.security(symbol, timeframe, expression, [gaps], [lookahead])|A value from another market or timeframe
request.security_lower_tf(symbol, timeframe, expression)|Intrabars from the same or a smaller timeframe. Use ignore_invalid_timeframe=true to return na for higher timeframes.
timeframe.change(timeframe)|True on the first candle of a new period
timeframe.from_seconds(seconds)|Converts seconds into a supported timeframe string, rounding up when needed.
timeframe.in_seconds([timeframe])|The length of a timeframe in seconds
ticker.heikinashi(symbol)|The market in Heikin Ashi candles, for request.security
color.new(color, transp)|A colour with transparency, 0 solid to 100 unseen
color.rgb(red, green, blue, [transp])|A colour from its parts, 0 to 255
color.from_gradient(value, bottom_value, top_value, bottom_color, top_color)|A colour between two, by where the value sits
line.new(x1, y1, x2, y2, [xloc], [extend], [color], [style], [width])|Draws a line between two points
line.set_xy1(id, x, y)|Moves the line's first point
line.set_xy2(id, x, y)|Moves the line's second point
line.delete(id)|Removes a line
label.new(x, y, [text], [xloc], [yloc], [color], [style], [textcolor], [size], [textalign], [tooltip])|Writes a label
label.set_text(id, text)|Changes a label's text
label.set_xy(id, x, y)|Moves a label
label.delete(id)|Removes a label
box.new(left, top, right, bottom, [border_color], [border_width], [border_style], [extend], [xloc], [bgcolor], [text])|Draws a box
box.set_right(id, right)|Moves a box's right edge
box.delete(id)|Removes a box
table.new(position, columns, rows, [bgcolor], [frame_color], [frame_width], [border_color], [border_width])|A table in a corner of the chart
table.cell(table_id, column, row, [text], [width], [height], [text_color], [text_halign], [text_valign], [text_size], [bgcolor])|Fills one cell of a table
array.new_float([size], [initial_value])|A list of numbers
array.new_int([size], [initial_value])|A list of whole numbers
array.new_bool([size], [initial_value])|A list of true / false
array.new_string([size], [initial_value])|A list of texts
array.from(arg0, arg1, …)|A list from these values
array.push(id, value)|Adds at the end
array.pop(id)|Takes the last one out
array.shift(id)|Takes the first one out
array.unshift(id, value)|Adds at the start
array.get(id, index)|Reads one, counted from 0
array.set(id, index, value)|Changes one, counted from 0
array.size(id)|How many there are
array.remove(id, index)|Takes one out
array.clear(id)|Empties the list
array.includes(id, value)|True when the value is in the list
array.indexof(id, value)|Where the value is, or -1
array.avg(id)|The average
array.sum(id)|The sum
array.max(id)|The largest
array.min(id)|The smallest
array.sort(id, [order])|Puts the list in order
array.join(id, [separator])|The list as one text
strategy.risk.allow_entry_in(value)|Restricts strategy.entry to a direction. An opposite entry can still close a position.
strategy.risk.max_position_size(contracts)|Caps total position size from strategy.entry, including additional entries
strategy.risk.max_drawdown(value, type, [alert_message])|Stops trading at a cash or percentage drawdown from peak equity. Historical OHLC replay checks modeled prices and requests liquidation at candle close.
strategy.risk.max_intraday_loss(value, type, [alert_message])|Stops trading for the session at a cash or percentage loss limit. Historical OHLC replay checks modeled prices and requests liquidation at candle close.
strategy.risk.max_cons_loss_days(count, [alert_message])|Stops trading after the specified number of consecutive losing days. Use a positive integer.
strategy.risk.max_intraday_filled_orders(count, [alert_message])|Limits filled orders per session. Use a positive integer. Historical OHLC replay cancels pending orders when the limit is reached.
strategy.default_entry_qty(fill_price)|Default entry quantity at a proposed fill price, excluding existing exposure
strategy.entry(id, direction, [qty], [limit], [stop], [oca_name], [oca_type], [comment], [alert_message], [disable_alert])|Opens a trade, or turns the one that is open
strategy.order(id, direction, [qty], [limit], [stop], [oca_name], [oca_type], [comment], [alert_message], [disable_alert])|Sends an order that adds or takes away
strategy.exit(id, [from_entry], [qty], [qty_percent], [profit], [limit], [loss], [stop], [trail_price], [trail_points], [trail_offset], [oca_name], [comment], [comment_profit], [comment_loss], [comment_trailing], [alert_message], [alert_profit], [alert_loss], [alert_trailing], [disable_alert])|Sets the stop, target or trailing stop of a trade
strategy.close(id, [comment], [qty], [qty_percent], [alert_message], [immediately], [disable_alert])|Closes the trade of this name
strategy.close_all([comment], [alert_message], [immediately], [disable_alert])|Closes everything
strategy.cancel(id)|Cancels a waiting order
strategy.cancel_all()|Cancels every waiting order
log.info(message)|Writes a line in the console
log.warning(message)|Writes a warning in the console
log.error(message)|Writes an error in the console
runtime.error(message)|Stops the script with your message`;
  // values: name|what it is
  const V = `
open|Opening price|high|Highest price|low|Lowest price|close|Closing price, or the latest price of the candle still forming|volume|Volume
hl2|(high + low) / 2|hlc3|(high + low + close) / 3|ohlc4|(open + high + low + close) / 4|hlcc4|(high + low + close + close) / 4
ta.obv|On-balance volume|ta.accdist|Accumulation and distribution line|ta.pvt|Price volume trend
ta.nvi|Negative volume index|ta.pvi|Positive volume index|ta.iii|Intraday intensity index
ta.wad|Williams accumulation and distribution|ta.wvad|Williams variable accumulation and distribution
bar_index|The candle's number, from 0|time|The candle's opening time|time_close|The candle's closing time|timenow|The time now|last_bar_index|The last candle's number
barstate.isfirst|True on the first candle|barstate.islast|True on the last candle|barstate.isconfirmed|True once the candle has closed|barstate.isnew|True at the first look at a candle|barstate.isrealtime|True on live candles|barstate.ishistory|True on past candles
syminfo.ticker|The market's name|syminfo.tickerid|The current feed's full symbol ID, including inside requests|syminfo.main_tickerid|The main chart symbol ID, unchanged inside requests|syminfo.mintick|The smallest price step|syminfo.minmove|Divide by syminfo.pricescale to get the tick size|syminfo.pricescale|Price units per point used with syminfo.minmove|syminfo.pointvalue|Money for one point|syminfo.currency|The currency of the price
timeframe.period|The current calculation timeframe, including inside requests|timeframe.main_period|The main script timeframe, unchanged inside requests|timeframe.multiplier|The number in the timeframe|timeframe.isintraday|True under a day|timeframe.isdaily|True for day intervals|timeframe.isweekly|True for week intervals|timeframe.ismonthly|True for calendar month intervals|timeframe.isdwm|True for day, week or month intervals|timeframe.isminutes|True for minute intervals|timeframe.isseconds|True for second intervals
strategy.commission.percent|Fee as a percentage of the transaction value|strategy.commission.cash_per_contract|Fixed fee for each unit filled|strategy.commission.cash_per_order|Fixed fee for each filled order, even when it closes multiple lots
strategy.oca.none|Leave other orders unchanged|strategy.oca.cancel|Cancel the other orders in this group after a fill|strategy.oca.reduce|Subtract the filled quantity from other orders in this group
strategy.direction.all|Allow both entry directions|strategy.direction.long|Allow long entries only|strategy.direction.short|Allow short entries only|strategy.cash|Amount in account currency
strategy.initial_capital|Starting account balance|strategy.account_currency|Account currency code|strategy.position_entry_name|Entry ID of the first open trade|strategy.margin_liquidation_price|Estimated price that triggers a margin call
strategy.max_contracts_held_long|Largest long position size|strategy.max_contracts_held_short|Largest short position size|strategy.max_contracts_held_all|Largest position size in either direction
strategy.wintrades|Number of profitable closed trades|strategy.losstrades|Number of losing closed trades|strategy.eventrades|Number of break-even closed trades
strategy.grossprofit|Total gains from profitable trades|strategy.grossloss|Total losses as a positive amount|strategy.grossprofit_percent|Gross gains as a percentage of starting capital|strategy.grossloss_percent|Gross losses as a percentage of starting capital
strategy.netprofit_percent|Net profit as a percentage of starting capital|strategy.openprofit_percent|Open profit as a percentage of realized equity
strategy.max_drawdown|Largest equity decline from a peak|strategy.max_drawdown_percent|Largest equity decline as a percentage|strategy.max_runup|Largest equity rise from a low|strategy.max_runup_percent|Largest equity rise as a percentage
strategy.avg_trade|Average profit or loss per closed trade|strategy.avg_trade_percent|Average percentage return per closed trade
strategy.avg_winning_trade|Average gain per winning trade|strategy.avg_winning_trade_percent|Average percentage gain per winning trade|strategy.avg_losing_trade|Average loss per losing trade|strategy.avg_losing_trade_percent|Average percentage loss per losing trade
strategy.closedtrades.first_index|Index of the first available closed trade|strategy.opentrades.capital_held|Capital held by open trades
strategy.long|Buy|strategy.short|Sell|strategy.position_size|Size of the open trade: above 0 a buy, below 0 a sell|strategy.position_avg_price|Average entry price|strategy.equity|Account value|strategy.netprofit|Profit of the closed trades|strategy.openprofit|Profit of the open trade|strategy.closedtrades|How many trades have closed|strategy.opentrades|How many trades are open|strategy.percent_of_equity|Size as a share of the account|strategy.fixed|Size as a number of units
color.red|A colour|color.green|A colour|color.blue|A colour|color.orange|A colour|color.yellow|A colour|color.purple|A colour|color.teal|A colour|color.aqua|A colour|color.lime|A colour|color.white|A colour|color.black|A colour|color.gray|A colour|color.silver|A colour|color.navy|A colour|color.maroon|A colour|color.olive|A colour|color.fuchsia|A colour
plot.style_line|A line|plot.style_linebr|A line with gaps|plot.style_stepline|Steps|plot.style_histogram|Thin columns from zero|plot.style_columns|Columns from zero|plot.style_area|A filled line|plot.style_circles|Dots|plot.style_cross|Crosses
shape.triangleup|A mark|shape.triangledown|A mark|shape.arrowup|A mark|shape.arrowdown|A mark|shape.circle|A mark|shape.cross|A mark|shape.xcross|A mark|shape.diamond|A mark|shape.square|A mark|shape.flag|A mark|shape.labelup|A label|shape.labeldown|A label
location.abovebar|Above the candle|location.belowbar|Below the candle|location.top|Top of the chart|location.bottom|Bottom of the chart|location.absolute|At the value itself
size.auto|Size|size.tiny|Size|size.small|Size|size.normal|Size|size.large|Size|size.huge|Size
hline.style_solid|Line style|hline.style_dashed|Line style|hline.style_dotted|Line style|line.style_solid|Line style|line.style_dashed|Line style|line.style_dotted|Line style|line.style_arrow_right|Line style
label.style_label_up|Label shape|label.style_label_down|Label shape|label.style_label_left|Label shape|label.style_label_right|Label shape|label.style_none|Text only
extend.none|No extension|extend.left|To the left|extend.right|To the right|extend.both|Both ways|xloc.bar_index|Placed by candle number|xloc.bar_time|Placed by time|yloc.price|At the price|yloc.abovebar|Above the candle|yloc.belowbar|Below the candle
position.top_left|Corner|position.top_center|Top|position.top_right|Corner|position.middle_left|Side|position.middle_center|Middle|position.middle_right|Side|position.bottom_left|Corner|position.bottom_center|Bottom|position.bottom_right|Corner
display.all|Shown everywhere|display.none|Hidden|alert.freq_once_per_bar|At most once a candle|alert.freq_once_per_bar_close|When the candle closes|alert.freq_all|Every time
math.pi|3.14159…|math.e|2.71828…|barmerge.gaps_off|Fills between values|barmerge.gaps_on|Leaves gaps|barmerge.lookahead_off|Use the confirmed higher-timeframe value at the end of its period|barmerge.lookahead_on|Use a previous higher-timeframe value such as close[1] to avoid future data|format.mintick|Round to the symbol tick size and keep trailing zeros|format.price|Price format|format.percent|Percent format|format.volume|Volume format`;
  const W = 'if|else|for|to|by|while|switch|and|or|not|true|false|na|var|varip|import|export|method|type|enum|int|float|bool|string|break|continue|series|simple|const'.split('|');
  const FN = new Map(), LIST = [];
  for (const l of F.trim().split('\n')) { const m = /^([\w.]+)\((.*)\)\|(.*)$/.exec(l), q = { n: m[1], k: 'fn', params: m[2] ? m[2].split(', ') : [], d: m[3] }; FN.set(q.n, q); LIST.push(q); }
  // Each function takes a zero-based trade index. Only closed trades have exits.
  const tradeInfo = {
    entry_id: 'Entry order ID',
    entry_comment: 'Entry comment or order ID',
    entry_price: 'Entry fill price',
    entry_bar_index: 'Chart bar where the entry filled',
    entry_time: 'Entry time in Unix milliseconds',
    size: 'Signed quantity, negative for shorts',
    commission: 'Commission allocated to this trade',
    profit: 'Profit or loss in account currency',
    profit_percent: 'Profit or loss as a percentage',
    max_runup: 'Largest favorable move in account currency',
    max_runup_percent: 'Largest favorable move as a percentage',
    max_drawdown: 'Largest adverse move in account currency',
    max_drawdown_percent: 'Largest adverse move as a percentage'
  };
  const exitInfo = {
    exit_id: 'Exit order ID',
    exit_comment: 'Exit comment or order ID',
    exit_price: 'Exit fill price',
    exit_bar_index: 'Chart bar where the exit filled',
    exit_time: 'Exit time in Unix milliseconds'
  };
  for (const kind of ['opentrades', 'closedtrades']) {
    const fields = kind === 'opentrades' ? tradeInfo : { ...tradeInfo, ...exitInfo };
    for (const [field, description] of Object.entries(fields)) {
      const n = 'strategy.' + kind + '.' + field;
      const q = { n, k: 'fn', params: ['trade_num'], d: description + '. Trade numbers start at 0.' };
      FN.set(n, q);
      LIST.push(q);
    }
  }
  for (const l of V.trim().split('\n')) { const p = l.split('|'); for (let i = 0; i < p.length; i += 2) LIST.push({ n: p[i], k: 'val', d: p[i + 1] }); }
  for (const n of W) LIST.push({ n, k: 'word', d: 'Pine word' });
  const bare = (p) => p.replace(/[[\]]/g, '');
  // the code before the caret with strings and comments blanked; `inside` when the caret is in one
  function blank(src) {
    // Preserve UTF-16 positions and newlines so caret ranges still index the draft.
    let inside = false;
    const text = src.replace(/\/\/[^\n]*|\/\*[\s\S]*?(\*\/|$)|("""|''')[\s\S]*?(\2|$)|(["'])(?:\\[^\n]|\n(?=[ \t])|(?!\4)[^\\\n])*(\4|\\?(?=\n|$))/g,
      (part, blockEnd, triple, tripleEnd, quote, quoteEnd, offset) => {
        if (offset + part.length === src.length) {
          inside = part.startsWith('//') || blockEnd === '' || tripleEnd === '' || !!quote && quoteEnd !== quote;
        }
        return part.replace(/[^\n]/g, ' ');
      });
    return {text, inside};
  }
  // names the script itself makes: variables, and its own functions with their parameters
  function own(src) {
    const t = blank(src).text, M = new Map(); let m; const fn = /^[ \t]*(?:export\s+|method\s+)*([A-Za-z_]\w*)\(([^()\n]*)\)\s*=>/gm, v = /(?:^|[\n,[])[ \t]*(?:(?:var|varip|const|simple|series)\s+)*(?:[A-Za-z_][\w.<>]*(?:\[\])?\s+)?([A-Za-z_]\w*)\s*=(?![=>])/g, tup = /^[ \t]*\[([\w\s,]+)\]\s*=/gm;
    while ((m = fn.exec(t))) M.set(m[1], { n: m[1], k: 'fn', own: 1, params: m[2].split(',').map((x) => x.replace(/=.*/, '').trim().split(/\s+/).pop()).filter(Boolean), d: 'Your function' });
    while ((m = tup.exec(t))) for (const n of m[1].split(',')) if (n.trim() && n.trim() !== '_' && !M.has(n.trim())) M.set(n.trim(), { n: n.trim(), k: 'val', own: 1, d: 'Yours' });
    for (const line of t.split('\n')) { v.lastIndex = 0; if (/^\s/.test(line) && /\(/.test(line.split('=')[0])) continue; if ((m = v.exec(line)) && !M.has(m[1]) && !W.includes(m[1])) M.set(m[1], { n: m[1], k: 'val', own: 1, d: 'Yours' }); }
    return M;
  }
  // Map keys and values return arrays. The dot supplies the array argument.
  const snapshotMethods = ['get','size','includes','indexof'].map(n => {
    const q = FN.get('array.' + n);
    return { ...q, n, params: q.params.slice(1) };
  });
  function snapshotTail(text) {
    const tail = /\)\s*\.\s*(\w*)$/.exec(text);
    if (!tail) return null;
    let depth = 1;
    for (let i = tail.index - 1; i >= 0; i--) {
      if (text[i] === ')') depth++;
      if (text[i] !== '(' || --depth) continue;
      const prefix = text.slice(0,i);
      const named = /(?:^|[^\w.])map\.(keys|values)\s*$/.test(prefix);
      if (!named && (!/\.(keys|values)\s*$/.test(prefix) || text.slice(i+1,tail.index).trim())) return null;
      return tail[1];
    }
    return null;
  }
  // the call the caret stands in: { n, params, at (the parameter being written, -1 when past the end), d }
  function scriptVersion(src) {
    const match = /^[ \t]*\/\/@version\s*=\s*(\d+)/m.exec(src);
    return match ? Number(match[1]) : 6;
  }
  function orderSignature(q, version) {
    if (version >= 6) return q;
    const params = q.params.slice();
    if (version === 5) return { ...q, namedOnly: ['when'] };
    else {
      if (q.n === 'strategy.entry' || q.n === 'strategy.order') {
        params[1] = 'long';
        params.splice(8, params.length, '[when]', '[alert_message]');
      } else if (q.n === 'strategy.exit') params.splice(13, params.length, '[when]', '[alert_message]');
      else if (q.n === 'strategy.close') params.splice(1, params.length, '[when]', '[comment]', '[qty]', '[qty_percent]', '[alert_message]');
      else if (q.n === 'strategy.close_all') params.splice(0, params.length, '[when]', '[comment]', '[alert_message]');
      else params.push('[when]');
    }
    return { ...q, params };
  }
  function signature(src, pos, mine) {
    const from = Math.max(0, pos - 4000), t = blank(src.slice(0, pos)).text.slice(from);
    let depth = 0;
    for (let i = t.length - 1; i >= 0; i--) {
      const c = t[i];
      if (c === ')' || c === ']') { depth++; continue; }
      if (c !== '(' && c !== '[') continue;
      if (depth) { depth--; continue; }
      if (c === '[') continue;
      const m = /([A-Za-z_][\w.]*)\s*$/.exec(t.slice(0, i));
      if (!m) continue;
      const method = snapshotTail(t.slice(0,i).trimEnd());
      let q = method !== null ? snapshotMethods.find(q => q.n === method) : FN.get(m[1]) || (mine || own(src)).get(m[1]);
      if (!q || !q.params) return null;
      if (/^strategy\.(entry|order|exit|close|close_all|cancel|cancel_all)$/.test(q.n)) q = orderSignature(q, scriptVersion(src));
      // Only top-level commas separate arguments. A nested call may have
      // its own named parameters, and a tuple can contain several commas.
      const params = q.params.map(bare), used = new Set();
      const named = /^\s*([A-Za-z_]\w*)\s*=(?!=|>)/;
      let start = i + 1, ordinal = 0;
      for (let j = start; j < t.length; j++) {
        const ch = t[j];
        if (ch === '(' || ch === '[') depth++;
        else if (ch === ')' || ch === ']') depth--;
        else if (ch === ',' && !depth) {
          const arg = named.exec(t.slice(start, j));
          used.add(arg ? arg[1] : params[ordinal]);
          ordinal++;
          start = j + 1;
        }
      }
      const current = t.slice(start), arg = named.exec(current);
      let at = arg ? params.indexOf(arg[1]) : -1;
      if (at < 0) at = params.findIndex(p => !used.has(p) || p === '…');
      const canName = /^\s*\w*$/.test(current) && !/^\s*=(?!=)/.test(src.slice(pos));
      // While editing an earlier slot, exclude names already supplied later
      // in this call. Never borrow arguments from the next statement.
      if (canName && pos < src.length) {
        const tail = blank(src.slice(pos, pos + 4000)).text;
        for (let j = 0; j < tail.length; j++) {
          const ch = tail[j];
          if (ch === '(' || ch === '[') depth++;
          else if (ch === ')' || ch === ']') { if (!depth) break; depth--; }
          else if (ch === ',' && !depth) {
            const later = named.exec(tail.slice(j + 1));
            if (later) used.add(later[1]);
          }
        }
      }
      return { ...q, at, open: i + from, used, canName };
    }
    return null;
  }
  // what could be meant at the caret: { from, items } or null. `all`: asked for with the keyboard, so an empty word is fine
  const beforeV6 = LIST.filter(q => q.n !== 'strategy.closedtrades.first_index');
  function availableNames(src) { return scriptVersion(src) < 6 ? beforeV6 : LIST; }
  function suggest(src, pos, all) {
    const b = blank(src.slice(0, pos)); if (b.inside) return null; if (/[\w]/.test(src[pos] || '')) return null;
    const method = snapshotTail(b.text.slice(-4000));
    if (method !== null) {
      const items = snapshotMethods.filter(q => q.n.startsWith(method.toLowerCase()));
      if (!items.length || (!all && items.some(q => q.n === method))) return null;
      return { from: pos - method.length, items };
    }
    const m = /(?:^|[^\w.])([A-Za-z_][\w.]*)$/.exec(' ' + b.text), w = m ? m[1] : ''; if (!w && !all) return null; if (/[\d)\]"']\s*\.\w*$/.test(b.text)) return null;
    const low = w.toLowerCase(), dot = low.includes('.'), mine = own(src.slice(0, Math.max(0, pos - w.length)) + src.slice(pos)), sig = signature(src, pos, mine), out = [], had = new Set(), add = (q, s) => { if (had.has(q.n + q.k)) return; had.add(q.n + q.k); out.push([s, q]); };
    if (sig?.canName && !dot) for (const p of sig.params.concat(sig.namedOnly || [])) { const n = bare(p); if (n !== '…' && !sig.used.has(n) && n.toLowerCase().startsWith(low)) add({ n: n + '=', k: 'arg', d: 'Parameter of ' + sig.n }, 0.5); }
    for (const q of [...mine.values(), ...availableNames(src)]) { const n = q.n.toLowerCase(), tail = n.slice(n.lastIndexOf('.') + 1); const s = n.startsWith(low) ? (q.own ? 0 : n.includes('.') && !dot ? 2 : 1) : !dot && low.length > 1 && tail.startsWith(low) ? 2.5 : 9; if (s < 9) add(q, q.n === 'barmerge.lookahead_on' ? s + 0.1 : s); }
    if (!all && w.length < 2 && !dot) return null; if (out.some(([, q]) => q.n === w)) { if (!all) return null; }
    out.sort((x, y) => x[0] - y[0] || x[1].n.length - y[1].n.length || (x[1].n < y[1].n ? -1 : 1)); return out.length ? { from: pos - w.length, items: out.slice(0, 40).map((x) => x[1]) } : null;
  }
  // the nearest known name to a mistyped one, or null (one or two letters off)
  function nearest(word, src) {
    const w = word.toLowerCase(), max = w.length < 4 ? 1 : 2; let best = null, bd = max + 1; if (w.length < 3) return null;
    for (const q of [...own(src).values(), ...availableNames(src)]) { const n = q.n.toLowerCase(); if (q.n === word || Math.abs(n.length - w.length) > max) continue; let a = Array.from({ length: n.length + 1 }, (_, i) => i), z = null;
      for (let i = 1; i <= w.length; i++) { const r = [i]; for (let j = 1; j <= n.length; j++) { let v = Math.min(a[j] + 1, r[j - 1] + 1, a[j - 1] + (w[i - 1] === n[j - 1] ? 0 : 1)); if (z && i > 1 && j > 1 && w[i - 1] === n[j - 2] && w[i - 2] === n[j - 1]) v = Math.min(v, z[j - 2] + 1); r.push(v); } z = a; a = r; }
      if (a[n.length] < bd) { bd = a[n.length]; best = q.n; } }
    return best;
  }
  // a mistake from the engine as the page shows it: { line, message, word, to } (`to`: the name that was probably meant)
  // A deliberate, undoable edit for pasted statements. Never rewrite source on Run.
  function splitStatements(src) {
    const masked = blank(src).text, eol = src.includes('\r\n') ? '\r\n' : '\n';
    let out = '', from = 0, depth = 0, indent = '';
    for (let i = 0; i < src.length; i++) {
      if (i === 0 || src[i-1] === '\n') indent = /^[ \t]*/.exec(src.slice(i))[0];
      const ch = masked[i];
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth = Math.max(0, depth-1);
      else if (ch === ';' && !depth) {
        out += src.slice(from, i);
        let next = i+1;
        while (src[next] === ' ' || src[next] === '\t') next++;
        if (next < src.length && !/[\r\n]/.test(src[next]) && !src.startsWith('//',next)) {
          out += eol + indent;
          from = next;
        } else from = i+1;
      }
    }
    return out + src.slice(from);
  }
  // Restrict inline-block repairs to unambiguous na guards and known statement forms.
  function expandGuards(src) {
    const eol = src.includes('\r\n') ? '\r\n' : '\n';
    const guard = /^([ \t]*)(if[ \t]+(?:not[ \t]+)?na\([ \t]*\w+[ \t]*\))([ \t]*:[ \t]*|[ \t]+)(?=\w+[ \t]*:=|(?:box|label|line)\.delete\()/gm;
    let out = '', from = 0;
    for (const m of blank(src).text.matchAll(guard)) {
      const at = m.index + m[1].length + m[2].length, next = at + m[3].length;
      if (src.slice(m.index,next) !== m[0]) continue;
      out += src.slice(from, at) + eol + m[1] + '    ';
      from = next;
    }
    return out + src.slice(from);
  }
  function fault(src, f) { if (!f) return null; const m = /^Unknown name "([^"]+)"|^([\w.]+) is not supported|^"([^"]+)" is not declared/.exec(f.message), word = m && (m[1] || m[2] || m[3]), l = src.split('\n')[f.line - 1]; const to = word && l != null && where(l, word) >= 0 ? nearest(word, src) : null; return { ...f, word: to ? word : null, to }; }
  const where = (line, word) => { for (let i = line.indexOf(word); i >= 0; i = line.indexOf(word, i + 1)) if (!/[\w.]/.test(line[i - 1] || '') && !/\w/.test(line[i + word.length] || '')) return i; return -1; };
  // code keys. Each gives { from, to, put, a, b }: replace from..to with `put`, then select a..b
  const span = (s, a, b) => { const f = s.lastIndexOf('\n', a - 1) + 1; let t = b > a && s[b - 1] === '\n' ? b - 1 : b; t = s.indexOf('\n', t); return [f, t < 0 ? s.length : t]; };
  function lines(s, a, b, fn) { const [f, t] = span(s, a, b), old = s.slice(f, t).split('\n'), now = fn(old), put = now.join('\n'); return { from: f, to: t, put, a: a === b ? Math.max(f, a + now[0].length - old[0].length) : f, b: a === b ? Math.max(f, a + now[0].length - old[0].length) : f + put.length }; }
  const comment = (s, a, b) => lines(s, a, b, (L) => { const full = L.filter((l) => l.trim()), off = full.length > 0 && full.every((l) => /^\s*\/\/(?!@)/.test(l)); return L.map((l) => (!l.trim() ? l : off ? l.replace(/^(\s*)\/\/ ?/, '$1') : '// ' + l)); });
  const indent = (s, a, b, back) => lines(s, a, b, (L) => L.map((l) => (back ? l.replace(/^(?: {1,4}|\t)/, '') : l.trim() ? '    ' + l : l)));
  function newline(s, a, b) { const f = s.lastIndexOf('\n', a - 1) + 1, l = s.slice(f, a), had = /^[ \t]*/.exec(l)[0], c = blank(s.slice(0, a)).text.slice(f).trim(), opens = /=>$/.test(c) || /^(?:(?:var|varip)\s+)?(?:[\w.<>\[\], ]+\s*:?=\s*)?(?:if|for|while|switch)\b/.test(c) || /^else\b/.test(c) || /^(?:export\s+)?type\s+\w+$/.test(c), put = '\n' + had + (opens ? '    ' : ''); return { from: a, to: b, put, a: a + put.length, b: a + put.length }; }
  // find and replace: where `q` stands in the source ({ cs: match case, word: whole words })
  function finds(s, q, o = {}) { if (!q) return []; const e = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), re = new RegExp(o.word ? `(?<![\\w])${e}(?![\\w])` : e, o.cs ? 'g' : 'gi'), out = []; let m; while ((m = re.exec(s))) out.push([m.index, m.index + m[0].length]); return out; }
  // every place in one edit, from the first to the last
  function swap(s, L, put) { if (!L.length) return null; const f = L[0][0], t = L[L.length - 1][1]; let out = '', i = f; for (const [a, b] of L) { out += s.slice(i, a) + put; i = b; } return { from: f, to: t, put: out, a: f, b: f + put.length }; }
  // the name at a place, for F2
  const nameAt = (s, i) => { const a = /[A-Za-z_]\w*$/.exec(s.slice(Math.max(0, i - 200), i)), b = /^\w*/.exec(s.slice(i, i + 200)), w = (a ? a[0] : '') + b[0]; return /^[A-Za-z_]/.test(w) ? w : ''; };
  // the bracket at the caret (the one before it first) and its partner: [a, b], or [a] when it has none; brackets in text and comments do not count
  function pair(src, pos) { const t = blank(src).text, O = '([{', C = ')]}', i = pos > 0 && (O + C).includes(t[pos - 1]) ? pos - 1 : pos < t.length && (O + C).includes(t[pos]) ? pos : -1; if (i < 0) return null; const d = O.includes(t[i]) ? 1 : -1, open = [];
    for (let k = i; k >= 0 && k < t.length; k += d) { const o = O.indexOf(t[k]), c = C.indexOf(t[k]); if (o < 0 && c < 0) continue; if (d > 0 ? o >= 0 : c >= 0) open.push(d > 0 ? o : c); else if (open.pop() !== (d > 0 ? c : o)) return [i]; if (!open.length) return [i, k]; } return [i]; }
  const doc = (q) => (q.params ? `${q.n}(${q.params.join(', ')})` : q.n);
  let made = 0;
  // the page part: a list at the caret, the call's help line and the first mistake under the editor. on(): false when the code is not Pine;
  // check(source): the engine's writing fault or null
  function attach(ta, host, on, check) {
    const D = ta.ownerDocument, id = 'pine-help-' + ++made, pop = D.createElement('div'), tip = D.createElement('p'), err = D.createElement('div'); let S = null, at = 0, hold = false, timer = 0, wrong = null;   // wrong: where the mistake stands [from, to]
    pop.className = 'pine-pop'; pop.id = id; pop.setAttribute('role', 'listbox'); pop.setAttribute('aria-label', 'Suggestions'); pop.setAttribute('popover', 'manual'); tip.className = 'pine-sig'; tip.hidden = true; host.after(tip); err.className = 'pine-err'; err.setAttribute('role', 'status'); tip.after(err); ta.parentElement.append(pop);
    ta.setAttribute('aria-autocomplete', 'list'); ta.setAttribute('aria-controls', id);
    const close = () => { if (!S) return; S = null; try { pop.hidePopover(); } catch (e) {} ta.removeAttribute('aria-activedescendant'); };
    const cv = D.createElement('canvas').getContext('2d');
    function place() { const c = getComputedStyle(ta), r = ta.getBoundingClientRect(), lh = parseFloat(c.lineHeight) || 19, head = ta.value.slice(0, S.from), nl = head.lastIndexOf('\n') + 1, tab = parseInt(c.tabSize, 10) || 8; let col = 0; for (const ch of head.slice(nl)) col += ch === '\t' ? tab - (col % tab) : 1;
      cv.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`; const x = r.left + parseFloat(c.borderLeftWidth) + parseFloat(c.paddingLeft) + col * cv.measureText('0').width - ta.scrollLeft, y = r.top + parseFloat(c.borderTopWidth) + parseFloat(c.paddingTop) + (head.split('\n').length - 1) * lh - ta.scrollTop;
      if (y < r.top - lh || y > r.bottom) { close(); return; } const w = pop.offsetWidth, h = pop.offsetHeight; pop.style.left = Math.max(8, Math.min(x - 8, innerWidth - w - 8)) + 'px'; pop.style.top = (y + lh + h + 8 < innerHeight || y - h - 4 < 8 ? y + lh + 2 : y - h - 4) + 'px'; }
    function mark() { [...pop.children].forEach((el, i) => { el.setAttribute('aria-selected', String(i === at)); if (i === at) { ta.setAttribute('aria-activedescendant', el.id); if (el.offsetTop < pop.scrollTop) pop.scrollTop = el.offsetTop; else if (el.offsetTop + el.offsetHeight > pop.scrollTop + pop.clientHeight) pop.scrollTop = el.offsetTop + el.offsetHeight - pop.clientHeight; } }); }
    function show(all) { const g = on() && ta.selectionStart === ta.selectionEnd ? suggest(ta.value, ta.selectionStart, all) : null; if (!g) { close(); return; } S = g; at = 0;
      pop.replaceChildren(...g.items.map((q, i) => { const el = D.createElement('div'), n = D.createElement('b'), d = D.createElement('span'); el.id = `${id}-${i}`; el.setAttribute('role', 'option'); el.dataset.k = q.k; n.textContent = q.n; d.textContent = q.d; el.append(n, d); el.title = doc(q); el.onpointerdown = (e) => { e.preventDefault(); take(i); }; return el; }));
      try { pop.showPopover(); } catch (e) {} pop.scrollTop = 0; place(); if (S) mark(); }
    function take(i) { const q = S && S.items[i]; if (!q) return; const from = S.from, end = ta.selectionStart, call = q.k === 'fn' && ta.value[end] !== '(', put = q.n + (call ? '()' : ''); close(); ta.focus(); ta.setSelectionRange(from, end); hold = true;
      // insertText keeps the browser's own undo; setRangeText is the fallback
      let ok = false; try { ok = D.execCommand('insertText', false, put); } catch (e) {} if (!ok) { ta.setRangeText(put, from, end, 'end'); ta.dispatchEvent(new Event('input', { bubbles: true })); } hold = false;
      if (call && q.params.length) { const c = from + put.length - 1; ta.setSelectionRange(c, c); } help(); }
    function help() { const g = on() ? signature(ta.value, ta.selectionStart) : null; tip.hidden = !g; if (!g) { tip.replaceChildren(); return; } const out = [D.createTextNode(g.n + '(')]; g.params.forEach((p, i) => { if (i) out.push(D.createTextNode(', ')); if (i === g.at) { const b = D.createElement('b'); b.textContent = p; out.push(b); } else out.push(D.createTextNode(p)); }); const d = D.createElement('span'); d.textContent = g.d; tip.replaceChildren(...out, D.createTextNode(')'), d); }
    // one edit the browser can undo; setRangeText is the fallback
    function edit(q) { ta.focus(); ta.setSelectionRange(q.from, q.to); hold = true; let ok = false; try { ok = q.put ? D.execCommand('insertText', false, q.put) : D.execCommand('delete'); } catch (e) {} if (!ok) { ta.setRangeText(q.put, q.from, q.to, 'end'); ta.dispatchEvent(new Event('input', { bubbles: true })); } hold = false; ta.setSelectionRange(q.a, q.b); help(); }
    const caret = () => ta.value.slice(0, ta.selectionStart).split('\n').length;
    // the first mistake, once the typing rests; a line still being written gets longer
    function look(late) { clearTimeout(timer); const src = ta.value; if (!check || !on() || !src.trim() || src.length > 60000) { err.replaceChildren(); return; }
      timer = setTimeout(() => { if (ta.value !== src || !ta.isConnected) return; let f = null; try { f = fault(src, check(src)); } catch (e) {} if (f && !late && D.activeElement === ta && caret() === f.line) { timer = setTimeout(() => { if (ta.value === src) say(f); }, 1600); return; } say(f); }, 700); }
    function say(f) { wrong = null; later(); if (!f) { err.replaceChildren(); return; } const go = D.createElement('button'), t = D.createElement('span'), start = ta.value.split('\n').slice(0, f.line - 1).reduce((n, l) => n + l.length + 1, 0), line = ta.value.split('\n')[f.line - 1] || ''; go.type = 'button'; go.textContent = 'Line ' + f.line; go.setAttribute('aria-label', 'Go to line ' + f.line); t.textContent = f.message + '.';
      { const i = f.word ? where(line, f.word) : -1, k = i < 0 ? line.length - line.trimStart().length : i; wrong = [start + k, start + (i < 0 ? Math.max(k + 1, blank(line).text.trimEnd().length) : i + f.word.length)]; }
      go.onclick = () => { ta.focus(); ta.setSelectionRange(start, start + line.length); ta.scrollTop = Math.max(0, (f.line - 1) * (parseFloat(getComputedStyle(ta).lineHeight) || 19) - ta.clientHeight / 3); }; err.replaceChildren(go, t);
      if (f.message.startsWith('Unexpected ')) {
        const source = ta.value, split = f.message.startsWith('Unexpected ";"');
        const put = split ? splitStatements(source) : expandGuards(source);
        if (put !== source) {
          const fix = D.createElement('button');
          fix.type = 'button'; fix.textContent = split ? 'Split statements' : 'Indent if bodies';
          fix.title = split ? 'Split semicolon-separated statements throughout this draft' : 'Indent assignments and drawing deletions after inline na checks';
          fix.onclick = () => {
            if (ta.value !== source || !on()) return;
            edit({from:0,to:source.length,put,a:start,b:start}); look(true);
          };
          err.append(fix);
        }
      }
      if (f.to) { const fix = D.createElement('button'); fix.type = 'button'; fix.textContent = 'Change to ' + f.to; fix.onclick = () => { const i = where(line, f.word); if (i >= 0) edit({ from: start + i, to: start + i + f.word.length, put: f.to, a: start + i + f.to.length, b: start + i + f.to.length }); look(true); }; err.append(fix); } }
    // find and replace: Ctrl+F, Ctrl+H, F2 on a name, F3 and Shift+F3
    const bar = D.createElement('div'); bar.className = 'pine-find'; bar.hidden = true; bar.setAttribute('role', 'search'); bar.setAttribute('aria-label', 'Find in the code');
    bar.innerHTML = '<label><span>Find</span><input type="text" data-f="q" autocomplete="off" autocapitalize="off" spellcheck="false"></label><span class="n" role="status"></span><span class="b"><button type="button" data-f="prev" aria-label="Previous match" title="Shift+Enter">↑</button><button type="button" data-f="next" aria-label="Next match" title="Enter">↓</button><button type="button" data-f="cs" aria-pressed="false" aria-label="Match capital letters" title="Match capital letters">Aa</button><button type="button" data-f="word" aria-pressed="false">Whole word</button></span><label><span>Replace with</span><input type="text" data-f="r" autocomplete="off" autocapitalize="off" spellcheck="false"></label><span class="b"><button type="button" data-f="one">Replace</button><button type="button" data-f="all">Replace all</button><button type="button" data-f="x" aria-label="Close find">×</button></span>'; host.before(bar);
    const f$ = (k) => bar.querySelector(`[data-f="${k}"]`), opt = () => ({ cs: f$('cs').getAttribute('aria-pressed') === 'true', word: f$('word').getAttribute('aria-pressed') === 'true' }), all = () => finds(ta.value, f$('q').value, opt()); let hit = null;
    // the place in use, drawn over the code: a field without the focus does not show its own selection
    const spot = D.createElement('i'); spot.className = 'pine-hit'; spot.hidden = true; spot.setAttribute('aria-hidden', 'true'); ta.parentElement.append(spot);
    // lays `el` over the characters from..to of one line (`wide`: over the whole line)
    function lay(el, from, to, wide) { const c = getComputedStyle(ta), lh = parseFloat(c.lineHeight) || 19, head = ta.value.slice(0, from), len = to - from, tab = parseInt(c.tabSize, 10) || 8, pad = parseFloat(c.paddingLeft); let col = 0; for (const ch of head.slice(head.lastIndexOf('\n') + 1)) col += ch === '\t' ? tab - (col % tab) : 1;
      cv.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`; const w = cv.measureText('0').width, x0 = wide ? pad - 4 : pad + col * w - ta.scrollLeft, x = Math.max(x0, pad - 4), y = parseFloat(c.paddingTop) + (head.split('\n').length - 1) * lh - ta.scrollTop, end = wide ? ta.clientWidth : Math.min(x0 + len * w, ta.clientWidth); el.hidden = y < 0 || y + lh > ta.clientHeight || end <= x;
      el.style.left = ta.offsetLeft + ta.clientLeft + x - 1 + 'px'; el.style.top = ta.offsetTop + ta.clientTop + y + 'px'; el.style.width = end - x + 2 + 'px'; el.style.height = lh + 'px'; }
    const paintSpot = () => { if (!hit || bar.hidden) spot.hidden = true; else lay(spot, hit[0], hit[1]); };
    // the caret's line, the pair of brackets it stands at, and the mistake: marks over the code, seen only
    const mk = (cls) => { const el = D.createElement('i'); el.className = cls; el.hidden = true; el.setAttribute('aria-hidden', 'true'); ta.parentElement.append(el); return el; }, row = mk('pine-row'), bad = mk('pine-bad'), B = [mk('pine-pair'), mk('pine-pair')]; let frame = 0;
    function marks() { frame = 0; const v = ta.value, a = ta.selectionStart, one = a === ta.selectionEnd && D.activeElement === ta && !!v; if (one) lay(row, a, a, true); else row.hidden = true;
      const q = one && on() && v.length <= 60000 ? pair(v, a) : null; B.forEach((el, i) => { if (q && q[i] !== undefined) { el.classList.toggle('alone', q.length < 2); lay(el, q[i], q[i] + 1); } else el.hidden = true; }); if (wrong && on()) lay(bad, wrong[0], wrong[1]); else bad.hidden = true; }
    const later = () => { if (!frame) frame = requestAnimationFrame(marks); }; D.addEventListener('selectionchange', () => { if (D.activeElement === ta) later(); }); for (const k of ['input', 'scroll', 'focus', 'blur', 'click', 'keyup']) ta.addEventListener(k, later, { passive: true }); addEventListener('resize', later);
    ta.addEventListener('scroll', paintSpot, { passive: true }); addEventListener('resize', paintSpot);
    const told = (t) => { bar.querySelector('.n').textContent = t; };
    function count(L = all()) { paintSpot(); const i = hit ? L.findIndex((h) => h[0] === hit[0] && h[1] === hit[1]) : -1; told(!f$('q').value ? '' : !L.length ? 'Not found' : i < 0 ? `${L.length} found` : `${i + 1} of ${L.length}`); for (const k of ['prev', 'next', 'one', 'all']) f$(k).disabled = !L.length || (ta.readOnly && (k === 'one' || k === 'all')); }
    // shows a place and selects it; the caret stays in the find field
    function reveal(h) { hit = h; ta.setSelectionRange(h[0], h[1]); const c = getComputedStyle(ta), lh = parseFloat(c.lineHeight) || 19, head = ta.value.slice(0, h[0]), row = head.split('\n').length - 1, y = row * lh; if (y < ta.scrollTop + lh || y > ta.scrollTop + ta.clientHeight - 3 * lh) ta.scrollTop = Math.max(0, y - ta.clientHeight / 3); cv.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`; const x = (h[1] - head.lastIndexOf('\n')) * cv.measureText('0').width; ta.scrollLeft = x > ta.clientWidth - 60 ? x - ta.clientWidth / 2 : 0; }
    // from the place in use, or the caret: the next one, round the end; step 0 keeps the one it stands on
    function move(step) { const L = all(); if (!L.length) { hit = null; count(L); return; } const at0 = ta.selectionStart; let i; if (step < 0) { i = L.length - 1; while (i >= 0 && L[i][0] >= at0) i--; if (i < 0) i = L.length - 1; } else { i = L.findIndex((h) => (step ? h[0] > at0 || (h[0] === at0 && !(hit && hit[0] === at0)) : h[0] >= at0)); if (i < 0) i = 0; } reveal(L[i]); count(L); }
    function find(k = 'q', word = '') { close(); const sel = ta.value.slice(ta.selectionStart, ta.selectionEnd), q = word || (sel && !sel.includes('\n') && sel.length < 200 ? sel : ''); if (word) { f$('cs').setAttribute('aria-pressed', 'true'); f$('word').setAttribute('aria-pressed', 'true'); f$('r').value = word; } if (q) f$('q').value = q; if (word) { const h = finds(ta.value, word, opt()).find((x) => x[0] <= ta.selectionStart && x[1] >= ta.selectionStart); if (h) ta.setSelectionRange(h[0], h[0]); } bar.hidden = false; hit = null; if (f$('q').value) move(0); else count(); const el = f$(k); el.focus(); el.select(); }
    function shut() { if (bar.hidden) return; bar.hidden = true; hit = null; paintSpot(); ta.focus(); }
    const change = (q, el) => { if (!q) return; edit(q); el.focus(); };
    bar.addEventListener('input', (e) => { e.stopPropagation(); if (e.target === f$('q')) { hit = null; move(0); } });
    bar.addEventListener('click', (e) => { const el = e.target.closest('button'), k = el && el.dataset.f; if (!k) return; if (k === 'x') shut(); else if (k === 'prev') move(-1); else if (k === 'next') move(1); else if (k === 'cs' || k === 'word') { el.setAttribute('aria-pressed', String(el.getAttribute('aria-pressed') !== 'true')); hit = null; move(0); }
      else if (k === 'one') { if (!hit) { move(0); return; } const put = f$('r').value, h = hit; change({ from: h[0], to: h[1], put, a: h[0] + put.length, b: h[0] + put.length }, el); hit = null; move(0); }
      else if (k === 'all') { const L = all(); change(swap(ta.value, L, f$('r').value), el); hit = null; count(); told(`${L.length} replaced`); } });
    bar.addEventListener('keydown', (e) => { if (e.isComposing) return; const key = e.key.toLowerCase(); if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shut(); } else if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); e.stopPropagation(); if (e.target === f$('r')) f$('one').click(); else move(e.shiftKey ? -1 : 1); } else if (e.key === 'F3') { e.preventDefault(); move(e.shiftKey ? -1 : 1); } else if ((e.ctrlKey || e.metaKey) && !e.altKey && key === 'f') { e.preventDefault(); e.stopPropagation(); f$('q').focus(); f$('q').select(); } });
    ta.addEventListener('input', () => { if (!bar.hidden) { hit = null; count(); } });
    ta.addEventListener('keydown', (e) => { if (e.isComposing || e.altKey) return; const c = e.ctrlKey || e.metaKey, key = e.key.toLowerCase(); let k = null, w = ''; if (c && !e.shiftKey && key === 'f') k = 'q'; else if (e.ctrlKey && !e.shiftKey && key === 'h') k = 'r'; else if (!c && e.key === 'F2' && (w = nameAt(ta.value, ta.selectionStart))) k = 'r'; else if (!c && e.key === 'F3' && !bar.hidden) { e.preventDefault(); move(e.shiftKey ? -1 : 1); return; } else if (e.key === 'Escape' && !S && !bar.hidden) { e.preventDefault(); e.stopImmediatePropagation(); shut(); return; } if (k) { e.preventDefault(); e.stopPropagation(); find(k, w); } });
    ta.addEventListener('input', () => { wrong = null; err.replaceChildren(); look(); if (hold) return; show(false); help(); });
    ta.addEventListener('keyup', (e) => { if (/^(Arrow|Home|End|Page)/.test(e.key) && !S) help(); }); ta.addEventListener('click', () => { close(); help(); });
    ta.addEventListener('scroll', () => { if (S) place(); }); ta.addEventListener('blur', close); addEventListener('resize', close);
    ta.addEventListener('keydown', (e) => {
      if (e.isComposing) return; if ((e.ctrlKey || e.metaKey) && (e.key === ' ' || e.code === 'Space')) { e.preventDefault(); show(true); return; }
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === '/' || e.code === 'Slash') && on()) { e.preventDefault(); e.stopPropagation(); close(); edit(comment(ta.value, ta.selectionStart, ta.selectionEnd)); return; }
      if (!S && on() && !e.ctrlKey && !e.metaKey && !e.altKey) { const a = ta.selectionStart, b = ta.selectionEnd;
        if (e.key === 'Enter' && !e.shiftKey) { const q = newline(ta.value, a, b); if (q.put !== '\n') { e.preventDefault(); e.stopPropagation(); edit(q); } return; }
        if (e.key === 'Tab' && ta.value.slice(a, b).includes('\n')) { e.preventDefault(); e.stopPropagation(); edit(indent(ta.value, a, b, e.shiftKey)); return; } }
      if (!S || e.ctrlKey || e.metaKey || e.altKey) return; const n = S.items.length, step = { ArrowDown: 1, ArrowUp: -1, PageDown: 6, PageUp: -6 }[e.key];
      if (step) { at = Math.abs(step) === 1 ? (at + step + n) % n : Math.max(0, Math.min(n - 1, at + step)); mark(); } else if ((e.key === 'Enter' || e.key === 'Tab') && !e.shiftKey) take(at); else if (e.key === 'Escape') close(); else { if (/^(ArrowLeft|ArrowRight|Home|End)$/.test(e.key)) close(); return; }
      e.preventDefault(); e.stopPropagation(); });
    return { find, close, help: () => { close(); help(); wrong = null; later(); err.replaceChildren(); look(true); } };
  }
  return { expandGuards, splitStatements, suggest, signature, nearest, fault, comment, indent, newline, finds, swap, nameAt, pair, attach, LIST, FN };
}));
