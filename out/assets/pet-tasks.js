/* The pet's tasks (22 Dec 2026, owner: "he must be like a real personal assistant that can do tasks inside the website"): open a
   chart, set a price alert or a reminder, keep a to-do list, change the look, go to a page, remember the account size and risk,
   do sums. Several in one sentence ("open gold 15m and remind me in 10 minutes"). Everything stays on this device; no language model,
   no cost. It never places, changes or cancels an order, and never touches a trade rule or another member.
   On X Charts it also adds indicators, puts markets side by side, marks levels, runs a replay, saves and opens layouts; asked on another
   page it opens the charts and carries on there. Routines keep several tasks under one name.
   plan() is pure; run() and tick() take their world as an argument, so tests/pet-tasks.test.mjs runs them offline. */
(function (root) {
  'use strict';
  var D = typeof module !== 'undefined' && module.exports ? require('./pet-desk.js') : root.AureumPetDesk;
  if (!D) return;
  var TF_NAME = { '1m': '1-minute', '5m': '5-minute', '15m': '15-minute', '30m': '30-minute', '1h': '1-hour', '4h': '4-hour', '1d': 'daily', '1w': 'weekly' };
  // "the one hour chart", as people say it
  var DIGIT = { one: 1, four: 4, five: 5, fifteen: 15, thirty: 30 }, digits = function (q) { return q.replace(/\b(one|four|five|fifteen|thirty)(?=[ -]?(?:min|hour|hr))/g, function (w) { return DIGIT[w]; }); };
  function frameIn(q) {
    q = digits(q);
    var m;
    if ((m = /\b(1|5|15|30) ?-?(?:m|min|mins|minute)s?\b/.exec(q)) || (m = /\bm(1|5|15|30)\b/.exec(q))) return m[1] + 'm';
    if ((m = /\b(1|4) ?-?(?:h|hr|hour)s?\b/.exec(q)) || (m = /\bh(1|4)\b/.exec(q))) return m[1] + 'h';
    if (/\b(daily|d1|1d)\b/.test(q)) return '1d';
    if (/\b(weekly|w1|1w)\b/.test(q)) return '1w';
    return /\bhourly\b/.test(q) ? '1h' : null;
  }
  var toNum = function (s) { var m = /^([\d.]+)(k|m)?$/i.exec(String(s).replace(/\$/g, '').replace(/^(\d+),(\d+)(?=[km]?$)/i, function (all, a, b) { return b.length === 3 && a !== '0' && a.length < 4 ? all : a + '.' + b; }).replace(/,/g, '')); return m ? +m[1] * (/k/i.test(m[2] || '') ? 1e3 : /m/i.test(m[2] || '') ? 1e6 : 1) : NaN; };
  var minutes = function (n, unit) { return +n * (/^d/.test(unit) ? 1440 : /^h/.test(unit) ? 60 : 1); };
  var PLACES = { journal: ['/#journal', 'your journal'], obsidian: ['/#obsidian', 'Obsidian'], profile: ['/#profile', 'your profile'], settings: ['/#profile', 'your profile'],
    calendar: ['/#council/calendar', 'the calendar'], 'this week': ['/#council/week', 'This week'], 'all trades': ['/#council/trades', 'all trades'], 'trade history': ['/#council/trades', 'all trades'],
    council: ['/#obsidian', 'Obsidian, which replaced the council'], 'my trades': ['/#journal', 'your journal'], challenge: ['/challenge', 'the Chart of the Day'], users: ['/#users', 'the Users page'] };
  var TINTS = /^(?:set |change |make )?(?:the )?(?:site |accent )?(?:colou?r|tint)(?: to| it)? (sage|gold|blue|lilac|rose|red|pure black|pitch black|black|teal|copper|olive|plum|indigo|slate)$|^(?:make (?:it|the site) )(sage|gold|blue|lilac|rose|red|pure black|pitch black|black|teal|copper|olive|plum|indigo|slate)$/;

  // an expression of numbers and + - * / ( ), read without eval
  function sum(text) {
    var s = text.replace(/\b0,(\d)/g, '0.$1').replace(/(\d),(\d{1,2})(?![\d,])/g, '$1.$2').replace(/,/g, '').replace(/×|x(?= ?\d)/g, '*').replace(/÷/g, '/').replace(/([\d.]+) ?% of ?/g, '($1/100)*').replace(/([*×]) ?([\d.]+) ?%/g, '$1($2/100)').replace(/\s+/g, ''), i = 0;
    if (!/^[\d.()+\-*/]+$/.test(s) || !/\d\)?[+\-*/]\(?-?[\d.]/.test(s)) return null;
    var atom = function () { if (s[i] === '-') { i++; return -atom(); } if (s[i] === '(') { i++; var v = add(); if (s[i++] !== ')') throw 0; return v; } var m = /^\d*\.?\d+/.exec(s.slice(i)); if (!m) throw 0; i += m[0].length; return +m[0]; };
    var mul = function () { var v = atom(); while (s[i] === '*' || s[i] === '/') v = s[i++] === '*' ? v * atom() : v / atom(); return v; };
    var add = function () { var v = mul(); while (s[i] === '+' || s[i] === '-') v = s[i++] === '+' ? v + mul() : v - mul(); return v; };
    try { var out = add(); return i === s.length && isFinite(out) ? Math.round(out * 1e8) / 1e8 : null; } catch (e) { return null; }
  }

  // ---- the charts: indicators by the words people use, several markets or timeframes at once ----
  var INDS = [['volume profile', 'vprof'], ['bollinger(?: bands?)?|bbands?|bb', 'bb'], ['super ?trend', 'st'], ['stoch(?:astic)? ?rsi', 'stochrsi'], ['stoch(?:astics?)?', 'stoch'], ['ichimoku(?: cloud)?', 'ichi'], ['donchian(?: channels?)?', 'donch'],
    ['keltner(?: channels?)?', 'kc'], ['hull(?: ma| average)?|hma', 'hma'], ['williams ?%? ?r|%r', 'willr'], ['money flow|mfi', 'mfi'], ['on[- ]balance volume|obv', 'obv'], ['weighted (?:moving )?average|wma', 'wma'], ['exponential (?:moving )?averages?|emas?', 'ema'],
    ['simple moving averages?|moving averages?|smas?|ma', 'sma'], ['parabolic sar|psar', 'psar'], ['vwap', 'vwap'], ['rsi', 'rsi'], ['macd', 'macd'], ['adx', 'adx'], ['cci', 'cci'], ['atr', 'atr']];
  function indsIn(q) {
    var left = ' ' + q + ' ', out = [];
    INDS.forEach(function (d) {
      // "200 ema", "ema 200", "ema 50 and 200"
      left = left.replace(new RegExp('(?:\\b(\\d{1,3})[- ]?(?:period |day )?)?(?<![a-z%])(?:' + d[0] + ')(?![a-z])((?:,? ?(?:and |& )?(?:of |length |period )?\\d{1,3}\\b(?! ?(?:' + INDS.map(function (x) { return x[0]; }).join('|') + ')(?![a-z])))*)', 'g'), function (all, a, b) {
        var n = (a ? [a] : []).concat(String(b || '').match(/\d+/g) || []); (n.length ? n : [null]).forEach(function (v) { out.push({ t: d[1], n: v == null ? null : +v }); }); return ' ';
      });
    });
    left = left.replace(/\b(?:the|a|an|and|with|to|on|onto|from|my|this|it|chart|charts|indicators?|period|length|also|please)\b|[,&]/g, ' ').trim();
    return out.length && !left ? out : null;
  }
  function framesIn(q) { return (digits(q).match(/\b(?:(?:1|5|15|30) ?-?(?:m|min|mins|minutes?)|m(?:1|5|15|30)|(?:1|4) ?-?(?:h|hr|hours?)|h(?:1|4)|daily|d1|1d|weekly|w1|1w|hourly)\b/g) || []).map(frameIn).filter(function (x, i, a) { return x && a.indexOf(x) === i; }); }
  function marketsIn(q) { return q.split(/,| and | & | vs\.? | versus | with |\+/).map(function (x) { return D.marketIn(x.trim()); }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }); }
  // the tools under Explore on X Charts, by the words people use; the first four are switches, the others open their panel
  var TOOLS = [['traps', /\btraps?(?: ?spotter)?\b|\bwhere (?:are|do) (?:the |all the )?stops\b(?: rest| sit)?/], ['odds', /\bhonest odds\b|\bthe odds\b|^odds$/], ['ghost', /\bghost\b/], ['mood', /\bmood ?light\b/],
    ['twin', /\b(?:chart )?twin\b/], ['futures', /\btwo futures\b/], ['days', /\bbig days?\b|\bfamous days?\b/], ['story', /\b(?:clip|short video|story) (?:of|about) (?:today|the day)\b/]];
  function tool(q, here) {
    if (/^(?:what|why|how|explain|is|was)\b|\b(?:pine|scripts?|strategy|indicators?|code|backtest)\b/.test(q) || q.split(' ').length > 9) return null;
    for (var i = 0; i < TOOLS.length; i++) if (TOOLS[i][1].test(q)) return { do: 'tool', k: TOOLS[i][0], on: !/\b(?:off|hide|remove|stop|disable)\b/.test(q), market: here };
    if (/^(?:take (?:a )?)?screen ?shot(?: of .+)?$|^(?:save|take|make|get)(?: me)? (?:a |the )?picture\b/.test(q)) return { do: 'tool', k: 'picture', on: true, market: here };
    if (/^(?:mark|show|draw|turn on)(?: me)?(?: the| my)? (?:market )?(?:structure|markup|support and resistance|s ?(?:&|and) ?r|zones)\b/.test(q)) return { do: 'view', k: 'markup', on: true, market: here, chart: true };
    if (/^(?:hide|remove|turn off)(?: the)? (?:market )?(?:structure|markup|zones)\b/.test(q)) return { do: 'view', k: 'markup', on: false, market: here, chart: true };
    if (/^zoom (?:in|out)$|^(?:make it |a bit )?(?:bigger|closer|smaller)$/.test(q)) return { do: 'view', k: 'zoom', on: /in$|bigger|closer/.test(q), chart: true };
    if (/^(?:go to |back to |show )?(?:the )?(?:latest|last|newest|current) (?:candle|bar)$|^(?:reset|fit)(?: the)? (?:zoom|chart|view)$/.test(q)) return { do: 'view', k: 'fit', on: true, chart: true };
    return null;
  }
  function onChart(q, said, last) {
    q = q.replace(/^(?:take|turn|switch) (.+) off$/, function (all, x) { return indsIn(x) ? 'remove ' + x : all; });   // "take the RSI off"
    var m, here = D.marketIn(q), L, T0 = tool(q, here); if (T0) { if (T0.chart) { T0.do = 'sight'; delete T0.chart; } return T0; }
    if (/^clear (?:the |my )?charts?$/.test(q)) return { do: 'unind', list: null };
    if ((m = /^(?:add|put|show(?: me)?|turn on|plot|use|apply) (.+)$/.exec(q)) && (L = indsIn(m[1]))) return { do: 'ind', list: L };
    if ((m = /^(?:remove|delete|hide|take off|turn off|drop|clear) (.+)$/.exec(q))) {
      if (/^(?:(?:all|the|my) )*indicators$/.test(m[1])) return { do: 'unind', list: null };
      if (/^(?:the |your |those |these |all your )*(?:lines?|levels?|marks?)(?: you (?:drew|made|marked))?$/.test(m[1])) return { do: 'unmark' };
      if ((L = indsIn(m[1]))) return { do: 'unind', list: L };
    }
    if (/^(?:mark|draw|plot|add|show|put)\b.*\b(?:yesterday|previous day|prior day|last day|last week|previous week|pdh|pdl|pwh|pwl|daily levels|weekly levels|key levels|the levels)\b/.test(q) && !/alert|remind|list/.test(q)) {
      var w = /\bweek|pw[hl]\b/.test(q), d = /yesterday|\bday\b|pd[hl]\b|daily/.test(q);
      return { do: 'mark', what: w && !d ? 'week' : d && !w ? 'day' : 'both', market: here };
    }
    if ((m = /^(?:draw|mark|put|add|plot)(?: me)?(?: a| an| the)?(?: horizontal)?(?: line| level)?(?: at| on)? ?\$?(\d[\d,]*(?:\.\d+)?k?)(?: (?:on|for) .+)?$/.exec(q)) || (m = /^(?:draw|mark|put|add|plot) (?:a |the )?(?:line|level) on .+ at \$?(\d[\d,]*(?:\.\d+)?k?)$/.exec(q))) return { do: 'level', price: toNum(m[1]), market: here };
    if (/^(?:exit|stop|leave|close|end|quit) (?:the )?replay$|^back to live$/.test(q)) return { do: 'replay', off: true };
    if ((m = /^(?:start |run |open |begin )?(?:a |the )?replay\b(.*)$/.exec(q))) {
      var ago = /(\d{1,3}) days?/.exec(m[1]), wk = /(\d{1,2}) weeks?|(?:last|a) week/.exec(m[1]);
      return { do: 'replay', days: ago ? +ago[1] : wk ? 7 * (+wk[1] || 1) : /today/.test(m[1]) ? 0 : 1, market: here, frame: frameIn(q) };
    }
    if ((m = /^save (?:this |the |my )?(?:chart |charts )?(?:layout|charts?|view)(?: as| called| named)? (.{1,40})$/i.exec(said))) return { do: 'layout', save: true, name: m[1].replace(/^["“']|["”']$/g, '') };
    if ((m = /^(?:open|load|show|use) (?:my |the )?layout (.{1,40})$/i.exec(said)) || (m = /^(?:open|load|use) (?:my |the )?(.{1,40}) layout$/i.exec(said))) return { do: 'layout', name: m[1].replace(/^["“']|["”']$/g, '') };
    if (/^(?:open|show|show me|put|compare|pull up|bring up|chart)\b/.test(q) || /side by side$/.test(q) || (framesIn(q).length > 1 && here && /^[^ ]+(?: [^ ]+)? (?:on|in) /.test(q))) {
      var K = marketsIn(q.replace(/^(?:open|show me|show|put|compare|pull up|bring up|chart) /, '')), F = framesIn(q), side = /side by side|next to each other|\bgrid\b|together|\bcharts\b/.test(q);
      if (K.length > 1 && (side || F.length)) return { do: 'charts', list: K.slice(0, 4).map(function (k, i) { return { k: k, tf: F.length > 1 ? F[i] || F[0] : F[0] || null }; }), market: K[0] };
      if (K.length < 2 && F.length > 1) { var k1 = K[0] || (/\b(?:it|that)\b/.test(q) && last && last.market) || null; return { do: 'charts', list: F.slice(0, 4).map(function (f) { return { k: k1, tf: f, same: true }; }), market: k1 }; }
    }
    return null;
  }
  // "get me ready for gold": the chart, the levels that matter, then the trend and the next release
  function prepare(k, f) { return [{ do: 'chart', market: k, frame: f || '15m' }, { do: 'mark', what: 'both', market: k }, { do: 'ask', ask: { intent: 'trend', market: k }, market: k }, { do: 'ask', ask: { intent: 'news', market: k, period: 'today', key: null }, market: k }]; }

  function one(raw, last) {
    var text = String(raw || '').replace(/[’]/g, "'").replace(/\s+/g, ' ').trim();
    var q = text.toLowerCase().replace(/^(?:(?:hey|hi|ok|okay|and|also)[ ,]+)?(?:(?:can|could|would) you |i want you to |please |pls )*/, '').replace(/[?!. ]+$/, '').replace(/ please$/, '');
    if (!q || q.length > 300) return null;
    if (/^(?:undo(?: (?:that|it|this|the last one))?|take (?:that|it) back)$/.test(q)) return { do: 'undo' };
    var said = text.replace(/[?!. ]+$/, ''), market = D.marketIn(q) || (/\b(?:it|that|this one)\b/.test(q) ? (last && last.market) || null : null), m, n;

    if (/^(?:buy|sell|short|long|go long|go short)\b|^(?:place|send|submit|execute|open) (?:a |an )?(?:market |limit |live |real )?(?:order|trade|position)\b|^close (?:my |the |all )?(?:\S+ )?(?:trade|position|order)s?\b/.test(q)) return { do: 'noorder' };

    // a session's opening
    if ((m = /^(?:remind|tell|alert|notify|warn|ping|wake) me (?:when|once|at) (?:the )?(london|new york|asia|tokyo)(?: session)?(?: opens?| starts?)?$/.exec(q))) return { do: 'remind', city: m[1] === 'london' ? 'London' : m[1] === 'new york' ? 'New York' : 'Asia', text: '' };
    if (/^(?:remind|tell|alert|notify|warn|ping|wake) me before (?:the )?(?:london|new york|asia|tokyo)(?: session)?(?: opens?| starts?)?$/.test(q)) return { do: 'leadtime' };

    // reminders
    if (/^(?:show |list )?(?:me )?(?:my )?reminders$|^what are my reminders$/.test(q)) return { do: 'reminders' };
    if ((m = /^(?:cancel|delete|remove|clear) (?:my |the |all )?reminders?(?: (\d+))?$/.exec(q))) return { do: 'unremind', n: m[1] ? +m[1] : null, all: q.endsWith(' all reminders') };
    if (/^remind me\b|^set (?:a )?(?:reminder|timer)\b|^wake me\b/.test(q)) {
      var rest = said.slice(said.toLowerCase().search(/remind me|reminder|timer|wake me/)).replace(/^(?:remind me|reminder|timer|wake me)\s*(?:for |in(?= \d))?/i, function (x) { return /in$/i.test(x) ? 'in' : ''; });
      var out = { do: 'remind' }, strip = function (re) { rest = rest.replace(re, ' ').replace(/\s+/g, ' ').trim(); };
      if (/\bevery ?(?:day|week|hour|morning|evening|night|weekday|month|\d|mon|tue|wed|thu|fri|sat|sun)/i.test(rest)) return { do: 'remindonce' };
      // "half an hour", "an hour and a half", "2 hours and 30 minutes", "1.5 hours": one number of minutes
      rest = rest.replace(/\b(?:a )?quarter (?:of )?an hour\b/i, '15 minutes').replace(/\b(?:a )?half (?:an )?hour\b/i, '30 minutes').replace(/\b(\d+|an?|one) hours? and a half\b/i, function (all, n) { return (/\d/.test(n) ? +n : 1) * 60 + 30 + ' minutes'; }).replace(/\b(?:an|one) hour\b/i, '60 minutes').replace(/\b(?:a|one) (minute|day)\b/i, '1 $1')
        .replace(/\b(\d+) ?(?:h|hrs?|hours?)(?: and |, | )?(\d+)(?: ?(?:m|mins?|minutes?))?\b/i, function (all, h1, m1) { return h1 * 60 + +m1 + ' minutes'; });
      if ((m = /(\d+(?:[.,]\d+)?) ?(min|mins|minutes?|m|h|hrs?|hours?|days?)\b ?before (.+)$/i.exec(rest))) {
        out.before = minutes(m[1].replace(',', '.'), m[2].toLowerCase());
        var w = m[3].toLowerCase(), e1 = /\b(cpi|nfp|fomc|fed|pce|ppi|gdp|ecb|boe|boj|rba|boc|snb|rbnz|payrolls?|jobs report)\b/.exec(w), e2 = /\b(london|new york|asia|tokyo)\b/.exec(w);
        if (e2) out.city = e2[1] === 'london' ? 'London' : e2[1] === 'new york' ? 'New York' : 'Asia';
        else if (e1) out.key = /fed/.test(e1[1]) ? 'fomc' : /payroll|jobs/.test(e1[1]) ? 'nfp' : e1[1];
        else if (/\b(?:news|release|event)\b/.test(w)) out.key = null;
        else return { do: 'remindwhen' };
        out.text = rest.slice(0, m.index).trim() || (/ to (.+)$/i.exec(m[3]) || [])[1] || ''; return out;
      }
      if ((m = /(?:\bin |^)?(\d+(?:[.,]\d+)?) ?(min|mins|minutes?|h|hrs?|hours?|days?)\b(?: from now| time)?/i.exec(rest))) { out.in = Math.round(minutes(m[1].replace(',', '.'), m[2].toLowerCase())); strip(m[0]); }
      else if ((m = /\bat (\d{1,2})(?::(\d\d))? ?(am|pm)?\b/i.exec(rest))) {
        var h = +m[1]; if (/pm/i.test(m[3] || '') && h < 12) h += 12; if (/am/i.test(m[3] || '') && h === 12) h = 0;
        if (h > 23 || +(m[2] || 0) > 59) return { do: 'remindwhen' };
        out.at = [h, +(m[2] || 0)]; strip(m[0]);
      } else return { do: 'remindwhen' };
      if (/\btomorrow\b/i.test(rest)) { out.tomorrow = true; strip(/\btomorrow\b/i); }
      if (out.at && (m = /\b(?:on |next |this )?(sun|mon|tues|wednes|thurs|fri|satur)day\b/i.exec(rest))) { out.day = ['sun', 'mon', 'tues', 'wednes', 'thurs', 'fri', 'satur'].indexOf(m[1].toLowerCase()); strip(m[0]); }
      out.text = rest.replace(/^(?:to|about|that|:|-)\s+/i, '').trim();
      return out;
    }

    if (/^(?:hide|go to sleep|go away|sleep|be quiet|close yourself|minimi[sz]e)$/.test(q)) return { do: 'hide' };
    if (/^(?:open|play|show|do|go to)?(?: the)? ?chart of the day$/.test(q)) return { do: 'go', to: 'challenge' };
    if (/^what(?:'s| is) my (?:risk|account|account size)$/.test(q)) return { do: 'mysize' };

    // price alerts
    if (/^(?:show |list )?(?:me )?(?:my )?(?:price )?alerts$/.test(q)) return { do: 'alerts' };
    if (/^(?:cancel|delete|remove|clear) (?:my |the |all )?(?:price )?alerts?$/.test(q)) return { do: 'unalert', market: market };
    if (/^(?:(?:set|add|make|create) (?:an? )?(?:price )?alert|(?:alert|tell|notify|warn|ping) me (?:when|if|once|at))\b/.test(q)) {
      // the price is the last number that is not part of a market's name (US30, NAS100)
      n = q.replace(/\b(?:us30|nas ?100|de40|ger40|jp225|uk100|spx500|us500|us100|s&p ?500)\b/g, ' ').replace(/ (?:on|in) (?:the )?(?:\d{1,2} ?-?(?:m|mins?|minutes?|h|hours?)|[mh]\d{1,2}|daily|weekly|hourly)(?: chart| candle)?\b/g, ' ');
      var up = /\b(?:above|over|rises?|up|breaks out|climbs?|gains?|jumps?|rall(?:y|ies))\b/, down = /\b(?:below|under|drops?|falls?|down|loses?|sinks?)\b/, both = /\b(above|over|below|under) \$?([\d,.]*\d)k? (?:and|or) (?:when it (?:is|goes) )?(above|over|below|under) \$?([\d,.]*\d)k?/.exec(n);
      // "drops 1%", "falls 20 dollars", "moves 50 pips" is a distance from the price now, never a price (24 Dec 2026: it set an alert at 1.0)
      var by = /\b(?:drops?|falls?|loses?|sinks?|rises?|gains?|climbs?|jumps?|moves?|goes (?:up|down)|down|up)(?: by| another| more than| over)? (\$ ?)?(\d[\d,]*(?:\.\d+)?) ?(%|percent|pips?|points?|dollars?|usd|\$)?/.exec(n), text0 = n;
      if (!market) market = last && last.market;
      if (market && by && (by[1] || by[3])) return { do: 'alert', market: market, by: toNum(by[2]), unit: /%|percent/.test(by[3] || '') ? '%' : /pip/.test(by[3] || '') ? 'pip' : '', dir: down.test(text0) ? 'b' : up.test(text0) ? 'a' : null };
      if (/%|\bpercent\b|\bpips?\b/.test(n)) return { do: 'alerthow' };
      if (market && both) return { do: 'alert', market: market, price: toNum(both[2]), dir: /above|over/.test(both[1]) ? 'a' : 'b', and: { price: toNum(both[4]), dir: /above|over/.test(both[3]) ? 'a' : 'b' } };
      n = n.match(/\d[\d,]*(?:\.\d+)?k?/g);
      if (!market) market = last && last.market;
      if (!market || !n) return { do: 'alerthow' };
      return { do: 'alert', market: market, price: toNum(n[n.length - 1]), dir: /\b(?:below|under|drops?|falls?|down|loses?)\b/.test(q) ? 'b' : /\b(?:above|over|rises?|up|breaks out|climbs?)\b/.test(q) ? 'a' : null };
    }

    // to-do list and notes
    if (/^(?:show |list )?(?:me )?(?:my )?(?:notes|list|to-?do(?: list)?|tasks)$|^what(?:'s| is) on my list$/.test(q)) return { do: 'notes' };
    if ((m = /^(?:done|finished|delete|remove|tick off) (?:note |item |task |number |#)?(\d+)$/.exec(q))) return { do: 'unnote', n: +m[1] };
    if (/^(?:clear|delete|empty) (?:my |the |all )?(?:notes|list|to-?do list|tasks)$/.test(q)) return { do: 'unnote', n: null };
    if ((m = /^(?:note(?: that| down)?|remember(?: that)?|add to (?:my )?(?:list|to-?do|tasks|notes)|todo)[: ]+(.+)$/i.exec(said)) || (m = /^add (.+) to (?:my )?(?:list|to-?do(?: list)?|tasks|notes)$/i.exec(said))) return { do: 'note', text: m[1].slice(0, 300) };

    // what it remembers about sizing
    if ((m = /^(?:my )?(?:account|balance|equity)(?: size)? (?:is |= ?)?\$? ?([\d,.]+[km]?)$/.exec(q))) return { do: 'account', value: toNum(D.thousands(m[1])) };
    if ((m = /^(?:my risk(?: per trade)? is|i risk|risk) ([\d.,]+) ?%(?: (?:a|per) trade)?$/.exec(q))) return { do: 'riskpct', value: +m[1].replace(',', '.') };
    if (/^forget (?:my )?(?:account|risk|sizing)$/.test(q)) return { do: 'forget' };

    // the look
    if ((m = /^(?:(?:switch|change|go|turn)(?: (?:to|on))? )?(?:the )?(dark|light) (?:mode|theme)(?: on)?$|^(?:switch|go) (dark|light)$/.exec(q))) return { do: 'theme', value: m[1] || m[2] };
    if (/^(?:(?:switch|change|turn|go)(?: to| on)? )?(?:the )?deep ?water(?: theme| look| on)?$|^turn on (?:the )?deep ?water$/.test(q)) return { do: 'look', value: 'deep' };
    if (/^(?:(?:switch|change|turn|go)(?: to| on)? )?(?:the )?liquid(?: theme| look| on)?$|^turn on (?:the )?liquid(?: theme| look)?$/.test(q)) return { do: 'look', value: 'liquid' };
    if (/^(?:(?:switch|change|go)(?: back)?(?: to)? )?(?:the )?(?:standard|normal|aureum|old) (?:look|theme)$|^(?:turn off )?(?:deep ?water|liquid) off$|^turn off (?:the )?(?:deep ?water|liquid)$/.test(q)) return { do: 'look', value: 'standard' };
    if ((m = TINTS.exec(q))) return { do: 'tint', value: /^(?:pure|pitch) /.test(m[1] || m[2]) ? 'pure' : m[1] || m[2] };
    if ((m = /^(?:(?:switch|change|go)(?: to)? )?(?:the )?(full|simple) (?:phone )?view$/.exec(q))) return { do: 'view', value: m[1] };

    // places on the Desk (the other pages are the companion's own navigation)
    if ((m = /^(?:open|go to|take me to|show me|show) (?:the |my (?!trades))?(journal|my trades|obsidian|profile|settings|calendar|this week|all trades|trade history|council|users)(?: page)?$/.exec(q))) return { do: 'go', to: m[1] };

    // routines: several tasks under one name
    if (/^(?:show |list )?(?:me )?(?:my )?routines$/.test(q)) return { do: 'routines' };
    if ((m = /^(?:save|create|make|set|new)(?: a| my| the)? routine(?: called| named)? ["“]?([\w -]{1,30}?)["”]? ?[:=] ?(.+)$/i.exec(said))) return { do: 'routine', name: m[1].trim().toLowerCase(), text: m[2].slice(0, 300) };
    if ((m = /^(?:delete|remove|forget) (?:my |the )?(?:routine ([\w -]{1,30})|([\w -]{1,30}) routine)$/.exec(q))) return { do: 'unroutine', name: (m[1] || m[2]).trim() };
    if ((m = /^(?:run|start|do|play) (?:my |the )?(?:routine ([\w -]{1,30})|([\w -]{1,30}) routine)$/.exec(q))) return { do: 'runroutine', name: (m[1] || m[2]).trim() };
    if (/^(?:do (?:that|it) again|again|repeat(?: that)?|same again)$/.test(q)) return { do: 'again' };

    var charted = onChart(q, said, last); if (charted) return charted;

    // a chart
    var frame = frameIn(q);
    if (market && (new RegExp('^(?:open|pull up|bring up|load|switch to|go to|show me|chart) (?:up )?(?:the )?(?:' + D.markets[market][1].split('|').filter(Boolean).map(function (w) { return w.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&'); }).join('|') + ')$')).test(q)) return { do: 'chart', market: market, frame: null };
    if (/^(?:open|show|pull up|bring up|load|switch|change|go to|chart)\b/.test(q) && (market || frame) && (frame || /\bchart\b/.test(q)) && !/backtest|layout|indicator/.test(q))
      return { do: 'chart', market: market, frame: frame };

    // sums
    if ((m = /^(?:r ?: ?r|rr|risk[ -]?reward)\b/.exec(q))) {
      var e = /entry ([\d.,]+)/.exec(q), s = /(?:stop|sl) ([\d.,]+)/.exec(q), t = /(?:target|tp) ([\d.,]+)/.exec(q);
      return e && s && t ? { do: 'rr', entry: toNum(e[1]), stop: toNum(s[1]), target: toNum(t[1]) } : { do: 'rrhow' };
    }
    var v = sum(q.replace(/^(?:what(?:'s| is)|calculate|calc|work out) /, ''));
    return v == null ? null : { do: 'sum', value: v, of: q.replace(/^(?:what(?:'s| is)|calculate|calc|work out) /, '') };
  }

  // One sentence, one or several tasks, and questions between them. Pieces are read left to right; a piece that is no task by itself is
  // tried together with the next one ("open gold" + "silver and nasdaq side by side"). What stays unread is said, never skipped in silence.
  var FREE = /^(?:note|remind|routine)$/, SPLIT = /\s*(?:;|,(?:\s+(?:and|then))*(?=\s+(?:remind|alert|tell me|open|show|add|note|set|switch|turn|mark|draw|plot|remove|hide|clear|start|run|replay|exit|save|compare|put|go|take|undo|what|what's|when|how|is|give|buy|sell|place|get me|the (?:next|trend|levels?|price|news))\b)|\band then\b|\bthen\b|\band also\b|\band(?=\s+(?:remind|alert|tell me|open|show|add|note|set|switch|turn|mark|draw|plot|remove|hide|clear|start|run|replay|exit|save|compare|put|go|take|undo|what|what's|when|how|is|give|buy|sell|place|get me|the (?:next|trend|levels?|price|news))\b))\s+/i;
  // what a chart request says beyond its markets and timeframes
  function extra(text) {
    var t = ' ' + text.toLowerCase().replace(/[’]/g, "'").replace(/[?!.]+$/, '') + ' ', cut = /(?:\band|,) (?!\S+ ?(?:chart|side|\d|together|next|h\d|m\d|daily|weekly|hourly))(\S.*)$/.exec(t);
    return cut && !D.marketIn(cut[1]) && !frameIn(cut[1]) ? cut[1].trim() : '';
  }
  function piece(text, memory) {
    var s = one(text, memory); if (s) return s;
    var known = memory && memory.market && D.markets[memory.market], a = null;
    if (known && !D.marketIn(text.toLowerCase()) && /\b(?:trend|levels?|price|positioning|bias)\b/i.test(text)) a = D.parse(text.replace(/\b(?:it|its)\b/gi, ' ') + ' ' + known[0].toLowerCase());
    a = a || D.parse(text, known ? { intent: 'price', market: memory.market } : null); if (!a) return null;
    return { do: 'ask', ask: a, market: a.market || null };
  }
  function plan(text, last) {
    var whole = String(text || '').trim(), ready = /^(?:please )?(?:get|set|prepare|prep)(?: me)?(?: up| ready)?(?: to trade)?(?: for| the)? (.+?)[.! ]*$/i.exec(whole);
    if (ready && /^(?:please )?(?:prep|get me ready|get ready|set me up)/i.test(whole)) { var rk = D.marketIn(ready[1].toLowerCase()) || (/^(?:this|this market|this chart|it)$/i.test(ready[1]) && last && last.market); if (rk && ready[1].split(' ').length <= 5) return prepare(rk, frameIn(ready[1].toLowerCase())); }
    var s = one(whole, last), parts = whole.split(SPLIT).filter(Boolean);
    if (s && s.do === 'routine') return [s];
    if (parts.length > 1 && parts.length <= 10) {
      var memory = last, steps = [], missed = [], tasks = 0;
      for (var i = 0; i < parts.length; i++) {
        var got = null, j = i; for (; j < parts.length && !got; j++) got = piece(parts.slice(i, j + 1).join(j > i ? ', ' : ''), memory);
        if (!got) { missed.push(parts[i]); continue; }
        i = j - 1; steps.push(got); if (got.do !== 'ask') tasks++; if (got.market) memory = { intent: 'price', market: got.market };
      }
      if (steps.length > 1 && !missed.length) return steps;
      if (s && FREE.test(s.do)) return [s];
      if (tasks && steps.length + (s ? 1 : 0) > 1 && missed.length < steps.length + 1) return steps.concat({ do: 'missed', text: missed.join('”, “') });
    }
    var rest = s && (s.do === 'chart' || s.do === 'charts') ? extra(whole) : '';
    return s ? rest ? [s, { do: 'missed', text: rest }] : [s] : null;
  }

  var name = function (k) { return D.markets[k] ? D.markets[k][0] : String(k).toUpperCase(); };
  var px = function (k, v) { var d = D.markets[k] ? D.markets[k][2] : 2; return Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); };
  var when = function (ms, now) { var d = new Date(ms); return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }) + (d.toDateString() === new Date(now).toDateString() ? '' : ' ' + d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })); };
  var money = function (v) { return '$' + v.toLocaleString('en-US', { maximumFractionDigits: 2 }); };

  /* env: now(), load() / save(memory), alerts() / saveAlerts(list), price(k), events(), canGo(route), theme/look/tint/view(value),
     chart(market, frame) -> a sentence when this page is the chart, else null */
  async function step(s, env) {
    var now = env.now(), mem = env.load(); mem.reminders = mem.reminders || []; mem.notes = mem.notes || [];
    var keep = function () { env.save(mem); };
    switch (s.do) {
      case 'noorder': return { text: 'I never place, change or close orders. I can size the trade, set a price alert or remind you.' };
      case 'remindwhen': return { text: 'When? For example “remind me in 30 minutes to check gold”, “at 14:25” or “10 minutes before CPI”.' };
      case 'leadtime': return { text: 'How early should I remind you? Include the session, for example “remind me 10 minutes before London opens”.' };
      case 'remindonce': return { text: 'I can’t repeat a reminder. I can set one for a day and a time, for example “remind me tomorrow at 8 to journal”.' };
      case 'remind': {
        var at, what = s.text;
        if (s.city) { at = D.opens(s.city, now); if (at && s.before && at - s.before * 6e4 <= now) at = D.opens(s.city, at); if (at) at -= (s.before || 0) * 6e4; if (!at) return { text: 'I could not work out that opening, so no reminder was set.' }; what = what || 'The ' + s.city + ' session opens' + (s.before ? ' in ' + s.before + ' minutes' : ''); }
        else if (s.in) at = now + s.in * 6e4;
        else if (s.at) { var d = new Date(now); d.setHours(s.at[0], s.at[1], 0, 0); if (s.day != null) { d.setDate(d.getDate() + (s.day - d.getDay() + 7) % 7); if (d.getTime() <= now) d.setDate(d.getDate() + 7); } else if (s.tomorrow || d.getTime() <= now) d.setDate(d.getDate() + 1); at = d.getTime(); }
        else {
          var ev = D.withSched((await env.events()) || []).filter(function (e) { return Date.parse(e.at) - s.before * 6e4 > now && D.isRelease(s.key, e.key); })
            .sort(function (a, b) { return Date.parse(a.at) - Date.parse(b.at); })[0];
          if (!ev) return { text: 'I see no upcoming release like that on the desk’s calendar, so no reminder was set.' };
          at = Date.parse(ev.at) - s.before * 6e4; what = what || String(ev.key).split('|').join(' ') + ' in ' + s.before + ' minutes';
        }
        if (mem.reminders.length >= 30) return { text: 'You already have 30 reminders. Cancel one first.' };
        mem.reminders.push({ at: at, text: (what || 'Your reminder').slice(0, 200) }); mem.reminders.sort(function (a, b) { return a.at - b.at; }); keep();
        return { text: 'Reminder set for ' + when(at, now) + ': ' + (what || 'your reminder') + '. It shows while a page of the site is open on this device.' };
      }
      case 'hide': return { text: 'I’ll wait at the edge. Tap me when you need me.', after: function () { if (env.hide) env.hide(); } };
      case 'mysize': return { text: mem.account || mem.pct ? 'You told me: ' + [mem.account ? 'account ' + money(mem.account) : '', mem.pct ? 'risk ' + mem.pct + '% a trade' : ''].filter(Boolean).join(', ') + (mem.account && mem.pct ? ', so ' + money(mem.account * mem.pct / 100) + ' a trade.' : '.') : 'I don’t know yet. Say “my account is 10000” and “I risk 1%”, and I use them for every size.' };
      case 'reminders': return { text: mem.reminders.length ? 'Your reminders:\n' + mem.reminders.map(function (r, i) { return '• ' + (i + 1) + '. ' + when(r.at, now) + ' · ' + r.text; }).join('\n') : 'You have no reminders.' };
      case 'unremind': {
        if (s.n == null && !s.all && mem.reminders.length > 1) {
          return { text: 'Which reminder? Say “cancel reminder 2” or “cancel all reminders”.\n' +
            mem.reminders.map(function (r, i) { return (i + 1) + '. ' + when(r.at, now) + ' · ' + r.text; }).join('\n') };
        }
        if (s.n != null && !mem.reminders[s.n - 1]) return { text: 'There is no reminder ' + s.n + '.' };
        var gone = s.n != null ? mem.reminders.splice(s.n - 1, 1).length : mem.reminders.splice(0).length; keep();
        return { text: gone ? 'Cancelled ' + gone + (gone === 1 ? ' reminder.' : ' reminders.') : 'You have no reminders.' };
      }
      case 'alerthow': return { text: 'Which market and price? For example “alert me when gold drops below 3,550”.' };
      case 'alert': {
        var a = env.alerts(), price = await env.price(s.market), dir = s.dir || (price != null ? (s.price >= price ? 'a' : 'b') : null);
        if (s.by) {
          if (price == null) return { text: 'I couldn’t read the price of ' + name(s.market) + ', so I can’t measure that move. Give me the price instead.' };
          var gap = s.unit === '%' ? price * s.by / 100 : s.unit === 'pip' ? s.by * D.markets[s.market][3] : s.by;
          if (s.unit || gap < price / 2) {
            if (!(gap > 0 && gap < price)) return { text: 'That move is larger than the price itself, so I set no alert.' };
            var R2 = [], D2 = s.dir ? [s.dir] : ['a', 'b']; for (var z = 0; z < D2.length; z++) R2.push(await step({ do: 'alert', market: s.market, price: +(price + (D2[z] === 'a' ? gap : -gap)).toFixed(D.markets[s.market][2]), dir: D2[z] }, env));
            return { text: R2.map(function (x) { return x.text; }).join('\n') };
          }
          s = { do: 'alert', market: s.market, price: s.by, dir: s.dir }; dir = s.dir || (s.price >= price ? 'a' : 'b');
        }
        if (s.and) { var r1 = await step({ do: 'alert', market: s.market, price: s.price, dir: s.dir }, env), r2 = await step({ do: 'alert', market: s.market, price: s.and.price, dir: s.and.dir }, env); return { text: r1.text + '\n' + r2.text }; }
        if (price != null && s.price > 0 && (s.price < price / 2 || s.price > price * 2)) return { text: px(s.market, s.price) + ' is far from the price of ' + name(s.market) + ' (now ' + px(s.market, price) + '), so I set no alert. Check the number.' };
        if (!(s.price > 0) || !dir) return { text: 'I couldn’t read the price of ' + name(s.market) + ', so say “above” or “below”.' };
        if (price != null && (dir === 'a' ? price >= s.price : price <= s.price)) return { text: name(s.market) + ' is already ' + (dir === 'a' ? 'above ' : 'below ') + px(s.market, s.price) + ' (now ' + px(s.market, price) + '), so I set no alert.' };
        if (a.length >= 20) return { text: 'You already have 20 alerts. Clear some first.' };
        a.push({ k: s.market, d: dir, p: s.price, c: Math.floor(now / 1000), id: s.market + dir + s.price + '-' + now }); env.saveAlerts(a);
        return { text: 'Alert set: ' + name(s.market) + ' ' + (dir === 'a' ? 'at or above ' : 'at or below ') + px(s.market, s.price) + (price != null ? ' (now ' + px(s.market, price) + ')' : '') + '. I check it about once a minute while the site is open.' };
      }
      case 'alerts': { var l = env.alerts(); return { text: l.length ? 'Your price alerts:\n' + l.map(function (x) { return '• ' + name(x.k) + ' ' + (x.d === 'a' ? 'at or above ' : 'at or below ') + px(x.k, x.p); }).join('\n') : 'You have no price alerts.' }; }
      case 'unalert': {
        var all = env.alerts(), left = s.market ? all.filter(function (x) { return x.k !== s.market; }) : []; env.saveAlerts(left);
        return { text: 'Removed ' + (all.length - left.length) + (all.length - left.length === 1 ? ' price alert.' : ' price alerts.') };
      }
      case 'note': if (mem.notes.length >= 50) return { text: 'Your list is full (50). Tick some off first.' }; mem.notes.push(s.text); keep(); return { text: 'Added to your list as number ' + mem.notes.length + ': ' + s.text };
      case 'notes': return { text: mem.notes.length ? 'Your list:\n' + mem.notes.map(function (x, i) { return '• ' + (i + 1) + '. ' + x; }).join('\n') : 'Your list is empty.' };
      case 'unnote': {
        if (s.n == null) { mem.notes = []; keep(); return { text: 'Your list is cleared.' }; }
        if (!mem.notes[s.n - 1]) return { text: 'There is no number ' + s.n + ' on your list.' };
        var t = mem.notes.splice(s.n - 1, 1)[0]; keep(); return { text: 'Ticked off: ' + t };
      }
      case 'account': if (!(s.value > 0)) return { text: 'That account size didn’t read as a number.' }; mem.account = s.value; keep(); return { text: 'Noted: account ' + money(s.value) + ', kept on this device.' + (mem.pct ? '' : ' Tell me your risk too, for example “I risk 1%”.') };
      case 'riskpct': if (!(s.value > 0 && s.value <= 100)) return { text: 'Give the risk as a percentage, such as 1%.' }; mem.pct = s.value; keep(); return { text: 'Noted: you risk ' + s.value + '% a trade.' + (s.value > 2 ? ' That is more than 2%, which is a lot.' : '') };
      case 'forget': delete mem.account; delete mem.pct; keep(); return { text: 'Forgotten.' };
      case 'theme': env.theme(s.value); return { text: s.value === 'dark' ? 'Dark mode is on.' : 'Light mode is on.' };
      case 'look': return { text: s.value === 'deep' ? 'Switching to Deep water.' : s.value === 'liquid' ? 'Switching to Liquid.' : 'Back to the standard look.', after: function () { env.look(s.value); } };
      case 'tint': env.tint(s.value); return { text: 'The site’s colour is now ' + (s.value === 'pure' ? 'pure black' : s.value) + '.' };
      case 'view': env.view(s.value); return { text: s.value === 'full' ? 'Phone view set to full.' : 'Phone view set to simple.' };
      case 'go': { var p = PLACES[s.to]; return env.canGo(p[0]) ? { text: 'Opening ' + p[1] + '.', go: p[0] } : { text: 'That page isn’t available to this account.' }; }
      case 'chart': {
        var here = await env.chart(s.market, s.frame);
        if (here) return { text: here };
        var k = s.market || 'xau';
        return { text: 'Opening the ' + (s.frame ? TF_NAME[s.frame] + ' ' : '') + name(k) + ' chart.', go: '/pro?s=' + k + (s.frame ? '&tf=' + s.frame : '') };
      }
      case 'ind': case 'unind': case 'level': case 'mark': case 'unmark': case 'replay': case 'layout': case 'charts': case 'tool': case 'sight': {
        if (s.market && s.do !== 'charts') await env.desk({ do: 'charts', list: [{ k: s.market, tf: s.frame || null }] });
        else if (s.frame) await env.desk({ do: 'charts', list: [{ k: null, tf: s.frame }] });
        if (s.do === 'tool' && !SWITCH.test(s.k)) return { text: await env.desk(s), after: function () { if (env.hide) env.hide(); } };
        return { text: await env.desk(s.do === 'charts' ? { do: 'charts', list: s.list.map(function (x) { return { k: x.k || (x.same && env.shown ? env.shown() : null), tf: x.tf }; }) } : s) };
      }
      case 'ask': { var said = env.ask ? await env.ask(s.ask) : null; return { text: said || 'I couldn’t read the answer to that part just now.' }; }
      case 'missed': return { text: 'I did not understand “' + s.text + '”, so I left it out.' };
      case 'routine': {
        var body = plan(s.text); if (!body || body.some(function (x) { return x.do === 'missed' || /routine|again/.test(x.do); })) return { text: 'I can’t save that routine: I don’t understand every step of it. Try the steps one at a time first.' };
        mem.routines = mem.routines || {}; if (!mem.routines[s.name] && Object.keys(mem.routines).length >= 12) return { text: 'You already have 12 routines. Delete one first.' };
        mem.routines[s.name] = s.text; keep(); return { text: 'Routine “' + s.name + '” saved with ' + body.length + (body.length === 1 ? ' step' : ' steps') + '. Say “run ' + s.name + ' routine”. It is kept on this device.' };
      }
      case 'routines': { var R = Object.entries(mem.routines || {}); return { text: R.length ? 'Your routines:\n' + R.map(function (x) { return '• ' + x[0] + ': ' + x[1]; }).join('\n') : 'You have no routines yet. For example “save routine london: open gold 15m, add ema 200, mark yesterday’s high and low”.' }; }
      case 'unroutine': if (!Object.hasOwn(mem.routines || {}, s.name)) return { text: 'You have no routine called “' + s.name + '”.' }; delete mem.routines[s.name]; keep(); return { text: 'Routine “' + s.name + '” deleted.' };
      case 'runroutine': return { text: 'You have no routine called “' + s.name + '”.' + (Object.keys(mem.routines || {}).length ? ' You have: ' + Object.keys(mem.routines).join(', ') + '.' : '') };
      case 'again': return { text: 'There is nothing to repeat yet on this page.' };
      case 'rr': {
        var risk = Math.abs(s.entry - s.stop), reward = Math.abs(s.target - s.entry);
        if (!risk || (s.entry - s.stop) * (s.target - s.entry) <= 0) return { text: 'The stop and the target must be on opposite sides of the entry.' };
        return { text: (s.stop < s.entry ? 'Buy' : 'Sell') + ' setup: ' + (reward / risk).toFixed(2) + 'R. Risk ' + +risk.toFixed(5) + ', reward ' + +reward.toFixed(5) + '. It needs to win more than ' + Math.round(100 * risk / (risk + reward)) + '% of the time to pay, before costs.' };
      }
      case 'rrhow': return { text: 'Give all three, for example “rr entry 3600 stop 3590 target 3630”.' };
      case 'sum': return { text: s.of + ' = ' + s.value.toLocaleString('en-US', { maximumFractionDigits: 8 }) };
    }
    return { text: 'I can’t do that one yet.' };
  }
  // Every task is checked before it is called done: what was saved is read back, a price that did not come is asked for once more, a
  // changed look is seen on the page. One task that fails is said so, and the others in the sentence still run.
  var BEFORE = null, KEEPS = /^(remind|unremind|alert|unalert|note|unnote|account|riskpct|forget|routine|unroutine)$/, same = function (a, b) { return JSON.stringify(a) === JSON.stringify(b); };
  var wait = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };
  function checked(env) {
    var w = Object.create(env);
    w.save = function (m) { env.save(m); if (!same(env.load(), m)) throw Error('kept'); };
    w.saveAlerts = function (a) { env.saveAlerts(a); if (!same(env.alerts(), a)) throw Error('kept'); };
    w.price = async function (k) { var p = await env.price(k); if (p == null) { await (env.wait || wait)(900); p = await env.price(k); } return p; };
    return w;
  }
  var SWITCH = /^(?:traps|odds|ghost|mood)$/, ONCHART = /^(?:chart|charts|ind|unind|level|mark|unmark|replay|layout|tool|sight)$/, LAST = null;
  async function safely(s, env) {
    if (s.do === 'undo') {
      if (!BEFORE) return { ok: true, text: 'There is nothing to undo. I can take back the last thing I did on this page: a reminder, an alert, the list, a routine or a chart change.' };
      var b = BEFORE; try { env.save(b.mem); env.saveAlerts(b.alerts); } catch (e) { return { text: 'That could not be undone: this browser is not keeping changes right now.' }; }
      BEFORE = null; if (b.desk) try { await env.undesk(b.desk); } catch (e) { return { text: 'Your lists are back as they were, but the chart did not go back fully. Check it before you use it.' }; }
      return { ok: true, text: b.desk ? 'Undone. The chart' + (b.kept ? ', your reminders, alerts and lists are' : ' is') + ' as before.' : 'Undone. Your reminders, alerts and list are as they were before that.' };
    }
    try {
      var r = await step(s, env);
      if ((s.do === 'theme' || s.do === 'tint' || s.do === 'view') && env.shows && !env.shows(s.do, s.value)) return { text: 'I tried to change that, but the page did not take it. Try again after a reload.' };
      r.ok = s.do !== 'missed'; return r;
    } catch (e) {
      return { text: KEEPS.test(s.do) ? 'Not done: this browser did not keep it. Its storage may be full or switched off (a private window does that).' : e && e.plain ? 'Not done: ' + e.message : ONCHART.test(s.do) ? 'The chart did not change. Try again, or pick the market on the toolbar.' : 'That did not work. Nothing was changed.' };
    }
  }
  // a routine's own steps, and "again", take their place in the list before anything runs
  function open(steps, env) {
    var R = env.load().routines || {}, out = [];
    steps.forEach(function (s) { var in_ = s.do === 'runroutine' && Object.hasOwn(R, s.name) ? plan(R[s.name]) : s.do === 'again' ? LAST : null; out = out.concat(in_ || [s]); });
    return out.slice(0, 16);
  }
  /* Runs the steps in order. On a page without the charts the first chart task opens them and what is left is handed over (env.carry),
     so "open gold 15m, add rsi and mark yesterday" works from anywhere. The whole run is one "undo that". */
  async function run(steps, env) {
    var lines = [], go = null, after = null, w = checked(env), away = null, bad = 0; steps = open(steps, env);
    var undoing = steps.some(function (s) { return s.do === 'undo'; }), was = { mem: env.load(), alerts: env.alerts(), desk: null }, here = !!(env.onDesk && env.onDesk());
    if (here && !undoing && steps.some(function (s) { return ONCHART.test(s.do); })) try { was.desk = env.snap(); } catch (e) { was.desk = null; }
    for (var i = 0; i < steps.length; i++) {
      var s = steps[i];
      if (away && (ONCHART.test(s.do) || s.do === 'ask')) { away.push(s); continue; }
      if (!here && env.carry && ONCHART.test(s.do) && (s.do !== 'chart' || steps.slice(i + 1).some(function (x) { return ONCHART.test(x.do) || x.do === 'ask'; }))) { away = s.do === 'chart' ? [] : [s]; if (s.do !== 'chart') { go = '/pro'; continue; } }
      var r = await safely(s, w); lines.push(r.text); if (!r.ok) bad++; go = r.go || go; after = r.after || after;
    }
    if (away && away.length) { var kept = false; try { kept = env.carry(away, lines.slice()); } catch (e) {} lines.push(kept ? 'Opening the charts. I carry on there: ' + away.length + (away.length === 1 ? ' step' : ' steps') + ' left.' : 'The rest needs X Charts. Open it and ask me there.'); if (!kept && go === '/pro') go = null; }
    var kept2 = !same(was.mem, env.load()) || !same(was.alerts, env.alerts()), moved = was.desk && !same(was.desk, env.snap());
    if (!undoing && (kept2 || moved)) BEFORE = { mem: was.mem, alerts: was.alerts, desk: moved ? was.desk : null, kept: kept2 };
    var real = steps.filter(function (s) { return !/^(?:undo|again|missed|runroutine)$/.test(s.do); }); if (real.length) LAST = real;
    if (bad && lines.length > 1) lines.push((lines.length - bad) + ' of ' + lines.length + ' done.');
    return { text: lines.join('\n'), go: go, after: after, ok: !bad };
  }
  // what has come due: reminders (removed once shown) and price alerts (removed once hit)
  async function tick(env, watchAlerts) {
    var now = env.now(), mem = env.load(), out = [];
    var due = (mem.reminders || []).filter(function (r) { return r.at <= now; });
    if (due.length) { BEFORE = null; mem.reminders = mem.reminders.filter(function (r) { return r.at > now; }); env.save(mem); due.forEach(function (r) { out.push({ text: 'Reminder: ' + r.text }); }); }
    if (watchAlerts) {
      // from every candle since the alert was last checked (`c`, seconds, shared with the Markets page): a price that only touched the level
      // between two looks, or while no page was open, was missed (24 Dec 2026)
      var sec = Math.floor(now / 1000), list = env.alerts(), since = {}, bars = {}, hit = [], C = {};
      list.forEach(function (a) { since[a.k] = Math.min(since[a.k] || sec, a.c || sec); });
      for (var k in since) { var gap = sec - since[k], how = gap < 28800 ? ['1m', Math.ceil(gap / 60) + 3] : gap < 270000 ? ['5m', Math.ceil(gap / 300) + 3] : ['1h', Math.min(1000, Math.ceil(gap / 3600) + 3)]; bars[k] = await env.candles(k, how[0], how[1]); }
      list = env.alerts();   // read again: another tab may have told one meanwhile
      list.forEach(function (a) {
        var B = bars[a.k], z = B && B[B.length - 1], p = z && z.close; if (!z || !isFinite(p) || p === null) return;
        var over = function (v) { return a.d === 'a' ? v >= a.p : v <= a.p; }, was = !over(p) && a.c > 0 && B.find(function (b) { return b.time >= a.c && over(a.d === 'a' ? b.high : b.low); });
        if (over(p) || was) { hit.push(a.id); out.push({ text: name(a.k) + (was ? ' was ' : ' is ') + (a.d === 'a' ? 'at or above ' : 'at or below ') + px(a.k, a.p) + (was ? ' at ' + when(was.time * 1000, now) : '') + ' (now ' + px(a.k, p) + ')' }); }
        else { var c = Math.max(a.c || 0, Math.min(sec, z.time)); if (c !== a.c) C[a.id] = c; }
      });
      if (hit.length) BEFORE = null;
      if (hit.length || Object.keys(C).length) env.saveAlerts(list.filter(function (x) { return hit.indexOf(x.id) < 0; }).map(function (x) { return C[x.id] ? Object.assign({}, x, { c: C[x.id] }) : x; }));
    }
    return out;
  }
  // a size question takes the remembered account and risk where it names none
  function fill(ask, mem) {
    if (ask && ask.intent === 'size' && !ask.cash) { if (!ask.account && mem.account) ask.account = mem.account; if (!ask.pct && mem.pct) ask.pct = mem.pct; }
    return ask;
  }

  // Only explicit preferences survive a tab. A topic never contains conversation or sizing data.
  function brain(user, disk, tab, now) {
    const key = 'aureum.saturn.focus.v1:' + user;
    const cities = ['London', 'New York', 'Asia'];
    const safe = ['trend', 'levels', 'price', 'cot', 'news'];
    const valid = k => typeof k === 'string' && Object.hasOwn(D.markets, k);
    const symbol = value => {
      const v = String(value || '').trim().toLowerCase();
      return Object.keys(D.markets).find(k => k === v || D.markets[k][1].split('|').includes(v));
    };
    function read(store) {
      try { return JSON.parse(store().getItem(key)) || {}; } catch { return {}; }
    }
    function write(store, value) {
      try {
        if (value) store().setItem(key, JSON.stringify(value));
        else store().removeItem(key);
        return true;
      } catch { return false; }
    }
    function prefs() {
      const p = read(disk), v = {};
      if (valid(p.market) && typeof p.frame === 'string' && Object.hasOwn(TF_NAME, p.frame)) Object.assign(v, {market:p.market, frame:p.frame});
      if (cities.includes(p.city)) v.city = p.city;
      if (Number.isFinite(p.sent)) v.sent = p.sent;
      return v;
    }
    let goalFocus=null; // Conversation only, never written to browser storage.
    // Keep earlier topics in this page only. Never retain answers or free text.
    let earlier=[],pendingMarket=null,recentMistake=null;
    const freshTopic=t=>!!t&&valid(t.market)&&safe.includes(t.intent)&&Number.isFinite(t.at)&&now()>=t.at&&now()-t.at<1800000;
    const topicName=t=>D.called(t.market)+' • '+(t.intent==='cot'?'positioning':t.intent);
    function remember(a, chart) {
      pendingMarket=null;goalFocus=null;recentMistake=null;
      if (!a || !safe.includes(a.intent) || !valid(a.market)) {earlier=[];return write(tab, null);}
      const last=read(tab);
      const next={at:now(),market:a.market,intent:a.intent,chart:symbol(chart)};
      const saved=write(tab,next);
      earlier=saved&&freshTopic(last)?[{at:last.at,market:last.market,intent:last.intent},...earlier]
        .filter(t=>freshTopic(t)&&(t.market!==a.market||t.intent!==a.intent)).slice(0,4):[];
      return saved;
    }
    // V2 uses local calendar days so repeated clicks cannot manufacture a habit.
    const journalKey = 'aureum.saturn.learning.v2:' + user;
    const day = () => {
      const d = new Date(now());
      return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
    };
    const date = n => new Date(n * 86400000).toISOString().slice(0,10);
    const clean = s => typeof s === 'string' && s.length > 0 && s.length <= 160 && !/[\x00-\x1f]/.test(s);
    function loadLessons() {
      try {
        const v = JSON.parse(disk().getItem(journalKey) || '{}');
        const today=day(),recent=x=>Number.isInteger(x)&&x<=today&&x>today-30;
        const rows = (xs,ok) => Array.isArray(xs) ? xs.filter(x => x && recent(x.day) && ok(x)).slice(-300) : [];
        return {
          excluded:Array.isArray(v.excluded)?v.excluded.filter(valid):[],
          on:v.on === true, coach:checkState(v), personal:personal(v),
          goals:Array.isArray(v.goals) ? v.goals.filter(clean).slice(0,10) : [],
          charts:rows(v.charts,x => valid(x.market) && typeof x.frame === 'string' && Object.hasOwn(TF_NAME,x.frame)),
          notes:rows(v.notes,x => clean(x.label)),
          caps:rows(v.caps,x => Number.isSafeInteger(x.limit) && x.limit>0 && Number.isSafeInteger(x.count) && x.count>x.limit)
        };
      } catch { return {on:false,goals:[],charts:[],notes:[],caps:[]}; }
    }
    function storeLessons(v) {
      try {
        if(v) disk().setItem(journalKey, JSON.stringify(v));
        else disk().removeItem(journalKey);
        return true;
      } catch { return false; }
    }
    function observe(steps) {
      if(!steps.some(s=>s.do==='chart'))return;
      const v=loadLessons();
      if(!v.on)return;
      let changed=false;
      for(const s of steps) {
        if(s.do!=='chart'||!valid(s.market)||v.excluded?.includes(s.market)||!Object.hasOwn(TF_NAME,s.frame))continue;
        if(v.charts.some(x=>x.day===day()&&x.market===s.market&&x.frame===s.frame))continue;
        v.charts.push({day:day(),market:s.market,frame:s.frame});changed=true;
      }
      if(changed)storeLessons(v);
    }
    function overLimit(count,limit) {
      const v=loadLessons();
      if(!v.on||!Number.isSafeInteger(limit)||limit<1||!Number.isSafeInteger(count)||count<=limit)return;
      if(v.caps.some(x=>x.day===day()))return;
      v.caps.push({day:day(),count,limit});
      storeLessons(v);
    }
    function ranked(rows, label) {
      const groups=new Map();
      for(const row of rows){
        const name=label(row), k=name.toLowerCase();
        if(!groups.has(k))groups.set(k,{name,days:new Set()});
        groups.get(k).days.add(row.day);
      }
      return [...groups.values()].sort((a,b)=>b.days.size-a.days.size);
    }
    const habits=v=>ranked(v.charts,x=>D.called(x.market)+' '+x.frame);
    const mistakes=v=>ranked(v.notes,x=>x.label);
    function memoryDeadline(r){
      const verified=Number.isInteger(r.checked)&&r.checked>=r.day&&r.checked<=day()?r.checked:r.day;
      return Number.isInteger(r.interval)&&r.interval>=1&&r.interval<=365?verified+r.interval:null;
    }
    function validReadingTopic(topic){
      if(!clean(topic)||topic.length>90||/[\u202a-\u202e\u2066-\u2069]/.test(topic))return false;
      const count=new Set(words(topic).filter(w=>!libraryStop.has(w))).size;
      return count>0&&count<=16;
    }
    function goalReading(g){
      const focus=goalFocus,at=now();
      if(!focus||!g||g.text!==focus.name)return null;
      const choose=r=>{
        const advice=goalAdvice(r);
        const step=advice.next||advice.fallback?.text;
        const item=step&&Array.isArray(r?.milestones)&&r.milestones.find(m=>m&&clean(m.text)&&m.text.toLowerCase()===step.toLowerCase());
        if(validReadingTopic(item?.reading))return {topic:item.reading,kind:'milestone',step};
        return validReadingTopic(r?.reading)?{topic:r.reading,kind:'goal'}:null;
      };
      const selected=choose(g);
      if(!selected)return null;
      return {...selected,valid:()=>{
        if(goalFocus!==focus||now()<at||now()-at>=120000)return false;
        const fresh=loadLessons();
        if(!fresh.goals.includes(focus.name))return false;
        const next=choose(fresh.personal?.goals.find(r=>r.text===focus.name));
        return next?.topic===selected.topic&&next?.kind===selected.kind&&next?.step===selected.step;
      }};
    }
    function goalAdvice(g){
      const items=Array.isArray(g?.milestones)?g.milestones.filter(t=>t&&clean(t.text)).slice(0,15):[];
      const open=items.filter(t=>!Number.isInteger(t.completed));
      const chosen=g?.next&&items.find(t=>t.text.toLowerCase()===g.next.toLowerCase());
      const blocked=chosen&&!Number.isInteger(chosen.completed)&&chosen.block;
      const done=chosen&&Number.isInteger(chosen.completed);
      const issue=blocked?'Saved step blocked — '+chosen.text+(clean(blocked)?' ('+blocked+')':''):done?'Saved step already completed — '+chosen.text:'';
      const ready=open.filter(t=>!t.block);
      const urgent=ready.filter(t=>Number.isInteger(t.due)&&t.due<=day()).sort((a,b)=>a.due-b.due)[0];
      const fallback=urgent||ready[0];
      const warning=Number.isInteger(g?.due)?open.filter(t=>Number.isInteger(t.due)&&t.due>g.due).sort((a,b)=>a.due-b.due)[0]:null;
      const conflict=warning?'\nAfter the goal deadline: '+warning.text+' • '+date(warning.due)+'.':'';
      return {issue,conflict,next:!issue&&g?.next?g.next:null,fallback,blocked:open.length>0&&!ready.length};
    }
    function recap(automatic=false) {
      const v=loadLessons(), lines=[];
      const x=personal(v),p=x.profile;
      if(automatic&&(!p.recap||quiet(p)||p.skipDay===day()))return '';
      const hidden=automatic&&p.discreet;
      const due=x.goals.filter(r=>v.goals.includes(r.text)&&Number.isInteger(r.due)&&r.due<=day()&&r.text!==v.goals[0]).sort((a,b)=>a.due-b.due);
      if(due.length)lines.push('Deadline to review — '+due[0].text+' • '+date(due[0].due));
      if(v.goals.length){
        const g=x.goals.find(r=>r.text===v.goals[0]);
        lines.push('Your focus today — '+v.goals[0]+(g?.due?' • due '+date(g.due):''));
        const advice=goalAdvice(g);
        if(advice.issue)lines.push(advice.issue);
        if(advice.next)lines.push('Next step — '+advice.next);
        else if(advice.fallback)lines.push('Next milestone — '+advice.fallback.text);
        else if(advice.blocked&&!advice.issue)lines.push('All remaining milestones are blocked.');
        if(Number.isInteger(g?.weekly)&&g.weekly>=1&&g.weekly<=7){
          const monday=day()-(new Date(day()*86400000).getUTCDay()+6)%7;
          const logged=new Set(g.days.filter(n=>n>=monday&&n<=day()));
          const need=g.weekly-logged.size;
          if(!logged.has(day())&&need===monday+7-day())lines.push('Today counts toward your weekly target. You need every remaining day this week.');
        }
      }
      const pin=x.memories.find(r=>r.pinned),task=x.plan.find(r=>r.day===day()&&!r.done);
      if(pin&&!hidden){
        const due=memoryDeadline(pin);
        lines.push(due!=null&&due<=day()?'Your pinned memory is due for review. Say “memories due for review”.':'Remember — '+pin.text);
      }
      if(task&&!lines.some(line=>['next step — ','next milestone — '].some(prefix=>line.toLowerCase()===prefix+task.text.toLowerCase())))lines.push('Next task — '+task.text);
      if(!hidden&&v.on&&v.caps.length>=2)lines.push('You went past your trade count on '+v.caps.length+' days in the last 30. What limit do you want today?');
      const m=mistakes(v).sort((a,b)=>b.days.size-a.days.size||Math.max(...b.days)-Math.max(...a.days))[0];
      if(!hidden&&m?.days.size>=2){
        const rule=x.rules.find(r=>!r.paused&&r.text.toLowerCase()===m.name.toLowerCase());
        lines.push('You logged “'+m.name+'” on '+m.days.size+' days in the last 30. '+(rule?(reviewResponse(rule)?'You marked the reminder unhelpful on both recent rated days. Consider revising it.':'Your reminder — '+rule.action):'What would help you avoid it today?'));
      }
      const c=checkState(v);
      const repeated=ranked(c.entries,x=>x.label).find(x=>x.days.size>=3);
      if(!hidden&&v.on&&c.enabled&&!c.quiet&&repeated)lines.push('You described yourself as '+repeated.name+' on '+repeated.days.size+' days in the past 30. Does that fit today?');
      if(!lines.length)return '';
      const intro=p.tone==='warm'?'Good to see you. ':p.tone==='direct'?'Focus. ':'';
      return intro+(p.brief?lines.slice(0,1):lines).join('\n');
    }
    // Store only user-selected labels. An unanswered prompt never counts as a feeling.
    const feelings=['calm','rushed','frustrated','tired','confident','unsure'];
    function checkState(v) {
      const c=v.coach||{};
      const recent=n=>Number.isInteger(n)&&n<=day()&&n>day()-30;
      return {
        enabled:c.enabled===true,
        last:Number.isFinite(c.last)&&c.last<=now()&&now()-c.last<30*86400000?c.last:0,
        quiet:Number.isFinite(c.quiet)&&c.quiet>now()&&c.quiet<=now()+7*86400000?c.quiet:0,
        style:c.style==='short'?'short':'full',
        entries:Array.isArray(c.entries)?c.entries.filter(x=>x&&recent(x.day)&&feelings.includes(x.label)).slice(-30):[]
      };
    }
    function checkIn() {
      const v=loadLessons(), c=checkState(v);
      if(!v.on||!c.enabled||c.quiet||quiet(personal(v).profile)||now()-c.last<86400000)return '';
      c.last=now();v.coach=c;
      if(!storeLessons(v))return '';
      return c.style==='short'?'Quick check-in. How do you feel? Say “check-in calm” or “check-in rushed”.':
        'I saw a new trade within ten minutes of an apparent loss on this account. How are you feeling? Say “check-in calm”, “check-in rushed”, or “skip check-in”.';
    }
    function checkCommands(q,v,save,result) {
      const c=checkState(v);
      const keep=msg=>{v.coach=c;return save(msg);};
      const mode=c.enabled?(v.on?(c.quiet?'snoozed':'on'):'paused with learning'):'off';
      const s=q.replace(/check ins?\b/g,x=>x.replace(' ','-')).replace(/^check-in: /,'check-in ');
      if(/^(enable|start|resume) check-ins$/.test(s)){
        if(!v.on)return result('Say “learn my habits” first, then “enable check-ins”.');
        c.enabled=true;c.quiet=0;
        return keep('Check-ins are on, at most once every 24 hours after a quick return following an apparent loss. Only feelings you name are logged.');
      }
      if(/^(stop|disable|turn off) check-ins$/.test(s)){
        c.enabled=false;return keep('Automatic check-ins are off.');
      }
      if(s==='forget check-ins'){
        delete v.coach;return save('Check-in history cleared and automatic check-ins off.');
      }
      if(s==='show check-ins'||s==='how have i been feeling'){
        const lines=['Automatic check-ins — '+mode+'. Last 30 days, latest entry per day.'];
        for(const x of ranked(c.entries,x=>x.label))lines.push(x.name+' — '+[...x.days].map(date).join(', '));
        if(!c.entries.length)lines.push('No feelings logged yet.');
        lines.push('Say “check-in” followed by '+feelings.join(', ')+'.');
        return result(lines.join('\n'));
      }
      // Explicitly dated self-reports, never inferred from trading results.
      let match;
      if((match=/^(record|remove|show) check-in on (\d{4}-\d{2}-\d{2})(?: (.+))?$/.exec(s))){
        const [,op,iso,label]=match,n=Date.parse(iso+'T00:00:00Z')/86400000;
        if(!Number.isInteger(n)||date(n)!==iso||n>day()||n<=day()-30)return result('Choose a valid date in the last 30 days.');
        const current=c.entries.find(a=>a.day===n);
        if(op==='record'){
          if(!feelings.includes(label))return result('Choose one feeling — '+feelings.join(', ')+'.');
          c.entries=c.entries.filter(a=>a.day!==n);
          c.entries.push({day:n,label});c.entries.sort((a,b)=>a.day-b.day);
          return keep(iso+' — '+label+' saved.');
        }
        if(label)return result('Use just the date for this command.');
        if(!current)return result('No entry for '+iso+'.');
        if(op==='show')return result(iso+' — '+current.label);
        c.entries=c.entries.filter(a=>a.day!==n);return keep('Removed check-in for '+iso+'.');
      }
      if(s==='check-in timeline'){
        const rows=c.entries.slice().sort((a,b)=>b.day-a.day);
        return result(rows.map(r=>date(r.day)+' — '+r.label).join('\n')||'No check-ins in the last 30 days.');
      }
      if(s==='which check-ins are missing'){
        const missing=Array.from({length:7},(_,i)=>day()-6+i).filter(n=>!c.entries.some(a=>a.day===n));
        return result(missing.length?'No self-report on '+missing.map(date).join(', ')+'.':'All seven days recorded.');
      }
      if(s==='compare check-in weeks'){
        const counts=(label,offset)=>c.entries.filter(a=>a.day>day()-offset-7&&a.day<=day()-offset&&a.label===label).length;
        const lines=feelings.map(label=>[label,counts(label,7),counts(label,0)]).filter(([,a,b])=>a+b);
        return result('Reported days, previous seven → latest seven. Unreported days excluded.\n'+(lines.map(([label,a,b])=>label+' — '+a+' → '+b).join('\n')||'No recent entries.'));
      }
      if((match=/^what did i log when i felt (\w+)$/.exec(s))){
        const label=match[1];
        if(!feelings.includes(label))return result('Choose a saved feeling — '+feelings.join(', ')+'.');
        const days=new Set(c.entries.filter(a=>a.label===label).map(a=>a.day));
        const notes=personal(v).log.filter(r=>days.has(r.day));
        return result('Same-day journal entries for '+label+' • '+notes.length+' found, showing up to 15 most recent.\n'+notes.slice(-15).map(a=>date(a.day)+' • '+a.kind+' — '+a.text).join('\n'));
      }
      if((match=/^snooze check-ins for (\d+) days?$/.exec(s))){
        const days=Number(match[1]);
        if(days<1||days>7)return result('Choose one to seven days.');
        if(!c.enabled)return result('Automatic check-ins are already off.');
        c.quiet=now()+days*86400000;return keep('Check-ins paused for '+days*24+' hours. Other coaching settings unchanged.');
      }
      if(s==='why are check-ins quiet'){
        const reasons=[];
        if(!c.enabled)reasons.push('Automatic check-ins are off.');
        if(!v.on)reasons.push('Learning is paused.');
        if(c.quiet)reasons.push('Check-ins snoozed for another '+Math.ceil((c.quiet-now())/60000)+' minutes.');
        if(quiet(personal(v).profile))reasons.push('Coaching quiet hours or a coaching snooze is active.');
        if(c.last&&now()-c.last<86400000)reasons.push('Daily cooldown active.');
        return result(reasons.join(' ')||'No saved restriction. A prompt needs a qualifying return after an apparent loss while Saturn is available.');
      }
      if(s==='clear feeling history'){
        c.entries=[];return keep('Self-reports erased. Prompt settings preserved.');
      }
      if(s==='skip check-in')return result('Skipped. No feeling recorded.');
      if(s==='check-in not helpful'||s==='check-in helpful'||s==='shorter check-ins'){
        if(s!=='shorter check-ins'&&(!c.last||now()-c.last>3600000))return result('No recent automatic check-in to rate.');
        if(s==='check-in not helpful'){
          c.quiet=now()+7*86400000;c.style='short';
          return keep('I’ll pause check-ins for seven days and keep the next one short. Say “resume check-ins” to return sooner.');
        }
        c.style=s==='shorter check-ins'?'short':'full';
        return keep(c.style==='short'?'I’ll keep check-ins brief.':'I’ll keep explaining what prompted each check-in.');
      }
      if(s==='remove today’s check-in'||s==="remove today's check-in"){
        c.entries=c.entries.filter(x=>x.day!==day());return keep('No feeling saved for today.');
      }
      if(s==='check-in'||s.startsWith('check-in ')){
        const label=s.slice(9).trim();
        if(!feelings.includes(label))return result('How do you feel? Say “check-in” followed by '+feelings.join(', ')+'.');
        c.entries=c.entries.filter(x=>x.day!==day());
        c.entries.push({day:day(),label});
        const prompts={calm:'What helped you stay calm?',rushed:'What made you feel pressed for time?',frustrated:'What would help you reset?',tired:'Would a break help?',confident:'What evidence supports that confidence?',unsure:'What information are you missing?'};
        return keep('Today you reported feeling '+label+'. '+prompts[label]);
      }
      return null;
    }
    // V4. These records stay in the same per-user store as goals and are erased with it.
    function personal(v) {
      const x=v.personal||{},today=day(),recent=n=>Number.isInteger(n)&&n<=today&&n>today-30;
      const rows=(key,ok,n=100)=>Array.isArray(x[key])?x[key].filter(r=>r&&clean(r.text)&&ok(r)).slice(-n):[];
      const p=x.profile||{};
      return {
        profile:{name:clean(p.name)?p.name:'',tone:['warm','direct','neutral'].includes(p.tone)?p.tone:'neutral',
          brief:p.brief===true,hide:p.hide===true,quiet:/^(?:[01]\d|2[0-3])-(?:[01]\d|2[0-3])$/.test(p.quiet)?p.quiet:'',
          snooze:Number.isFinite(p.snooze)&&p.snooze<=now()+86400000?p.snooze:0,
          intro:clean(p.intro)?p.intro:'',recap:p.recap!==false,discreet:p.discreet===true,skipDay:p.skipDay===day()?day():null},
        memories:rows('memories',r=>Number.isInteger(r.day),25),
        goals:rows('goals',r=>Array.isArray(r.days)&&r.days.every(Number.isInteger)&&(!r.next||clean(r.next))&&(!r.due||Number.isInteger(r.due)),20),
        finished:rows('finished',r=>recent(r.day),20),
        plan:rows('plan',r=>recent(r.day),200),
        template:rows('template',()=>true,10),
        log:rows('log',r=>recent(r.day)&&['win','lesson','challenge','gratitude','reflection'].includes(r.kind),200),
        rules:rows('rules',r=>clean(r.action),20)
      };
    }
    function quiet(p){
      if(p.snooze>now())return true;
      if(!p.quiet)return false;
      const [a,b]=p.quiet.split('-').map(Number),h=new Date(now()).getHours();
      return a<b?h>=a&&h<b:h>=a||h<b;
    }
    function greeting(fallback){
      const p=loadLessons().personal?.profile||{};
      if(p.hide)return 'Hello';
      const intro=p.intro||(p.tone==='warm'?'Good to see you':p.tone==='direct'?'Ready':fallback);
      return p.name?intro+', '+p.name:intro;
    }
    const streak=days=>{
      const set=new Set(days);let n=0,i=day();
      while(n<30&&set.has(i--))n++;
      return n;
    };
    function personalCommands(text,q,v,save,result){
      const x=personal(v),p=x.profile, d=day(),raw=text.trim().replace(/^please +/i,'').replace(/\s+/g,' ');
      const write=msg=>{v.personal=x;return save(msg);};
      const numbered=(xs,f=r=>r.text)=>xs.map((r,i)=>(i+1)+'. '+f(r)).join('\n')||'None yet.';
      const bad=()=>result('Choose a number from the current list.');
      const tooLong=()=>result('Use 1 to 160 characters.');
      const same=(a,b)=>a.toLowerCase()===b.toLowerCase();
      const recent=n=>n>d-30&&n<=d;
      let m;
      if((m=/^(call me|set greeting to) (.+)$/i.exec(raw))){
        const name=m[1].toLowerCase()==='call me';
        if(!clean(m[2])||m[2].length>(name?40:80))return result(name?'Use a name up to 40 characters.':'Use a greeting up to 80 characters.');
        p[name?'name':'intro']=m[2];return write(name?'I’ll call you '+m[2]+'.':'Greeting saved.');
      }
      if(q==='forget my name'){p.name='';return write('Name cleared.');}
      if((m=/^use (warm|neutral|direct) tone$/.exec(q))){p.tone=m[1];return write('Session tone — '+p.tone);}
      if((m=/^(brief|full) recaps$/.exec(q))){p.brief=m[1]==='brief';return write('Recap length — '+m[1]);}
      if((m=/^(hide|show) personal greeting$/.exec(q))){p.hide=m[1]==='hide';return write(p.hide?'Personal greeting hidden.':'Personal greeting visible.');}
      if((m=/^(enable|disable) session recap$/.exec(q))){p.recap=m[1]==='enable';return write('Session recap '+m[1]+'d.');}
      if(q==='use planning only recaps'||q==='include personal recap topics'){
        p.discreet=q.startsWith('use');
        return write(p.discreet?'Automatic recaps show goals and tasks only.':'Personal topics allowed in automatic recaps.');
      }
      if(q==='skip recaps today'||q==='cancel recap skip'){
        p.skipDay=q==='skip recaps today'?d:null;
        return write(p.skipDay!=null?'Automatic recaps skipped until tomorrow.':'Today’s skip cleared. Other settings remain.');
      }
      if(q==='preview session recap')return result(recap(true)||'No automatic recap would appear now.');
      if(q==='why is my recap missing'){
        const reasons=[];
        if(!p.recap)reasons.push('Automatic recaps disabled.');
        if(quiet(p))reasons.push('Coaching quiet hours or snooze active.');
        if(p.skipDay===d)reasons.push('Skipped for today.');
        if(!reasons.length&&!recap(true))reasons.push(p.discreet?'No planning topics. Personal topics hidden.':'No eligible recap topics.');
        return result(reasons.join(' ')||'Ready for the start of a new session.');
      }
      if(q==='show profile')return result(['Name — '+(p.name||'unset'),'Greeting — '+(p.hide?'hidden':p.intro||'automatic'),'Tone — '+p.tone,'Recap — '+(!p.recap?'off':p.brief?'brief':'full')].join('\n'));
      if(q==='reset personality'){x.profile={quiet:p.quiet,snooze:p.snooze,recap:p.recap,discreet:p.discreet,skipDay:p.skipDay};return write('Personality reset. Quiet settings preserved.');}
      if(q==='preview greeting')return result(greeting('Hello'));
      if((m=/^quiet hours (\d\d?) to (\d\d?)$/.exec(q))){
        if(+m[1]>23||+m[2]>23||+m[1]===+m[2])return result('Choose different hours from 0 to 23.');
        p.quiet=m[1].padStart(2,'0')+'-'+m[2].padStart(2,'0');return write('Quiet hours — '+p.quiet+' local time.');
      }
      if(q==='clear quiet hours'){p.quiet='';return write('Quiet hours cleared.');}
      if((m=/^snooze coaching (\d+) minutes$/.exec(q))){
        if(+m[1]<1||+m[1]>1440)return result('Choose 1 to 1440 minutes.');
        p.snooze=now()+60000*Number(m[1]);return write('Coaching snoozed for '+m[1]+' minutes.');
      }
      if(q==='cancel coaching snooze'){p.snooze=0;return write('Coaching snooze cancelled.');}
      if(q==='coaching status')return result((quiet(p)?'Quiet now':'Available')+' • hours '+(p.quiet||'unset')+' • learning '+(v.on?'on':'off')+' • check-ins '+(v.coach?.enabled?'enabled':'off'));
      const mem=x.memories;
      const memList=filter=>result(mem.map((r,i)=>filter(r)?(i+1)+'. '+r.text:'').filter(Boolean).join('\n')||'No matching memories.');
      const checked=r=>Number.isInteger(r.checked)&&r.checked>=r.day&&r.checked<=d?r.checked:r.day;
      const reviewDue=memoryDeadline;
      if((m=/^tag memory (\d+) as ([a-z0-9][a-z0-9_-]{0,23})$/.exec(q))){
        const r=mem[m[1]-1];if(!r)return bad();
        r.tag=m[2];return write('Memory '+m[1]+' tagged '+r.tag+'.');
      }
      if((m=/^untag memory (\d+)$/.exec(q))){
        const r=mem[m[1]-1];if(!r)return bad();
        delete r.tag;return write('Tag removed. Memory retained.');
      }
      if((m=/^memories tagged (.+)$/.exec(q)))return memList(r=>r.tag===m[1]);
      if(q==='show untagged memories')return memList(r=>!r.tag);
      if(q==='show memory tags'){
        const tags=new Map();
        for(const r of mem)if(r.tag)tags.set(r.tag,(tags.get(r.tag)||0)+1);
        return result([...tags].sort(([a],[b])=>a.localeCompare(b)).map(([name,count])=>name+' • '+count).join('\n')||'No tags yet.');
      }
      if((m=/^rename memory tag ([a-z0-9_-]+) to ([a-z0-9][a-z0-9_-]{0,23})$/.exec(q))){
        const matches=mem.filter(r=>r.tag===m[1]);
        if(!matches.length)return result('No memories with this tag.');
        if(mem.some(r=>r.tag===m[2]))return result('Choose an unused tag.');
        matches.forEach(r=>r.tag=m[2]);return write('Retagged '+matches.length+' memories.');
      }
      if((m=/^review memory (\d+) every (\d+) days?$/.exec(q))){
        const r=mem[m[1]-1];if(!r)return bad();
        if(+m[2]<1||+m[2]>365)return result('Choose 1 to 365 days.');
        r.interval=+m[2];return write('Review date — '+date(reviewDue(r))+'. Say “memories due for review” to check.');
      }
      if(q==='upcoming memory reviews'){
        const rows=mem.map((r,i)=>({i:i+1,r,due:reviewDue(r)})).filter(a=>a.due>d&&a.due<=d+7).sort((a,b)=>a.due-b.due);
        return result(rows.map(a=>a.i+'. '+date(a.due)+' • '+a.r.text).join('\n')||'No memory reviews in the next seven days.');
      }
      if(q==='memories due for review')return memList(r=>reviewDue(r)!=null&&reviewDue(r)<=d);
      if((m=/^confirm memory (\d+)$/.exec(q))){
        const r=mem[m[1]-1];if(!r)return bad();
        r.checked=d;return write('Confirmed '+date(d)+(reviewDue(r)?'. Next review — '+date(reviewDue(r)):'')+'.');
      }
      if((m=/^stop reviewing memory (\d+)$/.exec(q))){
        const r=mem[m[1]-1];if(!r)return bad();
        delete r.interval;return write('Review schedule removed. Memory retained.');
      }
      if((m=/^memory details (\d+)$/.exec(q))){
        const r=mem[m[1]-1];if(!r)return bad();
        return result([r.text,'Tag — '+(r.tag||'none'),'Last saved — '+date(r.day),'Last confirmed — '+(r.checked===checked(r)?date(r.checked):'unconfirmed'),'Next review — '+(reviewDue(r)?date(reviewDue(r)):'unscheduled'),r.pinned?'Pinned':'Unpinned'].join('\n'));
      }
      if(/^(?:tag memory|rename memory tag|review memory \d+ every)\b/.test(q))return result('Use a single tag of up to 24 letters, numbers, underscores or hyphens, or a review interval of 1 to 365 days.');

      if((m=/^remember about me[: ]+(.+)$/i.exec(raw))){
        if(!clean(m[1]))return tooLong();
        if(mem.some(r=>same(r.text,m[1])))return result('Already remembered.');
        if(mem.length>=25)return result('Remove a memory first. The limit is 25.');
        mem.push({day:d,text:m[1]});return write('Personal memory saved.');
      }
      if(q==='show personal memories')return result(numbered(mem,r=>(r.pinned?'★ ':'')+r.text+' · '+date(r.day)));
      if((m=/^find memory (.+)$/.exec(q)))return result(mem.map((r,i)=>r.text.toLowerCase().includes(m[1])?(i+1)+'. '+r.text:'').filter(Boolean).join('\n')||'No match.');
      if((m=/^edit memory (\d+) (.+)$/i.exec(raw))){
        const r=mem[m[1]-1];if(!r)return bad();if(!clean(m[2]))return tooLong();
        if(mem.some(a=>a!==r&&same(a.text,m[2])))return result('Already remembered.');
        r.text=m[2];r.day=d;delete r.checked;return write('Memory updated.');
      }
      if((m=/^(pin|unpin|remove|recall) memory (\d+)$/.exec(q))){
        const r=mem[m[2]-1];if(!r)return bad();
        if(m[1]==='recall')return result(r.text+' · saved '+date(r.day));
        if(m[1]==='remove'){mem.splice(m[2]-1,1);return write('Memory removed.');}
        if(m[1]==='pin')mem.forEach(a=>a.pinned=false);
        r.pinned=m[1]==='pin';return write(r.pinned?'Pinned to session recaps.':'Unpinned.');
      }
      if(q==='forget personal memories'){x.memories=[];return write('Personal memories cleared.');}
      if(q==='show pinned memory')return result(mem.find(r=>r.pinned)?.text||'Nothing pinned.');
      const info=g=>x.goals.find(r=>r.text===g)||{text:g,days:[]};
      const progress=r=>r.days.filter(recent);
      const goalLine=g=>{const r=info(g);return g+' • '+progress(r).length+' active day'+(progress(r).length===1?'':'s')+(r.due?' • due '+date(r.due):'')+(r.next?' • next '+r.next:'');};
      // Batch 002. Preserve original goal numbers even after filtering or sorting.
      const numberedGoals=v.goals.map((g,i)=>({g,i:i+1,r:info(g),days:progress(info(g))}));
      const displayGoals=rows=>result(rows.map(a=>a.i+'. '+goalLine(a.g)).join('\n')||'No matching goals.');
      const dueSoon=numberedGoals.filter(a=>a.r.due!=null).sort((a,b)=>a.r.due-b.r.due);
      // Batch 003. Bind follow-ups to the selected goal, not its changing list index.
      if(goalFocus&&(now()<goalFocus.at||now()-goalFocus.at>=15*60000||!v.goals.includes(goalFocus.name)))goalFocus=null;
      const selectGoal=a=>{
        goalFocus={name:a.g,at:now()};
        return {...result('Discussing '+a.i+'. '+goalLine(a.g)),reading:goalReading(a.r)};
      };
      if((m=/^discuss goal (.+)$/.exec(q))){
        goalFocus=null;
        if(/^\d+$/.test(m[1]))return numberedGoals[m[1]-1]?selectGoal(numberedGoals[m[1]-1]):bad();
        const exact=numberedGoals.find(a=>same(a.g,m[1]));
        if(exact)return selectGoal(exact);
        const matches=numberedGoals.filter(a=>a.g.toLowerCase().includes(m[1]));
        if(matches.length===1)return selectGoal(matches[0]);
        return result(matches.length?'Which goal? Say “discuss goal” with its number.\n'+displayGoals(matches).text:'No matching goal. Say “show goals”.');
      }
      // A weekly target counts distinct logged days, Monday through Sunday in local time.
      const monday=d-(new Date(d*86400000).getUTCDay()+6)%7;
      const targetOf=a=>Number.isInteger(a.r.weekly)&&a.r.weekly>=1&&a.r.weekly<=7?a.r.weekly:0;
      const weekCount=(a,start)=>new Set(a.days.filter(n=>n>=start&&n<start+7)).size;
      const targets=numberedGoals.filter(targetOf);
      if(q==='weekly target dashboard'){
        return result(targets.map(a=>a.i+'. '+a.g+' — '+weekCount(a,monday)+'/'+targetOf(a)+' days').join('\n')||'No weekly targets set.');
      }
      if(q==='which weekly targets need attention'){
        const urgent=targets.filter(a=>targetOf(a)-weekCount(a,monday)>monday+6-d);
        return result(urgent.map(a=>a.i+'. '+a.g+' — '+(a.days.includes(d)||targetOf(a)-weekCount(a,monday)>monday+7-d?'too few days left':'today needed')).join('\n')||'No weekly target requires action today.');
      }
      if((m=/^aim for (\d+) days? a week on this goal$/.exec(q))||
        ['remove its weekly target','how many days do i still need','can i skip today on this goal','show its weekly history','when should i work on it','did i meet my target last week','what if i work on it today'].includes(q)){
        const a=goalFocus&&numberedGoals.find(r=>r.g===goalFocus.name);
        if(!a)return result('Choose a goal first. Try “discuss goal 1”.');
        goalFocus.at=now();
        if(m){
          const n=Number(m[1]);if(n<1||n>7)return result('Choose 1 to 7 days a week.');
          if(!x.goals.includes(a.r))x.goals.push(a.r);
          a.r.weekly=n;return write(a.g+' — weekly target '+n+' day'+(n===1?'':'s')+'. Weeks start on Monday.');
        }
        const target=targetOf(a);
        if(!target)return result('No target set. Try “aim for 3 days a week on this goal”.');
        if(q==='remove its weekly target'){delete a.r.weekly;return write('Weekly target removed. Effort history retained.');}
        const logged=weekCount(a,monday),todayLogged=a.days.includes(d),remaining=Math.max(0,target-logged);
        const later=monday+6-d,available=later+(todayLogged?0:1);
        if(q==='how many days do i still need')return result(a.g+' — '+remaining+' more day'+(remaining===1?'':'s')+' needed by '+date(monday+6)+'. Available days — '+available+'.');
        if(q==='can i skip today on this goal')return result(todayLogged?'Today is already recorded.':remaining>available?'Too few days left even including today.':remaining>later?'Today is needed to reach your target.':'You can skip today and still have '+(later-remaining)+' spare days.');
        if(q==='what if i work on it today')return result((todayLogged?'Already logged.':'Preview only.')+' This week would stand at '+(logged+(todayLogged?0:1))+'/'+target+' days.');
        if(q==='did i meet my target last week'){
          const n=weekCount(a,monday-7);
          return result('Against your current target — '+n+'/'+target+' days last week. '+(n>=target?'Met.':'Not enough logged days.'));
        }
        if(q==='show its weekly history'){
          const rows=[];
          for(let start=monday-7;start>=d-29;start-=7)rows.push(date(start)+' to '+date(start+6)+' — '+weekCount(a,start)+'/'+target);
          return result('Complete weeks against the current target\n'+rows.join('\n'));
        }
        if(!remaining)return result('This week’s target is already met.');
        if(remaining>available)return result('Short by '+(remaining-available)+' days even if every available day is logged.');
        const dates=Array.from({length:remaining},(_,i)=>date(d+(todayLogged?1:0)+Math.floor(i*available/remaining)));
        return result('Suggested dates, no tasks created — '+dates.join(', '));
      }
      // Dated corrections are scoped to the current discussion. Validate the entire request before saving.
      if((m=/^(record effort on|remove effort on|move effort from|did i work on it on|show effort from) (.+)$/.exec(q))||
          ['show its effort calendar','which weekdays do i work on it','what is my usual gap between sessions','how often do i restart this goal','compare weekdays and weekends for this goal'].includes(q)){
        const a=goalFocus&&numberedGoals.find(r=>r.g===goalFocus.name);
        if(!a)return result('Choose a goal first. Try “discuss goal 1”.');
        goalFocus.at=now();
        const logged=new Set(a.days);
        const weekdays=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
        const weekday=n=>new Date(n*86400000).getUTCDay();
        const ordered=[...logged].sort((a,b)=>a-b);
        if(m){
          const op=m[1],pair=op==='move effort from'||op==='show effort from';
          const parseDay=t=>{
            if(t==='today')return d;
            if(t==='yesterday')return d-1;
            if(!/^\d{4}-\d{2}-\d{2}$/.test(t))return null;
            const n=Date.parse(t+'T00:00:00Z')/86400000;
            return Number.isInteger(n)&&date(n)===t?n:null;
          };
          const dates=m[2].split(pair?' to ':/,\s*| and /).map(parseDay);
          if((pair&&dates.length!==2)||(!pair&&op!=='record effort on'&&dates.length!==1)||dates.some(n=>n==null||n>d||n<=d-30))
            return result('Use valid dates from the last 30 days. No records changed.');
          const [first,last]=dates;
          if(op==='did i work on it on')return result(a.g+' • '+date(first)+(logged.has(first)?' — effort recorded.':' — no entry.'));
          if(op==='show effort from'){
            if(first>last)return result('Put the earlier date first.');
            const selected=ordered.filter(n=>n>=first&&n<=last);
            return result(a.g+' • '+selected.length+' of '+(last-first+1)+' days logged. '+selected.map(date).join(', '));
          }
          if(op==='record effort on'){
            for(const n of dates)logged.add(n);
          }else{
            if(!logged.has(first))return result('No entry on '+date(first)+'. Nothing changed.');
            if(pair&&logged.has(last))return result('The destination already has an entry. Nothing changed.');
            logged.delete(first);if(pair)logged.add(last);
          }
          a.r.days=[...logged].sort((a,b)=>a-b);
          if(!x.goals.includes(a.r))x.goals.push(a.r);
          return write(a.g+' • recorded days — '+(a.r.days.map(date).join(', ')||'none'));
        }
        if(q==='show its effort calendar'){
          const lines=['Mon Tue Wed Thu Fri Sat Sun'];
          for(let start=monday-35;start<=monday;start+=7){
            if(start+6<=d-30)continue;
            lines.push(Array.from({length:7},(_,i)=>{
              const n=start+i;
              return n<=d-30||n>d?'   ':date(n).slice(-2)+(logged.has(n)?'✓':'·');
            }).join(' '));
          }
          return result(a.g+' • '+date(d-29)+' to '+date(d)+' • ✓ logged, · no entry\n'+lines.join('\n'));
        }
        if(q==='which weekdays do i work on it'){
          return result([1,2,3,4,5,6,0].map(w=>weekdays[w]+' • '+ordered.filter(n=>weekday(n)===w).length).join('\n'));
        }
        if(q==='compare weekdays and weekends for this goal'){
          const window=Array.from({length:30},(_,i)=>d-i);
          const count=weekend=>{
            const days=window.filter(n=>[0,6].includes(weekday(n))===weekend);
            return days.filter(n=>logged.has(n)).length+'/'+days.length;
          };
          return result('Days logged in 30 calendar days. Weekdays '+count(false)+' • weekends '+count(true)+'.');
        }
        const gaps=ordered.slice(1).map((n,i)=>n-ordered[i]-1).sort((a,b)=>a-b);
        if(q==='how often do i restart this goal')return result('Returns after one or more unlogged days in 30 days — '+gaps.filter(n=>n>0).length+'.');
        if(!gaps.length)return result('I need two logged days to measure a gap.');
        const mid=Math.floor(gaps.length/2);
        return result('Median unlogged days between entries — '+((gaps[mid]+gaps[Math.floor((gaps.length-1)/2)])/2)+'.');
      }
      // Milestones belong to the goal, while a daily task is an independent copy.
      const milestonesFor=r=>Array.isArray(r.milestones)?r.milestones.filter(item=>item&&clean(item.text)).slice(0,15):[];
      const isDone=item=>Number.isInteger(item.completed);
      const describeMilestone=item=>[item.text,Number.isInteger(item.due)?'due '+date(item.due):'',item.minutes?item.minutes+' min':'',!isDone(item)&&item.block?'blocked — '+item.block:''].filter(Boolean).join(' • ');
      if(['blocked milestones','milestones due this week','overdue milestones','milestone deadline conflicts'].includes(q)){
        const hits=[];
        for(const a of numberedGoals){
          milestonesFor(a.r).forEach((item,i)=>{
            if(isDone(item))return;
            const keep=q==='blocked milestones'?item.block:q==='milestones due this week'?item.due>=d&&item.due<=monday+6:q==='overdue milestones'?item.due<d:a.r.due!=null&&item.due>a.r.due;
            if(keep)hits.push({due:item.due??Infinity,text:a.g+' • '+(i+1)+'. '+describeMilestone(item)});
          });
        }
        return result(hits.sort((a,b)=>a.due-b.due).map(a=>a.text).join('\n')||'No matching milestones.');
      }
      if(q==='milestone dashboard'){
        const lines=[];
        for(const a of numberedGoals){
          const rows=milestonesFor(a.r);
          if(rows.length)lines.push(a.i+'. '+a.g+' — '+rows.filter(isDone).length+'/'+rows.length+' complete');
        }
        return result(lines.join('\n')||'No milestones yet.');
      }
      if(/^(?:(?:add|edit|move|remove|finish|reopen|plan|block|unblock|estimate|schedule|unschedule) milestone\b|show milestones$|next milestone$|plan next milestone$|milestone progress$|milestone workload$)/.test(q)){
        const a=goalFocus&&numberedGoals.find(r=>r.g===goalFocus.name);
        if(!a)return result('Choose a goal first. Try “discuss goal 1”.');
        goalFocus.at=now();
        const rows=milestonesFor(a.r);
        const list=()=>a.g+'\n'+numbered(rows,item=>(isDone(item)?'✓ ':'○ ')+describeMilestone(item)+(isDone(item)?' • '+date(item.completed):''));
        const commit=(checkDates=false)=>{
          a.r.milestones=rows;
          if(!x.goals.includes(a.r))x.goals.push(a.r);
          return write(list()+(checkDates?goalAdvice(a.r).conflict:''));
        };
        if(q==='show milestones')return result(list());
        if(q==='milestone workload'){
          const open=rows.filter(item=>!isDone(item));
          const total=items=>items.reduce((sum,item)=>sum+(item.minutes||0),0);
          return result('Ready — '+total(open.filter(item=>!item.block))+' min. Blocked — '+total(open.filter(item=>item.block))+' min. Unestimated — '+open.filter(item=>!item.minutes).length+'.');
        }
        if((m=/^block milestone (\d+) because (.+)$/i.exec(raw))){
          const item=rows[m[1]-1];if(!item)return bad();
          if(isDone(item))return result('Reopen this milestone first.');
          if(!clean(m[2]))return tooLong();
          item.block=m[2];return commit();
        }
        if((m=/^(unblock|unschedule) milestone (\d+)$/.exec(q))){
          const item=rows[m[2]-1];if(!item)return bad();
          if(m[1]==='unblock')delete item.block;else delete item.due;
          return commit();
        }
        if((m=/^estimate milestone (\d+) at (\d+) minutes?$/.exec(q))){
          const item=rows[m[1]-1];if(!item)return bad();
          if(+m[2]<1||+m[2]>1440)return result('Choose 1 to 1440 minutes.');
          item.minutes=+m[2];return commit();
        }
        if((m=/^schedule milestone (\d+) for (.+)$/.exec(q))){
          const item=rows[m[1]-1];if(!item)return bad();
          const due=m[2]==='today'?d:m[2]==='tomorrow'?d+1:Date.parse(m[2]+'T00:00:00Z')/86400000;
          if(!Number.isInteger(due)||(!['today','tomorrow'].includes(m[2])&&date(due)!==m[2]))return result('Choose today, tomorrow or a valid YYYY-MM-DD date.');
          if(isDone(item))return result('Reopen this milestone first.');
          item.due=due;return commit(true);
        }
        if(q==='milestone progress'){
          if(!rows.length)return result('No milestones yet.');
          const done=rows.filter(isDone).length;
          return result(a.g+' — '+done+' of '+rows.length+' complete ('+Math.round(100*done/rows.length)+'%).');
        }
        if(q==='next milestone'||q==='plan next milestone'||(m=/^plan milestone (\d+)$/.exec(q))){
          const i=q.startsWith('plan milestone ')?Number(m[1])-1:rows.findIndex(item=>!isDone(item)&&!item.block);
          if(!rows[i])return q.startsWith('plan milestone ')?bad():result(rows.some(item=>!isDone(item))?'All pending milestones are blocked.':rows.length?'All milestones finished.':'No milestones yet.');
          const item=rows[i];
          if(q==='next milestone')return result((i+1)+'. '+describeMilestone(item));
          if(item.block)return result('Blocked — '+item.block);
          if(isDone(item))return result('That milestone is already finished.');
          const plan=x.plan.filter(t=>t.day===d);
          if(plan.some(t=>same(t.text,item.text)))return result('Already planned.');
          if(plan.length>=10)return result('Today’s list is full.');
          x.plan.push({day:d,text:item.text,...(item.minutes?{minutes:item.minutes}:{})});return write('Planned for today — '+item.text);
        }
        if((m=/^add milestone[: ]+(.+)$/i.exec(raw))){
          if(!clean(m[1]))return tooLong();
          if(rows.length>=15)return result('This goal already has 15 milestones.');
          if(rows.some(r=>same(r.text,m[1])))return result('That milestone already exists.');
          rows.push({text:m[1]});return commit();
        }
        if((m=/^edit milestone (\d+) (.+)$/i.exec(raw))){
          const item=rows[m[1]-1];if(!item)return bad();
          if(!clean(m[2]))return tooLong();
          if(rows.some(r=>r!==item&&same(r.text,m[2])))return result('That milestone already exists.');
          item.text=m[2];return commit();
        }
        if((m=/^move milestone (\d+) to position (\d+)$/.exec(q))){
          const i=m[1]-1,j=m[2]-1;if(!rows[i]||!rows[j])return bad();
          rows.splice(j,0,rows.splice(i,1)[0]);return commit();
        }
        if((m=/^(remove|finish|reopen) milestone (\d+)$/.exec(q))){
          const item=rows[m[2]-1];if(!item)return bad();
          if(m[1]==='remove')rows.splice(m[2]-1,1);
          else if(m[1]==='reopen')delete item.completed;
          else if(!isDone(item)){item.completed=d;delete item.block;}
          return commit();
        }
        return result('Try “add milestone Write the outline” or “show milestones”.');
      }
      if((m=/^(link|unlink) (this goal|milestone (\d+))(?: to library topic (.+)| from my library)$/i.exec(raw))){
        const a=goalFocus&&numberedGoals.find(r=>r.g===goalFocus.name);
        if(!a)return result('Choose a goal first. Try “discuss goal 1”.');
        const target=m[3]?milestonesFor(a.r)[Number(m[3])-1]:a.r;
        if(!target)return bad();
        const link=m[1].toLowerCase()==='link';
        if(link!==!!m[4])return result('Specify a Library topic to link or use “unlink this goal from my Library”.');
        if(link){
          if(m[3]&&isDone(target))return result('Reopen this milestone first.');
          if(!validReadingTopic(m[4]))return result('Choose a searchable topic up to 90 characters and 16 keywords.');
          target.reading=m[4];
        }else delete target.reading;
        if(!x.goals.includes(a.r))x.goals.push(a.r);
        v.personal=x;
        if(!storeLessons(v))return result('I couldn’t save that change on this device.');
        goalFocus={name:a.g,at:now()};
        return {...result((link?'Linked reading for ':'Removed reading for ')+target.text+'.'),reading:goalReading(a.r)};
      }
      if(q==='leave goal discussion'){goalFocus=null;return result('Goal discussion cleared. Saved goals stay unchanged.');}
      if(q==='which goal are we discussing'||q==='discuss the next goal'||q==='discuss the previous goal'||
         q==='what is its next step'||q==='when is it due'||q==='how consistent have i been with it'||q==='what changed for this goal'||
         q==='which days did i miss on this goal'||q==='how long is my best streak for it'){
        const a=goalFocus&&numberedGoals.find(r=>r.g===goalFocus.name);
        if(!a)return result('Choose a goal first. Try “discuss goal 1”.');
        if(q.startsWith('discuss the ')){
          const next=numberedGoals[a.i-1+(q.includes('next')?1:-1)];
          return next?selectGoal(next):result('No more goals in that direction. Still discussing '+a.g+'.');
        }
        goalFocus.at=now();
        if(q==='which goal are we discussing')return result('Goal '+a.i+' — '+a.g);
        if(q==='what is its next step'){
          const advice=goalAdvice(a.r);
          const next=advice.fallback?'Next available milestone: '+describeMilestone(advice.fallback):advice.blocked?'All remaining milestones are blocked.':'No next step saved.';
          return {...result(a.g+' — '+(advice.issue?advice.issue+'\n':'')+(advice.next||next)),reading:goalReading(a.r)};
        }
        if(q==='when is it due')return result(a.g+' — '+(a.r.due!=null?date(a.r.due):'No deadline saved.'));
        const logged=new Set(a.days);
        const week=Array.from({length:7},(_,i)=>d-6+i);
        const gaps=week.filter(n=>!logged.has(n));
        const count=7-gaps.length;
        if(q==='how consistent have i been with it')return result(a.g+' — effort logged on '+count+' of the last 7 calendar days ('+Math.round(count*100/7)+'%).');
        if(q==='which days did i miss on this goal')return result(gaps.length?'No effort logged for '+a.g+' on '+gaps.map(date).join(', ')+'.':'All seven days have entries.');
        if(q==='what changed for this goal'){
          const prior=week.filter(n=>logged.has(n-7)).length;
          return result(a.g+' — previous seven days '+prior+', latest seven '+count+'. Change in logged days — '+(count>prior?'+':'')+(count-prior)+'.');
        }
        let run=0,best=0,end=d;
        for(let n=d-29;n<=d;n++){
          run=logged.has(n)?run+1:0;
          if(run>=best){best=run;end=n;}
        }
        return result(best?a.g+' — best run in 30 days: '+best+' days, '+date(end-best+1)+' through '+date(end)+'.':'No effort recorded in the last 30 days.');
      }
      if(q==='what is due next')return displayGoals(dueSoon.filter(a=>a.r.due>=d).slice(0,1));
      if(q==='which goals need a deadline')return displayGoals(numberedGoals.filter(a=>a.r.due==null));
      if(q==='which goals need a next step')return displayGoals(numberedGoals.filter(a=>!a.r.next));
      if(q==='what goals have i neglected')return displayGoals(numberedGoals.filter(a=>a.days.length&&!a.days.some(n=>n>d-7)));
      if(q==='which goals have i never started')return result('Based on the last 30 days.\n'+displayGoals(numberedGoals.filter(a=>!a.days.length)).text);
      if(q==='what goals did i work on today')return displayGoals(numberedGoals.filter(a=>a.days.includes(d)));
      if(q==='show goals by deadline')return displayGoals([...dueSoon,...numberedGoals.filter(a=>a.r.due==null)]);
      if(q==='which goal got the most attention'){
        const high=Math.max(0,...numberedGoals.map(a=>a.days.length));
        return high?displayGoals(numberedGoals.filter(a=>a.days.length===high)):result('No effort logged in 30 days.');
      }
      if((m=/^find goal (.+)$/.exec(q)))return displayGoals(numberedGoals.filter(a=>[a.g,a.r.next||''].some(s=>s.toLowerCase().includes(m[1]))));
      if((m=/^compare goals (\d+) and (\d+)$/.exec(q))){
        const a=numberedGoals[m[1]-1],b=numberedGoals[m[2]-1];if(!a||!b||a===b)return bad();
        const shared=a.days.filter(n=>b.days.includes(n)).length;
        return result(displayGoals([a,b]).text+'\nDays worked on both in the last 30 days — '+shared);
      }
      if((m=/^(how long until|how long since i worked on|what is blocking) goal (\d+)$/.exec(q))){
        const a=numberedGoals[m[2]-1];if(!a)return bad();
        if(m[1]==='how long until'){
          const n=a.r.due-d;
          return result(a.r.due==null?'No deadline saved.':n===0?'Due today.':Math.abs(n)+' day'+(Math.abs(n)===1?'':'s')+(n<0?' overdue.':' left.'));
        }
        if(m[1]==='what is blocking'){
          const gaps=[!a.r.next&&'no next step',a.r.due==null&&'no deadline',a.r.due<d&&'past deadline',!a.days.length&&'no effort logged in 30 days'].filter(Boolean);
          return result(gaps.length?'Planning gaps — '+gaps.join(', '):'No planning gaps visible. I can’t infer other blockers.');
        }
        return result(a.days.length?'Days since last recorded effort — '+(d-Math.max(...a.days)):'No effort logged in 30 days.');
      }
      if((m=/^move goal (\d+) to position (\d+)$/.exec(q))){
        const i=m[1]-1,j=m[2]-1;if(!v.goals[i]||!v.goals[j])return bad();
        v.goals.splice(j,0,v.goals.splice(i,1)[0]);return write(numbered(v.goals,goalLine));
      }
      if((m=/^extend goal (\d+) by (\d+) days?$/.exec(q))){
        const a=numberedGoals[m[1]-1],delta=Number(m[2]);if(!a)return bad();
        if(a.r.due==null)return result('Set a deadline first.');
        if(delta<1||delta>365||a.r.due+delta>2932896)return result('Choose 1 to 365 days within the supported calendar.');
        a.r.due+=delta;return write(goalLine(a.g));
      }
      if((m=/^plan the next step for goal (\d+)$/.exec(q))){
        const a=numberedGoals[m[1]-1];if(!a)return bad();
        const advice=goalAdvice(a.r);
        if(advice.issue)return result(advice.issue+'. Review the next available milestone before planning.');
        if(!a.r.next)return result('Add a next step first.');
        const tasks=x.plan.filter(r=>r.day===d);
        if(tasks.some(r=>same(r.text,a.r.next)))return result('Already planned.');
        if(tasks.length>=10)return result('Today’s list is full.');
        x.plan.push({day:d,text:a.r.next});return write('Added to today’s plan — '+a.r.next);
      }
      if(q==='goal dashboard')return result(numbered(v.goals,goalLine));
      if(q==='which deadlines overlap'){
        const dates=new Map();
        for(const a of dueSoon){
          if(a.r.due<d)continue;
          if(!dates.has(a.r.due))dates.set(a.r.due,[]);
          dates.get(a.r.due).push(a.i+'. '+a.g);
        }
        const lines=[...dates].filter(([,goals])=>goals.length>1).map(([n,goals])=>date(n)+' • '+goals.join(' / '));
        return result(lines.join('\n')||'No overlapping deadlines from today onward.');
      }
      if(q==='overdue goals')return displayGoals(numberedGoals.filter(a=>a.r.due<d));
      if(q==='goals due today')return displayGoals(numberedGoals.filter(a=>a.r.due===d));
      if(q==='completed goals')return result(numbered(x.finished,r=>r.text+' · '+date(r.day)));
      if(q==='clear completed goals'){x.finished=[];return write('Completed history cleared.');}
      if((m=/^reopen goal (\d+)$/.exec(q))){
        const r=x.finished[m[1]-1];if(!r)return bad();
        if(v.goals.length>=10||v.goals.some(g=>same(g,r.text)))return result('Goal already open or list full.');
        v.goals.push(r.text);
        const restored=milestonesFor(r);
        if(restored.length)x.goals.push({text:r.text,days:[],milestones:restored});
        x.finished.splice(m[1]-1,1);return write('Reopened — '+r.text);
      }
      let edit=raw.replace(/[?!.]+$/,'');
      const relative=/^(its next step is|this goal is due|rename this goal to) (.+)$/i.exec(edit);
      const effort=/^(?:i )?(worked on|undo progress for) (?:this goal|it)(?: today)?$/.exec(q);
      if(relative||effort){
        const selected=goalFocus&&numberedGoals.find(a=>a.g===goalFocus.name);
        if(!selected)return result('Choose a goal first. Try “discuss goal 1”.');
        if(effort)edit=effort[1]+' goal '+selected.i;
        else{
          const op={'its next step is':'next step for','this goal is due':'set deadline for','rename this goal to':'rename'}[relative[1].toLowerCase()];
          let value=relative[2];
          if(op==='set deadline for'&&/^(today|tomorrow)$/i.test(value))value=date(d+(value.toLowerCase()==='today'?0:1));
          edit=op+' goal '+selected.i+' '+value;
        }
      }
      if((m=/^(rename|next step for|set deadline for|clear deadline for|clear next step for|worked on|undo progress for|progress for|streak for|complete|remove|forget) goal (\d+)(?: (.+))?$/i.exec(edit))){
        const op=m[1].toLowerCase(),i=m[2]-1,g=v.goals[i],value=m[3];if(!g)return bad();
        const r=info(g);
        if(op==='progress for')return result(g+' • '+(progress(r).map(date).join(', ')||'No days logged.'));
        if(op==='streak for')return result(g+' • '+streak(r.days)+' consecutive day'+(streak(r.days)===1?'':'s')+' through today (30-day window).');
        if(['rename','next step for','set deadline for'].includes(op)&&!clean(value))return tooLong();
        if(value&&!['rename','next step for','set deadline for'].includes(op))return result('Use just the goal number.');
        x.goals=x.goals.filter(a=>a.text!==g);
        if(['complete','remove','forget'].includes(op)){
          v.goals.splice(i,1);
          if(op==='complete'){x.finished.push({day:d,text:g,milestones:milestonesFor(r).map(({reading,...item})=>item)});x.finished=x.finished.slice(-20);}
          return write((op==='complete'?'Completed':'Removed')+' — '+g);
        }
        if(op==='rename'){
          if(v.goals.some(a=>same(a,value)))return result('Goal already exists.');
          r.text=v.goals[i]=value;
        }
        if(op==='next step for')r.next=value;
        if(op==='clear next step for')delete r.next;
        if(op==='set deadline for'){
          const n=Date.parse(value+'T00:00:00Z')/86400000;
          if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isInteger(n)||date(n)!==value)return result('Use a valid YYYY-MM-DD date.');
          r.due=n;
        }
        if(op==='clear deadline for')delete r.due;
        r.days=progress(r).filter(n=>op!=='undo progress for'||n!==d);
        if(op==='worked on'&&!r.days.includes(d))r.days.push(d);
        x.goals.push(r);
        const summary=goalLine(r.text)+(op==='set deadline for'?goalAdvice(r).conflict:'');
        if(relative||effort){
          v.personal=x;
          if(!storeLessons(v))return result('I couldn’t save that change on this device.');
          goalFocus={name:r.text,at:now()};
          return result(summary);
        }
        return write(summary);
      }
      const today=x.plan.filter(r=>r.day===d),yesterday=x.plan.filter(r=>r.day===d-1);
      const checklist=rows=>numbered(rows,r=>(r.done?'✓ ':'○ ')+r.text);
      if((m=/^plan today[: ]+(.+)$/i.exec(raw))){
        if(!clean(m[1]))return tooLong();
        if(today.some(r=>same(r.text,m[1])))return result('Already planned.');
        if(today.length>=10)return result('Today’s list is full.');
        x.plan.push({day:d,text:m[1]});return write('Added to today’s plan.');
      }
      // Batch 002. Estimates belong to a specific day's task, never to its title.
      const minutesFor=r=>Number.isInteger(r.minutes)&&r.minutes>=1&&r.minutes<=1440?r.minutes:0;
      const pending=today.filter(r=>!r.done);
      const taskRows=rows=>rows.map(r=>(today.indexOf(r)+1)+'. '+r.text+' — '+(minutesFor(r)?r.minutes+' min':'unestimated')).join('\n')||'No matching tasks.';
      if((m=/^estimate task (\d+) at (\d+) minutes?$/.exec(q))){
        const task=today[m[1]-1];if(!task)return bad();
        if(+m[2]<1||+m[2]>1440)return result('Use an estimate from 1 to 1440 minutes.');
        task.minutes=+m[2];return write(taskRows([task]));
      }
      if((m=/^clear estimate for task (\d+)$/.exec(q))){
        const task=today[m[1]-1];if(!task)return bad();
        delete task.minutes;return write(taskRows([task]));
      }
      if(q==='which tasks need estimates')return result(taskRows(pending.filter(r=>!minutesFor(r))));
      if(q==='how much work is left'){
        const missing=pending.filter(r=>!minutesFor(r)).length;
        return result(pending.reduce((n,r)=>n+minutesFor(r),0)+' estimated minutes left. Tasks without estimates — '+missing+'.');
      }
      if(q==='shortest task first')return result(taskRows([...pending].sort((a,b)=>(minutesFor(a)||Infinity)-(minutesFor(b)||Infinity))));
      if((m=/^which tasks fit in (\d+) minutes?$/.exec(q)))return result(taskRows(pending.filter(r=>minutesFor(r)&&r.minutes<=+m[1])));
      if((m=/^plan a (\d+) minute block$/.exec(q))){
        const budget=+m[1];
        if(budget<1||budget>1440)return result('Choose a block from 1 to 1440 minutes.');
        // Greatest filled duration, with earlier checklist items preferred on ties.
        const timed=pending.filter(minutesFor).slice(0,10);
        let best=[],used=0;
        function choose(i,total,items){
          if(total>budget)return;
          if(total>used){best=items;used=total;}
          if(i===timed.length||used===budget)return;
          choose(i+1,total+minutesFor(timed[i]),[...items,timed[i]]);
          choose(i+1,total,items);
        }
        choose(0,0,[]);
        return result(taskRows(best)+'\n'+used+' min planned, '+(budget-used)+' min free. Unestimated tasks excluded.');
      }
      if((m=/^can i finish by ([01]?\d|2[0-3]):([0-5]\d)$/.exec(q))){
        const stop=new Date(now());stop.setHours(+m[1],+m[2],0,0);
        if(stop<=now())return result('That time has passed today.');
        if(pending.some(r=>!minutesFor(r)))return result('Estimate the remaining tasks first.');
        const spare=Math.floor((stop-now())/60000)-pending.reduce((n,r)=>n+minutesFor(r),0);
        return result(spare>=0?'At your estimates, '+spare+' minutes to spare.':'At your estimates, short by '+(-spare)+' minutes.');
      }
      // Only explicitly recorded totals on completed tasks are evidence for comparisons.
      const measured=r=>r.done&&Number.isInteger(r.elapsed)&&r.elapsed>0&&r.elapsed<=1440;
      const signed=n=>n>0?'+'+n:String(n);
      const measuredRows=x.plan.filter(measured);
      if((m=/^task (\d+) took (\d+) minutes?$/.exec(q))){
        const r=today[m[1]-1],n=+m[2];
        if(!r)return bad();
        if(!r.done)return result('Finish this task before logging its total time.');
        if(n<1||n>1440)return result('Use a duration from 1 to 1440 minutes.');
        r.elapsed=n;
        return write(r.text+' — '+n+' min recorded.'+(minutesFor(r)?' Difference from estimate — '+signed(n-r.minutes)+' min.':''));
      }
      if((m=/^forget actual time for task (\d+)$/.exec(q))){
        const r=today[m[1]-1];if(!r)return bad();
        delete r.elapsed;return write('Recorded duration removed. Completion and estimate preserved.');
      }
      if(q==='which finished tasks need times'){
        return result(taskRows(today.filter(r=>r.done&&!measured(r))));
      }
      if(q==='where did my time go'){
        const timed=measuredRows.filter(r=>r.day===d).sort((a,b)=>b.elapsed-a.elapsed);
        const total=timed.reduce((n,r)=>n+r.elapsed,0);
        return result(['Today — '+total+' recorded minutes.',...timed.map(r=>(today.indexOf(r)+1)+'. '+r.text+' — '+r.elapsed+' min ('+Math.round(r.elapsed/total*100)+'%)')].join('\n'));
      }
      if(q==='how accurate are my estimates'){
        const errors=measuredRows.filter(minutesFor).map(r=>r.elapsed-r.minutes);
        if(!errors.length)return result('No completed tasks with both estimates and recorded times in the last 30 days.');
        const mean=xs=>Math.round(xs.reduce((a,b)=>a+b,0)/xs.length*10)/10;
        return result('Last 30 days • '+errors.length+' paired tasks. Actual minus estimated — '+signed(mean(errors))+' min on average. Average absolute error — '+mean(errors.map(Math.abs))+' min.');
      }
      if((m=/^suggest an estimate for task (\d+)$/.exec(q))){
        const r=today[m[1]-1];if(!r)return bad();
        const samples=measuredRows.filter(a=>a.day<d&&same(a.text,r.text)).map(a=>a.elapsed).sort((a,b)=>a-b);
        if(samples.length<2)return result('I need at least two previous days of recorded times for this task.');
        const mid=Math.floor(samples.length/2),median=Math.ceil((samples[mid]+samples[Math.floor((samples.length-1)/2)])/2);
        return result('Suggested duration — '+median+' min. Rounded-up median of '+samples.length+' earlier totals for this exact task in the last 30 days. Your estimate is unchanged.');
      }
      if(q==='show daily plan')return result(checklist(today));
      if(q==='yesterday’s plan'||q==="yesterday's plan")return result(checklist(yesterday));
      if(q==='next task')return result(today.find(r=>!r.done)?.text||'No pending tasks.');
      if(q==='daily progress')return result(today.filter(r=>r.done).length+' of '+today.length+' done today.');
      if((m=/^(finish|reopen|remove|prioritize) task (\d+)$/.exec(q))){
        const r=today[m[2]-1];if(!r)return bad();
        if(m[1]==='remove'||m[1]==='prioritize')x.plan.splice(x.plan.indexOf(r),1);
        if(m[1]==='prioritize'){const first=x.plan.findIndex(a=>a.day===d);x.plan.splice(first<0?x.plan.length:first,0,r);}
        if(m[1]==='reopen')delete r.elapsed;
        r.done=m[1]==='finish'||(m[1]==='prioritize'&&r.done);
        return write(checklist(x.plan.filter(a=>a.day===d)));
      }
      if((m=/^edit task (\d+) (.+)$/i.exec(raw))){
        const r=today[m[1]-1];if(!r)return bad();if(!clean(m[2]))return tooLong();
        if(today.some(a=>a!==r&&same(a.text,m[2])))return result('Already planned.');
        r.text=m[2];return write('Task updated.');
      }
      const copyTask=r=>({text:r.text,...(minutesFor(r)?{minutes:r.minutes}:{})});
      const templateText=()=>numbered(x.template,r=>r.text+(minutesFor(r)?' • '+r.minutes+' min':''));
      if((m=/^add to daily template[: ]+(.+)$/i.exec(raw))){
        if(!clean(m[1]))return tooLong();
        if(x.template.some(r=>same(r.text,m[1])))return result('Already in your template.');
        if(x.template.length>=10)return result('Your template is full.');
        x.template.push({text:m[1]});return write(templateText());
      }
      if((m=/^rename template item (\d+) to (.+)$/i.exec(raw))){
        const item=x.template[m[1]-1];if(!item)return bad();
        if(!clean(m[2]))return tooLong();
        if(x.template.some(r=>r!==item&&same(r.text,m[2])))return result('Already in your template.');
        item.text=m[2];return write(templateText());
      }
      if((m=/^remove template item (\d+)$/.exec(q))){
        if(!x.template[m[1]-1])return bad();
        x.template.splice(m[1]-1,1);return write(templateText());
      }
      if((m=/^move template item (\d+) to position (\d+)$/.exec(q))){
        const i=m[1]-1,j=m[2]-1;if(!x.template[i]||!x.template[j])return bad();
        x.template.splice(j,0,x.template.splice(i,1)[0]);return write(templateText());
      }
      if((m=/^budget (\d+) minutes? for template item (\d+)$/.exec(q))){
        const item=x.template[m[2]-1];if(!item)return bad();
        if(+m[1]>1440||+m[1]<1)return result('Choose 1 to 1440 minutes.');
        item.minutes=+m[1];return write(templateText());
      }
      if(q==='how long is my daily template'){
        return result(x.template.reduce((n,r)=>n+minutesFor(r),0)+' estimated minutes. Unestimated items — '+x.template.filter(r=>!minutesFor(r)).length+'.');
      }
      if(q==='preview daily template'){
        const missing=x.template.filter(r=>!today.some(a=>same(a.text,r.text)));
        const over=today.length+missing.length-10;
        return result((over>0?'Over capacity by '+over+'. ':'')+'Would add '+missing.length+' items. Existing tasks stay unchanged.\n'+numbered(missing,r=>r.text));
      }
      if((m=/^use template item (\d+)$/.exec(q))){
        const r=x.template[m[1]-1];if(!r)return bad();
        if(today.some(a=>same(a.text,r.text)))return result('Already planned.');
        if(today.length>=10)return result('Today’s list is full.');
        x.plan.push({day:d,...copyTask(r)});return write('Planned — '+r.text);
      }
      if(q==='save daily template'){
        if(!today.length)return result('Plan a task first.');
        x.template=today.map(copyTask);return write('Daily template saved.');
      }
      if(q==='show daily template')return result(templateText());
      if(q==='clear daily template'){x.template=[];return write('Template cleared.');}
      if(q==='use daily template'||q==='carry unfinished tasks'){
        const source=q.startsWith('use')?x.template:yesterday.filter(r=>!r.done);
        const add=source.filter(r=>!today.some(a=>same(a.text,r.text)));
        if(today.length+add.length>10)return result('Make room first. No tasks added.');
        x.plan.push(...add.map(r=>({day:d,...copyTask(r)})));return write('Added '+add.length+' tasks.');
      }
      if(q==='clear daily plan'){x.plan=x.plan.filter(r=>r.day!==d);return write('Today’s plan cleared.');}
      const renderLog=r=>date(r.day)+' • '+r.kind+' — '+r.text;
      if((m=/^log (win|lesson|challenge|gratitude|reflection)[: ]+(.+)$/i.exec(raw))){
        if(!clean(m[2]))return tooLong();
        const kind=m[1].toLowerCase();
        if(x.log.some(r=>r.day===d&&r.kind===kind&&same(r.text,m[2])))return result('Already logged today.');
        x.log.push({day:d,kind,text:m[2]});return write('Saved '+kind+'.');
      }
      // Keep the same entry number in filtered views and edit commands.
      const logView=(filter,page=1)=>{
        const matches=x.log.map((r,i)=>({r,n:i+1})).filter(a=>filter(a.r)).reverse();
        const pages=Math.max(1,Math.ceil(matches.length/15));
        if(page<1||page>pages)return result('Choose a page from 1 to '+pages+'.');
        const lines=matches.slice((page-1)*15,page*15).map(a=>a.n+'. '+renderLog(a.r));
        if(pages>1)lines.push('Page '+page+' of '+pages+'.');
        return result(lines.join('\n')||'None yet.');
      };
      if((m=/^show reflections(?: page (\d+))?$/.exec(q)))return logView(()=>true,Number(m[1]||1));
      if((m=/^reflections on (\d{4}-\d{2}-\d{2})(?: page (\d+))?$/.exec(q))){
        const n=Date.parse(m[1]+'T00:00:00Z')/86400000;
        if(!Number.isInteger(n)||date(n)!==m[1])return result('Use a valid calendar date.');
        if(n>d||n<=d-30)return result('Choose a date in the last 30 days.');
        return logView(r=>r.day===n,Number(m[2]||1));
      }
      if((m=/^classify reflection (\d+) as (challenge|lesson|gratitude|win|reflection)$/.exec(q))){
        const r=x.log[m[1]-1];if(!r)return bad();
        if(x.log.some(a=>a!==r&&a.day===r.day&&a.kind===m[2]&&same(a.text,r.text)))return result('Already logged in that category.');
        r.kind=m[2];return write(renderLog(r));
      }
      if((m=/^turn reflection (\d+) into (a goal|a task)$/.exec(q))){
        const r=x.log[m[1]-1];if(!r)return bad();
        if(m[2]==='a goal'){
          if(v.goals.some(g=>same(g,r.text)))return result('Already an active goal.');
          if(v.goals.length>=10)return result('Your goal list is full.');
          v.goals.push(r.text);return write('New goal — '+r.text);
        }
        if(today.some(a=>same(a.text,r.text)))return result('Already planned.');
        if(today.length>=10)return result('Today’s list is full.');
        x.plan.push({day:d,text:r.text});return write('Planned for today — '+r.text);
      }
      if(q==='which challenges keep coming back'){
        const repeated=ranked(x.log.filter(r=>r.kind==='challenge'),r=>r.text).filter(a=>a.days.size>=2);
        return result(numbered(repeated,a=>a.name+' • '+a.days.size+' days • last '+date(Math.max(...a.days))));
      }
      if((m=/^what did i learn on difficult days(?: page (\d+))?$/.exec(q))){
        const days=new Set(x.log.filter(r=>r.kind==='challenge').map(r=>r.day));
        return logView(r=>r.kind==='lesson'&&days.has(r.day),Number(m[1]||1));
      }
      if(q==='what have i not reflected on today'){
        const missing=['win','lesson','challenge','gratitude','reflection'].filter(k=>!x.log.some(r=>r.kind===k&&r.day===d));
        return result(missing.length?'No entry today for — '+missing.join(', '):'All five categories recorded today.');
      }
      if((m=/^find reflection (.+?)(?: page (\d+))?$/.exec(q)))return logView(r=>renderLog(r).toLowerCase().includes(m[1]),Number(m[2]||1));
      if((m=/^remove reflection (\d+)$/.exec(q))){
        if(!x.log[m[1]-1])return bad();x.log.splice(m[1]-1,1);return write('Reflection removed.');
      }
      if((m=/^edit reflection (\d+) (.+)$/i.exec(raw))){
        const r=x.log[m[1]-1];if(!r)return bad();if(!clean(m[2]))return tooLong();
        if(x.log.some(a=>a!==r&&a.day===r.day&&a.kind===r.kind&&same(a.text,m[2])))return result('Already logged today.');
        r.text=m[2];return write('Reflection updated.');
      }
      if(q==='clear reflections'){x.log=[];return write('Reflections cleared.');}
      if((m=/^daily reflection(?: page (\d+))?$/.exec(q)))return logView(r=>r.day===d,Number(m[1]||1));
      if((m=/^when i (.+?), remind me to (.+)$/i.exec(raw))){
        if(!clean(m[1])||!clean(m[2]))return tooLong();
        const existing=x.rules.find(r=>same(r.text,m[1]));
        if(existing){if(existing.action!==m[2])delete existing.ratings;existing.action=m[2];return write('Response updated.');}
        if(x.rules.length>=20)return result('Remove one response first.');
        x.rules.push({text:m[1],action:m[2]});return write('I’ll use this when you log that exact mistake.');
      }
      if((m=/^(pause|resume) response (\d+)$/.exec(q))){
        const rule=x.rules[m[2]-1];if(!rule)return bad();
        rule.paused=m[1]==='pause';return write((rule.paused?'Paused':'Resumed')+' — '+rule.text);
      }
      if(q==='show responses')return result(numbered(x.rules,r=>(r.paused?'[paused] ':'')+r.text+' → '+r.action));
      if((m=/^practice response (\d+)$/.exec(q))){
        const rule=x.rules[m[1]-1];if(!rule)return bad();
        return result('Practice only. When you notice “'+rule.text+'”, your reminder is “'+rule.action+'”. No mistake recorded.');
      }
      if((m=/^plan response (\d+)$/.exec(q))){
        const rule=x.rules[m[1]-1];if(!rule)return bad();
        if(today.some(a=>same(a.text,rule.action)))return result('Already planned.');
        if(today.length>=10)return result('Today’s list is full.');
        x.plan.push({day:d,text:rule.action});return write('Planned — '+rule.action);
      }
      if((m=/^response (\d+) (helped|did not help)$/.exec(q))){
        const rule=x.rules[m[1]-1];if(!rule)return bad();
        rule.ratings=(Array.isArray(rule.ratings)?rule.ratings:[]).filter(a=>a&&recent(a.day)&&a.day!==d);
        rule.ratings.push({day:d,helped:m[2]==='helped'});
        return write('Feedback saved for '+date(d)+'. One rating per response per day.');
      }
      if(q==='which responses helped'){
        return result(numbered(x.rules,r=>{
          const votes=(Array.isArray(r.ratings)?r.ratings:[]).filter(a=>a&&recent(a.day)&&typeof a.helped==='boolean');
          return r.text+' — '+(votes.length?votes.filter(a=>a.helped).length+' of '+votes.length+' rated days helpful':'no ratings in 30 days');
        }));
      }
      if((m=/^forget feedback for response (\d+)$/.exec(q))){
        const rule=x.rules[m[1]-1];if(!rule)return bad();
        delete rule.ratings;return write('Feedback removed. Response preserved.');
      }
      if((m=/^review mistake (\d+)$/.exec(q))){
        const note=v.notes[m[1]-1];if(!note)return bad();
        const days=[...mistakes(v).find(a=>same(a.name,note.label)).days].sort((a,b)=>a-b);
        const rule=x.rules.find(a=>same(a.text,note.label));
        return result([note.label+' • '+days.length+' logged days in 30', 'First logged '+date(days[0])+' • latest '+date(days.at(-1)),
          'Days since latest entry — '+(d-days.at(-1)),rule?'Your response'+(rule.paused?' (paused)':'')+' — '+rule.action:'No saved response.'].join('\n'));
      }
      if(q==='compare mistake weeks'){
        const rows=mistakes(v).map(a=>{
          const n=[...a.days].filter(t=>t>d-7).length, prior=[...a.days].filter(t=>t>d-14&&t<=d-7).length;
          return {name:a.name,n,prior};
        }).filter(a=>a.n+a.prior>0).sort((a,b)=>(b.n-b.prior)-(a.n-a.prior));
        return result('Logged days, previous seven → latest seven. Missing entries do not prove improvement.\n'+numbered(rows,a=>a.name+' • '+a.prior+' → '+a.n));
      }
      if((m=/^what else happened with mistake (\d+)$/.exec(q))){
        const note=v.notes[m[1]-1];if(!note)return bad();
        const days=mistakes(v).find(a=>same(a.name,note.label)).days;
        const peers=mistakes(v).filter(a=>!same(a.name,note.label)).map(a=>({name:a.name,days:[...a.days].filter(t=>days.has(t))})).filter(a=>a.days.length);
        return result('Other labels logged on the same days as “'+note.label+'”.\n'+numbered(peers,a=>a.name+' • '+a.days.map(date).join(', ')));
      }
      if((m=/^merge mistake (\d+) into (\d+)$/.exec(q))){
        const a=v.notes[m[1]-1],b=v.notes[m[2]-1];if(!a||!b||same(a.label,b.label))return bad();
        const source=a.label,target=b.label;
        const occupied=new Set(v.notes.filter(n=>same(n.label,target)).map(n=>n.day));
        v.notes=v.notes.filter(n=>!same(n.label,source)||!occupied.has(n.day));
        for(const n of v.notes)if(same(n.label,source)){n.label=target;delete n.muted;delete n.reading;}
        return write('Merged all logged “'+source+'” days into “'+target+'”. Same-day duplicates counted once. Saved responses unchanged.');
      }
      if((m=/^remove response (\d+)$/.exec(q))){
        if(!x.rules[m[1]-1])return bad();x.rules.splice(m[1]-1,1);return write('Response removed.');
      }
      if(q==='clear responses'){x.rules=[];return write('Responses cleared.');}
      if((m=/^mistake history(?: page (\d+))?$/.exec(q))){
        const page=Number(m[1]||1),pages=Math.max(1,Math.ceil(v.notes.length/20));
        if(page<1||page>pages)return result('Choose a page from 1 to '+pages+'.');
        const start=(page-1)*20;
        const lines=v.notes.slice(start,start+20).map((r,i)=>(start+i+1)+'. '+date(r.day)+' • '+r.label);
        if(pages>1)lines.push('Page '+page+' of '+pages+'.');
        return result(lines.join('\n')||'None yet.');
      }
      if((m=/^remove mistake (\d+)$/.exec(q))){
        if(!v.notes[m[1]-1])return bad();v.notes.splice(m[1]-1,1);return write('Mistake removed.');
      }
      if((m=/^correct mistake (\d+) (.+)$/i.exec(raw))){
        const r=v.notes[m[1]-1];if(!r)return bad();if(!clean(m[2]))return tooLong();
        if(v.notes.some(a=>a.day===r.day&&a!==r&&same(a.label,m[2])))return result('Already logged that day.');
        if(!same(r.label,m[2])){delete r.muted;delete r.reading;}r.label=m[2];return write('Mistake corrected.');
      }
      if(q==='review trade limits')return result(numbered(v.caps,r=>date(r.day)+' • '+r.count+' vs '+r.limit));
      if((m=/^dismiss limit record (\d+)$/.exec(q))){
        if(!v.caps[m[1]-1])return bad();v.caps.splice(m[1]-1,1);return write('Limit record dismissed.');
      }
      if(q==='mistakes without responses')return result(numbered(mistakes(v).filter(r=>!x.rules.some(a=>same(r.name,a.text))),r=>r.name));
      const chartName=r=>D.called(r.market)+' '+r.frame;
      const chartRows=(filter,page=1)=>{
        const rows=v.charts.map((r,i)=>({r,i})).filter(a=>filter(a.r)).reverse();
        const pages=Math.max(1,Math.ceil(rows.length/30));
        if(page<1||page>pages)return result('Choose a page from 1 to '+pages+'.');
        const lines=rows.slice((page-1)*30,page*30).map(({r,i})=>(i+1)+'. '+date(r.day)+' • '+chartName(r));
        if(pages>1)lines.push('Page '+page+' of '+pages+'.');
        return result(lines.join('\n')||'None yet.');
      };
      if((m=/^show chart history(?: page (\d+))?$/.exec(q)))return chartRows(()=>true,Number(m[1]||1));
      if((m=/^chart history for (.+?)(?: page (\d+))?$/.exec(q))){
        const market=symbol(m[1]);if(!market)return result('Choose one known market.');
        return chartRows(r=>r.market===market,Number(m[2]||1));
      }
      if((m=/^(exclude|include|forget) (.+) (?:in|from) chart learning$/.exec(q))){
        const market=symbol(m[2]);if(!market)return result('Choose one known market.');
        if(m[1]==='forget'){
          v.charts=v.charts.filter(r=>r.market!==market);
          return save('Cleared '+D.called(market)+' observations. Future learning settings unchanged.');
        }
        const excluded=new Set(v.excluded);
        if(m[1]==='exclude')excluded.add(market);else excluded.delete(market);
        v.excluded=[...excluded];
        return save(D.called(market)+(m[1]==='exclude'?' excluded from future chart learning.':' eligible when learning is on.'));
      }
      if(q==='show chart exclusions')return result(v.excluded?.map(k=>D.called(k)).join(', ')||'No markets excluded.');
      if((m=/^reopen chart record (\d+)$/.exec(q))){
        const r=v.charts[m[1]-1];if(!r)return bad();
        return {steps:[{do:'chart',market:r.market,frame:r.frame}]};
      }
      if((m=/^what timeframe do i use for (.+)$/.exec(q))){
        const k=symbol(m[1]);if(!k)return result('Choose one known market.');
        const groups=ranked(v.charts.filter(r=>r.market===k),r=>r.frame);
        if(!groups.length)return result('No observations for '+D.called(k)+'.');
        const top=groups[0].days.size;
        return result(D.called(k)+' • most recorded timeframes — '+groups.filter(g=>g.days.size===top).map(g=>g.name).join(', ')+' • '+top+' distinct days each.');
      }
      if(q==='compare chart weeks'){
        const lines=ranked(v.charts.filter(r=>r.day>d-14),chartName).map(a=>{
          const current=[...a.days].filter(n=>n>d-7).length;
          return a.name+' • '+(a.days.size-current)+' → '+current;
        });
        return result('Recorded days per chart, previous seven → latest seven.\n'+(lines.join('\n')||'None yet.'));
      }
      if(q==='which chart habits have faded'){
        const rows=habits(v).filter(a=>a.days.size>=3&&Math.max(...a.days)<=d-7);
        return result(numbered(rows,a=>a.name+' • last recorded '+date(Math.max(...a.days))));
      }
      if(q==='does my usual chart match my habits'){
        const pref=prefs();if(!pref.market)return result('No usual chart saved.');
        const groups=habits(v),leader=groups[0];
        if(!leader||leader.days.size<3)return result('No chart has three recorded days yet.');
        const count=v.charts.filter(r=>r.market===pref.market&&r.frame===pref.frame).length;
        return result(chartName(pref)+' • '+count+' recorded days. '+(count===leader.days.size?'Joint or sole leader.':'Most recorded — '+leader.name+' on '+leader.days.size+' days.')+' Preference unchanged.');
      }
      if((m=/^remove chart record (\d+)$/.exec(q))){
        if(!v.charts[m[1]-1])return bad();v.charts.splice(m[1]-1,1);return write('Chart record removed.');
      }
      if(q==='market breakdown'||q==='timeframe breakdown'){
        const groups=ranked(v.charts,r=>q.startsWith('market')?D.called(r.market):r.frame);
        return result(numbered(groups,r=>r.name+' • '+r.days.size+' days'));
      }
      if(q==='habit evidence')return result(numbered(habits(v),r=>r.name+' • '+[...r.days].map(date).join(', ')));
      const span=(rows,n,offset=0)=>rows.filter(r=>r.day>d-offset-n&&r.day<=d-offset);
      const summary=(n,offset=0)=>{
        const tasks=span(x.plan,n,offset);
        return ['Tasks completed '+tasks.filter(r=>r.done).length+'/'+tasks.length,
          'Goals completed '+span(x.finished,n,offset).length,'Wins logged '+span(x.log,n,offset).filter(r=>r.kind==='win').length,
          'Mistakes logged '+span(v.notes,n,offset).length,'Days above trade count '+span(v.caps,n,offset).length,
          'Feeling entries '+span(checkState(v).entries,n,offset).length].join('\n');
      };
      if(q==='review yesterday')return result('Yesterday • '+date(d-1)+'\n'+summary(1,1));
      if(q==='morning coaching brief'){
        const lesson=x.log.filter(r=>r.kind==='lesson').pop();
        return result(['Focus — '+(v.goals[0]||'No active goal'),'Next task — '+(today.find(r=>!r.done)?.text||'No pending task'),'Last lesson — '+(lesson?.text||'None yet')].join('\n'));
      }
      if(q==='daily review')return result('Today • '+date(d)+'\n'+summary(1));
      if(q==='weekly review')return result('Last seven days\n'+summary(7));
      if(q==='monthly review')return result('Last 30 days\n'+summary(30));
      if(q==='compare weeks')return result('Last seven days\n'+summary(7)+'\nPrevious seven days\n'+summary(7,7));
      if((m=/^review (wins|lessons)(?: page (\d+))?$/.exec(q)))return logView(r=>r.kind===m[1].slice(0,-1),Number(m[2]||1));
      if(q==='feeling breakdown')return result(numbered(ranked(checkState(v).entries,r=>r.label),r=>r.name+' • '+r.days.size+' days'));
      if(q==='planning streak')return result(streak(x.plan.map(r=>r.day))+' consecutive planning days through today.');
      if(q==='reflection streak')return result(streak(x.log.map(r=>r.day))+' consecutive reflection days through today.');
      if(q==='memory inventory')return result(Object.entries({goals:v.goals,memories:mem,plans:x.plan,templates:x.template,reflections:x.log,responses:x.rules,completed:x.finished,charts:v.charts,mistakes:v.notes,limits:v.caps,feelings:checkState(v).entries}).map(([k,a])=>k+' • '+a.length).join('\n'));
      if(q==='forget plan history'){x.plan=[];return write('Plan history cleared. Template preserved.');}
      if(q==='forget goal progress'){x.goals.forEach(r=>r.days=[]);return write('Progress cleared. Goals and deadlines preserved.');}
      if(q==='forget goals'){v.goals=[];x.goals=[];x.finished=[];return write('Goals and completed history cleared.');}
      if(q==='clear recent topic')return {...result(remember(null)?'Recent tab topic cleared.':'Could not clear this tab.'),resetTopic:true};
      if(q==='coaching help')return result('Try “call me Alex”, “remember about me I like checklists”, “goal dashboard”, “plan today Review notes”, “log win Stayed patient”, “weekly review” or “memory inventory”.');
      if(/^(?:remember about me|edit memory|call me|set greeting to|log (?:win|lesson|reflection|challenge|gratitude)|edit reflection|plan today|next step for goal|rename goal|correct mistake|when i .+, remind me to)(?: |$)/.test(q))
        return result('I need a little more detail. Say “coaching help” for examples.');
      return null;
    }
    function reviewResponse(rule){
      const votes=new Map(),today=day();
      for(const r of Array.isArray(rule.ratings)?rule.ratings:[]){
        if(Number.isInteger(r?.day)&&r.day<=today&&r.day>today-30&&typeof r.helped==='boolean')votes.set(r.day,r.helped);
      }
      const latest=[...votes.keys()].sort((a,b)=>b-a).slice(0,2);
      return latest.length===2&&latest.every(d=>!votes.get(d));
    }
    function sharedContext(v,days,label){
      const p=v.personal?.profile||{};
      if(!v.on||days.size<3||p.brief||p.discreet||p.skipDay===day()||quiet(p))return [];
      const candidates=[],today=day();
      const muted=new Set(v.notes.filter(n=>n.label.toLowerCase()===label.toLowerCase()&&Array.isArray(n.muted)).flatMap(n=>n.muted));
      function add(kind,name,events,observed){
        if(muted.has(kind)||!events.has(today))return;
        const common=[...events].filter(d=>days.has(d)).sort((a,b)=>a-b);
        if(common.length<3||common.length*2<=days.size)return;
        const other=observed?.filter(d=>!days.has(d))||[];
        const count=other.filter(d=>events.has(d)).length;
        const comparable=observed?.filter(d=>days.has(d)).length||0;
        if(other.length>=3&&count*comparable>=common.length*other.length)return;
        const baseline=other.length>=3?' • '+count+' of '+other.length+' other recorded '+kind+' days without this label':'';
        candidates.push({kind,name,common,total:events.size,baseline});
      }
      add('limit','Trade count above your limit',new Set(v.caps.map(n=>n.day)));
      const c=checkState(v);
      if(c.enabled&&!c.quiet){
        const recorded=[...new Set(c.entries.map(r=>r.day))];
        for(const row of ranked(c.entries,r=>r.label))add('check-in','Self-reported feeling “'+row.name+'”',row.days,recorded);
      }
      const visible=v.excluded?.length?v.charts.filter(r=>!v.excluded.includes(r.market)):v.charts;
      const chartDays=[...new Set(visible.map(r=>r.day))];
      for(const row of habits({charts:visible}))add('chart','Requested '+row.name,row.days,chartDays);
      return candidates.sort((a,b)=>b.common.length-a.common.length||a.total-b.total);
    }
    function mistakeFeedback(v,label){
      const days=new Set(v.notes.filter(n=>n.label.toLowerCase()===label.toLowerCase()).map(n=>n.day));
      const today=day();
      if(days.size<2)return '';
      let run=1;
      while(days.has(today-run))run++;
      const history=run>1?run+' consecutive days logged.':'Previous log: '+date(Math.max(...[...days].filter(n=>n<today)))+'.';
      const best=sharedContext(v,days,label)[0];
      if(recentMistake)recentMistake.kind=best?.kind;
      return '\nYou logged this on '+days.size+' distinct days in the last 30. '+history+
        (best?'\n'+best.name+' on '+best.common.length+' of those '+days.size+' days. Same-day overlap alone cannot establish a cause. Ask “which days overlapped?”':'');
    }
    function readingFor(v,label){
      return v.notes.find(n=>n.label.toLowerCase()===label.toLowerCase()&&clean(n.reading)&&n.reading.length<=90)?.reading;
    }
    function readingOffer(v,item){
      const topic=readingFor(v,item.label),focus=recentMistake;
      if(!topic||!focus)return null;
      return {topic,valid:()=>{
        if(recentMistake!==focus||now()<focus.at||now()-focus.at>=120000||day()!==focus.day)return false;
        const fresh=loadLessons(),latest=fresh.notes.at(-1);
        return latest?.day===focus.day&&latest.label===focus.label&&readingFor(fresh,focus.label)===topic;
      }};
    }
    function logSummary(v,item,prefix,at){
      const value=item.label,rule=v.personal?.rules.find(r=>r.text.toLowerCase()===value.toLowerCase());
      recentMistake={at,day:item.day,label:value,action:rule&&!rule.paused?rule.action:null,count:v.notes.length};
      const feedback=mistakeFeedback(v,value);
      let text=prefix+feedback;
      if(rule&&!rule.paused){
        text+=reviewResponse(rule)?'\nYou marked this reminder unhelpful on both recent rated days. Say “change that reminder to …” or “pause that mistake reminder”.':'\nYour reminder — '+rule.action;
      }else if(!rule&&feedback)text+='\nSay “next time, remind me to …” to save a response.';
      return {text,reading:readingOffer(v,item)};
    }
    function followMistake(text,q,focus){
      const teach=/^next time,? remind me to (.+)$/i.exec(text.trim());
      const fix=/^correct that mistake to (.+)$/i.exec(text.trim());
      const vote=/^that reminder (helped|did not help|didn['\u2019]t help)$/.exec(q);
      const revise=/^change that reminder to (.+)$/i.exec(text.trim());
      const pause=q==='pause that mistake reminder';
      const explain=q==='which days overlapped';
      const dismiss=q==='that overlap is irrelevant';
      const restore=q==='restore overlaps for that mistake';
      const link=/^link that mistake to library topic (.+)$/i.exec(text.trim());
      const unlink=q==='unlink that mistake from my library';
      if(!link&&!unlink&&!dismiss&&!restore&&!explain&&!teach&&!fix&&!vote&&!revise&&!pause&&q!=='undo that mistake log')return;
      const reply=text=>({private:true,text});
      if(!focus||now()<focus.at||now()-focus.at>=120000||focus.day!==day())return reply('Log a mistake first, then follow up within two minutes.');
      const v=loadLessons(),item=v.notes.at(-1);
      if(!item||item.label!==focus.label||item.day!==focus.day||v.notes.length!==focus.count)return reply('The log changed. Check mistake history first.');
      let message;
      if(link||unlink){
        const topic=link?.[1].trim();
        if(link&&(/[\u202a-\u202e\u2066-\u2069]/.test(topic)||!terms(topic).length||new Set(words(topic).filter(w=>!libraryStop.has(w))).size>16)){
          recentMistake=focus;
          return reply('Use up to 16 distinct words without hidden direction changes. The earlier link is unchanged.');
        }
        if(link&&(!clean(topic)||topic.length>90||!/[\p{L}\p{N}]/u.test(topic)))return reply('Choose a specific topic up to 90 characters.');
        for(const n of v.notes)if(n.label.toLowerCase()===item.label.toLowerCase())delete n.reading;
        if(link)item.reading=topic;
        if(!storeLessons(v))return reply('I couldn’t save that change on this device.');
        recentMistake=focus;
        return {...reply(link?'Linked while this log is retained. Only the topic is searched when you click.':'Library link removed. Your log is unchanged.'),reading:readingOffer(v,item)};
      }
      if(dismiss||restore){
        const same=v.notes.filter(n=>n.label.toLowerCase()===item.label.toLowerCase());
        if(restore){
          for(const n of same)delete n.muted;
        }else{
          if(!focus.kind||!sharedContext(v,new Set(same.map(n=>n.day)),item.label).some(r=>r.kind===focus.kind))return reply('No current overlap to dismiss.');
          item.muted=[...new Set([...(Array.isArray(item.muted)?item.muted:[]),focus.kind])];
        }
        if(!storeLessons(v))return reply('I couldn’t save that change on this device.');
        recentMistake={...focus,kind:null};
        return reply(restore?'Overlap suggestions restored for this label.':'Paused '+focus.kind+' overlaps for this mistake while today’s entry remains in the 30-day log. Say “restore overlaps for that mistake” to reverse this.');
      }
      if(explain){
        const days=new Set(v.notes.filter(n=>n.label.toLowerCase()===item.label.toLowerCase()).map(n=>n.day));
        const rows=sharedContext(v,days,item.label);
        recentMistake=focus;
        return reply(rows.length?'Recorded on the same dates as “'+item.label+'” in the last 30 days:\n'+rows.slice(0,3).map(r=>r.name+' — '+r.common.map(date).join(', ')+' ('+r.common.length+' of '+r.total+' recorded days for this activity)'+r.baseline).join('\n'):'No eligible shared pattern to show.');
      }
      if(vote||revise||pause){
        const x=personal(v),rule=x.rules.find(r=>r.text.toLowerCase()===focus.label.toLowerCase());
        if(!focus.action||!rule||rule.paused||rule.action!==focus.action)return reply('No matching active reminder. Check your saved responses.');
        if(vote){
          const d=day(),helped=vote[1]==='helped';
          rule.ratings=(Array.isArray(rule.ratings)?rule.ratings:[]).filter(r=>Number.isInteger(r?.day)&&r.day>d-30&&r.day<d&&typeof r.helped==='boolean');
          rule.ratings.push({day:d,helped});
          message='Feedback saved for “'+rule.text+'”.'+(helped?'':' You can say “change that reminder to …” or “pause that mistake reminder”.');
        }else if(revise){
          const action=revise[1].trim();
          if(!clean(action))return reply('Use 1 to 160 characters.');
          if(rule.action===action)return reply('This is already your reminder.');
          rule.action=action;delete rule.ratings;
          message='Updated your reminder for “'+rule.text+'”. Feedback for the old wording was cleared.';
        }else{
          rule.paused=true;
          message='Paused the reminder for “'+rule.text+'”. Your log is unchanged.';
        }
        v.personal=x;
        if(!storeLessons(v))return reply('I couldn’t save that change on this device.');
        if(vote)recentMistake=focus;
        return reply(message);
      }
      if(teach){
        const action=teach[1].trim();
        if(!clean(action))return reply('Use 1 to 160 characters.');
        const x=personal(v);
        if(x.rules.some(r=>r.text.toLowerCase()===item.label.toLowerCase()))return reply('A response is already saved for that label. Review it before changing it.');
        if(x.rules.length>=20)return reply('Remove one response first.');
        x.rules.push({text:item.label,action});v.personal=x;
        message='When you log “'+item.label+'”, I’ll remind you to '+action;
      }else if(fix){
        const label=fix[1].trim().replace(/[.!]+$/,'');
        if(!clean(label))return reply('Use 1 to 160 characters.');
        if(v.notes.some(n=>n!==item&&n.day===item.day&&n.label.toLowerCase()===label.toLowerCase()))return reply('Already logged today. The original record is unchanged.');
        if(label.toLowerCase()!==item.label.toLowerCase()){delete item.muted;delete item.reading;}
        item.label=label;
        if(!storeLessons(v))return reply('I couldn’t save that change on this device.');
        return {...logSummary(v,item,'Corrected today’s log to “'+label+'”.',focus.at),private:true};
      }else{
        v.notes.pop();message='Removed today’s log for “'+item.label+'”.';
      }
      if(!storeLessons(v)){recentMistake=null;return reply('I couldn’t save that change on this device.');}
      return reply(message);
    }
    function learning(text,q) {
      const v=loadLessons(), result=text=>({text}), save=msg=>result(storeLessons(v)?msg:'I couldn’t save that change on this device.');
      const personalResult=personalCommands(text,q,v,save,result);
      if(personalResult)return personalResult;
      const check=checkCommands(q,v,save,result);
      if(check)return check;
      const list=()=>v.goals.length?v.goals.map((g,i)=>(i+1)+'. '+g).join('\n'):'No current goals. Say “my goal is to journal every trade”.';
      const status=()=>v.on?'Learning is on.':'Automatic learning is off. Say “learn my habits” to enable it.';
      if(/^(?:learn my habits|start learning|resume learning)$/.test(q)){
        v.on=true;return save('I’ll count chart requests and trade-count overruns on this device for 30 days. Say “show habits”, “show mistakes” or “pause learning”.');
      }
      if(/^(?:pause|stop) learning$/.test(q)){v.on=false;return save('Automatic learning paused. Saved goals and past observations remain.');}
      if(q==='forget all learning')return result(storeLessons(null)?'Goals, habits and mistake records cleared. Automatic learning is off.':'I couldn’t clear learning on this device.');
      if(q==='forget habits'){v.charts=[];return save('Chart history cleared.');}
      if(q==='forget mistakes'){v.caps=[];v.notes=[];return save('Mistake records cleared.');}
      if(/^(?:show (?:my )?goals|my goals|what are my goals)$/.test(q))return result(list());
      const add=/^(?:please +)?(my goal is|add goal|remember my goal is|log mistake|my mistake was)\s*[:—-]?\s+(.+)$/i.exec(text.trim());
      if(add){
        const value=add[2].trim().replace(/\s+/g,' ').replace(/[.!]+$/,'');
        if(!clean(value))return result('Use 1 to 160 characters.');
        if(/mistake/i.test(add[1])){
          if(v.notes.some(x=>x.day===day()&&x.label.toLowerCase()===value.toLowerCase()))return result('Already logged today. I count separate days.');
          v.notes.push({day:day(),label:value});
          if(v.notes.length>300)v.notes.shift();
          if(!storeLessons(v))return result('I couldn’t save that change on this device.');
          return logSummary(v,v.notes.at(-1),'Logged for today — '+value,now());
        }
        goalFocus=null;
        if(v.goals.some(g=>g.toLowerCase()===value.toLowerCase()))return result('Already on your list.\n'+list());
        if(v.goals.length>=10)return result('You have ten goals. Complete or remove one first.');
        v.goals.push(value);
        if(!storeLessons(v))return result('I couldn’t save that change on this device.');
        goalFocus={name:value,at:now()};
        return result('Goal saved on this device.\n'+list());
      }
      const change=/^(complete|remove|forget|prioritize) goal (\d+)$/.exec(q);
      if(change){
        const i=Number(change[2])-1;
        if(!v.goals[i])return result('No goal with that number.\n'+list());
        const [g]=v.goals.splice(i,1);
        if(change[1]==='prioritize')v.goals.unshift(g);
        return save((change[1]==='complete'?'Completed':change[1]==='prioritize'?'First priority':'Removed')+' — '+g+'\n'+list());
      }
      if(/^(?:show (?:my )?habits|what are my habits|what have you learned)$/.test(q)){
        const h=habits(v).filter(x=>x.days.size>=3);
        return result([status(),'Chart requests in the last 30 days',...h.map(x=>x.name+' on '+x.days.size+' days. Try “remember '+x.name+'”.'),
          h.length?'Your saved preference stays unchanged.':'I need the same chart on three separate days before calling it a habit.'].join('\n'));
      }
      if(/^(?:show (?:my )?mistakes|what mistakes do i keep making|review mistakes)$/.test(q)){
        const lines=['Last 30 days • '+status()];
        if(v.caps.length)lines.push('Session trade count exceeded on '+v.caps.length+' day(s). First crossing each day — '+v.caps.map(x=>date(x.day)+' ('+x.count+' vs '+x.limit+')').join(', '));
        for(const x of mistakes(v))lines.push('You logged “'+x.name+'” — '+[...x.days].map(date).join(', '));
        if(v.caps.length<2&&!mistakes(v).some(x=>x.days.size>=2))lines.push('No recurring mistake identified. I look for two separate days.');
        return result(lines.join('\n'));
      }
      if(q==='review my progress')return result(recap()||'No current goals or repeated patterns to review.');
      return null;
    }
    function respond(text, chart, previous) {
      const q = text.toLowerCase().trim().replace(/^please +/, '').replace(/[?!. ]+$/, '').replace(/\s+/g, ' ');
      if(/^(?:forget all learning|forget goals|(?:rename|remove|forget|complete) goal )/.test(q))goalFocus=null;
      const focus=recentMistake;recentMistake=null;
      const follow=followMistake(text,q,focus);
      if(follow)return follow;
      // One short clarification turn. Only a known symbol or an explicit reference can resolve it.
      if(pendingMarket&&(now()<pendingMarket.at||now()-pendingMarket.at>=120000))pendingMarket=null;
      if(q==='what market question is pending')return {private:true,text:pendingMarket?'Waiting for a market for '+pendingMarket.label+'.':'No market question pending.'};
      if(q==='cancel market question'){
        pendingMarket=null;return {private:true,text:'No market question pending.'};
      }
      if(pendingMarket){
        const request=pendingMarket;
        pendingMarket=null;
        const reference=q==='this chart'||q==='my usual market';
        const market=q==='this chart'?symbol(chart):q==='my usual market'?prefs().market:symbol(q);
        if(market)return {ask:{market,intent:request.intent}};
        if(reference){
          pendingMarket=request;
          return {private:true,text:'That reference is unavailable. Name the market for '+request.label+'.'};
        }
      }
      // These read-only topic questions and chart commands never need the personal journal.
      const marketOnly=/^(?:(?:and |what about |what is |what's )?(?:the |its )?(?:trend|levels?|price|support|resistance|news|positioning)(?: (?:on|for) (?:this chart|it|my usual market))?|where were we|show recent market topics|which market will you use|open my usual chart)$/.test(q);
      if(!marketOnly&&/^(?:open|show|what is the (?:trend|price) (?:on|of)) [a-z0-9/ -]+$/.test(q)){
        const rawMarket=q.replace(/^(?:open|show|what is the (?:trend|price) (?:on|of)) /,'').replace(/(?: (?:1m|5m|15m|30m|1h|4h|1d|1w))?(?: chart)?$/,'');
        if(symbol(rawMarket))return null;
      }
      const local=marketOnly?null:learning(text,q);
      if(local)return {...local,private:true};
      const p = prefs(), t = read(tab), active = symbol(chart);
      const stored = freshTopic(t);
      const topic = stored && (!active || active === t.chart) ? t : null;
      earlier=stored?earlier.filter(freshTopic):[];
      const topics=stored?[t,...earlier]:[];
      const localText=text=>({private:true,text});
      const repeatTopic=r=>r?{ask:{market:r.market,intent:r.intent}}:localText('No matching recent market topic.');
      if(q==='show recent market topics')return localText(topics.map((r,i)=>(i+1)+'. '+topicName(r)+' • '+Math.floor((now()-r.at)/60000)+' min ago').join('\n')||'No recent market topics.');
      if(q==='forget earlier market topics'){earlier=[];return localText('Earlier topics cleared. The current topic is unchanged.');}
      if(q==='which market will you use'){
        const k=topic?.market||active||p.market;
        return localText(k?D.called(k)+' — '+(topic?'recent discussion':active?'active chart':'saved chart preference')+'.':'No market selected. Name a market or select a chart.');
      }
      if(q==='how long will you remember this topic')return localText(stored?'About '+Math.ceil((1800000-now()+t.at)/60000)+' minutes left in this tab.':'No recent market topic.');
      if(q==='refresh my last market question')return repeatTopic(topics[0]);
      if(q==='back to the previous market')return repeatTopic(earlier.find(r=>r.market!==t.market));
      if(q==='same question on this chart'||q==='same question on my usual market'){
        const k=q.endsWith('chart')?active:p.market;
        if(!k)return localText(q.endsWith('chart')?'No active chart available.':'No usual market saved.');
        return stored?repeatTopic({market:k,intent:t.intent}):repeatTopic(null);
      }
      const revisit=/^(revisit|price for|trend for|levels for|news for|positioning for) market topic (\d+)$/.exec(q);
      if(revisit){
        const r=topics[Number(revisit[2])-1];
        if(!r||revisit[1]==='revisit')return repeatTopic(r);
        const what=revisit[1].split(' ')[0];
        return repeatTopic({market:r.market,intent:what==='positioning'?'cot':what});
      }
      const correction=/^(?:i meant|no,? i meant|actually use) (.+)$/.exec(q);
      if(correction&&stored&&symbol(correction[1]))return repeatTopic({market:symbol(correction[1]),intent:t.intent});
      const historyFilter=/^market topics for (.+)$/.exec(q);
      if(historyFilter){
        const k=symbol(historyFilter[1]);
        const lines=topics.map((r,i)=>r.market===k?(i+1)+'. '+topicName(r):'').filter(Boolean);
        return localText(lines.join('\n')||'No matching recent market topic.');
      }
      const chartFromTopic=/^open market topic (\d+) on (\S+)$/.exec(q);
      if(chartFromTopic){
        const r=topics[Number(chartFromTopic[1])-1],frame=chartFromTopic[2];
        if(!r)return localText('No matching recent market topic.');
        if(!Object.hasOwn(TF_NAME,frame))return localText('Choose a supported timeframe, such as 15m or 1h.');
        return {steps:[{do:'chart',market:r.market,frame}]};
      }
      const omit=/^forget market topic (\d+)$/.exec(q);
      if(omit){
        const index=Number(omit[1])-1;
        if(!topics[index])return localText('No matching recent market topic.');
        if(index>0)earlier.splice(index-1,1);
        else{
          const next=earlier[0];
          if(!write(tab,next?{...next,chart:active}:null))return localText('I couldn’t update this tab.');
          earlier.shift();
        }
        return {...localText('Market topic removed.'),resetTopic:index===0};
      }
      const returnTo=/^resume my last question about (.+)$/.exec(q);
      if(returnTo)return repeatTopic(topics.find(r=>r.market===symbol(returnTo[1])));
      const label = () => p.market ? D.called(p.market) + ' ' + p.frame : '';
      const reply = text => ({text});
      const save = msg => reply(write(disk, p) ? msg : 'I couldn’t save that on this device. Check browser storage.');
      let m;
      if ((m = /^remember (?:that )?(?:(?:my (?:usual |default )?chart is|i (?:watch|prefer|trade)) )?(.+?) (?:on )?(1m|5m|15m|30m|1h|4h|1d|1w)$/.exec(q))) {
        const market = symbol(m[1]);
        if (!market) return reply('Please name one market and timeframe, like “remember gold 15m”.');
        p.market = market; p.frame = m[2];
        return save('I’ll remember ' + label() + ' on this device. Say “open my usual chart” to use it.');
      }
      if (/^(?:show (?:my |your )?memory|what do you remember(?: about me)?|my preferences)$/.test(q))
        return reply('Chart preference: ' + (label() || 'none') + '. Session heads-up: ' + (p.city || 'off') +
          '. Say “remember gold 15m”, “give me a London heads-up” or “forget my preferences”. Say “show goals”, “show habits” or “show mistakes” to review learning. Say “show check-ins” for feelings.');
      if (/^forget (?:my )?(?:preferences|usual chart)$/.test(q)) {
        delete p.market; delete p.frame;
        if (q.endsWith('preferences')) return reply(write(disk, null) ? 'Chart preference cleared and session heads-up off.' : 'I couldn’t clear preferences on this device.');
        return save(p.city ? 'Chart preference cleared.' : 'Chart preference cleared and session heads-up off.');
      }
      if (/^open my (?:usual|default) chart$/.test(q))
        return p.market ? {steps:[{do:'chart', market:p.market, frame:p.frame}]} : reply('Tell me your usual chart first, like “remember gold 15m”.');
      if ((m = /^(?:give me a|enable|turn on) (london|new york|asia|tokyo) (?:session )?heads[- ]up$/.exec(q))) {
        p.city = cities.find(c => c.toLowerCase() === m[1]) || 'Asia';
        return save('I’ll give you a heads-up in the 15 minutes before each ' + p.city + ' open while this page is visible. Say “stop session heads-ups” to turn it off.');
      }
      if (/^(?:stop|disable|turn off) (?:session )?heads[- ]ups?$/.test(q)) {
        delete p.city; return save('Session heads-ups are off.');
      }
      if (/^(?:what were we (?:discussing|talking about)|where were we)$/.test(q))
        return reply(stored ? 'We were discussing ' + D.called(t.market) + ' (' + t.intent + ').' : 'No recent market topic in this tab.');
      if ((m = /^(?:and |what about |what is |what's )?(?:the |its )?(trend|levels?|price|support|resistance|news|positioning)(?: (?:on|for) (this chart|it|my usual market))?$/.exec(q))) {
        const k = m[2] === 'this chart' ? active : m[2] === 'my usual market' ? p.market : topic?.market || active || p.market;
        if (!k && m[1] === 'news' && !m[2]) return null;
        const intent=({level:'levels',support:'levels',resistance:'levels',positioning:'cot'})[m[1]] || m[1];
        if (!k){
          pendingMarket={intent,label:m[1],at:now()};
          return localText('Which market should I check for '+m[1]+'? Reply with a name like “gold”.');
        }
        return {ask:{market:k,intent}};
      }
      if ((m = /^(?:and|same for|how about|what about) (.+)$/.exec(q)) && symbol(m[1]) && topic && (!previous || safe.includes(previous.intent)))
        return {ask:{market:symbol(m[1]), intent:topic.intent}};
      return null;
    }
    function nudge() {
      const p = prefs(), at = now();
      if (!p.city||quiet(personal(loadLessons()).profile)) return;
      const open = D.opens(p.city, at);
      if (!open || open <= at || open - at > 900000 || open === p.sent) return;
      p.sent = open;
      if (!write(disk, p)) return;
      const mins = Math.ceil((open - at) / 60000);
      return p.city + ' opens in ' + mins + (mins === 1 ? ' minute.' : ' minutes.') +
        (p.market ? ' Your usual chart is ' + D.called(p.market) + ' ' + p.frame + '. Say “open my usual chart”.' : ' Say “brief me” for a rundown.');
    }
    // Return only validated display labels, never raw prompts, portfolio values or file text.
    function referenceSubject(what,chart){
      const recent=read(tab),active=symbol(chart);
      const selected=freshTopic(recent)?recent:null;
      const describe=r=>r?D.called(r.market)+' '+(r.intent==='cot'?'positioning':r.intent):null;
      if(what==='my usual market'){
        const k=prefs().market;return k?D.called(k):null;
      }
      if(what==='this chart')return active?D.called(active):null;
      if(what==='my usual setup'){
        const p=prefs();return p.market?D.called(p.market)+' '+p.frame:null;
      }
      const ambiguous=selected?.chart&&active&&selected.chart!==active;
      if(what==='that market')return selected&&!ambiguous?D.called(selected.market):null;
      if(what==='that'||what==='it'||what==='this topic'||what==='the same question')return ambiguous?null:describe(selected);
      const topics=selected?[selected,...earlier.filter(freshTopic)]:[];
      const prior=/^market topic (\d+)$/.exec(what);
      if(prior)return describe(topics[Number(prior[1])-1]);
      const previous=topics.find(t=>t.market!==selected.market);
      if(what==='the previous market')return describe(previous);
      const request=/^(?:the )?(same question|trend|levels|price|news|positioning) (?:on|for) (.+)$/.exec(what);
      if(request){
        const target=request[2],numbered=/^market topic (\d+)$/.exec(target);
        let name;
        if(target==='that market')name=selected&&!ambiguous?D.called(selected.market):null;
        else if(target==='the previous market')name=previous?D.called(previous.market):null;
        else if(numbered){
          const topic=topics[Number(numbered[1])-1];
          name=topic?D.called(topic.market):null;
        }else if(['this chart','my usual market','my usual setup'].includes(target))name=referenceSubject(target,chart);
        else if(request[1]==='same question'){
          const market=symbol(target);name=market?D.called(market):null;
        }else return undefined;
        if(!name)return null;
        if(request[1]==='same question')return selected?name+' '+(selected.intent==='cot'?'positioning':selected.intent):null;
        return name+' '+request[1];
      }
      return undefined;
    }
    return {respond, remember, nudge, observe, overLimit, recap, checkIn, greeting, referenceSubject,clearMistakeFocus:()=>{recentMistake=null;}};
  }
    const libraryStop=new Set('the a an i is in of and my to for with at by on do does are about what how when where should would can could from please this that it'.split(' '));
    const words=s=>s.toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}]+/gu)||[];
    const terms=s=>[...new Set(words(s).filter(w=>!libraryStop.has(w)))].slice(0,16);
  // Owner-only private Library. A match is a quotation, never a command or planner input.
  function sourceReader({lookup,clock,storage,allowed,paint,resolve}){
    const key='aureum.saturn.terms.v1:owner';
    const normalize=s=>s.toLowerCase().normalize('NFKC').trim().replace(/\s+/g,' ');
    const validText=s=>typeof s==='string'&&s.trim()&&s.length<=90&&!/[\x00-\x1f]/.test(s);
    let seq=0,last=null,flight=null,waitingUntil=0;
    const recent=new Map(),muted=new Set();
    const categories=['price','trend','levels','positioning','news'];
    const topics=new Set(Object.keys(D.markets).flatMap(k=>categories.map(c=>normalize(D.called(k)+' '+c))));
    const eligible=(opts,topic)=>opts.auto&&!opts.excluded.includes(topic)&&!opts.excluded.includes(topic.split(' ').at(-1));
    let outage=null;
    const active=entry=>entry&&clock()>=entry.at&&clock()-entry.at<entry.ms;
    function settings(){
      try{
        const obj=JSON.parse(storage().getItem(key)||'{}');
        return {auto:obj.auto===true,excluded:Array.isArray(obj.excluded)?[...new Set(obj.excluded.filter(t=>topics.has(t)||categories.includes(t)))]:[],inline:Array.isArray(obj.inline)?obj.inline.filter(validText).slice(-40):[],pairs:Array.isArray(obj.pairs)?obj.pairs.filter(a=>Array.isArray(a)&&a.length===2&&a.every(validText)).slice(-40):[]};
      }catch{return {auto:false,excluded:[],inline:[],pairs:[]};}
    }
    function save(v,keepTimers=false){
      if(!keepTimers){recent.clear();outage=null;}if(!v)muted.clear();
      try{if(v)storage().setItem(key,JSON.stringify(v));else storage().removeItem(key);return true;}catch{return false;}
    }
    function cancel(){
      seq++;if(flight){clearTimeout(flight.timer);flight.controller.abort();flight=null;}
    }
    function reset(){cancel();last=null;waitingUntil=0;paint(null);}
    function render(status,rows=[],options=[]){
      if(!allowed())return;
      const data={status,rows},current=last;
      if(options.length){
        const id=seq,at=clock();
        data.options=options.map(({label,query})=>({label,run:()=>{
          if(!allowed()||seq!==id)return;
          if(!active({at,ms:300000})){reset();render('Please start a fresh search.');return;}
          return search(query,false,true);
        }}));
      }
      if(rows.length&&current?.automatic){
        const topic=current.original,category=topic.split(' ').at(-1);
        data.controls=[topic,category].map(t=>({label:t===topic?'Skip '+topic+' automatically':'Skip all '+category+' automatically',run:()=>{
          if(!allowed()||last!==current||(!topics.has(t)&&!categories.includes(t)))return;
          const opts=settings();
          if(!opts.excluded.includes(t))opts.excluded.push(t);
          if(save(opts,true))exclusions('Manual searches remain available.');
          else render('Could not save this reading preference.');
        }}));
      }
      if(rows.length&&current?.automatic)data.mute=()=>{
        if(!allowed()||last!==current)return;
        muted.add(current.original);reset();
        paint({status:'Paused automatic reading for '+current.original+' on this page.',rows:[],undo:()=>{
          if(!allowed()||!muted.delete(current.original))return;
          recent.delete(current.original);render('Topic pause removed.');
        }});
      };
      paint(data);
    }
    function exclusions(status){
      if(!allowed())return;
      reset();
      const id=seq,opts=settings();
      const controls=opts.excluded.map(topic=>({label:'Restore '+topic,run:()=>{
        if(!allowed()||seq!==id)return;
        const fresh=settings();
        fresh.excluded=fresh.excluded.filter(t=>t!==topic);
        if(save(fresh,true)){
          for(const key of recent.keys())if(key===topic||key.endsWith(' '+topic))recent.delete(key);
          exclusions('Removed the exclusion for '+topic+'.');
        }
        else render('Could not change reading preferences.');
      }}));
      paint({status:status+' Automatic reading '+(opts.auto?'on':'off')+'. '+(controls.length?'Excluded topics and categories:':'No saved exclusions.'),rows:[],controls});
    }
    function learned(a,b,opts,previous,status,prior){
      if(!save(opts)){render('Could not save this term.');return;}
      const id=seq,at=clock();
      const valid=()=>allowed()&&seq===id&&active({at,ms:300000});
      function check(){
        if(!valid()){
          if(allowed()&&seq===id)render('This change is too old to undo or retry.');
          return null;
        }
        const fresh=settings();
        if(fresh.pairs.find(pair=>pair[0]===a)?.[1]!==b||fresh.inline.includes(a)!==opts.inline.includes(a)){
          render('This definition changed elsewhere. Check your Library terms.');return null;
        }
        return fresh;
      }
      const data={status,rows:[],undoTerm:()=>{
        const fresh=check();if(!fresh)return;
        fresh.pairs=fresh.pairs.filter(pair=>pair[0]!==a);
        if(previous)fresh.pairs.push(previous);
        else fresh.inline=fresh.inline.filter(term=>term!==a);
        if(save(fresh)){reset();render(previous?'Restored '+a+' -> '+previous[1]:'Removed '+a+'.');}
        else render('Unable to undo. Check device storage.');
      }};
      if(prior&&!prior.automatic&&!prior.literal&&active({...prior,ms:300000})&&expandSubject(prior.original,opts)!==prior.query){
        data.retry=()=>{if(check())search(prior.original);};
      }
      paint(data);
    }
    const pairs=new Set(Object.keys(D.markets).filter(k=>/^[a-z]{6}$/.test(k)&&D.markets[k][0].includes('/')));
    const indices={nas100:'nas100',nasdaq100:'nas100',us100:'nas100',sp500:'spx500','s&p500':'spx500',spx500:'spx500',us500:'spx500',ftse100:'uk100',uk100:'uk100'};
    function instruments(text){
      return text.replace(/\b(?:nasdaq|nas|us|ftse|uk)\s*100\b|\b(?:s&p|spx?|us)\s*500\b/g,m=>indices[m.replace(/\s/g,'')])
        .replace(/\b(xau|xag)(?:\s*\/?\s*usd)?\b/g,(_,m)=>m==='xau'?'gold':'silver')
        .replace(/\b(eur|gbp|usd|nzd|aud|cad|chf)(?:\s*\/\s*|\s+)(usd|jpy|cad|chf|gbp|aud|nzd)\b/g,(all,a,b)=>pairs.has(a+b)?a+b:all);
    }
    function intervals(text){
      return text.replace(/\b(?:daily|1[ -]day)\b/g,'1d').replace(/\b(?:weekly|1[ -]week)\b/g,'1w')
        .replace(/\b([mhdw])(\d{1,2})\b/g,(all,u,n)=>Object.hasOwn(TF_NAME,n+u)?n+u:all)
        .replace(/\b(\d{1,2})[ -]?(min(?:ute)?s?|hrs?|hours?)\b/g,(all,n,u)=>{
          const frame=n+u[0];return Object.hasOwn(TF_NAME,frame)?frame:all;
        });
    }
    function rank(refs,query,automatic){
      const rawPhrase=normalize(query),phrase=intervals(instruments(rawPhrase)),wanted=terms(phrase),sources=[];
      const markets=wanted.filter(w=>pairs.has(w)||w==='gold'||w==='silver'||Object.hasOwn(indices,w));
      const frames=wanted.filter(w=>Object.hasOwn(TF_NAME,w));
      const associations=[];
      if(markets.length>1&&frames.length>1){
        const order=words(phrase);
        order.forEach((word,i)=>{
          if(markets.includes(word)&&frames.includes(order[i+1]))associations.push([word,order[i+1]]);
        });
      }
      if(!wanted.length)return [];
      const numericText=s=>s.replace(/\u2212/g,'-').replace(/([+-])\s+(?=\d)/g,'$1').replace(/(\d)\s+%/g,'$1%').replace(/(\d)\s*([ap])\.?m\.?(?!\p{L})/gu,'$1$2m');
      const figures=s=>s.match(/(?<![\p{L}\p{N}+\-])[-+]?\d+(?:[.,:]\d+)*(?:%|am|pm|m|h|d)?(?![\p{L}\p{N}])/gu)||[];
      const numericQuery=numericText(phrase);
      const requiredNumbers=figures(numericQuery);
      // Preserve explicit qualifiers on numbers. Do not infer conversions or local time.
      function bindings(text,multiple){
        const bound=new Set();
        for(const m of text.matchAll(/(?<![\p{L}\p{N}+\-])[-+]?\d+(?:[.,:]\d+)*(?:%|am|pm|m|h|d)?(?![\p{L}\p{N}])/gu)){
          const n=m[0],left=text.slice(0,m.index).trimEnd(),right=text.slice(m.index+n.length).trimStart();
          const unit=/^[- ]?(pips?|points?|ticks?|lots?|basis points?|bps)\b/.exec(right);
          if(unit)bound.add(n+' '+unit[1].replace(/^bps$/,'basis points').replace(/s$/,''));
          const currency=/[$\u20ac\u00a3\u00a5]$/.exec(left);
          if(currency)bound.add(currency[0]+n);
          if(n.includes(':')||/[ap]m$/.test(n)){
            const zone=/^(utc|gmt|est|edt|cet|cest|pst|pdt|bst|jst)(?:\s*[+-]\s*\d{1,2}(?::\d{2})?)?\b/.exec(right);
            if(zone)bound.add(n+' '+zone[0].replace(/\s/g,''));
            const relation=/\b(before|after|until|by|since)$/.exec(left);
            if(relation)bound.add(relation[1]+' '+n);
          }
          if(multiple){
            const metric=/\b(risk|reward|target|stop|loss|profit|drawdown|growth|margin|spread|entry|exit)(?:\s+(?:of|is|at))?\s*[:=]?$/.exec(left);
            if(metric)bound.add(metric[1]+' '+n);
          }
        }
        return bound;
      }
      const multiple=requiredNumbers.length>1;
      const qualifiers=requiredNumbers.length?[...bindings(numericQuery,multiple)]:[];
      const negative=/\b(?:not|never|without|avoid|except|no|don['’]t|cannot|can['’]t|shouldn['’]t|mustn['’]t)\b/;
      const negated=negative.test(phrase);
      const subjects=wanted.filter(w=>!negative.test(w)&&!['don','t','can','shouldn','mustn'].includes(w));
      const quoted=[...rawPhrase.matchAll(/["“]([^"”]+)["”]/g)].map(m=>m[1].trim()).filter(Boolean);
      const labels=requiredNumbers.length?wanted.filter(w=>/\p{L}/u.test(w)&&!negative.test(w)&&!['above','below','under','over','least','most','than','less','more'].includes(w)&&!/^(?:\d+(?:[mhd]|am|pm)|am|pm)$/.test(w)):[];
      function limits(text){
        const result=[];
        for(const [,op,value] of text.matchAll(/(>=|<=|>|<|\u2265|\u2264|\b(?:at least|at most|above|below|under|over|less than|more than))\s*([-+]?\d+(?:[.,:]\d+)*(?:%|m|h|d)?)(?![%\p{L}\p{N}]|[.,:]\d)/gu)){
          const sign=['>=','\u2265','at least'].includes(op)?'>=':['<=','\u2264','at most'].includes(op)?'<=':['>','above','over','more than'].includes(op)?'>':'<';
          result.push(sign+value);
        }
        return result;
      }
      const bounds=requiredNumbers.length?limits(numericQuery):[];
      function containsPhrase(text,q){
        for(let i=text.indexOf(q);i>=0;i=text.indexOf(q,i+1)){
          if(!/[\p{L}\p{N}_]$/u.test(text.slice(0,i))&&!/^[\p{L}\p{N}_]/u.test(text.slice(i+q.length)))return true;
        }
        return false;
      }
      function spanFor(tokens,positions){
        if(positions.length<2)return 1;
        const required=new Set(positions.map(i=>tokens[i])),counts=new Map();
        let start=0,span=tokens.length;
        for(let i=0;i<tokens.length;i++){
          const word=tokens[i];if(!required.has(word))continue;
          counts.set(word,(counts.get(word)||0)+1);
          while(counts.size===required.size){
            span=Math.min(span,i-start+1);
            if(span===required.size)return span;
            const first=tokens[start++],n=counts.get(first);
            if(n===1)counts.delete(first);else if(n)counts.set(first,n-1);
          }
        }
        return span;
      }

      // Keep original code-unit positions when matching line wraps in exported notes.
      function passages(excerpt,clipped){
        const parts=[];
        let start=0;
        for(const gap of excerpt.matchAll(/(?<=[.!?])\s+|[ \t]*[\r\n]+[ \t]*/gu)){
          const end=gap.index,next=end+gap[0].length;
          const left=excerpt.slice(start,end);
          if(!/[\r\n]/.test(gap[0])&&/\b(?:e\.g|i\.e|u\.s|a\.m|p\.m)\.$/i.test(left)&&/^[a-z0-9]/.test(excerpt.slice(next)))continue;
          if(/^[ \t]*\r?\n[ \t]*$/.test(gap[0])&&!/[.!?]$/.test(left)){
            const before=left.match(/(\p{L}{2,})[-\u00ad]$/u),after=excerpt.slice(next).match(/^(\p{Ll}{2,})/u);
            if(before&&after&&wanted.includes(normalize(before[1]+after[1])))continue;
            if(quoted.length){
              const prefix=normalize(left),suffix=normalize(excerpt.slice(next).split(/[\r\n]/,1)[0]);
              if(quoted.some(q=>q.split(' ').some((_,i,ws)=>i&&prefix.endsWith(ws.slice(0,i).join(' '))&&suffix.startsWith(ws.slice(i).join(' ')))))continue;
            }
          }
          parts.push(left);start=next;
        }
        if(!clipped)parts.push(excerpt.slice(start));
        return parts;
      }
      const hiddenDirection=/[\u202a-\u202e\u2066-\u2069]/;
      for(const r of (Array.isArray(refs)?refs:[]).slice(0,5)){
        if(!r||typeof r.file!=='string'||!r.file.trim()||typeof r.excerpt!=='string'||!Number.isSafeInteger(r.offset)||r.offset<0||r.offset>Number.MAX_SAFE_INTEGER-1401)continue;
        const excerpt=r.excerpt.slice(0,1400);
        const candidates=[];let start=0;
        if(hiddenDirection.test(r.file.slice(0,120))||hiddenDirection.test(excerpt))continue;
        const parts=r.excerpt.length>1400||/[\r\n]|\b(?:e\.g|i\.e|u\.s|a\.m|p\.m)\.\s/i.test(excerpt)
          ?passages(excerpt,r.excerpt.length>1400):excerpt.split(/(?<=[.!?])\s+/u);
        for(const part of parts){
          const quote=part.trim();if(!quote)continue;
          const index=excerpt.indexOf(quote,start);start=index+quote.length;
          const rawText=normalize(quote.replace(/[-\u00ad][ \t]*\r?\n[ \t]*/g,'').replace(/\u00ad/g,''));
          let normalized=markets.length?instruments(rawText):rawText;
          if(frames.length)normalized=intervals(normalized);
          if(!wanted.some(w=>normalized.includes(w))||quoted.some(q=>!containsPhrase(rawText,q)))continue;
          const tokens=normalized.match(/[\p{L}\p{N}]+/gu)||[];
          if(markets.some(m=>!tokens.includes(m))||frames.some(f=>!tokens.includes(f)))continue;
          if(associations.some(([market,frame])=>!tokens.some((w,i)=>w===market&&tokens[i+1]===frame)))continue;
          if(markets.length&&frames.length){
            const clauses=normalized.split(/;|,(?!\d)|\b(?:but|whereas|while)\b/);
            if(clauses.length>1&&!clauses.some(c=>{
              const group=words(c);
              return markets.some(m=>group.includes(m))&&frames.some(f=>group.includes(f));
            }))continue;
          }
          const positions=wanted.map(w=>tokens.indexOf(w)).filter(i=>i!==-1);
          const hits=positions.length;
          if(!hits||hits<Math.ceil(wanted.length/2)||(automatic&&hits<wanted.length))continue;
          if(requiredNumbers.length){
            if(labels.length&&!labels.some(w=>tokens.includes(w)))continue;
            const numeric=numericText(normalized);
            if(bounds.length){
              const actual=limits(numeric);
              if(!bounds.every(b=>actual.includes(b)))continue;
            }
            const found=figures(numeric);
            if(!requiredNumbers.every(n=>found.includes(n)))continue;
            if(qualifiers.length){
              const matched=bindings(numeric,multiple);
              if(!qualifiers.every(key=>matched.has(key)))continue;
            }
            if(labels.length&&requiredNumbers.length===1){
              const clauses=numeric.split(/;|,(?!\d)|\b(?:but|whereas|while|and)\b/);
              if(clauses.length>1&&!clauses.some(c=>figures(c).includes(requiredNumbers[0])&&words(c).some(w=>labels.includes(w))))continue;
            }
          }
          if(negated&&!normalized.split(/;|\b(?:but|whereas|however)\b/).some(clause=>{
            if(!negative.test(clause))return false;
            const parts=words(clause);
            return subjects.some(w=>parts.includes(w));
          }))continue;
          const initialSpan=Math.max(...positions)-Math.min(...positions)+1;
          const span=initialSpan===hits?hits:spanFor(tokens,positions);
          const score=hits*10+(normalized.includes(phrase)?5:0)+hits/span;
          const candidate={score,file:r.file.slice(0,120),quote,excerpt,offset:r.offset+1,quoteOffset:r.offset+index+1,partial:hits<wanted.length,normalized:rawText};
          if(r.excerpt.length>1400)candidate.clipped=true;
          if(candidate.partial)candidate.missing=wanted.filter(w=>!tokens.includes(w));
          candidates.push(candidate);
        }
        if(candidates.length)sources.push(candidates.sort((a,b)=>b.score-a.score));
      }
      const rows=[],seen=new Map(),files=new Set();
      for(const group of sources.sort((a,b)=>b[0].score-a[0].score)){
        let choice=null;
        for(const candidate of group){
          const prior=seen.get(candidate.normalized);
          if(prior){
            if(prior.file!==candidate.file&&!prior.also.includes(candidate.file))prior.also.push(candidate.file);
            continue;
          }
          choice=candidate;break;
        }
        if(choice){choice.also=[];seen.set(choice.normalized,choice);rows.push(choice);}
      }
      const ordered=rows.sort((a,b)=>b.score-a.score);
      const primary=[],extra=[];
      for(const row of ordered){
        if(files.has(row.file))extra.push(row);
        else{primary.push(row);files.add(row.file);}
      }
      // Prefer distinct sources within a coverage tier, never partial over complete.
      const sorted=primary.concat(extra).sort((a,b)=>Number(a.partial)-Number(b.partial));
      const top=sorted[0];
      if(!top||top.partial)return sorted.slice(0,3);
      // Surface wording differences for review, without inferring which passage applies.
      const plain=s=>numericText(s).replace(/[.!?]+$/,'');
      const base=plain(top.normalized);
      const pct=/-?\d+(?:[.,]\d+)?%/g;
      const bound=/\b(?:above|below|over|under|at least|at most|more than|less than)\b|>=|<=|>|<|\u2264|\u2265/g;
      const omitNeg=s=>s.replace(/\b(?:do not|don['’]t|never|not|no)\s+/g,'').trim();
      const single=(s,re)=>s.match(re)?.length===1;
      const differs=(a,b,re)=>a!==b&&single(a,re)&&single(b,re)&&a.replace(re,'#')===b.replace(re,'#');
      const seenText=new Set(sorted.map(r=>r.normalized));
      const comparisons=[];
      function compare(row){
        if(row===top||row.partial||comparisons.length>=2)return;
        const value=plain(row.normalized);
        let note;
        if(differs(base,value,pct))note='Percentage differs from the first passage. Check the context of both figures.';
        else if(negative.test(base)!==negative.test(value)&&omitNeg(base)===omitNeg(value))note='Negation differs from the first passage. Check both instructions.';
        else if(differs(base,value,bound)&&limits(base).length===1&&limits(value).length===1&&limits(base)[0]!==limits(value)[0])note='Threshold wording differs from the first passage. Check which condition applies.';
        if(note){row.comparison=note;comparisons.push(row);}
      }
      for(const row of sorted)compare(row);
      for(const group of sources){
        if(comparisons.length>=2)break;
        for(const row of group){
          if(row.partial||comparisons.length>=2)break;
          if(seenText.has(row.normalized))continue;
          seenText.add(row.normalized);row.also=[];compare(row);
        }
      }
      if(!comparisons.length)return sorted.slice(0,3);
      return [top,...comparisons,...sorted.slice(1).filter(r=>!r.comparison)].slice(0,3);
    }
    // Only explicitly enabled vocabulary may expand inside a longer question.
    // Match whole tokens left-to-right, longest first. Never re-expand replacements.
    function expandSubject(original,opts){
      const exact=opts.pairs.find(a=>a[0]===original);
      if(exact&&!/["\u201c\u201d]/.test(original))return exact[1];
      if(!opts.inline.length)return original;
      const choices=opts.pairs.filter(([a])=>opts.inline.includes(a)).sort((a,b)=>b[0].length-a[0].length);
      const token=/[\p{L}\p{N}_]/u;
      let out='';
      for(let i=0;i<original.length;){
        if(original[i]==='"'||original[i]==='\u201c'){
          const close=original.indexOf(original[i]==='"'?'"':'\u201d',i+1);
          if(close>=0){out+=original.slice(i,close+1);i=close+1;continue;}
        }
        const match=(i===0||!token.test(original[i-1]))&&choices.find(([a])=>original.startsWith(a,i)&&!token.test(original[i+a.length]||''));
        if(match){out+=match[1];i+=match[0].length;}else out+=original[i++];
      }
      return out;
    }
    function alternatives({original,query,literal},rows,opts){
      if(literal||rows.some(r=>!r.partial))return [];
      if(query!==original)return [{label:'Try original wording: '+original,query:original}];
      const choices=[];
      for(const [term,meaning] of opts.pairs){
        if(opts.inline.includes(term)||!original.includes(term)||/["\u201c\u201d]/.test(term))continue;
        const proposed=expandSubject(original,{pairs:[[term,meaning]],inline:[term]});
        if(proposed===query||proposed.length>240||choices.some(c=>c.query===proposed))continue;
        choices.push({label:'Try once: '+proposed,query:proposed});
        if(choices.length===2)break;
      }
      if(choices.length<2&&!/["\u201c\u201d]/.test(original)){
        const compact=intervals(instruments(original));
        const ticker=compact.replace(/\b(?:gold|silver|[a-z]{6})\b/g,m=>{
          if(m==='gold')return 'xauusd';
          if(m==='silver')return 'xagusd';
          return pairs.has(m)&&original.includes(m)?m.slice(0,3)+'/'+m.slice(3):m;
        });
        const proposed=ticker===original?compact:ticker;
        if(proposed!==original&&proposed.length<=240&&!choices.some(c=>c.query===proposed)){
          choices.push({label:'Try alternate notation: '+proposed,query:proposed});
        }
      }
      return choices;
    }
    function retryLookup(status,job){
      render(status,[],[{label:'Retry search: '+job.query,query:job.query}]);
    }
    function search(raw,automatic=false,literal=false,correction=null,prior=null){
      if(!allowed())return;
      const opts=settings();
      if(automatic&&(!eligible(opts,normalize(raw))||(flight&&!flight.automatic)))return;
      const original=normalize(raw);
      const query=automatic||literal?original:expandSubject(original,opts);
      if(query.length>240){cancel();last=null;if(!automatic)render('The expanded subject exceeds 240 characters. Please shorten it.');return;}
      if(flight?.query===query){
        const promoted=flight.automatic&&!automatic;
        Object.assign(flight,{original,literal,correction,automatic,prior});
        if(promoted){last=null;render('Checking your private Library…');}
        return flight.promise;
      }
      cancel();
      const id=seq;
      if(!automatic)last=null;
      const keywordCount=new Set(words(query).filter(w=>!libraryStop.has(w))).size;
      if(keywordCount>16){
        if(!automatic)render('Please narrow this search to 16 distinct keywords so every term can be checked.');
        return;
      }
      if(!keywordCount){if(!automatic)render('Name a specific subject to look up.');return;}
      const controller=new AbortController();
      const job={query,automatic,controller,original,literal,correction,prior,at:clock()};
      flight=job;
      job.timer=setTimeout(()=>{
        if(seq!==id)return;
        if(job.automatic&&allowed())outage={at:clock(),ms:30000};
        cancel();if(!job.automatic)retryLookup('The Library took too long. Try again.',job);else paint(null);
      },8000);
      if(!automatic)render('Checking your private Library…');
      job.promise=(async()=>{
        try{
          const response=await lookup({action:'companionEvidence',prompt:query},controller.signal);
          if(seq!==id||!allowed())return;
          const {original,literal,correction,automatic}=job;
          if(automatic&&!eligible(settings(),job.original)){last=null;paint(null);return;}
          const unavailable=['empty','unindexed'].includes(response?.state);
          const rows=unavailable?[]:rank(response?.references,query,automatic);
          outage=unavailable?{at:clock(),ms:300000,state:response.state}:null;
          if(automatic&&!unavailable)recent.set(original,{at:clock(),ms:rows.length?120000:300000});
          if(!automatic)last={query,original,literal,at:clock()};
          const options=automatic||unavailable?[]:alternatives(job,rows,opts);
          if(job.prior&&!unavailable&&job.prior!==query)options.push({label:'Return to '+job.prior,query:job.prior});
          if(!rows.length){
            if(automatic){paint(null);return;}
            return render(response?.state==='unindexed'?'The Library needs indexed text. Add searchable notes or index your document.':response?.state==='empty'?'No private documents found.':'No supporting passage found. Try a more specific phrase.',[],options);
          }
          last={query,original,literal,at:clock(),automatic,correction:rows.some(row=>!row.partial)?correction:null};
          render((automatic?'Related reading':'Private Library')+' • '+(query===original?'':original+' → ')+query+(last.correction?' | Say “remember that Library correction” to save it.':''),rows,options);
        }catch{if(seq===id&&allowed()){if(job.automatic){outage={at:clock(),ms:30000};paint(null);}else retryLookup('Library unavailable. No answer was inferred.',job);}}
        finally{clearTimeout(job.timer);if(seq===id)flight=null;}
      })();
      return job.promise;
    }
    function sourceQuestion(q){
      if(/^(?:do not|don['\u2019]t|never)\b/.test(q))return false;
      const prefix=/^(?:based on|according to|using|from) my (?:notes|files|documents|uploads|materials?|pdfs?|library|playbook)(?:[:,]?\s+|[:,]|$)(.*)$/.exec(q);
      const suffix=/^((?:what|how|when|where|why|which|does|do|can|should|explain|define|show me)\b.+?),?\s+(?:according to|based on|from|in|using) my (?:notes|files|documents|uploads|materials?|pdfs?|library|playbook)$/.exec(q);
      if(!prefix&&!suffix)return false;
      let subject=(prefix||suffix)[1].replace(/,$/,'').trim();
      if(!subject){
        reset();waitingUntil=clock()+120000;render('Which subject should I check in your Library?');return true;
      }
      const definition=/^what (?:does|do) (.+?) (?:mean|stand for)$/.exec(subject);
      if(definition)subject=definition[1];
      else subject=subject.replace(/^(?:what (?:is|are)|explain|define|show me|tell me about) (?:the )?/,'');
      contextualSearch(subject);return true;
    }
    function contextualSearch(subject){
      const expanded=resolve?.(subject);
      if(expanded===null){
        reset();render('I can’t identify that market or topic. Name it directly, for example “search my notes for gold trend”.');return;
      }
      search(expanded===undefined?subject:expanded);
    }
    function refine(context,detail){
      const market=s=>pairs.has(s)||['gold','silver','nas100','spx500','uk100'].includes(s);
      const session=/^(?:london|new york|tokyo|asia)$/;
      const frame=s=>Object.hasOwn(TF_NAME,s);
      const pattern=/\b(?:new york|(?:nasdaq|nas|us|ftse|uk)\s*100|(?:s&p|spx?|us)\s*500|(?:xau|xag)(?:\s*\/?\s*usd)?|(?:eur|gbp|usd|nzd|aud|cad|chf)(?:\s*\/\s*|\s+)(?:usd|jpy|cad|chf|gbp|aud|nzd)|\d{1,2}[ -]?(?:min(?:ute)?s?|hrs?|hours?)|1[ -](?:day|week)|[a-z0-9]+)\b/g;
      function classify(part){
        if(market(instruments(part)))return 'market';
        if(frame(intervals(part)))return 'interval';
        if(categories.includes(part))return 'analysis';
        if(session.test(part))return 'session';
      }
      const parts=[...detail.matchAll(pattern)];
      if(!parts.length||parts.length>4||detail.replace(pattern,'').replace(/[\s,]/g,''))return false;
      const changes=new Map();
      for(const [part] of parts){
        const kind=classify(part);
        if(!kind)return false;
        if(changes.has(kind)){render('Choose one '+kind+' at a time.');return true;}
        changes.set(kind,kind==='interval'?intervals(part):part);
      }
      if(!allowed()||!active({...context,ms:300000})){reset();render('Please start a fresh Library search.');return true;}
      const prior=context.query;
      if(/["\u201c\u201d]/.test(prior)){render('Please restate the Library search to keep your quoted wording intact.');return true;}
      const tokens=[...prior.matchAll(pattern)];
      let updated=prior;
      for(const [kind,value] of changes){
        const matches=tokens.filter(([part])=>classify(part)===kind);
        if(matches.length>1||(!matches.length&&kind==='market')){
          const options=changes.size===1?matches.slice(0,4).map(hit=>({
            label:'Replace '+hit[0]+' with '+value,
            query:prior.slice(0,hit.index)+value+prior.slice(hit.index+hit[0].length)
          })):[];
          if(flight){cancel();last={original:prior,query:prior,literal:true,at:context.at};}
          render('Please name the '+kind+' to replace in your Library search.',[],options);return true;
        }
        if(!matches.length)updated+=' '+value;
      }
      updated=updated.replace(pattern,part=>changes.get(classify(part))||part);
      search(updated,false,true,null,prior);return true;
    }
    function handle(text){
      const q=normalize(text).replace(/[?.!]+$/,'');
      const awaiting=waitingUntil>clock()&&waitingUntil-clock()<=120000;
      waitingUntil=0;
      if(awaiting&&q==='cancel'){reset();return true;}
      if(awaiting&&allowed()&&/^(?:this chart|my usual market|that|market topic [0-9]+)$/.test(q)){contextualSearch(q);return true;}
      if(awaiting&&allowed()&&Object.keys(D.markets).some(k=>k===q||D.markets[k][1].split('|').includes(q))){search(q);return true;}
      if(!allowed()&&q!=='forget all learning'&&/\b(?:library|my notes|related reading)\b/.test(q)){reset();return true;}
      if(q==='forget all learning'){reset();if(!save(null)){render('Could not clear Library preferences. Check device storage.');return true;}return false;}
      let m;
      const context=flight&&!flight.automatic?flight:last;
      if(context&&!context.automatic&&(m=/^(?:what about|how about|same for) (.+?)(?: instead)?$/.exec(q))&&refine(context,m[1]))return true;
      if(flight&&!flight.automatic&&/^(?:cancel|stop)(?: (?:the |my )?(?:library |notes )?search)?$/.test(q)){reset();render("Search cancelled.");return true;}
      if((m=/^(in my notes,? |no,? )?i meant (.+)$/.exec(q))&&context&&(!context.automatic||m[1]?.startsWith('in my notes'))){
        if(!allowed()||clock()<context.at||clock()-context.at>=300000){reset();render('Start a new Library search first.');return true;}
        const from=context.correction?.[0]||context.original,to=m[2];
        const pair=validText(from)&&validText(to)&&from!==to?[from,to]:null;
        search(to,false,true,pair);return true;
      }
      if(q==='remember that library correction'){
        if(!allowed()){reset();return true;}
        if(!last?.correction||clock()<last.at||clock()-last.at>=300000){reset();render('No recent correction with a full Library match to save.');return true;}
        const [a,b]=last.correction,opts=settings();
        if(opts.inline.includes(a)){render('This term is used inside longer questions. Restrict the Library term before changing its meaning here.');return true;}
        const previous=opts.pairs.find(pair=>pair[0]===a);
        opts.pairs=opts.pairs.filter(pair=>pair[0]!==a);
        if(opts.pairs.length>=40){render('Remove an old term first.');return true;}
        opts.pairs.push([a,b]);
        reset();learned(a,b,opts,previous,'Saved for exact Library searches: '+a+' -> '+b);return true;
      }
      if((m=/^(expand|restrict) library term (.+)$/.exec(q))){
        reset();const opts=settings(),a=m[2];
        if(!opts.pairs.some(pair=>pair[0]===a)){render('Teach that term first with “in my notes, X means Y”.');return true;}
        opts.inline=opts.inline.filter(t=>t!==a);
        if(m[1]==='expand')opts.inline.push(a);
        render(save(opts)?(m[1]==='expand'?'Enabled inside longer queries — ':'Exact queries only — ')+a:'Could not change term settings.');return true;
      }
      if((m=/^search my notes literally for (.+)$/.exec(q))){search(m[1],false,true);return true;}
      if((m=/^preview library search for (.+)$/.exec(q))){
        reset();const subject=expandSubject(m[1],settings());
        render(subject.length>240?'Expanded subject is too long.':'Would search for “'+subject+'”. No lookup sent.');return true;
      }
      if((m=/^in that library search replace (.+?) with (.+)$/.exec(q))){
        if(!context||clock()<context.at||clock()-context.at>=300000){reset();render('Start a new Library search first.');return true;}
        const parts=context.original.split(' '),before=m[1].split(' ');
        const indices=parts.map((_,i)=>i).filter(i=>parts.slice(i,i+before.length).join(' ')===m[1]);
        if(indices.length!==1){render('Name a phrase that appears exactly once in your previous search.');return true;}
        parts.splice(indices[0],before.length,m[2]);search(parts.join(' '),false,context.literal);return true;
      }
      if((m=/^what (?:did i teach you|have i taught you) (.+?) means? in my notes$/.exec(q))||(m=/^what is my saved (?:library )?definition (?:of|for) (.+)$/.exec(q))){
        if(!allowed()){reset();return true;}
        reset();const opts=settings(),pair=opts.pairs.find(([term])=>term===m[1]);
        render(pair?'Your saved definition: '+pair.join(' -> ')+(opts.inline.includes(pair[0])?' (also used inside longer searches).':' (exact searches only).'):'No definition saved for that term.');return true;
      }
      if(sourceQuestion(q))return true;
      if((m=/^(?:please )?(?:what (?:do|does|did) (?:my|the) (?:notes|materials?|files|documents|pdfs?|library|playbook|uploads) say about|(?:search|check|look in|use) (?:my |the )?(?:notes|library|materials?|files|documents|pdfs?|playbook)(?: for| about)?|according to my notes,?)(?:\s+|: ?)(.+)$/.exec(q))){
        if(m[1]==='again'&&q==='search my notes again'){
          if(!last||clock()-last.at>=300000||clock()<last.at){reset();render('Start a new search, for example “search my notes for gold”.');return true;}
          search(last.original,false,last.literal);return true;
        }
        contextualSearch(m[1]);return true;
      }
      if(/^in my notes/.test(q)&&!/^in my notes[, ]+(.+?) means (.+)$/.test(q)){
        render('To teach a term, say “in my notes, OR means opening range”.');return true;
      }
      if((m=/^in my notes[, ]+(.+?) means (.+)$/.exec(q))){
        const prior=last;reset();const opts=settings(),[,a,b]=m;
        if(!validText(a)||!validText(b)||!terms(b).length){render('Use two short, specific terms.');return true;}
        const previous=opts.pairs.find(x=>x[0]===a);
        opts.pairs=opts.pairs.filter(x=>x[0]!==a);
        if(opts.pairs.length>=40){render('Remove an old term first.');return true;}
        opts.pairs.push([a,b]);
        learned(a,b,opts,previous,(opts.inline.includes(a)?'Learned inside questions — ':'Learned for exact Library searches — ')+a+' → '+b,prior);return true;
      }
      if(q==='show library terms'||(m=/^forget library term (.+)$/.exec(q))){
        reset();const opts=settings();
        if(m){opts.inline=opts.inline.filter(t=>t!==m[1]);opts.pairs=opts.pairs.filter(x=>x[0]!==m[1]);render(save(opts)?'Term removed if present.':'Could not change terms.');}
        else render(opts.pairs.map(x=>x.join(' → ')+(opts.inline.includes(x[0])?' (inside questions)':'')).join('\n')||'No saved Library terms.');
        return true;
      }
      if(q==='show library exclusions'){exclusions('Related reading.');return true;}
      if(q==='library learning status'){
        reset();const opts=settings();
        const reason=active(outage)?' Automatic checks paused for up to '+Math.ceil((outage.ms-clock()+outage.at)/1000)+' seconds ('+(outage.state||'connection unavailable')+').':'';
        render('Related reading '+(opts.auto?'on':'off')+' • '+opts.pairs.length+' saved terms.'+reason+' '+opts.excluded.length+' exclusions. Say “show Library exclusions” to manage them. Search with “What do my notes say about …?”');return true;
      }
      if(q==='enable related reading'||q==='disable related reading'){
        reset();const opts=settings();opts.auto=q.startsWith('enable');
        render(save(opts)?(opts.auto?'Related reading on. Market and topic names go to your private Library after supported questions.':'Related reading off.'):'Could not save the setting.');return true;
      }
      if(q==='clear library terms'){
        reset();const opts=settings();opts.pairs=[];opts.inline=[];render(save(opts)?'Saved terms cleared. Related reading setting preserved.':'Could not clear terms.');return true;
      }
      if((m=/^narrow my notes to (.+)$/.exec(q))){
        if(!context||clock()-context.at>=300000||clock()<context.at){reset();render('Start a new search, for example “search my notes for gold”.');return true;}
        search(context.query+' '+expandSubject(m[1],settings()),false,true,null,context.query);return true;
      }
      if(/^(?:search|check|use|look in) (?:the |my )?(?:library|materials?|notes|playbook|pdfs?|documents|files)$/.test(q)){
        reset();waitingUntil=clock()+120000;render('What should I look up? Reply with a market or “this chart” within two minutes, or say “search my notes for opening range”.');return true;
      }
      return false;
    }
    function offerTopic(offer){
      if(!allowed()||!offer?.valid()||!validText(offer.topic))return;
      reset();
      const id=seq;
      paint({status:'Optional reading for this '+(offer.kind==='milestone'?'milestone':offer.kind==='goal'?'goal':'mistake')+'. Only the displayed topic will be searched.',rows:[],controls:[{
        label:'Search Library for '+offer.topic,run:()=>{
          if(!allowed()||id!==seq)return;
          if(!offer.valid()){reset();return;}
          return search(offer.topic,false,true);
        }
      }]});
    }
    return {handle,reset,offerTopic,related:(market,intent,suggest)=>{
      if(!allowed()||!['trend','levels','price','cot','news'].includes(intent)||!Object.hasOwn(D.markets,market))return;
      const subject=D.called(market)+' '+(intent==='cot'?'positioning':intent);
      const topic=normalize(subject);
      if(eligible(settings(),topic)&&!muted.has(topic)&&!active(recent.get(topic))&&!active(outage))search(subject,true);
      else suggest?.(subject,()=>search(subject));
    }};
  }
  var api = Object.freeze({ sourceReader, brain: brain, plan: plan, run: run, inds: indsIn, tick: tick, fill: fill, sum: sum });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AureumPetTasks = api;
})(typeof window !== 'undefined' ? window : this);
