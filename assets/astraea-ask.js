/* Astraea's "ask" (22 Dec 2026, owner: "smarter and useful and more organised ... provides quality outcomes"). It reads a request in
   plain words on this device, with no language model: test a rule, change the setup, compare markets / timeframes / rules, improve the
   last test, and answer questions about it from its own trades.
   Two promises: it never quietly drops part of a request (words it cannot act on are named and nothing runs), and every result is
   judged on the candles held back and on how many versions were tried. Pure functions: tests/astraea-ask.test.mjs runs them offline. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports, ST = node ? require('./cp-strategy.js') : root.CPSTRAT;
  if (!ST) return;
  var M = { xau: ['Gold', 'gold|xau ?/?usd|xau'], xag: ['Silver', 'silver|xag ?/?usd|xag'], nas100: ['Nasdaq 100', 'nasdaq(?: ?100)?|nas ?100|us ?100|ustec|nq'],
    spx500: ['S&P 500', 's ?& ?p(?: ?500)?|sp ?500|spx(?: ?500)?|us ?500'], us30: ['Dow 30', 'dow(?: jones)?(?: ?30)?|us ?30'], de40: ['DAX 40', 'dax(?: ?40)?|de ?40|ger ?40'],
    uk100: ['FTSE 100', 'ftse(?: ?100)?|uk ?100'], wtico: ['WTI oil', 'crude(?: oil)?|wti(?: oil)?|oil'], eurusd: ['EUR/USD', 'eur ?/?usd|euro'], gbpusd: ['GBP/USD', 'gbp ?/?usd|cable'],
    usdjpy: ['USD/JPY', 'usd ?/?jpy'], audusd: ['AUD/USD', 'aud ?/?usd'], usdcad: ['USD/CAD', 'usd ?/?cad'], usdchf: ['USD/CHF', 'usd ?/?chf'], nzdusd: ['NZD/USD', 'nzd ?/?usd'],
    eurjpy: ['EUR/JPY', 'eur ?/?jpy'], gbpjpy: ['GBP/JPY', 'gbp ?/?jpy'] };
  var FRAMES = ['1m', '5m', '15m', '1h', '4h', '1d'], FX = ['eurusd', 'gbpusd', 'usdjpy', 'audusd', 'usdcad', 'usdchf', 'nzdusd', 'eurjpy', 'gbpjpy'], IDX = ['nas100', 'spx500', 'us30', 'de40', 'uk100'];
  var FRAME_RE = '(?:(1|5|15) ?-?(?:minutes?|mins?|m)|m(1|5|15)|(1|4) ?-?(?:hours?|hrs?|h)|h(1|4)|(hourly)|(daily|1 ?-?days?|1d|d1))';
  var frameOf = function (m) { return m[1] || m[2] ? (m[1] || m[2]) + 'm' : m[3] || m[4] ? (m[3] || m[4]) + 'h' : m[5] ? '1h' : '1d'; };
  // what each rule is called; the more particular names first
  var RULE = [
    // the 18 rules of 22 Dec 2026, before the plain "breakout" and "averages" so their own names win
    ['supertrend', /\bsuper ?trend(?: flips?)?\b/], ['keltner', /\bkeltner(?: channels?| bands?)?(?: break ?outs?)?\b/], ['squeeze', /\b(?:volatility |bollinger |ttm )?squeezes?(?: release| break ?outs?)?\b/], ['stoch', /\bstoch(?:astics?)?(?: reversals?)?\b/], ['cci', /\bcci(?: reversals?)?\b/],
    ['adx', /\b(?:adx|dmi|di)(?: cross(?:es|over)?)?\b/], ['psar', /\b(?:parabolic(?: sar)?|psar|sar)(?: flips?)?\b/], ['ichimoku', /\bichimoku(?: clouds?)?(?: cross(?:es|over)?)?\b/], ['heikin', /\bheikin[ -]?ashi(?: candles?| flips?| change)?\b/], ['inside', /\binside (?:bars?|candles?|days?)(?: break ?outs?)?\b/],
    ['pin', /\b(?:pin ?bars?|hammers?|shooting stars?)(?: rejections?| reversals?)?\b/], ['nr', /\b(?:nr ?[47]|narrow(?:est)? range)(?: break ?outs?)?\b/], ['pullback', /\b(?:trend )?pull ?backs?(?: to the (?:ema|average))?\b/], ['prevday', /\b(?:breaks? of (?:the )?)?(?:(?:previous|prior|prev|yesterday'?s?|last) ?(?:day)?'?s? (?:high(?:s)?(?: (?:and|or|\/) lows?)?|low)|pdh|pdl)(?: break ?outs?| breaks?)?\b/],
    ['asia', /\b(?:asian?|tokyo)(?: session)? (?:range|box)(?: break ?outs?)?\b|\blondon break ?outs?\b/], ['stretch', /\b(?:mean reversion|stretched|over ?extended|reversion)\b/], ['momentum', /\b(?:momentum|rate of change|roc)\b/], ['soldiers', /\b(?:(?:three|3) (?:white |black )?(?:soldiers|crows|candles in a row)|soldiers)\b/],
    ['sequence', /\b(?:m15 tap(?:,? m5 engulf(?:,? m1 break)?)?|tap engulf break|sequence)\b/], ['engulffail', /\b(?:engulf(?:ing|ings)? ?(?:failures?|fails?|failed)|failed engulf(?:ing)?s?|ef)\b/],
    ['engulf', /\b(?:body engulf(?:ing)?|engulf(?:ing|ings|s)?(?: candles?| patterns?)?|eg)\b/], ['sweep', /\b(?:liquidity sweeps?(?: and reclaim)?|sweeps?(?: and reclaim)?|turtle soup|stop hunts?|liquidity grabs?)\b/],
    ['macd', /\bmacd(?: cross(?:es|over)?)?(?: signal)?\b/], ['bb', /\bbollinger(?: bands?)?(?: returns?)?\b|\bbbands?\b|\bbb\b/], ['rsi', /\brsi\b(?: reversals?)?/],
    ['donch', /\b(?:donchian(?: channel)?(?: breakouts?)?|turtle|(?:range |high |new high )?break ?outs?|breaks?)\b/],
    ['cross', /\b(?:golden cross|death cross|(?:(?:two|2) )?(?:(?:exponential|simple) )?(?:moving )?averages?(?: cross(?:es|over|overs|ing)?)?|(?:ema|sma|ma)s?(?: cross(?:es|over|overs|ing)?)?|cross ?overs?)\b/]];
  var LABEL = { cross: 'averages cross', rsi: 'RSI reversal', macd: 'MACD cross', bb: 'Bollinger return', donch: 'breakout', engulf: 'engulfing', engulffail: 'engulfing failure', sweep: 'liquidity sweep', supertrend: 'Supertrend', keltner: 'Keltner breakout', squeeze: 'squeeze release', stoch: 'Stochastic reversal', cci: 'CCI reversal', adx: 'ADX cross', psar: 'Parabolic SAR', ichimoku: 'Ichimoku cross', heikin: 'Heikin-Ashi flip', inside: 'inside bar', pin: 'pin bar', nr: 'narrow range', pullback: 'pullback', prevday: 'previous day high low', asia: 'Asian range', stretch: 'mean reversion', momentum: 'momentum', soldiers: 'three soldiers', sequence: 'M15-M5-M1 sequence' };
  var ruleName = function (k) { return ST.RULES[k] ? ST.RULES[k].name : k === 'python' ? 'your Python rule' : 'your strategy'; }, name = function (k) { return M[k] ? M[k][0] : k; };
  // words that carry no instruction; anything else left over is named to the reader and stops the run
  var FILLER = new Set(('a an the this that these those it its my me i we you your our us please can could would will shall do does did is are was be been and or with on in at of for to from by as using use used if then than so just now ' +
    'test tests testing tested backtest backtests backtesting try run runs running simulate check show see tell give want like need let lets make set change switch put adjust keep move compare comparison versus vs against between which what whats how hows ' +
    'best better works work working perform performs performance good most strongest worst strategy strategies rule rules system setup idea signal signals entry entries trade trades trading market markets timeframe timeframes time frame frames chart charts candle candles bars pattern ' +
    'new same again also instead only all every each both across over last latest past historical history data result results price period length percent per ratio reward risk level levels one two three some different various other others about out up ok okay hey hi go first after when where buy sell buys sells long short longs shorts ways way but than price higher lower high low goes go back happens happen please rank sort best again time side sides comes come coming closes returns price\'s').split(' '));

  function norm(text) { return ' ' + String(text || '').toLowerCase().replace(/[’‘]/g, "'").replace(/[“”"]/g, ' ').replace(/(\d),(\d{3})\b/g, '$1$2').replace(/[?!]+/g, ' ').replace(/\.(?!\d)/g, ' ').replace(/,/g, ' ').replace(/\s+/g, ' ') + ' '; }

  // read the settings out of a sentence. rest = what was not understood
  function read(text) {
    var q = norm(text), s = {}, notes = [], bad = [], markets = [], frames = [], rules = [], p = {}, m, tuned = {};
    var take = function (re, fn) { var hit = false; q = q.replace(re, function () { var a = arguments; if (fn(a) === false) return a[0]; hit = true; return ' '; }); return hit; };
    var num = function (k, v, lo, hi, what) { v = +v; if (!isFinite(v) || v < lo || v > hi) bad.push(what + ' must be between ' + lo + ' and ' + hi); else s[k] = v; };
    // a distance in pips or points cannot be set: the stop is in ATR, the target in R
    take(/\b(?:stop|sl|target|tp|take profit|stop loss)(?: loss)?(?: (?:of|at|is|to))? \d+(?:\.\d+)? ?(?:pips?|points?|ticks?|dollars?|\$)|\b\d+(?:\.\d+)? ?(?:pips?|points?|ticks?) (?:stop|sl|target|tp)\b/g, function (a) { bad.push('“' + a[0].trim() + '”: the stop is set in ATR (“stop 1.5 ATR”) and the target in R (“target 2R”), not in pips'); });
    take(/\b(?:with|using|only with|follow(?:ing)?|along)?(?: the)? ?(15 ?m(?:in(?:ute)?)?|m15|1 ?h(?:our)?|h1|hourly|4 ?h(?:our)?|h4) trend(?: filter| only)?\b|\btrend(?: filter)?(?: on| of| from)?(?: the)? (15 ?m(?:in(?:ute)?)?|m15|1 ?h(?:our)?|h1|4 ?h(?:our)?|h4)\b/g, function (a) { var t = a[1] || a[2]; s.trend = /15/.test(t) ? '900' : /4/.test(t) ? '14400' : '3600'; });
    take(/\b(?:no|without(?: the| a)?) trend(?: filter)?\b|\btrend(?: filter)? off\b/g, function () { s.trend = '0'; });
    take(/\b(?:(?:move |moving )?(?:the |my )?stop to )?(?:break[ -]?even|be)(?: stop)?(?: at| after)? (\d+(?:\.\d+)?) ?r\b/g, function (a) { num('beR', a[1], 0, 10, 'Break-even'); });
    take(/\btrail(?:ing)?(?: stop)?(?: of| at| by)? (\d+(?:\.\d+)?)(?: ?x)? ?(?:atrs?)?\b/g, function (a) { num('trailK', a[1], 0, 10, 'The trailing stop'); });
    take(/\b(?:stop(?: loss)?|sl)(?: (?:of|at|is|was|were|to))? (\d+(?:\.\d+)?)(?: ?[x×*])? ?(?:atrs?)\b|\b(\d+(?:\.\d+)?)(?: ?[x×*])? ?(?:atrs?) (?:stop(?: loss)?|sl)\b|\b(?:stop(?: loss)?|sl)(?: (?:of|at|to))? (\d+(?:\.\d+)?)(?= )/g, function (a) { num('stopK', a[1] || a[2] || a[3], 0.3, 10, 'The stop (in ATR)'); });
    take(/\b(\d+(?:\.\d+)?)(?: ?x)? ?atr trail(?:ing)?(?: stop)?\b/g, function (a) { num('trailK', a[1], 0, 10, 'The trailing stop'); });
    // "buy gold when ..." asks for buys only
    var way = /^ (?:please )?(?:test |try )?(buy|go long|long|sell|go short|short)\b.*\b(?:when|if|after|once)\b/.exec(q); if (way) s.side = /buy|long/.test(way[1]) ? 'long' : 'short';
    // "Long EMA 9/21 cross" and "EMA 9/21 long" name the side too; "buys and sells" is read further down
    var lead = /^ (?:please )?(?:test |try |back ?test |draft )?(?:an? )?(long|short|buy|sell)(?! ?(?:term|and|or|vs|versus|\/))\b/.exec(q), tail = / (long|short)(?: side)? $/.exec(q); if (!s.side && (lead || tail) && !/\b(?:both|longs? (?:and|or|vs|versus) shorts?|shorts? (?:and|or|vs|versus) longs?|buys? (?:and|or) sells?)\b|\bbuy\b.*\bsell\b|\blong\b.*\bshort\b/.test(q)) s.side = /long|buy/.test((lead || tail)[1]) ? 'long' : 'short';
    take(/\b(?:target|tp|take profit|rr|r:r|risk[ -](?:to[ -])?reward|reward)?(?: (?:of|at|is|to))? ?1 ?: ?(\d+(?:\.\d+)?)\b/g, function (a) { num('targetR', a[1], 0.3, 20, 'The target (in R)'); });
    take(/\b(?:target|tp|take profit|rr)(?: (?:of|at|is|was|were|to))? (\d+(?:\.\d+)?) ?r?\b|\b(\d+(?:\.\d+)?) ?r(?: (?:target|tp|take profit))?\b/g, function (a) { num('targetR', a[1] || a[2], 0.3, 20, 'The target (in R)'); });
    take(/\brisk(?:ing)?(?: per trade)?(?: (?:of|at|is|to))? (\d+(?:\.\d+)?) ?(?:%|percent)(?: (?:a|per) trade)?|\b(\d+(?:\.\d+)?) ?(?:%|percent) risk(?: (?:a|per) trade)?\b/g, function (a) { num('riskPct', a[1] || a[2], 0.1, 5, 'Risk'); });
    take(/\b(?:hold(?:ing)? out|held out|unseen|out of sample)(?: of)? (\d+) ?%/g, function (a) { num('oos', a[1], 10, 60, 'The held-back part'); });
    take(/\b(?:cost|costs|fees?)(?: (?:of|at|is|to))? (\d+(?:\.\d+)?) ?%(?: of (?:the )?risk)?/g, function (a) { num('costPct', a[1], 0, 100, 'Cost'); });
    take(/\bspread(?: (?:of|at|is|to))? (\d+(?:\.\d+)?)(?: points?)?/g, function (a) { num('spreadPts', a[1], 0, 1e6, 'The spread'); });
    take(/\b(?:exit|close|leave|out|hold|max(?:imum)?(?: hold)?|time stop)(?: (?:of|at|after|for|max|up to))* (\d+) (?:candles?|bars?)\b/g, function (a) { num('maxBars', a[1], 1, 1000, 'The time limit'); });
    take(/\b(?:since|from) 2020\b/g, function () { s.candles = 'since2020'; });
    if (!/\b\d+ (?:candle|bar)s? (?:break|donch|sweep|range|high|low)/.test(q)) take(/\b(?:last |past |over |on )?(\d+(?:\.\d+)?)(k)? (?:candles?|bars?)\b/g, function (a) {
      var n = +a[1] * (a[2] ? 1000 : 1), have = [1000, 2000, 5000, 10000, 20000], near = have.find(function (x) { return x >= n; }) || 20000; if (n < 200) return false;
      s.candles = String(near); if (near !== n) notes.push('candles set to ' + near.toLocaleString('en-US') + ' (the nearest choice to ' + n.toLocaleString('en-US') + ')'); });
    take(/\b(?:buys? only|longs? only|only (?:buys?|longs?|go long)|long side(?: only)?|just (?:buys|longs))\b/g, function () { s.side = 'long'; });
    take(/\b(?:sells? only|shorts? only|only (?:sells?|shorts?|go short)|short side(?: only)?|just (?:sells|shorts))\b/g, function () { s.side = 'short'; });
    take(/\b(?:both ways|both sides|both directions|(?:longs?|buys?) and (?:shorts?|sells?))\b/g, function () { s.side = 'both'; });
    take(/\b(limit|stop|market) (?:entry|entries|orders?)\b/g, function (a) { s.entryType = a[1]; });
    // the rules' own numbers, read before the timeframes so "20 candle breakout" is not a period of time
    take(/\bgolden cross\b|\bdeath cross\b/g, function () { rules.push('cross'); p.cross = { fast: 50, slow: 200 }; });
    take(/\bfast(?: average| ema| ma)?(?: of| at)? (\d{1,3})(?: and| with|\/)? slow(?: average| ema| ma)?(?: of| at)? (\d{1,3})\b(?: (?:moving )?averages?(?: cross(?:es|over|ing)?)?| (?:ema|ma) cross(?:es|over|ing)?)?/g, function (a) {
      if (+a[1] < 2 || +a[1] > 200 || +a[2] < 3 || +a[2] > 400 || +a[1] >= +a[2]) { bad.push('the fast average must be 2 to 200 and shorter than the slow one (3 to 400)'); return; } rules.push('cross'); p.cross = { fast: +a[1], slow: +a[2] }; });
    take(/\b(?:(?:break ?outs?|breaks?|breaking)(?: (?:of|above|below|over))? )(?:the )?(?:last |past |previous )?(\d{1,3})(?:[- ](?:candles?|bars?|periods?))?(?:'s)? (?:highs?|lows?)(?: (?:and|or) (?:highs?|lows?))?\b/g, function (a) { if (+a[1] < 3 || +a[1] > 300) { bad.push('the look-back must be 3 to 300 candles'); return; } rules.push('donch'); p.donch = { n: +a[1] }; });
    take(/\b(\d{1,3})(?: ?(?:\/|and|x|-|&|over|vs) ?| )(\d{1,3}) ?(?:-| )?(ema|sma|ma|moving averages?|averages?)s?(?: cross(?:es|over|ing)?)?\b|\b(ema|sma|ma|moving averages?|averages?)s?(?: cross(?:es|over|ing)?)?(?: of)? (\d{1,3})(?: ?(?:\/|and|x|-|&|over|vs) ?| )(\d{1,3})\b(?! ?(?:m|h|min|hour|r|%|atr|candle|bar))(?: cross(?:es|over|ing)?\b)?/g, function (a) {
      var f = +(a[1] || a[5]), l = +(a[2] || a[6]), kind = a[3] || a[4]; if (f > l) { var t = f; f = l; l = t; } if (f < 2 || f > 200 || l < 3 || l > 400 || f === l) { bad.push('average lengths must be 2 to 200 and 3 to 400, and differ'); return; }
      rules.push('cross'); p.cross = { fast: f, slow: l }; if (/sma/.test(kind)) notes.push('the built-in rule uses exponential averages, not simple ones'); });
    take(/\b(\d{1,3})(?:-| )(?:candles?|bars?|periods?|days?) (break ?outs?|donchian(?: channel)?|highs?|lows?|sweeps?|range)\b|\b(break ?outs?|donchian(?: channel)?|sweeps?) (?:of |over )?(?:the )?(?:last )?(\d{1,3})(?: (?:candles?|bars?|periods?))\b/g, function (a) {
      var k = /sweep/.test(a[2] || a[3]) ? 'sweep' : 'donch', n = +(a[1] || a[4]); if (n < 3 || n > 300) { bad.push('the look-back must be 3 to 300 candles'); return; } rules.push(k); p[k] = { n: n }; });
    take(/\brsi ?\(?(\d{1,3})\)?(?= )(?! ?\/)/g, function (a) { rules.push('rsi'); if (+a[1] < 2 || +a[1] > 100) { bad.push('the RSI length must be 2 to 100'); return; } tuned.n = +a[1]; });
    if (rules.indexOf('rsi') >= 0 || /\brsi\b/.test(q)) {
      take(/\b(\d{1,2}) ?(?:\/|and|-) ?(\d{2})\b(?! ?(?:m|h|min|ema|sma|ma))/g, function (a) { tuned.lo = Math.min(+a[1], +a[2]); tuned.hi = Math.max(+a[1], +a[2]); });
      take(/\b(?:oversold)(?: (?:at|below|of))? (\d{1,2})\b/g, function (a) { tuned.lo = +a[1]; }); take(/\b(?:overbought)(?: (?:at|above|of))? (\d{2})\b/g, function (a) { tuned.hi = +a[1]; });
      // "back above 30" is the oversold level and "back below 70" the overbought one: the side of 50 decides, not the word
      take(/\b(?:above|over|below|under)(?: (?:at|of))? (\d{1,2})\b/g, function (a) { tuned[+a[1] < 50 ? 'lo' : 'hi'] = +a[1]; });
      if (tuned.lo != null && (tuned.lo < 5 || tuned.lo > 45)) bad.push('the oversold level must be 5 to 45'); if (tuned.hi != null && (tuned.hi < 55 || tuned.hi > 95)) bad.push('the overbought level must be 55 to 95');
      if (Object.keys(tuned).length) p.rsi = tuned;
      if (/\bwhen\b/.test(text.toLowerCase()) && (tuned.lo != null || tuned.hi != null)) notes.push('the rule enters when the RSI comes back out of that level, not while it is still beyond it');
    }
    RULE.forEach(function (r) { var re = new RegExp(r[1].source, 'g'); if (take(re, function () {})) rules.push(r[0]); });
    // "engulfing fail" also reads as "engulfing" only when both were asked for: the failure name is consumed first
    if (take(/\b(?:all|every) (?:the )?(?:markets?|symbols?|pairs?)\b/g, function () {})) markets = Object.keys(M);
    if (take(/\b(?:forex|fx|currenc(?:y|ies))(?: pairs?| markets?)?\b/g, function () {})) markets = markets.concat(FX);
    if (take(/\b(?:indices|indexes|stock indexes)\b/g, function () {})) markets = markets.concat(IDX);
    if (take(/\bmetals\b/g, function () {})) markets.push('xau', 'xag');
    if (take(/\b(?:all|every|each) (?:the )?(?:time ?frames?|tfs?)\b/g, function () {})) frames = ['5m', '15m', '1h', '4h', '1d'];
    if (take(/\b(?:all|every|each) (?:the )?(?:rules?|strateg(?:y|ies))\b/g, function () {})) rules = Object.keys(LABEL).filter(function (k) { return k !== 'sequence'; });
    var order = [];
    Object.keys(M).forEach(function (k) { take(new RegExp('(^| )(?:' + M[k][1] + ')(?= )', 'g'), function (a) { order.push([a[a.length - 2], k]); }); });
    order.sort(function (a, b) { return a[0] - b[0]; }).forEach(function (x) { markets.push(x[1]); });
    take(/\b(?:30 ?m(?:in(?:ute)?s?)?|m30|2 ?h(?:ours?)?|h2|weekly|w1|1w|monthly)\b/g, function (a) { bad.push('there is no ' + a[0].trim() + ' timeframe here; choose 1m, 5m, 15m, 1h, 4h or 1d'); });
    take(new RegExp('\\b' + FRAME_RE + '\\b', 'g'), function (a) { frames.push(frameOf(a)); });
    var uniq = function (l) { return l.filter(function (x, i) { return l.indexOf(x) === i; }); }; markets = uniq(markets); frames = uniq(frames); rules = uniq(rules);
    if (rules.length === 1 && p[rules[0]]) s.p = Object.assign(ST.defaults(rules[0]), p[rules[0]]);
    var rest = q.replace(/[^a-z0-9.%'&/ -]/g, ' ').split(/\s+/).filter(function (w) { return w && !/^[-/&.']+$/.test(w) && !FILLER.has(w.replace(/'s$|'$/, '')); });
    return { set: s, markets: markets, frames: frames, rules: rules, params: p, notes: notes, bad: bad, rest: rest };
  }

  var TERMS = [
    [/profit factor|\bpf\b/, 'Profit factor is the money won divided by the money lost. 1.0 is break-even; above about 1.3 on 100 or more trades is worth a second look.'],
    [/expectancy|average r\b/, 'Expectancy is the average result of a trade in R, after costs. +0.20R means each trade earned a fifth of what it risked, on average.'],
    [/out.of.sample|held.?(?:out|back)|unseen/, 'The held-back part is the last share of the candles, 30% unless you change it. A rule that only works on the earlier part was fitted to it; a rule that also works on the held-back part has passed a first check.'],
    [/draw ?down/, 'Drawdown is the fall from the account’s highest point to its next low. It tells you what you would have had to sit through.'],
    [/\bt.?(?:stat(?:istic)?|value|score)\b/, 'The t value says how far the average trade is from zero compared with its spread. Around 2 is the usual minimum, and the more versions you try, the higher it must be.'],
    [/win ?rate/, 'Win rate is the share of trades that made money. Alone it says little: at a 2R target, 34% already breaks even; at 1R you need more than 50%.'],
    [/monte ?carlo/, 'Monte Carlo reshuffles your own trades many times to show how bad the worst fall could have been in another order. It does not show the rule has an edge.'],
    [/walk.?forward/, 'Walk-forward chooses the settings on one stretch and tests them on the next, again and again, so every tested trade is on candles the choice never saw.'],
    [/\batr\b/, 'ATR is the average size of a candle over the last 14. A stop of 1.5 ATR is one and a half normal candles away, so it adapts to how much the market moves.'],
    [/over.?fit(?:ting)?|curve.?fit(?:ting)?/, 'Overfitting is choosing settings that suit the past by luck. Signs: many versions tried, few trades, good before the cut and poor after it.'],
    [/\b(?:an? )?r\b|r.multiple/, 'R is what a trade risks, from entry to stop. A 2R win made twice the risk; a stop costs about 1R plus costs.']];

  var ASK = [
    ['edge', /\b(?:is (?:it|this|that) (?:any )?(?:good|profitable|luck|lucky|real|reliable|worth it|an edge|just luck)|is there (?:an )?edge|(?:does|did) (?:it|this) (?:really )?(?:work|have an edge)|(?:should|can|could) i (?:trade|trust|use) (?:it|this)|how (?:good|reliable) is (?:it|this)|verdict|luck or edge)\b/],
    ['why', /\b(?:why (?:did|does|is|was|do) (?:it|this|i|we|the (?:strategy|test|rule))\b.*\b(?:los(?:e|es|ing|t)|fail(?:s|ed|ing)?|bad|negative|poor)|what went wrong|what(?:'s| is) wrong(?: with (?:it|this))?|why so (?:bad|many losses)|where (?:does|did) it lose)\b/],
    ['improve', /^(?:how (?:can|do|could) (?:i|we) |can you |could you |please |help me )?(?:improve|make (?:it|this) better|fix (?:the|this|my) (?:strategy|rule|result)s?|optimi[sz]e (?:it|this)|find (?:a )?better (?:settings?|version))(?: (?:it|this|that|the|my|last|strategy|rule|test|result|results|backtest|on it))*$/],
    ['time', /\b(?:(?:best|worst|which|what) (?:hours?|times?(?: of (?:the )?day)?|sessions?|days?(?: of (?:the )?week)?|weekdays?)|by (?:hour|session|day|weekday)|when does it (?:work|win|lose)(?: best)?)\b/],
    ['sides', /\b(?:(?:longs?|buys?) (?:vs|versus|or|against|and) (?:shorts?|sells?)|which (?:side|direction)|by side)\b/],
    ['extremes', /\b(?:(?:best|worst|biggest|largest) (?:trades?|wins?|winners?|loss(?:es)?|losers?))\b/],
    ['streak', /\b(?:losing streak|losses in a row|(?:worst|max(?:imum)?|biggest) (?:streak|draw ?down|fall)|how (?:bad|deep) (?:can|could|does|did) it get)\b/],
    ['costs', /\b(?:(?:how much|what) (?:do|did|does|are) (?:the )?(?:costs?|fees?|spread)|costs? (?:eat|impact|effect|matter|drag)|before costs|without costs)\b/],
    ['exits', /\b(?:how (?:do|did) (?:the )?trades (?:end|close|exit)|exit reasons|how many (?:hit|reach(?:ed)?) (?:the )?(?:target|stop))\b/],
    ['sample', /\b(?:how many (?:more )?trades (?:do i|do we|are|does it) need(?:ed)?|enough trades|sample size)\b/],
    ['explain', /^(?:can you )?(?:explain|interpret|read|break down|what do(?:es)?) (?:me )?(?:the|this|these|my|that)?(?: last| latest)? ?(?:results?|numbers|backtest|test|run)(?: mean)?(?: to me)?$/]];

  // -> null (not ours) or { kind: 'help' | 'term' | 'rule' | 'ask' | 'improve' | 'blocked' | 'compare' | 'test' | 'set', ... }
  function parse(text) {
    var raw = String(text || '').trim(); if (!raw || raw.length > 500 || /;|\band then\b/i.test(raw)) return null;
    var q = norm(raw).trim();
    if (/^(?:help|what can (?:you|i) (?:do|ask)|commands|how do(?:es)? (?:this|it|i) (?:work|start|use (?:this|it))|examples?)$/.test(q)) return { kind: 'help' };
    // code, scripts, chart tools and pages have their own handlers
    if (/\b(?:pine(?:script)?|python|script|code|indicator|fibonacci|library|document|pdf|ctrader|metatrader|optimi[sz]ation|walk.?forward validation|discover)\b/.test(q) && !/^(?:what|explain|define)\b/.test(q)) return null;
    if (/^(?:add|hide|remove|enable|disable|open|go to|take me to|focus|exit chart|replay|inspect trade|show (?:the |a )?(?:\d+ )?(?:ema|sma|charts?|trade \d|setup|results|trades|research|library))\b/.test(q)) return null;
    if (/^(?:run|start) (?:the |my |a |another |this )?(?:back)?test(?: again| now)?$|^(?:run|test) it(?: again)?$/.test(q)) return /^run (?:back)?test$/.test(q) ? null : { kind: 'test', set: {}, notes: [], same: true };
    var i, m;
    if ((m = /^(?:what(?:'s| is| are| does)?|explain|define|meaning of|how does)(?: an?| the)? (.+?)(?: mean| work| do)?$/.exec(q)) && !/\b(?:best|worst|which|result|market|timeframe|wrong|on (?:gold|the))\b/.test(m[1])) {
      for (i = 0; i < TERMS.length; i++) if (TERMS[i][0].test(m[1]) && m[1].split(' ').length <= 5) return { kind: 'term', text: TERMS[i][1] };
      var one = read(m[1]); if (one.rules.length === 1 && !one.rest.length && !one.markets.length && !one.frames.length) return { kind: 'rule', rule: one.rules[0] };
    }
    var r = read(raw), changes = Object.keys(r.set).length, slots = r.markets.length + r.frames.length + r.rules.length;
    if (!slots) for (i = 0; i < ASK.length; i++) if (ASK[i][1].test(q)) return ASK[i][0] === 'improve' ? { kind: 'improve' } : { kind: 'ask', topic: ASK[i][0] };
    var which = /^(?:please )?rank\b|\b(?:which|what(?:'s| is)?(?: the)? best|best|compare|versus|vs|across|where does)\b/.test(q);
    var verb = /\b(?:test|back ?test|try|run|simulate|check|compare|which|best|does|do|is|how (?:does|do|did|good)|would|what if|what about|how about|trade)\b/.test(q);
    var edit = /^(?:please )?(?:set|change|switch|use|make|put|adjust|move|keep|now|and|only|with|risk|target|stop|longs?|shorts?|buys?|sells?|trend|no|without|last)\b/.test(q);
    var over = function (w) { return which && new RegExp('\\b(?:which|best|across) (?:\\S+ )?(?:' + w + ')\\b').test(q); };
    var allOf = { m: over('markets?|pairs?|symbols?'), f: over('time ?frames?|tfs?|charts?'), r: over('rules?|strateg(?:y|ies)|systems?|setups?') }, open = allOf.m || allOf.f || allOf.r;
    if (!(changes + slots + r.bad.length) && !open || !(verb || edit || (r.rules.length && slots + changes > 1))) return null;
    // a market on its own is a question about the market, not about a test
    if (!r.rules.length && !changes && !r.bad.length && !which && !edit && !/\b(?:test|back ?test|try|run|what about|how about|simulate)\b/.test(q)) return null;
    if (r.bad.length || r.rest.length) {
      // plain talk that only happens to contain a market name is not a failed test request
      if (!r.bad.length && !r.rules.length && !changes && !/\b(?:test|back ?test|simulate)\b/.test(q)) return null;
      return { kind: 'blocked', bad: r.bad, rest: r.rest, understood: describe(r) };
    }
    var dims = { markets: r.markets, frames: r.frames, rules: r.rules };
    if (allOf.m && dims.markets.length < 2) dims.markets = Object.keys(M);
    if (allOf.f && dims.frames.length < 2) dims.frames = ['5m', '15m', '1h', '4h', '1d'];
    if (allOf.r && dims.rules.length < 2) dims.rules = Object.keys(LABEL).filter(function (k) { return k !== 'sequence'; });
    if (dims.markets.length > 1 || dims.frames.length > 1 || dims.rules.length > 1) {
      var total = Math.max(1, dims.markets.length) * Math.max(1, dims.frames.length) * Math.max(1, dims.rules.length);
      if (total > 80) return { kind: 'blocked', bad: ['that is ' + total + ' tests; I compare up to 80 at a time, and the more you compare the more the winner is luck. Name fewer markets, timeframes or rules'], rest: [], understood: '' };
      if (dims.rules.indexOf('sequence') >= 0) return { kind: 'blocked', bad: ['the M15-M5-M1 sequence only runs on the 1-minute chart, so test it on its own'], rest: [], understood: '' };
      return { kind: 'compare', markets: dims.markets, frames: dims.frames, rules: dims.rules, params: r.params, set: r.set, notes: r.notes };
    }
    var set = Object.assign({}, r.set); if (r.markets[0]) set.market = r.markets[0]; if (r.frames[0]) set.frame = r.frames[0]; if (r.rules[0]) set.rule = r.rules[0];
    if (set.rule === 'sequence') { if (set.frame && set.frame !== '1m') return { kind: 'blocked', bad: ['the M15-M5-M1 sequence only runs on the 1-minute chart'], rest: [], understood: '' }; set.frame = '1m'; }
    if (!Object.keys(set).length) return null;
    var onlyEdit = /^(?:please )?(?:set|change|switch|use|put|adjust|move)\b/.test(q) && !/\b(?:test|back ?test|run|try)\b/.test(q);
    return { kind: onlyEdit ? 'set' : 'test', set: set, notes: r.notes };
  }
  function describe(r) {
    var o = []; if (r.rules.length) o.push(r.rules.map(function (k) { return LABEL[k]; }).join(', ')); if (r.markets.length) o.push(r.markets.map(name).join(', ')); if (r.frames.length) o.push(r.frames.join(', '));
    return o.concat(settingsText(r.set)).join(' · ');
  }
  function settingsText(s) {
    var o = []; if (s.rule) o.push(LABEL[s.rule]); if (s.market) o.push(name(s.market)); if (s.frame) o.push(s.frame);
    if (s.p) o.push(Object.keys(s.p).map(function (k) { return s.p[k]; }).join('/')); if (s.side) o.push({ long: 'buys only', short: 'sells only', both: 'both ways' }[s.side]); if (s.stopK != null) o.push('stop ' + s.stopK + ' ATR'); if (s.targetR != null) o.push('target ' + s.targetR + 'R');
    if (s.riskPct != null) o.push('risk ' + s.riskPct + '%'); if (s.trend != null) o.push(s.trend === '0' ? 'no trend filter' : 'with the ' + { 900: '15m', 3600: '1h', 14400: '4h' }[s.trend] + ' trend'); if (s.trailK != null) o.push('trailing ' + s.trailK + ' ATR'); if (s.beR != null) o.push('break-even at ' + s.beR + 'R');
    if (s.maxBars != null) o.push('out after ' + s.maxBars + ' candles'); if (s.candles) o.push(s.candles === 'since2020' ? 'since 2020' : (+s.candles).toLocaleString('en-US') + ' candles'); if (s.costPct != null) o.push('cost ' + s.costPct + '% of the risk'); if (s.spreadPts != null) o.push('spread ' + s.spreadPts); if (s.oos != null) o.push(s.oos + '% held back'); if (s.entryType) o.push(s.entryType + ' entry');
    return o;
  }

  var R = function (v) { return (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2) + 'R'; }, pct = function (v) { return Math.round(100 * v) + '%'; }, sum = function (l) { return l.reduce(function (a, t) { return a + t.R; }, 0); };
  /* The judgement of one result. tried = how many different versions were run on this market and timeframe in this session: the t a
     result must clear rises with it. -> { level: 'none' | 'few' | 'loses' | 'luck' | 'faded' | 'promising', line } */
  function judge(r, tried) {
    var a = r.stats, o = r.outSample || { n: 0 }, need = ST.tNeeded(Math.max(1, tried || 1));
    if (!a || !a.n) return { level: 'none', line: 'No trades: the rule never gave a signal on these candles.' };
    if (a.n < 30) return { level: 'few', line: 'Too few trades to judge (' + a.n + '). Aim for 100 or more before reading anything into it.' };
    if (a.mean <= 0) return { level: 'loses', line: a.t != null && a.t <= -2 ? 'It loses money, and clearly: ' + R(a.mean) + ' a trade after costs.' : 'It does not make money: ' + R(a.mean) + ' a trade after costs.' };
    if (a.t == null || a.t < need) return { level: 'luck', line: 'Positive, but it can still be luck: t = ' + (a.t == null ? 'n/a' : a.t.toFixed(1)) + ', and ' + (tried > 1 ? 'after ' + tried + ' versions tried it needs ' : 'it needs about ') + need.toFixed(1) + '.' };
    if (o.n < 10) return { level: 'luck', line: 'Strong on the whole, but only ' + o.n + ' trades fall in the held-back part, so it has not been checked on candles it was not chosen on.' };
    if (o.mean <= 0) return { level: 'faded', line: 'It worked on the earlier candles and stopped working on the held-back ones (' + R(o.mean) + ' a trade). That usually means it was fitted to the past.' };
    return { level: 'promising', line: 'Promising: it clears the bar (t = ' + a.t.toFixed(1) + ', needs ' + need.toFixed(1) + ') and stayed positive on the held-back candles. Not proof: follow it forward on new candles before trusting it.' };
  }
  function headline(r) {
    var a = r.stats, o = r.outSample || { n: 0 }; if (!a.n) return '';
    return a.n + ' trades, ' + pct(a.winRate) + ' won, ' + R(a.mean) + ' a trade after costs, ' + R(a.total) + ' in all. Worst fall ' + a.maxDD.toFixed(1) + 'R. Held-back part: ' + (o.n ? o.n + ' trades, ' + R(o.mean) + ' a trade.' : 'no trades.');
  }
  function next(level, r) {
    if (level === 'none') return ['Test it since 2020', 'Which timeframe is best'];
    if (level === 'few') return ['Test it since 2020', 'Which market is best'];
    if (level === 'loses' || level === 'faded') return ['Why did it lose?', 'Improve it', 'Which rule is best'];
    if (level === 'luck') return [r && r.requestedBars !== 'since2020' ? 'Test it since 2020' : 'Is it luck?', 'Improve it', 'Best hours'];
    return ['Best hours', 'How bad can it get?', 'Which market is best'];
  }
  function verdict(r, tried) { var j = judge(r, tried); return { text: (headline(r) ? headline(r) + '\n' : '') + 'Verdict: ' + j.line, next: next(j.level, r), level: j.level }; }

  function groups(T, keyOf) { var g = {}; T.forEach(function (t) { var k = keyOf(t); (g[k] = g[k] || []).push(t); }); return Object.keys(g).map(function (k) { return { k: k, n: g[k].length, mean: sum(g[k]) / g[k].length, total: sum(g[k]) }; }); }
  var session = function (t) { var h = new Date(t.t0 * 1000).getUTCHours(); return h >= 21 || h < 7 ? 'Asia (21-07 UTC)' : h < 13 ? 'London (07-13 UTC)' : 'New York (13-21 UTC)'; };
  // a question about the last test, answered from its own trades
  function answer(topic, r, tried) {
    var at = function (i) { return r.bars && r.bars[i] ? r.bars[i].time : null; }, T = (r.trades || []).filter(function (t) { return Number.isFinite(t.R); }).map(function (t) { return Object.assign({}, t, { no: r.trades.indexOf(t) + 1, t0: Number.isFinite(t.t0) ? t.t0 : at(t.i) }); }), a = r.stats, j = judge(r, tried), txt, nx = next(j.level, r);
    if (!T.length) return { text: 'That test has no trades to look at.', next: nx };
    var line = function (g) { return g.k + ': ' + g.n + ' trades, ' + R(g.mean) + ' a trade'; }, W = T.filter(function (t) { return t.R > 0; }), L = T.filter(function (t) { return t.R <= 0; });
    if (topic === 'edge') return { text: j.line + '\n' + headline(r), next: nx };
    if (topic === 'explain') {
      var be = L.length && W.length ? 1 / (1 + (sum(W) / W.length) / (-sum(L) / L.length || 1)) : null;
      return { text: headline(r) + '\nR is what one trade risks, so ' + R(a.total) + ' means the test made ' + Math.abs(a.total).toFixed(1) + ' times one trade’s risk' + (a.total < 0 ? ' in losses.' : '.') + (be != null ? '\nWith its average win and loss it needs to win ' + pct(be) + ' to break even; it won ' + pct(a.winRate) + '.' : '') + '\nVerdict: ' + j.line, next: nx };
    }
    if (topic === 'why') {
      if (a.mean > 0) return { text: 'It did not lose: ' + headline(r) + '\n' + j.line, next: nx };
      var F = [], cost = T.reduce(function (s, t) { return s + (t.costR || 0); }, 0), gross = a.total + cost, sd = groups(T, function (t) { return t.dir > 0 ? 'Buys' : 'Sells'; }), stops = T.filter(function (t) { return t.why === 'stop'; }).length, times = T.filter(function (t) { return t.why === 'time'; }).length;
      if (gross > 0 && gross / T.length < 0.03) F.push('The signal adds next to nothing: ' + R(gross) + ' in all before costs, over ' + T.length + ' trades. Costs (' + cost.toFixed(1) + 'R) do the rest.');
      else if (gross > 0) F.push('Costs. Before costs it made ' + R(gross) + '; costs took ' + cost.toFixed(1) + 'R. A higher timeframe or a wider stop makes cost smaller against the risk.');
      else F.push('The signal itself. Even before costs it lost (' + R(gross) + '), so tuning the stop or target is unlikely to save it.');
      F.push(stops + ' of ' + T.length + ' trades (' + pct(stops / T.length) + ') hit the stop' + (times ? ', ' + times + ' ran out of time' : '') + '.');
      if (sd.length === 2 && Math.abs(sd[0].mean - sd[1].mean) > 0.15) { sd.sort(function (x, y) { return x.mean - y.mean; }); F.push(sd[0].k + ' did the damage: ' + R(sd[0].mean) + ' a trade against ' + R(sd[1].mean) + ' for ' + sd[1].k.toLowerCase() + '.'); }
      return { text: F.map(function (x, i) { return (i + 1) + '. ' + x; }).join('\n'), next: gross / T.length >= 0.03 ? ['Improve it', 'Which timeframe is best'] : ['Which rule is best', 'Improve it'] };
    }
    if ((topic === 'time' || topic === 'extremes') && T.some(function (t) { return !Number.isFinite(t.t0); })) return { text: 'This test did not record when its trades opened, so I can’t split them by time.', next: nx };
    if (topic === 'time') {
      var S = groups(T, session).sort(function (x, y) { return y.mean - x.mean; }), D = groups(T, function (t) { return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(t.t0 * 1000).getUTCDay()]; }).filter(function (g) { return g.n >= 5; }).sort(function (x, y) { return y.mean - x.mean; });
      txt = 'By session at the entry:\n' + S.map(line).join('\n') + (D.length > 1 ? '\nBest day ' + line(D[0]) + '. Worst day ' + line(D[D.length - 1]) + '.' : '');
      return { text: txt + '\nTreat this as a clue, not a filter: splitting ' + T.length + ' trades into groups always makes one look best.', next: ['Longs vs shorts', 'Improve it'] };
    }
    if (topic === 'sides') { var B = groups(T, function (t) { return t.dir > 0 ? 'Buys' : 'Sells'; }); txt = B.map(line).join('\n'); return { text: txt + (B.length < 2 ? '\nThis test only traded one way.' : r.bars && r.bars.length ? '\nThe market itself moved ' + (100 * (r.bars[r.bars.length - 1].close / r.bars[0].close - 1)).toFixed(1).replace('-', '−') + '% over these candles, which helps the side that went with it.' : ''), next: ['Best hours', 'Improve it'] }; }
    if (topic === 'extremes') {
      var O = T.slice().sort(function (x, y) { return y.R - x.R; }), d = function (t) { return (t.dir > 0 ? 'Buy' : 'Sell') + ' on ' + new Date(t.t0 * 1000).toISOString().slice(0, 16).replace('T', ' ') + ' UTC, ' + R(t.R) + ' (trade ' + t.no + ')'; }, top = O.slice(0, 3);
      return { text: 'Best: ' + top.map(d).join('\n') + '\nWorst: ' + d(O[O.length - 1]) + (a.total > 0 && a.total - sum(top) <= 0 && T.length > 3 ? '\nWithout its three best trades this test loses money, so the result rests on very few trades.' : ''), next: ['show trade ' + O[O.length - 1].no, 'Is it luck?'] };
    }
    if (topic === 'streak') { var run = 0, worst = 0; T.forEach(function (t) { run = t.R <= 0 ? run + 1 : 0; worst = Math.max(worst, run); }); var mc = ST.monte(T.map(function (t) { return t.R; }), 500), rk = r.spec && r.spec.riskPct; return { text: 'Worst run of losses: ' + worst + ' in a row. Worst fall: ' + a.maxDD.toFixed(1) + 'R' + (rk ? ', about ' + Math.min(100, a.maxDD * rk).toFixed(0) + '% of the account at ' + rk + '% a trade' : '') + '.' + (mc ? '\nIn other orders of the same trades, 1 in 20 falls was ' + mc.ddBad.toFixed(1) + 'R or worse. Plan for that one.' : ''), next: ['Is it luck?', 'Improve it'] }; }
    if (topic === 'costs') { var c = T.reduce(function (s, t) { return s + (t.costR || 0); }, 0), g = a.total + c; return { text: 'Costs took ' + c.toFixed(1) + 'R over ' + T.length + ' trades (' + (c / T.length).toFixed(2) + 'R each). Before costs: ' + R(g) + '. After: ' + R(a.total) + '.' + (g > 0 && a.total <= 0 ? '\nCosts turn it from a winner into a loser.' : ''), next: ['Which timeframe is best', 'Improve it'] }; }
    if (topic === 'exits') { var N = { stop: 'Stop', target: 'Target', time: 'Out of time', end: 'Still open at the end', trail: 'Trailing stop', be: 'Break-even stop' }; return { text: groups(T, function (t) { return N[t.why] || String(t.why || 'Other'); }).sort(function (x, y) { return y.n - x.n; }).map(line).join('\n'), next: ['Why did it lose?', 'Improve it'] }; }
    if (topic === 'sample') { var need = ST.tNeeded(Math.max(1, tried || 1)), n = a.mean > 0 && a.sd ? Math.ceil(Math.pow(need * a.sd / a.mean, 2)) : null; return { text: n == null ? 'More trades will not help a rule that is losing: ' + R(a.mean) + ' a trade over ' + a.n + '.' : a.n >= n ? 'You have enough: ' + a.n + ' trades, and ' + n + ' were needed at this average.' : 'If it keeps this average (' + R(a.mean) + ' a trade) it needs about ' + n + ' trades to rule out luck. You have ' + a.n + '.', next: nx }; }
    return null;
  }

  /* One change at a time to the last test, on the same candles. The winner is chosen on the EARLIER part only, then shown on the held-back
     part it was not chosen on; "no change helped" is a normal answer. */
  var TF = [['900', '15m'], ['3600', '1h'], ['14400', '4h']];
  function improve(r) {
    if (!r || !r.bars || !r.spec || !ST.RULES[r.spec.rule] || r.spec.rule === 'signals') return { text: 'I can only improve a test of a built-in rule. For your own code, use the optimiser on its inputs.', next: [] };
    if (!r.inSample || r.inSample.n < 20) return { text: 'There are only ' + (r.inSample ? r.inSample.n : 0) + ' trades before the held-back part, too few to choose between versions. Use more candles first.', next: ['Test it since 2020'] };
    var base = r.spec, sec = ST.TF_SEC[r.frame], V = [], add = function (label, set, say) { V.push({ label: label, spec: Object.assign({}, base, set), say: say }); };
    [1, 1.5, 2, 3, 4].forEach(function (v) { if (v !== base.targetR) add('target ' + v + 'R', { targetR: v }, 'target ' + v + 'R'); });
    [1, 1.5, 2, 3].forEach(function (v) { if (v !== base.stopK) add('stop ' + v + ' ATR', { stopK: v }, 'stop ' + v + ' ATR'); });
    TF.forEach(function (t) { if (+t[0] > sec && +t[0] !== base.trendSec) add('with the ' + t[1] + ' trend', { trendSec: +t[0], baseSec: sec }, 'with the ' + t[1] + ' trend'); });
    if (base.side === 'both') { add('buys only', { side: 'long' }, 'buys only'); add('sells only', { side: 'short' }, 'sells only'); }
    var rows = V.map(function (v) { var x = ST.run(r.bars, v.spec); return x.error || !x.inSample ? null : { label: v.label, say: v.say, i: x.inSample, o: x.outSample, all: x.stats }; }).filter(function (x) { return x && x.i.n >= 20; });
    rows.sort(function (x, y) { return y.i.mean - x.i.mean; });
    var best = rows[0], need = ST.tNeeded(rows.length + 1), cur = 'Now: ' + R(r.inSample.mean) + ' a trade before the cut, ' + (r.outSample.n ? R(r.outSample.mean) + ' on the held-back part.' : 'nothing held back.');
    if (!best || best.i.mean <= r.inSample.mean) return { text: 'I tried ' + rows.length + ' single changes (target, stop, trend filter, side). None beat the current setup on the earlier candles, so I would leave it.\n' + cur, next: ['Which rule is best', 'Which timeframe is best'], tried: rows.length };
    var holds = best.o.n >= 10 && best.o.mean > 0 && best.o.mean > (r.outSample.n ? r.outSample.mean : 0), strong = best.i.t != null && best.i.t >= need;
    var top = rows.slice(0, 3).map(function (x, k) { return (k + 1) + '. ' + x.label + ': ' + R(x.i.mean) + ' before the cut (' + x.i.n + ' trades), ' + (x.o.n ? R(x.o.mean) + ' held back (' + x.o.n + ')' : 'no held-back trades'); }).join('\n');
    return { text: 'I tried ' + rows.length + ' single changes, ranked on the earlier candles only:\n' + top + '\n' + cur + '\n' + (best.i.mean <= 0 ? 'Even the best change still loses on the earlier candles, so the settings are not the problem: the entry itself is. Try another rule.' : holds && strong ? 'The first one also held up on candles it was not chosen on. Worth testing further; still not proof.' : holds ? 'The first one also did better on the held-back candles, but the gain is small enough to be luck (t = ' + (best.i.t == null ? 'n/a' : best.i.t.toFixed(1)) + ', needs ' + need.toFixed(1) + ' after ' + rows.length + ' tries).' : 'The first one did not hold up on the held-back candles, so I would not change anything.') + ' Your setup is unchanged.',
      next: holds && best.i.mean > 0 ? ['Test it with ' + best.say.replace(/^with /, ''), 'Which market is best'] : ['Which rule is best', 'Which timeframe is best'], tried: rows.length };
  }

  // rows: [{ market, frame, rule, r }] or [{ ..., error }] -> the table in words
  function compareText(rows, plan) {
    var ok = rows.filter(function (x) { return x.r && x.r.stats && x.r.stats.n; }), bad = rows.filter(function (x) { return !(x.r && x.r.stats && x.r.stats.n); }), many = function (l) { return l && l.length > 1; };
    var label = function (x) { var o = []; if (many(plan.rules)) o.push(LABEL[x.rule] || ruleName(x.rule)); if (many(plan.markets)) o.push(name(x.market)); if (many(plan.frames)) o.push(x.frame); return o.join(' '); };
    if (!ok.length) return { text: 'None of the ' + rows.length + ' tests gave a trade' + (bad.some(function (x) { return x.error; }) ? '; some candles could not be read' : '') + '.', next: [] };
    var fair = ok.filter(function (x) { return x.r.stats.n >= 30; }), few = ok.length - fair.length, list = (fair.length ? fair : ok).slice().sort(function (a, b) { return b.r.stats.mean - a.r.stats.mean; }), need = ST.tNeeded(rows.length), b = list[0], j = judge(b.r, rows.length);
    var text = 'Compared ' + rows.length + ' tests, best average first:\n' + list.slice(0, 8).map(function (x, i) { var s = x.r.stats, o = x.r.outSample; return (i + 1) + '. ' + label(x) + ': ' + R(s.mean) + ' a trade, ' + s.n + ' trades' + (o.n ? ', held back ' + R(o.mean) : ''); }).join('\n') + (list.length > 8 ? '\n… and ' + (list.length - 8) + ' more below.' : '');
    if (few && fair.length) text += '\n' + few + ' left out with fewer than 30 trades.';
    if (bad.length) text += '\n' + bad.length + ' gave no result: ' + bad.map(label).join(', ') + '.';
    text += '\nVerdict: ' + (!fair.length ? 'too few trades in each to compare (under 30). Use more candles.' : b.r.stats.mean <= 0 ? 'none of them makes money after costs.' : j.level === 'promising' ? label(b) + ' stands out even after ' + rows.length + ' tries (t = ' + b.r.stats.t.toFixed(1) + ', needs ' + need.toFixed(1) + ') and held up. Test it further before trusting it.' : 'no clear winner. ' + label(b) + ' leads, but with ' + rows.length + ' tries the best one looks good by chance' + (b.r.stats.t != null ? ' (t = ' + b.r.stats.t.toFixed(1) + ', needs ' + need.toFixed(1) + ')' : '') + '.');
    if (many(plan.frames)) text += '\nEach timeframe uses the same number of candles, so the shorter ones cover less time.';
    return { text: text, best: b, next: !fair.length ? ['Test it since 2020'] : b.r.stats.mean > 0 ? ['Test ' + [LABEL[b.rule], name(b.market), b.frame].filter(Boolean).join(' ')] : ['Which rule is best'] };
  }
  function blocked(x) {
    var o = x.bad.map(function (b) { return b.charAt(0).toUpperCase() + b.slice(1) + '.'; });
    if (x.rest.length) o.push('I can’t act on “' + x.rest.join(' ') + '”.');
    return { text: o.join(' ') + ' Nothing was run.' + (x.understood ? '\nI understood: ' + x.understood + '.' : '') + (x.rest.length ? '\nLeave that part out, or ask me to write it as a Pine or Python strategy.' : ''), next: [] };
  }
  var HELP = 'Ask in plain words. I work on this page, with your data, and say so when I can’t do something.\nTest: “test RSI on Nasdaq 15m, target 3R, buys only”\nCompare: “which timeframe is best”, “compare breakout and sweep on gold 1h”\nUnderstand: “is it luck?”, “why did it lose?”, “best hours”, “longs vs shorts”\nImprove: “improve it”, “find the best stop and target”, “try stops 1, 2 and 3 ATR”\nWhat if: “skip Fridays”, “only London”, “half the risk”, “double costs”\nPressure test: “is it better than random?”, “robustness check”, “would it pass a prop challenge?”, “chance of losing 20%”\nLook deeper: “is my stop too tight?”, “how many reached 1R?”, “what can I expect from the next 100 trades?”, “does it work with the trend?”\nCombine: “RSI with a 200 EMA filter”, “breakout confirmed by MACD”\nSeveral steps: “test breakout on gold 1h, then improve it, then compare with silver”\nChange: “set stop to 2 ATR”, “undo”, “save this as my breakout”\nLearn: “what is profit factor”, “what is a liquidity sweep”\nRules I know: averages cross, RSI, MACD, Bollinger, breakout, engulfing, engulfing failure, liquidity sweep, M15-M5-M1 sequence.';
  var CANT = 'I can’t answer that one here. I can test, compare, explain and improve strategies, and answer questions about the last test. Writing new code or open conversation needs the AI service, which isn’t available right now.';

  var api = Object.freeze({ parse: parse, read: read, judge: judge, verdict: verdict, answer: answer, improve: improve, compareText: compareText, blocked: blocked, settingsText: settingsText, ruleText: function (k) { return ST.RULES[k].name + ': ' + ST.RULES[k].what; }, headline: headline, LABEL: LABEL, marketName: name, FILLER: FILLER, HELP: HELP, CANT: CANT, MARKETS: Object.keys(M), FRAMES: FRAMES });
  if (node) module.exports = api; else root.AstraeaAsk = api;
})(typeof window !== 'undefined' ? window : this);
