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

    // reminders
    if (/^(?:show |list )?(?:me )?(?:my )?reminders$|^what are my reminders$/.test(q)) return { do: 'reminders' };
    if ((m = /^(?:cancel|delete|remove|clear) (?:my |the |all )?reminders?(?: (\d+))?$/.exec(q))) return { do: 'unremind', n: m[1] ? +m[1] : null };
    if (/^remind me\b|^set (?:a )?(?:reminder|timer)\b|^wake me\b/.test(q)) {
      var rest = said.slice(said.toLowerCase().search(/remind me|reminder|timer|wake me/)).replace(/^(?:remind me|reminder|timer|wake me)\s*(?:for |in(?= \d))?/i, function (x) { return /in$/i.test(x) ? 'in' : ''; });
      var out = { do: 'remind' }, strip = function (re) { rest = rest.replace(re, ' ').replace(/\s+/g, ' ').trim(); };
      if (/\bevery ?(?:day|week|hour|morning|evening|night|weekday|month|\d|mon|tue|wed|thu|fri|sat|sun)/i.test(rest)) return { do: 'remindonce' };
      // "half an hour", "an hour and a half", "2 hours and 30 minutes", "1.5 hours": one number of minutes
      rest = rest.replace(/\b(?:a )?half (?:an )?hour\b/i, '30 minutes').replace(/\b(\d+|an?|one) hours? and a half\b/i, function (all, n) { return (/\d/.test(n) ? +n : 1) * 60 + 30 + ' minutes'; }).replace(/\b(?:an|one) hour\b/i, '60 minutes').replace(/\b(?:a|one) (minute|day)\b/i, '1 $1').replace(/\ba quarter of an hour\b/i, '15 minutes')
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

    // a session's opening
    if ((m = /^(?:remind|tell|alert|notify|warn|ping|wake) me (?:when|once|at|before) (?:the )?(london|new york|asia|tokyo)(?: session)?(?: opens?| starts?| open)?$/.exec(q))) return { do: 'remind', city: m[1] === 'london' ? 'London' : m[1] === 'new york' ? 'New York' : 'Asia', text: '' };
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

  var api = Object.freeze({ plan: plan, run: run, inds: indsIn, tick: tick, fill: fill, sum: sum });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AureumPetTasks = api;
})(typeof window !== 'undefined' ? window : this);
