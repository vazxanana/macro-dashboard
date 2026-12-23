/* The pet's desk skills (22 Dec 2026, owner: "improve the pet smartness and functionality"). Plain questions answered on the spot
   from the desk's own figures: results, open trades, prices, levels, trend, the calendar, sessions, position size, positioning and
   the system's health. No language model and no cost: what cannot be read is said so, never guessed. Display only: it places,
   changes and cancels nothing. Obsidian figures name the market, side and prices only, never a rule.
   parse() and the answers are pure (deps: json(path), bars(sym, tf, n), now()); tests/pet-desk.test.mjs runs them offline. */
(function (root) {
  'use strict';
  // key: [name said, words that mean it, decimals, pip size, quote currency, units in one lot]
  var M = {
    xau: ['Gold', 'gold|xau|xauusd|xau/usd', 1, 0.1, 'USD', 100],
    xag: ['Silver', 'silver|xag|xagusd|xag/usd', 3, 0.01, 'USD', 5000],
    nas100: ['Nasdaq 100', 'nasdaq|nas100|nas 100|nq|us100', 1], spx500: ['S&P 500', 's&p|s&p 500|sp500|spx|spx500|us500', 1],
    us30: ['Dow', 'dow|us30|dow jones', 0], de40: ['DAX', 'dax|de40|ger40', 0], uk100: ['FTSE 100', 'ftse|uk100', 0], jp225: ['Nikkei', 'nikkei|jp225', 0],
    wtico: ['WTI oil', 'oil|wti|crude', 2], bco: ['Brent', 'brent', 2], natgas: ['Natural gas', 'natgas|natural gas', 3]
  };
  [['eurusd', 'euro'], ['gbpusd', 'cable|pound|sterling'], ['audusd', 'aussie'], ['nzdusd', 'kiwi'], ['usdjpy', 'yen'], ['usdcad', 'loonie'], ['usdchf', 'swissy'],
    ['eurgbp', ''], ['eurjpy', ''], ['gbpjpy', ''], ['audjpy', ''], ['eurchf', ''], ['euraud', ''], ['eurcad', ''], ['gbpaud', ''], ['gbpcad', ''], ['gbpchf', ''], ['cadjpy', ''], ['chfjpy', ''], ['nzdjpy', ''], ['audcad', ''], ['audnzd', '']
  ].forEach(function (p) {
    var k = p[0], a = k.slice(0, 3).toUpperCase(), b = k.slice(3).toUpperCase(), jpy = b === 'JPY';
    M[k] = [a + '/' + b, k + '|' + a.toLowerCase() + '/' + b.toLowerCase() + '|' + a.toLowerCase() + ' ' + b.toLowerCase() + (p[1] ? '|' + p[1] : ''), jpy ? 3 : 5, jpy ? 0.01 : 0.0001, b, 100000];
  });
  var esc = function (s) { return s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&'); };
  var WORDS = [];
  Object.keys(M).forEach(function (k) { M[k][1].split('|').filter(Boolean).forEach(function (w) { WORDS.push([w, k]); }); });
  WORDS.sort(function (x, y) { return y[0].length - x[0].length; });
  function marketIn(q) {
    for (var i = 0; i < WORDS.length; i++) if (new RegExp('(^|[^a-z0-9])' + esc(WORDS[i][0]) + '($|[^a-z0-9])').test(q)) return WORDS[i][1];
    return null;
  }
  var periodIn = function (q) { return /\byesterday\b/.test(q) ? 'yesterday' : /\b(month|monthly|mtd)\b/.test(q) ? 'month' : /\b(week|weekly|wtd)\b/.test(q) ? 'week' : /\b(today|todays|day)\b/.test(q) ? 'today' : null; };
  var num = function (s) { var m = /^([\d.]+)(k|m)?$/.exec(String(s).replace(/^(\d+),(\d+)(?=[km]?$)/i, function (all, a, b) { return b.length === 3 && a !== '0' && a.length < 4 ? all : a + '.' + b; }).replace(/,/g, '')); return m ? +m[1] * (m[2] === 'k' ? 1e3 : m[2] === 'm' ? 1e6 : 1) : NaN; };

  // position size: "risk 1% of 10k, 50 pip stop on eurusd", "size for $100 risk with a $5 stop on gold"
  function sizeAsk(q, market) {
    if (!/\b(size|sizing|lot|lots|risk)\b/.test(q) || !/\bstop\b|\bsl\b|\bpips?\b/.test(q)) return null;
    q = q.replace(/\b0,(\d)/g, '0.$1').replace(/(\d),(\d{1,2})(?![\d,])/g, '$1.$2');   // "0,5%" is a half, "10,000" stays ten thousand
    var out = { intent: 'size', market: market }, m;
    if ((m = /([\d.]+) ?%/.exec(q))) out.pct = +m[1];
    if ((m = /(?:\bof|account(?: of)?|balance(?: of)?|equity(?: of)?) ?\$? ?([\d,.]+[km]?)\b/.exec(q)) || (m = /\$? ?([\d,.]+[km]?) ?(?:\$ ?)?(?:account|balance)/.exec(q))) out.account = num(m[1]);
    if (!out.pct && ((m = /\brisk(?:ing)? ?\$ ?([\d,.]+[km]?)/.exec(q)) || (m = /\$ ?([\d,.]+[km]?) ?(?:of )?risk/.exec(q)))) out.cash = num(m[1]);
    if ((m = /([\d.]+) ?-? ?pips?\b/.exec(q))) out.pips = +m[1];
    else if ((m = /\$ ?([\d.]+) ?(?:point )?(?:stop|sl)\b/.exec(q)) || (m = /\b(?:stop|sl)(?: loss)?(?: of| is| at)? ?\$? ?([\d.]+)/.exec(q))) out.move = +m[1];
    return out;
  }

  var ORDER = /^(?:place|submit|execute|cancel|close|modify|open a|buy|sell|add|remove|run|switch|set|draw|start|stop the|delete|load)\b/;
  function parse(question, last) {
    var q = String(question || '').toLowerCase().replace(/[’]/g, "'").replace(/^(?:hey|hi|ok|okay|please|pls)[ ,]+/, '').replace(/[?!. ]+$/, '').replace(/\s+/g, ' ').trim();
    if (!q || q.length > 160 || ORDER.test(q)) return null;
    var market = marketIn(q), period = periodIn(q), s = sizeAsk(q, market);
    if (s) return s;
    // a follow-up keeps the question: "and silver?", "what about yesterday"
    if (last && last.intent !== 'size' && /^(?:and|what about|how about|same for)\b/.test(q) && (market || period) && q.split(' ').length <= 5) return { intent: last.intent, market: market || last.market, period: period || last.period, key: last.key };
    if (/^(?:what can you (?:do|answer|tell me)|help|commands|what do you know)$/.test(q)) return { intent: 'help' };
    if (/^(?:brief(?: me)?|(?:daily |morning )?briefing|good (?:morning|afternoon|evening)|catch me up|what'?s (?:up|happening|going on)|status(?: update)?|update me|anything i should know)$/.test(q)) return { intent: 'brief' };
    if (/\b(?:bot|system|desk|council|mirror|feeds?|data)\b.*\b(?:ok|okay|running|alive|working|healthy|health|up|down|status)\b|^(?:system |desk )?health$|^is (?:everything|it all) (?:ok|okay|running|working)$/.test(q)) return { intent: 'health' };
    if (/\b(?:open|running|live|active|current) (?:trades?|positions?)\b|\b(?:trades?|positions?) (?:are )?(?:open|running)\b|^what(?:'s| is) open$|^(?:any|my) (?:open )?(?:trades|positions)$/.test(q)) return { intent: 'open', market: market };
    if (/\b(?:how (?:did|are|have) (?:we|i|the desk|you) (?:do|doing|done)|results?|p ?&? ?l|pnl|performance|how much (?:did|have) (?:we|i) (?:made?|lost?)|win rate|score)\b/.test(q) && !/backtest|test|run\b/.test(q)) return { intent: 'results', period: period || 'today', market: market };
    if (/\b(?:news|calendar|releases?|events?|cpi|nfp|fomc|pce|ppi|gdp)\b/.test(q)) return { intent: 'news', market: market, period: period, key: (/\b(cpi|nfp|fomc|pce|ppi|gdp)\b/.exec(q) || [])[1] || null };
    if (/\b(?:sessions?|london|new york|asia|tokyo|market hours)\b.*\b(?:open|close|closed|time|now|when)\b|\b(?:is|when does) (?:london|new york|asia|tokyo)\b|^sessions?$|what session/.test(q)) return { intent: 'session' };
    if (market && /\b(?:levels?|support|resistance|high|low|highs|lows|range|pdh|pdl)\b/.test(q)) return { intent: 'levels', market: market };
    if (market && /\b(?:trend|bias|direction|structure|bullish|bearish)\b/.test(q)) return { intent: 'trend', market: market };
    if (market && /\b(?:cot|positioning|positioned|speculators)\b/.test(q)) return { intent: 'cot', market: market };
    if (/\b(?:movers?|moving|moved (?:the )?most)\b|^what moved(?: today)?$/.test(q)) return { intent: 'movers' };
    if (market && (/\b(?:price|quote|rate|how much is|how(?:'s| is)|trading at|doing|move|moved)\b/.test(q) || q.split(' ').length <= 2)) {
      if (/^(?:market|chart)$/.test(q)) return null;
      return { intent: 'price', market: market };
    }
    return null;
  }

  var name = function (k) { return M[k] ? M[k][0] : String(k || '').toUpperCase(); };
  var px = function (k, v) { var d = M[k] ? M[k][2] : 2; return Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); };
  var rr = function (v) { return (v > 0.004 ? '+' : v < -0.004 ? '−' : '') + Math.abs(v).toFixed(2) + 'R'; };
  var pl = function (n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); };
  var hm = function (min) { min = Math.max(0, Math.round(min)); return min >= 2880 ? Math.round(min / 1440) + ' days' : min >= 60 ? Math.floor(min / 60) + 'h ' + (min % 60) + 'm' : min + ' min'; };
  var clock = function (ms) { return new Date(ms).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' }) + ' UTC'; };

  function marketOf(r) { if (r.market) return r.market; var m = /^([a-z0-9]+):/.exec(String(r.id || '')); return m ? m[1] : 'xau'; }
  function span(period, now) {
    var d = new Date(now), d0 = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    if (period === 'yesterday') return [d0 - 864e5, d0, 'Yesterday'];
    if (period === 'week') return [d0 - ((d.getUTCDay() + 6) % 7) * 864e5, Infinity, 'This week'];
    if (period === 'month') return [Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1), Infinity, 'This month'];
    return [d0, Infinity, 'Today'];
  }
  // the forward record only: a replay is never counted as a result
  function results(records, period, market, now) {
    var w = span(period, now), a = (records || []).filter(function (r) {
      return r && r.src === 'live' && r.status !== 'open' && r.R != null && isFinite(+r.R) && r.endT * 1000 >= w[0] && r.endT * 1000 < w[1] && (!market || marketOf(r) === market);
    });
    var label = w[2] + (market ? ' on ' + name(market) : '') + ' (UTC)';
    if (!a.length) return label + (period === 'yesterday' ? ': no paper trade closed.' : ': no paper trade has closed yet.');
    var R = 0, won = 0, best = -Infinity, worst = Infinity;
    a.forEach(function (r) { var v = +r.R; R += v; if (v > 0) won++; best = Math.max(best, v); worst = Math.min(worst, v); });
    return label + ': ' + rr(R) + ' on ' + pl(a.length, 'closed trade') + ', ' + won + ' won. Best ' + rr(best) + ', worst ' + rr(worst) + '. Obsidian forward paper record, before costs.';
  }
  function openTrades(records, market) {
    var a = (records || []).filter(function (r) { return r && r.status === 'open' && (!market || marketOf(r) === market); });
    if (!a.length) return 'No Obsidian paper trade is open' + (market ? ' on ' + name(market) : '') + ' right now.';
    return pl(a.length, 'open paper trade') + ':\n' + a.slice(0, 8).map(function (r) {
      var k = marketOf(r);
      return '• ' + (+r.side > 0 ? 'Buy ' : 'Sell ') + name(k) + ' at ' + px(k, r.entry) + ', stop ' + px(k, r.stop) + (r.target ? ', target ' + px(k, r.target) : '') + (r['float'] != null ? ' · ' + rr(+r['float']) : '');
    }).join('\n') + (a.length > 8 ? '\n…and ' + (a.length - 8) + ' more.' : '');
  }
  function upcoming(events, now, ask) {
    var cur = ask.market && M[ask.market] ? [M[ask.market][4] || 'USD'].concat(M[ask.market][5] === 100000 ? [ask.market.slice(0, 3).toUpperCase()] : []) : null;
    var from = now - 30 * 6e4, to = ask.period === 'today' ? span('today', now)[0] + 864e5 : Infinity;
    return (Array.isArray(events) ? events : []).filter(function (e) {
      var t = Date.parse(e && e.at), parts = String((e && e.key) || '').split('|');
      return t >= from && t < to && (!cur || cur.indexOf(parts[0]) >= 0) && (!ask.key || new RegExp({ nfp: 'non-farm|nonfarm', fomc: 'fomc|federal funds' }[ask.key] || ask.key, 'i').test(parts[1] || ''));
    }).sort(function (a, b) { return Date.parse(a.at) - Date.parse(b.at); });
  }
  function eventLine(e, now) {
    var p = String(e.key).split('|'), t = Date.parse(e.at), left = (t - now) / 6e4;
    return p[0] + ' ' + p[1] + ' · ' + clock(t) + (left > 0 ? ' (in ' + hm(left) + ')' : ' (just out)') + (e.actual != null ? ' · actual ' + e.actual : '') + (e.forecast ? ' · forecast ' + e.forecast : '') + (e.previous ? ' · previous ' + e.previous : '');
  }
  function newsText(events, now, ask) {
    var a = upcoming(events, now, ask);
    if (!a.length) return 'I see no matching release on the desk’s calendar' + (ask.period === 'today' ? ' for the rest of today' : '') + '.';
    return (ask.key || a.length === 1 ? 'Next' : 'Coming up') + ':\n' + a.slice(0, ask.key ? 1 : 4).map(function (e) { return '• ' + eventLine(e, now); }).join('\n');
  }
  // each session's UTC hours on date d from the city's own clock; the same function as the Desk's window.msSess (tests/session-hours.test.mjs)
  var sess = function (d) {
    var off = function (z) { var p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: z, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(d).forEach(function (x) { p[x.type] = +x.value; });
      return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(d / 6e4) * 6e4) / 36e5); };
    var of = function (z, a, b) { var o = off(z); return [(a - o + 24) % 24, (b - o + 24) % 24]; }, ny = of('America/New_York', 8, 17);
    return { Asia: of('Asia/Tokyo', 9, 18), London: of('Europe/London', 8, 17), 'New York': ny, week: ny[1] };
  };
  // the two days forex and gold do not trade: the trading day runs from 17:00 to 17:00 New York, so each starts the evening before (tests/session-hours.test.mjs)
  var shut = function (d) { var p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'numeric', day: 'numeric' }).format(+d + 252e5); return p === '12/25' ? 'Christmas Day' : p === '1/1' ? 'New Year’s Day' : ''; };
  function sessions(now) {
    var d = new Date(now), h = d.getUTCHours() + d.getUTCMinutes() / 60, day = d.getUTCDay(), Z = sess(d);
    if (day === 6 || (day === 0 && h < Z.week) || (day === 5 && h >= Z.week)) return 'The forex and gold markets are closed for the weekend. They reopen on Sunday evening (17:00 in New York).';
    if (shut(d)) return shut(d) + ': the forex and gold markets are closed. They reopen at 17:00 in New York' + (day === 5 || (day === 4 && h >= Z.week) ? ' on Sunday' : '') + '.';
    var left = function (x) { return ((x - h + 24) % 24) * 60; };
    return ['Asia', 'London', 'New York'].map(function (n) { return [n, Z[n][0], Z[n][1]]; }).map(function (s) {
      var on = s[1] > s[2] ? h >= s[1] || h < s[2] : h >= s[1] && h < s[2];
      return s[0] + ': ' + (on ? 'open, closes in ' + hm(left(s[2])) : 'opens in ' + hm(left(s[1])));
    }).join('\n') + '\nOther holidays are not counted.';
  }
  function positionSize(a) {
    var k = a.market;
    if (!k) return 'Which market? For example: “size for 1% of 10000 with a 50 pip stop on EUR/USD”.';
    var m = M[k], cash = a.cash || (a.pct && a.account ? a.account * a.pct / 100 : 0);
    if (!m || !m[5]) return 'Contract sizes for ' + name(k) + ' differ between brokers, so I won’t guess a lot size. Check the value of one point on your broker, then: lots = money at risk ÷ (stop in points × point value per lot).';
    if (!cash) return 'How much money is at risk? Say “risk $100”, or “1% of 10000”.';
    var move = a.move || (a.pips ? a.pips * m[3] : 0);
    if (!move) return 'Where is the stop? Give it in pips, or as a price distance such as “stop $5”. No trade without a stop.';
    var perLot = move * m[5];   // in the quote currency
    return { cash: cash, move: move, perLot: perLot, quote: m[4], market: k, pct: a.pct, account: a.account };
  }
  // rate: how many dollars one unit of the quote currency is worth
  function sizeText(s, rate) {
    var lots = Math.floor(s.cash / (s.perLot * rate) * 100 + 1e-9) / 100, pips = s.move / M[s.market][3];
    var head = 'Risking $' + s.cash.toLocaleString('en-US', { maximumFractionDigits: 2 }) + (s.pct ? ' (' + s.pct + '%)' : '') + ' on ' + name(s.market) + ' with a stop ' + (s.market === 'xau' || s.market === 'xag' ? '$' + +s.move.toFixed(3) + ' away' : +pips.toFixed(1) + ' pips away') + ': ';
    if (lots < 0.01) return head + 'even 0.01 lot risks more than that. Use a larger risk or skip the trade.';
    return head + lots.toFixed(2) + ' lots (actual risk about $' + (lots * s.perLot * rate).toFixed(2) + ' before spread and slippage).\nAssumes ' + M[s.market][5].toLocaleString('en-US') + ' units in one lot and a dollar account: check your broker’s contract size.' + (s.pct > 2 ? '\nThat is more than 2% on one trade, which is a lot.' : '');
  }
  // the days a market really traded: the UTC Sunday candle of these markets holds two hours, so it is no "previous day" and no normal day
  // (23 Dec 2026, as on the charts and Markets). The newest candle stays: on a Sunday evening it is today.
  function realDays(j) { var b = j && j.bars || []; return b.filter(function (x, i) { return i === b.length - 1 || new Date(x.time * 1000).getUTCDay() !== 0; }); }
  // the market is shut and the newest candle is an older day: its name, else ''
  function oldDay(b, now) { return Number.isFinite(b.time) && Math.floor(b.time / 86400) < Math.floor(now / 864e5) ? new Date(b.time * 1000).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }) : ''; }
  function priceText(k, daily, now) {
    var b = daily[daily.length - 1], p = daily[daily.length - 2], ch = (b.close - p.close) / p.close * 100;
    var was = oldDay(b, now);
    return name(k) + (was ? ' closed at ' : ' is ') + px(k, b.close) + (was ? ' on ' + was : '') + ', ' + (ch >= 0 ? 'up ' : 'down ') + Math.abs(ch).toFixed(2) + '% on the previous day’s close. ' + (was ? 'That day’s range ' : 'Today’s range so far ') + px(k, b.low) + ' – ' + px(k, b.high) + '. OANDA mid price; days run on UTC.';
  }
  function levelsText(k, d, now) {
    var was = oldDay(d[d.length - 1], now);
    var b = d[d.length - 1], p = d[d.length - 2], wk = d.slice(-6, -1), n = d.slice(-15, -1);
    var atr = n.reduce(function (s, x, i) { var c = i ? n[i - 1].close : x.open; return s + Math.max(x.high - x.low, Math.abs(x.high - c), Math.abs(x.low - c)); }, 0) / n.length;
    return name(k) + ' levels (price ' + px(k, b.close) + '):\n• ' + (was ? 'The day before ' + was : 'Previous day') + ': high ' + px(k, p.high) + ', low ' + px(k, p.low) + ', close ' + px(k, p.close)
      + '\n• ' + (was ? 'The 5 days before ' + was : 'Last 5 days') + ': high ' + px(k, Math.max.apply(null, wk.map(function (x) { return x.high; }))) + ', low ' + px(k, Math.min.apply(null, wk.map(function (x) { return x.low; })))
      + '\n• ' + (was || 'Today so far') + ': high ' + px(k, b.high) + ', low ' + px(k, b.low)
      + '\n• A normal day moves about ' + px(k, atr) + ' (14-day ATR); ' + (was || 'today has') + ' used ' + Math.round((b.high - b.low) / atr * 100) + '% of it.';
  }

  var HELP = 'I can do:\n• “get me ready for gold”: the chart, the key levels, the trend and today’s news\n• “open gold 15m, add rsi and ema 200, mark yesterday’s high and low”, from any page\n• “gold, silver and nasdaq side by side” or “gold on 5m, 15m and 1h”\n• “draw a line at 3,600”, “remove your lines”, “start a replay from 3 days ago”\n• “save this layout as London”, “open layout London”\n• “save routine london: open gold 15m, add vwap, mark last week”, then “run london routine”; “again”\n• “alert me when gold drops below 3,550”\n• “remind me in 30 minutes to check gold”, “10 minutes before CPI”\n• “add … to my list”, “my list”, “undo that”\n• “dark mode”, “deep water”, “colour blue”\n• “my account is 10000”, “I risk 1%”, then “size for 50 pip stop on EUR/USD”\nI can answer:\n• “what moved today”\n• “brief me”\n• “how did we do today / this week”\n• “open trades”\n• “gold price”, “levels for gold”, “trend on EUR/USD”\n• “next news”, “when is CPI”\n• “sessions”\n• “size for 1% of 10000, 50 pip stop on EUR/USD”\n• “positioning on gold”, “is the system running”\nThen follow up: “and silver?”';

  async function run(a, deps) {
    var now = deps.now(), safe = function (p) { return p.then(function (v) { return v; }, function () { return null; }); };
    var json = function (path) { return safe(deps.json(path)); };
    var daily = async function (k) { var j = await safe(deps.bars(k, '1d', 30)); var d = realDays(j); return d.length > 15 ? d : null; };
    var none = function (what) { return 'I can’t read ' + what + ' just now (it may not be shared with this account). Nothing is guessed.'; };
    if (a.intent === 'help') return HELP;
    if (a.intent === 'session') return sessions(now);
    if (a.intent === 'movers') {
      var keys = ['xau', 'xag', 'eurusd', 'gbpusd', 'usdjpy', 'audusd', 'nas100', 'spx500', 'wtico'];
      var all = await Promise.all(keys.map(async function (k) { var j = await safe(deps.bars(k, '1d', 4)), b = realDays(j).slice(-2); return b.length === 2 ? [k, (b[1].close - b[0].close) / b[0].close * 100, oldDay(b[1], now)] : null; }));
      var open2 = all.filter(function (x) { return x && !x[2]; }), got2 = (open2.length ? open2 : all.filter(Boolean)).sort(function (x, y) { return Math.abs(y[1]) - Math.abs(x[1]); });
      return got2.length ? (open2.length ? 'Biggest movers today' : 'The markets are closed. Biggest movers on ' + got2[0][2]) + ':\n' + got2.slice(0, 5).map(function (x) { return '• ' + name(x[0]) + ' ' + (x[1] >= 0 ? '+' : '−') + Math.abs(x[1]).toFixed(2) + '%'; }).join('\n') : none('the candles');
    }
    if (a.intent === 'results' || a.intent === 'open') {
      var d = await json('obsidian/desk.json');
      if (!d || !d.records) return none('the Obsidian trades');
      return a.intent === 'open' ? openTrades(d.records, a.market) : results(d.records, a.period || 'today', a.market, now);
    }
    if (a.intent === 'news') { var ev = await json('macro/events.json'); return Array.isArray(ev) ? newsText(ev, now, a) : none('the calendar'); }
    if (a.intent === 'price' || a.intent === 'levels') { var b = await daily(a.market); return b ? (a.intent === 'price' ? priceText : levelsText)(a.market, b, now) : none('the ' + name(a.market) + ' candles'); }
    if (a.intent === 'trend') {
      var sn = await json('snapshot.json'), t = sn && sn.markets && sn.markets[a.market] && sn.markets[a.market].trend;
      if (!t) return 'The desk doesn’t read a trend for ' + name(a.market) + '. Open it in Charts Pro to mark the structure.';
      var say = function (v) { return v > 0 ? 'up' : v < 0 ? 'down' : 'sideways'; };
      return name(a.market) + ' structure as the desk reads it: daily ' + say(t['1d']) + ', 4-hour ' + say(t['4h']) + ', 1-hour ' + say(t['1h']) + '. A reading of what has happened, not a forecast.';
    }
    if (a.intent === 'cot') {
      var c = await json('macro/cot.json'), x = c && (c.markets || []).find(function (y) { return y.k === a.market; });
      if (!c) return none('the positioning file');
      if (!x) return 'There is no positioning figure for ' + name(a.market) + ' on the desk.';
      return name(a.market) + ' positioning (' + x.who + ', as of ' + x.asOf + '): net ' + Number(x.net).toLocaleString('en-US') + ' contracts, ' + (x.chg1 >= 0 ? '+' : '') + Number(x.chg1).toLocaleString('en-US') + ' on the week. Background only: the desk’s study found no edge in it.';
    }
    if (a.intent === 'health') {
      var h = await json('health.json');
      if (!h || !h.brief) return none('the health check');
      return (h.brief.status === 'ok' ? 'The last health check was clean.' : 'The last health check found problems: ' + h.brief.line) + '\nChecked ' + hm((now - Date.parse(h.at)) / 6e4) + ' ago.';
    }
    if (a.intent === 'size') {
      var s = positionSize(a);
      if (typeof s === 'string') return s;
      if (s.quote === 'USD') return sizeText(s, 1);
      var leg = M[s.quote.toLowerCase() + 'usd'] ? [s.quote.toLowerCase() + 'usd', false] : ['usd' + s.quote.toLowerCase(), true];
      var lj = await safe(deps.bars(leg[0], '1h', 2)), last = lj && lj.bars && lj.bars.length && lj.bars[lj.bars.length - 1].close;
      return last ? sizeText(s, leg[1] ? 1 / last : last) : none('the exchange rate I need for ' + s.quote);
    }
    if (a.intent === 'brief') {
      var got = await Promise.all([json('obsidian/desk.json'), json('macro/events.json'), json('health.json'), daily('xau')]);
      var lines = [];
      if (got[3]) lines.push(priceText('xau', got[3], now).split(/ (?:Today’s|That day’s)/)[0]);
      if (got[0] && got[0].records) { lines.push(results(got[0].records, 'today', null, now).replace(' Obsidian forward paper record, before costs.', '')); lines.push(openTrades(got[0].records)); }
      if (Array.isArray(got[1])) { var u = upcoming(got[1], now, {}); if (u.length) lines.push('Next release: ' + eventLine(u[0], now)); }
      if (got[2] && got[2].brief && got[2].brief.status !== 'ok') lines.push('Needs a look: ' + got[2].brief.line);
      lines.push(sessions(now).split('\nOther')[0].replace(/\n/g, ' · '));
      return lines.join('\n\n');
    }
    return null;
  }

  // a release close enough to matter: within 30 minutes, for the currencies that move gold and the dollar
  function headsUp(events, now) {
    var e = upcoming(events, now, {}).find(function (x) { var left = Date.parse(x.at) - now; return left > 0 && left <= 30 * 6e4 && /^(USD|ALL)\|/.test(x.key); });
    return e ? { id: e.id || e.key + e.at, text: String(e.key).split('|').join(' ') + ' in ' + hm((Date.parse(e.at) - now) / 6e4), detail: eventLine(e, now) + '\nSpreads widen and stops can slip around a release.' } : null;
  }

  var api = Object.freeze({ marketIn: marketIn, parse: parse, run: run, headsUp: headsUp, results: results, sessions: sessions, markets: M });
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  var cache = {};
  function get(url, ttl) {
    var c = cache[url];
    if (c && Date.now() - c.at < ttl) return c.p;
    var p = fetch(url, { credentials: 'same-origin', signal: AbortSignal.timeout(12000) }).then(function (r) { if (!r.ok) throw Error(String(r.status)); return r.json(); });
    cache[url] = { at: Date.now(), p: p };
    p.catch(function () { delete cache[url]; });
    return p;
  }
  var deps = {
    json: function (p) { return get('/cdata/' + p, 60000); },
    bars: function (s, tf, n) { return get('/md/bars?sym=' + encodeURIComponent(s) + '&tf=' + tf + '&n=' + n, 15000); },
    now: function () { return Date.now(); }
  };
  root.AureumPetDesk = Object.freeze(Object.assign({}, api, { answer: function (a) { return run(a, deps); }, soon: function () { return deps.json('macro/events.json').then(function (e) { return headsUp(e, Date.now()); }, function () { return null; }); } }));
})(typeof window !== 'undefined' ? window : this);
