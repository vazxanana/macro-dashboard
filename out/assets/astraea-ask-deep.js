/* Astraea's harder asks (22 Dec 2026, owner: "try more explicit hard tasks"): several steps in one sentence, tuning a setting, what-ifs on the
   last test's trades, two rules combined, and pressure tests (random entries, a prop challenge, robustness). On top of
   assets/astraea-ask.js, same two promises: nothing is dropped in silence, and every result carries how many versions were tried.
   Pure functions: tests/astraea-ask-deep.test.mjs. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports, ST = node ? require('./cp-strategy.js') : root.CPSTRAT, A = node ? require('./astraea-ask.js') : root.AstraeaAsk;
  if (!ST || !A) return;
  var R = function (v) { return (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2) + 'R'; }, pct = function (v, d) { return (v < 0 ? '−' : '') + Math.abs(100 * v).toFixed(d || 0) + '%'; }, money = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  var sum = function (l) { return l.reduce(function (a, t) { return a + t.R; }, 0); }, num = function (v) { return +(+v).toFixed(2); };
  var clean = function (t) { return String(t || '').trim().replace(/[’‘]/g, "'").replace(/[“”"]/g, '').replace(/[?!.\s]+$/, '').replace(/\s+/g, ' '); };

  // ---- what-ifs on the trades: days, sessions, hours, side ----
  var DAY = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'], FULL = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
  var SES = { asia: ['Asia', 21, 7], london: ['London', 7, 13], ny: ['New York', 13, 21] };
  var D = '(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:days?)', S = "(?:the )?(?:asian?|tokyo|london|new york|ny|us)(?: (?:session|hours|open))?", J = '(?:,? (?:and|or|&) |, ?| )';
  var LIST = '((?:' + D + '|' + S + ')(?:' + J + '(?:' + D + '|' + S + '))*)';
  var SKIP = '(?:skip(?:ping)?|without|exclud(?:e|ing)|avoid(?:ing)?|remov(?:e|ing)|drop(?:ping)?|ignor(?:e|ing)|except|not|no)(?: (?:trading|trades|trade|on|in|during|for|the|taking|took))*', ONLY = '(?:only|just)(?: (?:trading|trades|traded|trade|take|took|on|in|during|for|the|entries|enter))*';
  function filterOf(q) {
    var f = { days: null, sessions: null, hours: null, dir: 0, skip: false, label: '' }, m, rest = q, hit = false;
    var lists = function (x, skip) {
      var days = [], ses = []; (x.match(new RegExp(D, 'g')) || []).forEach(function (w) { days.push(DAY.indexOf(w.slice(0, 3))); });
      if (/asia|tokyo/.test(x)) ses.push('asia'); if (/london/.test(x)) ses.push('london'); if (/new york|\bny\b|\bus\b/.test(x)) ses.push('ny');
      if (days.length) f.days = days; if (ses.length) f.sessions = ses; f.skip = skip;
      f.label = (skip ? 'without ' : 'only ') + days.map(function (d) { return FULL[d]; }).concat(ses.map(function (k) { return SES[k][0]; })).join(' and ');
    };
    if ((m = new RegExp('\\b' + SKIP + ' ' + LIST + '\\b').exec(q))) { lists(m[1], true); hit = true; }
    else if ((m = new RegExp('\\b' + ONLY + ' ' + LIST + '\\b(?: only)?').exec(q)) || (m = new RegExp('\\b(?:on |in |during )?' + LIST + ' only\\b').exec(q))) { lists(m[1], false); hit = true; }
    else if ((m = /\b(?:only )?(?:(?:trade|trades|trading|entries|enter|take) )?(?:only )?(?:between|from) (\d{1,2})(?::?00)? ?(?:and|to|-|until) (\d{1,2})(?::?00)?(?: ?(?:utc|gmt|o'?clock))?(?= |$)(?! ?(?:r|atr|candles?|bars?|%|ema|sma)\b)/.exec(q)) && +m[1] < 24 && +m[2] <= 24 && m[1] !== m[2]) { f.hours = [+m[1], +m[2] % 24]; f.label = 'only entries from ' + m[1] + ':00 to ' + m[2] + ':00 UTC'; hit = true; }
    else return null;
    rest = q.replace(m[0], ' '); f.rest = clean(rest.replace(/\s*,\s*(?=,|$)/g, '').replace(/^\s*,|,\s*$/g, '')).replace(/[, ]*\b(?:but|and|with)$/, '');
    return hit ? f : null;
  }
  function keep(f, t, at) {
    var d = new Date(at * 1000), h = d.getUTCHours(), hit = true;
    if (f.dir) return t.dir === f.dir;
    if (f.hours) return f.hours[0] < f.hours[1] ? h >= f.hours[0] && h < f.hours[1] : h >= f.hours[0] || h < f.hours[1];
    var ds = f.days && f.days.indexOf(d.getUTCDay()) >= 0, ss = f.sessions && f.sessions.some(function (k) { var s = SES[k]; return s[1] < s[2] ? h >= s[1] && h < s[2] : h >= s[1] || h < s[2]; });
    if (f.skip) return !(ds || ss);
    hit = (!f.days || ds) && (!f.sessions || ss); return hit;
  }

  // ---- values to try: "stops 1, 1.5 and 2", "targets 1R to 5R" ----
  var GRID = { stopK: [1, 1.5, 2, 2.5, 3], targetR: [1, 1.5, 2, 3, 4], maxBars: [10, 20, 50, 100], trailK: [1, 2, 3, 4] }, WORD = { stopK: 'stop', targetR: 'target', maxBars: 'time limit', trailK: 'trailing stop' };
  function around(rule, key) {
    var d = ST.RULES[rule].p.find(function (x) { return x[0] === key; }), v = [0.5, 0.75, 1, 1.5, 2].map(function (f) { var x = d[2] * f; return Number.isInteger(d[2]) ? Math.round(x) : num(x); }).filter(function (x) { return x >= d[3] && x <= d[4]; });
    return v.filter(function (x, i) { return v.indexOf(x) === i; });
  }
  function span(txt) {
    var m = /(\d+(?:\.\d+)?) ?r? ?(?:to|-|until|through) ?(\d+(?:\.\d+)?)/.exec(txt);
    if (m) { var a = +m[1], b = +m[2], step = b - a > 30 ? Math.ceil((b - a) / 6) : b - a >= 3 ? Math.ceil((b - a) / 6) : 0.5, o = []; for (var v = a; v <= b + 1e-9 && o.length < 12; v += step) o.push(num(v)); return o; }
    return (txt.match(/\d+(?:\.\d+)?/g) || []).map(Number);
  }
  function tuneOf(q) {
    var m, axes = [], rest = q, N = '(\\d+(?:\\.\\d+)?(?: ?r| ?atr)?(?:(?:,? and |,? or |, ?| | to | ?- ?)\\d+(?:\\.\\d+)?(?: ?r| ?atr)?)+)', used = false;
    [['trailK', 'trail(?:ing)?(?: stop)?s?'], ['stopK', 'stop(?: loss)?(?:es|s)?'], ['targetR', '(?:targets?|take profits?|tps?)']].forEach(function (k) {
      m = new RegExp('\\b' + k[1] + '(?: (?:of|from|at))? ' + N + '(?: ?atrs?| ?r)?\\b').exec(rest);
      if (m && !/\bema|\bsma/.test(m[0])) { axes.push({ key: k[0], values: span(m[1]) }); rest = rest.replace(m[0], ' '); used = true; }
    });
    var want = /\b(?:optimi[sz]e|tune|best|ideal|optimal|sweep through|fine.?tune|find)\b|\bworks? best\b/.test(rest);
    if (!used && !(want && /\b(?:stop(?: loss)?|target|take profit|length|period|settings?|parameters?|look ?back|window|width|time limit|trail(?:ing)?|fast|slow|oversold|overbought)\b/.test(rest))) return null;
    if (want && /\b(?:which|what|best) (?:time|hours?|days?|sessions?|markets?|time ?frames?|rules?|strateg)/.test(rest)) return null;
    var name = [], grab = function (re, key) { if (re.test(rest) && !axes.some(function (a) { return a.key === key; })) { axes.push({ key: key }); } rest = rest.replace(re, ' '); };
    if (want || /\b(?:length|period|settings|parameters)\b/.test(rest)) {
      grab(/\btrail(?:ing)?(?: stop)?\b/, 'trailK'); grab(/\bstop(?: loss)?\b/, 'stopK'); grab(/\b(?:target|take profit)\b/, 'targetR'); grab(/\btime limit\b/, 'maxBars');
      [['fast', /\bfast(?: average)?(?: length| period)?\b/], ['slow', /\bslow(?: average)?(?: length| period)?\b/], ['lo', /\boversold(?: level)?\b/], ['hi', /\boverbought(?: level)?\b/], ['k', /\bwidth\b/], ['expiry', /\bwindow\b/], ['n', /\b(?:length|period|look ?back)s?\b/]].forEach(function (x) { grab(x[1], 'p.' + x[0]); });
      if (/\b(?:settings?|parameters?)\b/.test(rest)) { rest = rest.replace(/\b(?:settings?|parameters?)\b/g, ' '); if (!axes.length) name = ['rule']; }
    }
    rest = rest.replace(/\b(?:optimi[sz]e|tune|fine.?tune|ideal|optimal|find|works?|best|values?|give|for me|what|which)\b/g, ' ');
    return { axes: axes, whole: name.length > 0, rest: clean(rest.replace(/\s+,/g, ',').replace(/(?:^|\s)(?:and|the|of|for|with|to|,)(?=\s*(?:$|and\b|the\b|of\b|for\b|with\b|,))/g, ' ')) };
  }
  // fills the values, given the rule that will be tuned
  function tuneAxes(step, rule) {
    var axes = step.whole ? ST.RULES[rule].p.map(function (x) { return { key: 'p.' + x[0] }; }).slice(0, 2) : step.axes.slice(), err = '';
    if (!axes.length) return { error: 'This rule has no settings of its own. Try “find the best stop and target”.' };
    axes = axes.slice(0, 3).map(function (a) {
      if (a.key.slice(0, 2) === 'p.' && !ST.RULES[rule].p.some(function (x) { return x[0] === a.key.slice(2); })) { err = A.LABEL[rule] + ' has no “' + a.key.slice(2) + '” setting. It has: ' + (ST.RULES[rule].p.map(function (x) { return x[1].toLowerCase(); }).join(', ') || 'none') + '.'; return a; }
      var v = a.values || GRID[a.key] || around(rule, a.key.slice(2)); var lim = { stopK: [0.3, 10], targetR: [0.3, 20], trailK: [0.1, 10], maxBars: [1, 1000] }[a.key];
      if (lim && v.some(function (x) { return x < lim[0] || x > lim[1]; })) err = 'The ' + WORD[a.key] + ' must be between ' + lim[0] + ' and ' + lim[1] + '.';
      return { key: a.key, values: v };
    });
    return err ? { error: err } : { axes: axes };
  }
  var axisName = function (rule, k) { var d = k.slice(0, 2) === 'p.' && ST.RULES[rule].p.find(function (x) { return x[0] === k.slice(2); }); return d ? d[1].toLowerCase() : WORD[k]; }, unit = { stopK: ' ATR', targetR: 'R', trailK: ' ATR', maxBars: ' candles' };
  function tune(bars, spec, axes) {
    var g = ST.optimise(bars, spec, axes, 'mean'); if (g.error) return { text: g.error, next: [] };
    var say = function (o) { return Object.keys(o).map(function (k) { return axisName(spec.rule, k) + ' ' + o[k] + (unit[k] || ''); }).join(', '); };
    var full = function (o) { var sp = JSON.parse(JSON.stringify(spec)); Object.keys(o).forEach(function (k) { if (k.slice(0, 2) === 'p.') sp.p[k.slice(2)] = o[k]; else sp[k] = o[k]; }); return ST.run(bars, sp); };
    var ok = g.rows.filter(function (x) { return x.n >= 20; }); if (!ok.length) return { text: 'Every version had fewer than 20 trades on the earlier candles, too few to choose between them.', next: ['Test it since 2020'], tried: g.ran };
    var best = ok[0], b = full(best.over), now = ST.run(bars, spec), up = ok.filter(function (x) { return x.mean > 0; }).length, need = ST.tNeeded(g.tried), o = b.outSample, old = now.outSample;
    var text = 'Tried ' + g.tried + ' versions, ranked on the earlier candles only:\n' + ok.slice(0, 5).map(function (x, i) { var y = i ? full(x.over).outSample : o; return (i + 1) + '. ' + say(x.over) + ': ' + R(x.mean) + ' (' + x.n + ' trades), held back ' + (y.n ? R(y.mean) : 'no trades'); }).join('\n');
    text += '\nNow: ' + (now.inSample.n ? R(now.inSample.mean) : 'no trades') + ', held back ' + (old.n ? R(old.mean) : 'no trades') + '.\n' + up + ' of ' + ok.length + ' versions make money on the earlier candles' + (up > 0.7 * ok.length ? ', so it does not hang on one exact setting.' : up ? ', so the result depends on the setting. That is a warning sign.' : '.');
    var good = best.mean > 0 && o.n >= 10 && o.mean > 0;
    text += '\nVerdict: ' + (best.mean <= 0 ? 'no setting makes this rule pay. The entry is the problem.' : best.mean > 0 && o.n < 10 ? 'the best one has only ' + o.n + ' held-back trades, too few to check it. Use more candles before changing anything.' : !good ? 'the best one did not hold up on the held-back candles. I would not change anything.' : best.t != null && best.t >= need ? 'the best one held up and clears the bar for ' + g.tried + ' tries (t = ' + best.t.toFixed(1) + ', needs ' + need.toFixed(1) + '). Follow it on new candles before trusting it.' : 'the best one held up, but after ' + g.tried + ' tries it can still be luck (t = ' + (best.t == null ? 'n/a' : best.t.toFixed(1)) + ', needs ' + need.toFixed(1) + ').') + ' Your setup is unchanged.';
    var words = Object.keys(best.over).every(function (k) { return k === 'stopK' || k === 'targetR' || k === 'trailK'; });
    return { text: text, tried: g.ran, best: best.over, next: good ? (words ? ['Test it with ' + Object.keys(best.over).map(function (k) { return { stopK: 'stop ' + best.over[k] + ' ATR', targetR: 'target ' + best.over[k] + 'R', trailK: 'trailing stop ' + best.over[k] + ' ATR' }[k]; }).join(' ')] : []).concat(['Which market is best']) : ['Which rule is best', 'Why did it lose?'] };
  }

  // ---- two rules, or a rule with an average as a filter ----
  function comboOf(q) {
    var m, x = { n: 0, by: null }, rest = q;
    if ((m = /,? ?\b(?:with|using|and|plus|filtered (?:by|with)|only)?(?: only)?(?: (?:trade|when|above|below|over|under|price|is|on the right side of|with))*(?: (?:a|an|the))? ?(?:(\d{2,3})[ -]?(?:period )?(?:ema|ma|moving average)|(?:ema|ma) ?(\d{2,3}))(?: (?:as (?:a )?|trend )?(?:filter|trend))\b/.exec(q)) || (m = /,? ?\b(?:only )?(?:when |if |while )?(?:price is )?(?:above|over|on the right side of) (?:the |a )?(\d{2,3}) ?(?:ema|ma)\b/.exec(q))) { x.n = +(m[1] || m[2]); rest = q.replace(m[0], ' '); }
    else if ((m = /\b(?:confirmed (?:by|with)|with (?=.* (?:confirmation|confirming)))(.+?)(?: confirmation| confirming)?(?= on | with | target| stop|,|$)/.exec(q))) { var r = A.read(m[1]); if (r.rules.length !== 1 || r.rest.length) return null; x.by = r.rules[0]; rest = q.replace(m[0], ' '); }
    else if (/\b(?:together|combined?|at the same time|both agree)\b/.test(q)) { var two = A.read(q); if (two.rules.length !== 2) return null; var fst = A.read(q.split(/ and | \+ | with | & /)[0]).rules[0]; x.first = two.rules.indexOf(fst) >= 0 ? fst : two.rules[0]; x.by = two.rules[x.first === two.rules[0] ? 1 : 0]; x.set = two; rest = q.replace(/\b(?:together|combined?|at the same time|both agree|when|if)\b/g, ' '); var c = A.read(rest); if (c.rest.length || c.bad.length || c.markets.length > 1 || c.frames.length > 1) return { blocked: c }; return { kind: 'combo', rule: x.first, by: x.by, n: 0, set: pack(c, x.first) }; }
    else return null;
    var b = A.read(rest); if (b.rest.length || b.bad.length || b.rules.length > 1 || b.markets.length > 1 || b.frames.length > 1) return { blocked: b };
    if (x.n && (x.n < 10 || x.n > 400)) return { blocked: { bad: ['the filter average must be 10 to 400 candles'], rest: [] } };
    return { kind: 'combo', rule: b.rules[0] || null, by: x.by, n: x.n, set: pack(b, b.rules[0]) };
  }
  function pack(r, rule) { var s = Object.assign({}, r.set); if (rule) { s.rule = rule; if (r.params[rule]) s.p = Object.assign(ST.defaults(rule), r.params[rule]); else delete s.p; } if (r.markets[0]) s.market = r.markets[0]; if (r.frames[0]) s.frame = r.frames[0]; return s; }
  function combo(bars, spec, step) {
    var a = ST.RULES[spec.rule].sig(bars, spec.p), g = a, WINDOW = 10, what;
    if (step.n) { var e = ST.ema(bars.map(function (b) { return b.close; }), step.n); g = a.map(function (v, i) { return v && e[i] != null && v * (bars[i].close - e[i]) > 0 ? v : 0; }); what = 'buys only above the ' + step.n + ' EMA, sells only below it'; }
    else { var c = ST.RULES[step.by].sig(bars, ST.defaults(step.by)); g = a.map(function (v, i) { if (!v) return 0; for (var j = Math.max(0, i - WINDOW); j <= i; j++) if (c[j] === v) return v; return 0; }); what = 'only when ' + A.LABEL[step.by] + ' gave the same signal within the last ' + WINDOW + ' candles'; }
    var base = ST.run(bars, spec), r = ST.run(bars, Object.assign({}, spec, { rule: 'signals' }), g); return { base: base, r: r, what: what };
  }
  function comboText(c, label, tried) {
    if (c.r.error) return { text: c.r.error, next: [] };
    var j = A.judge(c.r, tried), a = c.r.stats, b = c.base.stats;
    return { text: label + ', ' + c.what + ':\n' + (A.headline(c.r) || 'No trades: the two never lined up.') + '\nWithout the filter: ' + (b.n ? b.n + ' trades, ' + R(b.mean) + ' a trade, held back ' + (c.base.outSample.n ? R(c.base.outSample.mean) : 'no trades') : 'no trades') + '.' + (a.n && b.n ? '\nThe filter removed ' + Math.max(0, b.n - a.n) + ' trades and ' + (a.mean > b.mean ? 'raised' : 'did not raise') + ' the average.' : '') + '\nVerdict: ' + j.line + '\nQuestions now go to this test. Your setup is unchanged.', next: ['Is it better than random?', 'Robustness check', 'Best hours'] };
  }

  // ---- the harder questions about a test ----
  var ASK = [
    // twelve more, 22 Dec 2026; before the older ones, which are wider
    ['kelly', /\bkelly\b|\bhow much should i risk\b|\b(?:best|right|ideal|max(?:imum)?|safe) risk(?: per trade| a trade)?\b/], ['recovery', /\b(?:recover(?:y|ed|s)?|under ?water|new high|back to (?:the )?(?:top|high))\b/], ['reach', /\b(?:reach(?:ed|es)?|got to|get to|made it to|how far)\b.*\b(?:\d(?:\.\d)? ?r|profit|go|went|run|ran)\b/], ['mae', /\bstop (?:is )?(?:too )?(?:tight|wide|close)\b|\bis (?:my|the) stop\b|\bheat\b|\bhow far (?:against|under)\b/],
    ['gave', /\b(?:g(?:i|a)ve|giving|gives) (?:it |profits? )?back\b|\blosers? (?:that )?(?:were|was) (?:winning|in profit|winners?)\b|\bwinners? (?:turn(?:ed)?|becom(?:e|ing)|that became) (?:in)?to? ?los/], ['after', /\bafter (?:a|an|each|every|the|\d+|two|three)? ?(?:losses|loss|win|wins|losing trade|winning trade|loser|winner)\b/], ['forecast', /\b(?:next|coming|following) (?:\d+ )?(?:trades?|months?|year)\b|\bforecast\b|\bwhat (?:to|can i|should i) expect\b/],
    ['worstrun', /\b(?:streak|losses in a row|losing run)\b.*\bexpect|\bexpect(?:ed)?\b.*\b(?:streak|losses in a row|losing run)\b/], ['proven', /\bhow long (?:until|till|before|to)\b.*\b(?:pro(?:ve|ven|of)|know|sure|certain|trust)\b|\bwhen will i know\b/], ['regime', /\b(?:volatil(?:e|ity)|quiet|calm|choppy|busy|wild)\b/], ['withtrend', /\b(?:with|against) (?:the )?trend\b|\btrend(?:ing)? (?:or|vs|versus) (?:rang|counter)/], ['dist', /\b(?:distribution|histogram|spread of (?:the )?results|typical (?:trade|result))\b/], ['weekend', /\bweekends?\b|\bovernight\b/],
    ['random', /\b(?:better|beat|compare|against|vs|than)\b.*\b(?:random|coin|chance|monkey|luck)\b|\brandom (?:entries|entry|test)\b/], ['hold', /\bbuy (?:and|&) hold|\bjust holding\b|\bbeat (?:the )?market\b/],
    ['robust', /\b(?:robust(?:ness)?(?: check| test)?|stress test(?: it)?|weakness(?:es)?|weak points?|how confident|confident are you|full report|(?:complete|deep|full) (?:analysis|review)|how solid|overfit(?:ted)?|break it)\b/],
    ['prop', /\b(?:prop(?: firm)?|ftmo|topstep|funded|challenge|evaluation)\b/], ['ruin', /\b(?:chance|risk|odds|probability|likely)\b.*\b(?:los(?:e|ing)|down|blow(?:ing)?|ruin|draw ?down|fall)\b|\bblow (?:up )?(?:my|the) account\b/],
    ['money', /\b(?:how much (?:would|could|will|did|money).*|what (?:do|would) i (?:end|finish)(?: up)? with.*|start(?:ing)? with \$?\d+.*)\b/], ['months', /\b(?:month(?:ly)?(?: by month| breakdown| returns)?|each month|per month|by month|every month)\b/], ['years', /\b(?:year by year|each year|by year|yearly|which year|per year|every year)\b/],
    ['decay', /\b(?:getting (?:worse|better)|still work(?:s|ing)?|stopped working|fading|lately|recently|decay(?:ing)?|over time|first half)\b/], ['length', /\bhow long\b.*\b(?:trades?|hold|held|last|open)\b|\baverage (?:hold(?:ing)?|duration)(?: time)?\b|\bholding time\b/],
    ['size', /\b(?:average|avg|mean|typical) (?:win|loss|winner|loser)s?\b|\bpayoff\b|\bwin(?:s|ners?)? (?:and|vs) loss(?:es)?\b/], ['often', /\bhow (?:often|many trades (?:a|per|each) (?:day|week|month))\b|\btrades (?:a|per) (?:day|week|month)\b/], ['sharpe', /\b(?:sharpe|sortino|risk.adjusted)\b/],
    ['lucky', /\b(?:one|few|single|couple of) (?:lucky|big) (?:trades?|wins?|winners?)\b|\bwithout (?:the|its|my) (?:best|biggest|top)\b/]];
  function numbers(q) {
    var o = {}, m; if ((m = /(\d+(?:\.\d+)?) ?% ?(?:profit )?target|target(?: of)? (\d+(?:\.\d+)?) ?%/.exec(q))) o.target = +(m[1] || m[2]);
    if ((m = /(\d+(?:\.\d+)?) ?% (?:max(?:imum)? )?daily|daily(?: loss| drawdown| limit)*(?: of)? (\d+(?:\.\d+)?) ?%/.exec(q))) o.daily = +(m[1] || m[2]);
    if ((m = /(\d+(?:\.\d+)?) ?% (?:max|overall|total|trailing)|(?:max|overall|total|trailing)(?: loss| drawdown| limit)*(?: of)? (\d+(?:\.\d+)?) ?%/.exec(q))) o.overall = +(m[1] || m[2]);
    if (/trailing/.test(q)) o.trailing = true;
    if ((m = /(?:los(?:e|ing)|down|drop|fall|draw ?down(?: of)?)(?: \w+){0,3}? (\d+(?:\.\d+)?) ?%|(\d+(?:\.\d+)?) ?%/.exec(q))) o.pct = +(m[1] || m[2]);
    if ((m = /\b(?:risk(?:ing)?|at) (\d+(?:\.\d+)?) ?%/.exec(q))) o.risk = +m[1];
    if ((m = /[$€£] ?(\d[\d,]*)(k)?|\b(\d[\d,]{2,})(k)?\b(?! ?(?:candles|bars|%))|\b(\d+)(k)\b/.exec(q))) o.start = +(m[1] || m[3] || m[5]).replace(/,/g, '') * (m[2] || m[4] || m[6] ? 1000 : 1);
    if ((m = /last (\d+)? ?(day|week|month|year)s?/.exec(q))) o.last = (+(m[1] || 1)) * { day: 1, week: 7, month: 30.4, year: 365 }[m[2]];
    return o;
  }

  var rnd = function (z) { return function () { z = (z + 0x6D2B79F5) >>> 0; var t = Math.imul(z ^ (z >>> 15), z | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  /* The same stop, target, side mix and costs with entries at random candles: the share of random versions the rule beats. */
  function versusRandom(r, runs) {
    var T = r.trades, B = r.bars; if (!B || !T.length || r.companionRun && r.companionRun.engine === 'pine') return null;
    runs = runs || Math.max(60, Math.min(200, Math.floor(1.2e6 / B.length))); var rand = rnd(20261222), means = [], up = T.filter(function (t) { return t.dir > 0; }).length / T.length, spec = Object.assign({}, r.spec, { rule: 'signals' });
    if (spec.targetMode) return null;
    for (var k = 0; k < runs; k++) { var s = new Array(B.length).fill(0); for (var i = 0; i < T.length; i++) s[60 + Math.floor(rand() * (B.length - 62))] = rand() < up ? 1 : -1; var x = ST.run(B, spec, s); if (!x.error && x.stats.n) means.push(x.stats.mean); }
    if (means.length < 30) return null; means.sort(function (a, b) { return a - b; }); return { runs: means.length, beat: means.filter(function (m) { return m < r.stats.mean; }).length / means.length, mid: means[means.length >> 1] };
  }
  function ruin(R_, risk, lose, runs) {
    var n = R_.length, rand = rnd(7), hit = 0, end = [], BL = 5; runs = runs || 1000;
    for (var k = 0; k < runs; k++) { var eq = 1, pk = 1, bad = false, j = 0; while (j < n) { var s = Math.floor(rand() * n); for (var b = 0; b < BL && j < n; b++, j++) { eq *= Math.max(0, 1 + risk / 100 * R_[(s + b) % n]); if (eq > pk) pk = eq; if (1 - eq / pk >= lose / 100) bad = true; } } if (bad) hit++; end.push(eq); }
    end.sort(function (a, b) { return a - b; }); return { p: hit / runs, mid: end[runs >> 1] };
  }
  function prop(r, c) {
    var base = { daily: c.daily, overall: c.overall, target: c.target, days: 1, zone: 'UTC', trailing: !!c.trailing }, T = r.trades.filter(function (t) { return t.why !== 'end'; }), step = Math.max(1, Math.floor(T.length / 150)), out = { pass: 0, fail: 0, open: 0, n: 0, days: [] };
    for (var i = 0; i < T.length; i += step) {
      var bal = r.spec.startBal, list = T.slice(i).map(function (t) { var m = bal * r.spec.riskPct / 100 * t.R; bal += m; return Object.assign({}, t, { money: m }); }), x = ST.challenge({ spec: r.spec, trades: list }, base);
      out.n++; if (/^Target reached/.test(x.status)) { out.pass++; out.days.push(x.days); } else if (/limit/.test(x.status)) out.fail++; else out.open++;
    }
    out.days.sort(function (a, b) { return a - b; }); return out;
  }
  function parts(T, key) { var g = {}, order = []; T.forEach(function (t) { var k = key(t); if (!g[k]) { g[k] = []; order.push(k); } g[k].push(t); }); return order.map(function (k) { return { k: k, n: g[k].length, total: sum(g[k]), mean: sum(g[k]) / g[k].length }; }); }
  var iso = function (t) { return new Date(t * 1000).toISOString(); };

  function robust(r, tried) {
    var a = r.stats, C = [], add = function (ok, t) { C.push([ok, t]); }, T = r.trades, need = ST.tNeeded(Math.max(1, tried || 1)), o = r.outSample;
    add(a.n >= 100, a.n + ' trades (100 or more is a fair sample)');
    add(a.mean > 0, 'Average after costs: ' + R(a.mean) + ' a trade');
    add(a.t != null && a.t >= need, 'Luck: t = ' + (a.t == null ? 'n/a' : a.t.toFixed(1).replace('-', '−')) + ', needs ' + need.toFixed(1) + ' after ' + Math.max(1, tried || 1) + ' version' + (tried > 1 ? 's' : '') + ' tried');
    add(o.n >= 10 && o.mean > 0, 'Held-back candles: ' + (o.n ? R(o.mean) + ' on ' + o.n + ' trades' : 'no trades'));
    var top = T.slice().sort(function (x, y) { return y.R - x.R; }).slice(0, 3), left = a.total - sum(top); add(left > 0, 'Without its three best trades: ' + R(left));
    var h = Math.floor(T.length / 2), h1 = sum(T.slice(0, h)), h2 = sum(T.slice(h)); add(h1 > 0 && h2 > 0, 'First half ' + R(h1) + ', second half ' + R(h2));
    var built = ST.RULES[r.spec.rule] && r.spec.rule !== 'signals' && r.bars;
    if (built) { var x2 = ST.run(r.bars, Object.assign({}, r.spec, { costPct: Math.min(100, 2 * r.spec.costPct), slipPct: 2 * r.spec.slipPct, spreadPts: 2 * r.spec.spreadPts })); if (!x2.error && x2.stats.n) add(x2.stats.mean > 0, 'With double costs: ' + R(x2.stats.mean) + ' a trade'); if (r.bars.length <= 25000) { var nb = ST.neighbours(r.bars, r.spec); if (nb.of) add(nb.good / nb.of >= 0.7, 'Nearby settings that also make money: ' + nb.good + ' of ' + nb.of); } }
    var rd = r.bars ? versusRandom(r, r.bars.length > 8000 ? 60 : 100) : null; if (rd) add(rd.beat >= 0.95, 'Beats ' + pct(rd.beat) + ' of ' + rd.runs + ' random-entry versions (95% wanted)');
    var ok = C.filter(function (c) { return c[0]; }).length;
    return { ok: ok, of: C.length, lines: C };
  }

  var TOPICS = ['kelly', 'recovery', 'reach', 'mae', 'gave', 'after', 'forecast', 'worstrun', 'proven', 'regime', 'withtrend', 'dist', 'weekend'], mean = function (l) { return l.length ? sum(l) / l.length : 0; };
  // two groups of trades side by side, and whether the gap is more than noise (Welch's t)
  function pair(a, b, A1, B1) { var x = ST.stats(a.map(function (t) { return t.R; })), y = ST.stats(b.map(function (t) { return t.R; })); if (!a.length || !b.length) return { text: 'All the trades are on one side of that split, so there is nothing to compare.', z: 0 }; var se = x.n > 1 && y.n > 1 ? Math.sqrt(x.sd * x.sd / x.n + y.sd * y.sd / y.n) : 0, z = se ? (x.mean - y.mean) / se : 0, few = Math.min(x.n, y.n) < 30;
    return { z: few ? 0 : z, text: A1 + ': ' + x.n + ' trades, ' + R(x.mean) + ' a trade\n' + B1 + ': ' + y.n + ' trades, ' + R(y.mean) + ' a trade\n' + (few ? 'One side has fewer than 30 trades, too few to say.' : Math.abs(z) < 2 ? 'The gap is within normal noise (t = ' + z.toFixed(1).replace('-', '−') + '), so do not build a filter on it.' : 'The gap is larger than noise usually gives (t = ' + z.toFixed(1).replace('-', '−') + '). You found it by looking, so check it on other candles first.') }; }
  // how far each trade went for and against it, in R, before its last candle
  function travel(r, T) { return T.map(function (t) { var rk = Math.abs(t.entry - t.stop), up = 0, dn = 0; if (!(rk > 0) || !r.bars) return null; for (var i = t.i; i < t.j; i++) { var b = r.bars[i]; if (!b) return null; up = Math.max(up, t.dir > 0 ? b.high - t.entry : t.entry - b.low); dn = Math.max(dn, t.dir > 0 ? t.entry - b.low : b.high - t.entry); } return { t: t, up: Math.max(up / rk, t.R > 0 ? t.R : 0), dn: dn / rk }; }).filter(Boolean); }
  function more(topic, r, T, tried, v, risk) {
    var a = r.stats, W = T.filter(function (t) { return t.R > 0; }), L = T.filter(function (t) { return t.R <= 0; }), X, k, i;
    if (topic === 'kelly') { if (!W.length || !L.length) return { text: 'It needs both wins and losses to work that out.', next: [] }; var ratio = mean(W) / -mean(L), w = W.length / T.length; k = w - (1 - w) / ratio; return { text: k <= 0 ? 'Nothing: this rule loses on average, and no position size fixes that.' : 'The mathematical ceiling on these trades is ' + pct(k, 1) + ' a trade. That assumes the past win rate is the true one, which nobody knows.\nA tenth of it is ' + pct(k / 10, 2) + '; a quarter is ' + pct(k / 4, 2) + '. ' + (T.length < 100 || (a.t || 0) < 2 ? 'This result could still be luck, so the honest answer is the smallest size you can trade.' : 'Staying at or under 1% is the usual choice.'), next: k <= 0 ? ['Why did it lose?', 'Which rule is best'] : ['Chance of losing 20%', 'Is it luck?'] }; }
    if (topic === 'recovery') { var eq = 0, pk = 0, from = 0, long = [0, 0, 0], under = false; T.forEach(function (t, j) { eq += t.R; if (eq > pk) { if (under && j - from > long[0]) long = [j - from, T[from].t0, t.t1]; pk = eq; under = false; } else if (!under) { under = true; from = j; } }); var openRun = under ? T.length - from : 0; return { text: (long[0] ? 'The longest climb back to a new high took ' + long[0] + ' trades' + (Number.isFinite(long[1]) ? ', about ' + Math.round((long[2] - long[1]) / 86400) + ' days' : '') + '.' : 'It never fell and made a new high again.') + (under ? '\nAt the end it is ' + R(eq - pk) + ' under its high, for ' + openRun + ' trades now' + (openRun > long[0] ? ': longer than any climb it finished' : '') + '.' : '\nIt ended at its high.') + (a.mean > 0 && under ? ' At its average it needs about ' + Math.ceil((pk - eq) / a.mean) + ' more trades to get back.' : ''), next: ['How bad can it get?', 'What losing streak should I expect?'] }; }
    if (/reach|mae|gave/.test(topic)) { X = travel(r, T); if (X.length < 10) return { text: 'There are too few trades with a stop and candles to measure that.', next: [] };
      if (topic === 'reach') { var goal = [0.5, 1, 1.5, 2, 3].filter(function (g) { return g <= Math.max(1, r.spec && r.spec.targetR || 3) + 1e-9; }); return { text: 'Of ' + X.length + ' trades, before they closed:\n' + goal.map(function (g) { return g + 'R reached by ' + pct(X.filter(function (x) { return x.up >= g - 0.06; }).length / X.length); }).join('\n') + '\nThe target ends a trade, so nothing beyond it can be seen here.', next: ['How much profit did losers give back?', 'Find the best stop and target'] }; }
      if (topic === 'gave') { var lost = X.filter(function (x) { return x.t.R <= 0; }), one = lost.filter(function (x) { return x.up >= 1; }).length, half = lost.filter(function (x) { return x.up >= 0.5; }).length; if (!lost.length) return { text: 'No losing trades here.', next: [] }; return { text: pct(half / lost.length) + ' of the ' + lost.length + ' losers were 0.5R or more in profit first, and ' + pct(one / lost.length) + ' were 1R or more.\n' + (one / lost.length > 0.25 ? 'That is a lot. Test moving the stop to break-even at 1R, but it will also cut some winners.' : 'That is normal. Moving stops earlier would mostly cut winners.'), next: ['Test it with break-even at 1R', 'Find the best stop and target'] }; }
      var won = X.filter(function (x) { return x.t.R > 0; }).map(function (x) { return Math.min(1, x.dn); }).sort(function (p, q) { return p - q; }); if (won.length < 10) return { text: 'Only ' + won.length + ' winners, too few to judge the stop.', next: ['Test it since 2020'] }; var mid = won[won.length >> 1], hi = won[Math.floor(won.length * 0.9)]; return { text: 'Half of the winners never went more than ' + mid.toFixed(2) + 'R against you, and nine in ten stayed within ' + hi.toFixed(2) + 'R.\n' + (hi < 0.6 ? 'So the stop may be wider than it needs to be. Test a tighter one.' : hi > 0.9 ? 'Some winners came very close to the stop, so a tighter one would lose them.' : 'The stop looks about right for these trades.') + ' Costs weigh more on a tighter stop.', next: ['Find the best stop and target', 'Try stops 1, 1.5, 2 and 3 ATR'] }; }
    if (topic === 'after') { var AL = [], AW = []; for (i = 1; i < T.length; i++) (T[i - 1].R > 0 ? AW : AL).push(T[i]); return { text: pair(AL, AW, 'The trade after a loss', 'The trade after a win').text, next: ['What losing streak should I expect?', 'Robustness check'] }; }
    if (topic === 'forecast' || topic === 'worstrun') { if (T.length < 30) return { text: 'Only ' + T.length + ' trades: too few to look ahead from. Aim for 100 or more.', next: ['Test it since 2020'] }; var rand = rnd(11), end = [], runs = [], N = 100; for (k = 0; k < 1000; k++) { var s = 0, cur = 0, top = 0; for (i = 0; i < N; i++) { var z = T[Math.floor(rand() * T.length)].R; s += z; cur = z <= 0 ? cur + 1 : 0; if (cur > top) top = cur; } end.push(s); runs.push(top); } end.sort(function (p, q) { return p - q; }); runs.sort(function (p, q) { return p - q; });
      return topic === 'forecast' ? { text: 'If the next 100 trades are like these, 1,000 random draws say:\nMiddle result: ' + R(end[500]) + '\n8 in 10 land between ' + R(end[100]) + ' and ' + R(end[900]) + '\n' + pct(end.filter(function (e) { return e <= 0; }).length / 1000) + ' of them end at a loss\nAt ' + risk + '% risk, 1R is ' + risk + '% of the account. It is a range, not a promise: the market can change.', next: ['Chance of losing 20%', 'What losing streak should I expect?'] } : { text: 'In the next 100 trades, expect a run of about ' + runs[500] + ' losses in a row. One time in ten it will be ' + runs[900] + ' or more.\nAt ' + risk + '% risk, ' + runs[900] + ' in a row takes about ' + pct(1 - Math.pow(1 - risk / 100, runs[900]), 1) + ' off the account. If that would make you stop, risk less now.', next: ['Half the risk', 'Chance of losing 20%'] }; }
    if (topic === 'proven') { if (a.mean <= 0 || !a.sd) return { text: 'More trades will not prove it: the average is not above zero after costs.', next: ['Why did it lose?', 'Which rule is best'] }; var need = ST.tNeeded(Math.max(1, tried || 1)), all = Math.ceil(Math.pow(need * a.sd / a.mean, 2)), days = r.bars && r.bars.length ? (r.bars[r.bars.length - 1].time - r.bars[0].time) / 86400 : 0, left = all - T.length; return { text: left <= 0 ? 'It already has the trades it needs (' + T.length + ' of ' + all + '). What counts now is new candles it has never seen.' : 'At this average it needs about ' + all.toLocaleString('en-US') + ' trades' + (tried > 1 ? ' after ' + tried + ' versions tried' : '') + '. It has ' + T.length + '.' + (days ? '\nAt its pace, the other ' + left.toLocaleString('en-US') + ' take about ' + (left / T.length * days > 730 ? (left / T.length * days / 365).toFixed(1) + ' years' : Math.ceil(left / T.length * days / 30.4) + ' months') + '.' : ''), next: ['Test it since 2020', 'Is it luck?'] }; }
    if (topic === 'dist') { var bin = [[-Infinity, -1.2, 'Worse than −1.2R'], [-1.2, -0.8, 'About −1R'], [-0.8, 0, 'Small loss'], [0, 1, 'Up to +1R'], [1, 2.1, '+1R to +2R'], [2.1, Infinity, 'More than +2R']], S1 = T.map(function (t) { return t.R; }).sort(function (p, q) { return p - q; }); return { text: bin.map(function (b) { var c = T.filter(function (t) { return t.R > b[0] && t.R <= b[1]; }).length; return b[2] + ': ' + c + ' (' + pct(c / T.length) + ')'; }).join('\n') + '\nThe middle trade made ' + R(S1[S1.length >> 1]) + '; the average is ' + R(a.mean) + '.', next: ['Is it just one lucky trade?', 'Average win and loss'] }; }
    if (topic === 'weekend') { if (T.some(function (t) { return !Number.isFinite(t.t0) || !Number.isFinite(t.t1); })) return { text: 'This test did not record its trade times.', next: [] }; var held = function (t) { for (var d = Math.floor(t.t0 / 86400) + 1; d <= Math.floor(t.t1 / 86400); d++) if (new Date(d * 864e5).getUTCDay() === 6) return true; return false; }, H = T.filter(held); if (!H.length) return { text: 'No trade was held over a weekend.', next: ['How long are trades held?'] }; return { text: pair(H, T.filter(function (t) { return !held(t); }), 'Held over a weekend', 'Closed before it').text + '\nWorst weekend trade: ' + R(Math.min.apply(null, H.map(function (t) { return t.R; }))) + '. A gap can jump past the stop.', next: ['Skip Fridays', 'How long are trades held?'] }; }
    if (!r.bars || !r.bars.length) return { text: 'That needs the candles of the test, which are gone.', next: [] };
    if (topic === 'regime') { var A2 = ST.atr(r.bars, 14), val = T.map(function (t) { return t.i ? A2[t.i - 1] / r.bars[t.i - 1].close : null; }), sorted = val.filter(function (q) { return q; }).sort(function (p, q) { return p - q; }), m = sorted[sorted.length >> 1]; return { text: 'Split at the middle size of a normal candle when each trade opened:\n' + pair(T.filter(function (t, j) { return val[j] && val[j] <= m; }), T.filter(function (t, j) { return val[j] > m; }), 'Quiet market', 'Busy market').text, next: ['Best hours', 'Does it work with the trend?'] }; }
    var E = ST.ema(r.bars.map(function (b) { return b.close; }), 200), sd = T.map(function (t) { return t.i && E[t.i - 1] != null ? Math.sign(r.bars[t.i - 1].close - E[t.i - 1]) * t.dir : 0; });
    return { text: 'By the 200 EMA of the same chart:\n' + pair(T.filter(function (t, j) { return sd[j] > 0; }), T.filter(function (t, j) { return sd[j] < 0; }), 'With the trend', 'Against it').text, next: ['Longs vs shorts', 'Does it do better in a quiet market?'] };
  }
  function stat(topic, r, tried, v) {
    v = v || {}; var T = (r.trades || []).filter(function (t) { return Number.isFinite(t.R); }).map(function (t) { return Object.assign({}, t, { t0: Number.isFinite(t.t0) ? t.t0 : r.bars && r.bars[t.i] ? r.bars[t.i].time : NaN, t1: Number.isFinite(t.t1) ? t.t1 : r.bars && r.bars[t.j] ? r.bars[t.j].time : NaN }); }), a = r.stats, risk = v.risk || (r.spec && r.spec.riskPct) || 1, x, l;
    if (!T.length) return { text: 'That test has no trades to look at.', next: ['Which rule is best'] };
    if (/months|years|decay|often|length/.test(topic) && T.some(function (t) { return !Number.isFinite(t.t0); })) return { text: 'This test did not record when its trades opened, so I can’t answer that.', next: [] };
    if (TOPICS.indexOf(topic) >= 0) return more(topic, r, T, tried, v, risk);
    if (topic === 'random') { x = versusRandom(r); if (!x) return { text: 'I can’t run that comparison for this kind of test.', next: ['Is it luck?'] }; return { text: 'I ran ' + x.runs + ' versions with the same stop, target, costs and share of buys, but entries at random candles.\nThe rule made ' + R(a.mean) + ' a trade; the middle random version made ' + R(x.mid) + '. It beats ' + pct(x.beat) + ' of them.\nVerdict: ' + (x.beat >= 0.95 ? 'the entry adds something here that random timing does not.' + (a.mean > 0 ? '' : ' It still loses after costs.') : x.beat >= 0.8 ? 'a little better than random, not enough to rule out chance (95% wanted).' : 'the entry is no better than random timing. The result comes from the exits and the market’s own drift.'), next: ['Robustness check', 'Which rule is best'] }; }
    if (topic === 'hold') { x = r.account; if (!x || !Number.isFinite(x.bh)) return { text: 'This test has no buy-and-hold figure.', next: [] }; return { text: 'Over the same candles, the rule made ' + (x.ret >= 0 ? '+' : '') + pct(x.ret, 1) + ' at ' + x.riskPct + '% risk a trade, with a worst fall of ' + pct(x.maxDD, 1) + '. Buying and holding made ' + (x.bh >= 0 ? '+' : '') + pct(x.bh, 1) + '.\n' + (x.ret > x.bh ? 'The rule did better over this stretch.' : 'Holding did better over this stretch.') + ' The two do not carry the same risk: the rule is only in the market part of the time.', next: ['Is it better than random?', 'Longs vs shorts'] }; }
    if (topic === 'robust') { x = robust(r, tried); return { text: A.headline(r) + '\nPassed ' + x.ok + ' of ' + x.of + ' checks:\n' + x.lines.map(function (c) { return (c[0] ? '✓ ' : '✗ ') + c[1]; }).join('\n') + '\nVerdict: ' + (x.ok === x.of ? 'it passed everything I can test on past candles. The only test left is new ones: keep the rule fixed and follow it forward.' : x.ok >= x.of - 2 ? 'close, but the failed checks matter. Fix the doubt before trusting it.' : 'not solid. Too many checks fail to rely on it.'), next: x.ok >= x.of - 2 ? ['Test it since 2020', 'Which market is best'] : ['Which rule is best', 'Why did it lose?'] }; }
    if (topic === 'prop') {
      var c = { target: v.target || 10, daily: v.daily || 5, overall: v.overall || 10, trailing: v.trailing }, said = v.target && v.daily && v.overall; if ([c.target, c.daily, c.overall].some(function (n) { return n > 100; })) return { text: 'Those limits must be 100% or less.', next: [] };
      x = prop(r, c); return { text: 'Rules used: +' + c.target + '% target, ' + c.daily + '% daily loss, ' + c.overall + '%' + (c.trailing ? ' trailing' : '') + ' total loss' + (said ? '' : ' (common numbers; tell me yours to change them)') + ', at ' + risk + '% risk a trade.\nStarting at ' + x.n + ' different points in this test: ' + x.pass + ' passed (' + pct(x.pass / x.n) + '), ' + x.fail + ' broke a limit, ' + x.open + ' ran out of candles first.' + (x.days.length ? '\nWhen it passed, it took about ' + x.days[x.days.length >> 1] + ' trading days.' : '') + '\nCounts closed trades only. A real challenge also counts open losses, so the true pass rate is lower.' + (a.mean <= 0 ? '\nThe rule loses on average, so any pass here is luck.' : ''), next: ['Half the risk', 'How bad can it get?'] };
    }
    if (topic === 'ruin') { var L = v.pct || 20; if (L >= 100) L = 99; if (T.length < 20) return { text: 'There are only ' + T.length + ' trades, too few to estimate that. Aim for 100 or more.', next: ['Test it since 2020'] }; x = ruin(T.map(function (t) { return t.R; }), risk, L); return { text: 'At ' + risk + '% risk, about ' + (x.p > 0 && x.p < 0.01 ? 'under 1%' : pct(x.p)) + ' of 1,000 reshuffled histories fell ' + L + '% or more from a peak within ' + T.length + ' trades.\n' + 'At ' + num(risk / 2) + '% risk it is ' + pct(ruin(T.map(function (t) { return t.R; }), risk / 2, L).p) + '. This assumes future trades look like these.', next: ['Half the risk', 'Would it pass a prop challenge?'] }; }
    if (topic === 'money') { var S0 = v.start || (r.spec && r.spec.startBal) || 10000, eq = S0, pk = S0, dd = 0; T.forEach(function (t) { eq *= Math.max(0, 1 + risk / 100 * t.R); pk = Math.max(pk, eq); dd = Math.max(dd, pk - eq); }); return { text: money(S0) + ' at ' + risk + '% risk a trade would have become ' + money(eq) + ' (' + (eq >= S0 ? '+' : '−') + money(Math.abs(eq - S0)) + ') over ' + T.length + ' trades. The deepest fall on the way was ' + money(dd) + '.\nPast trades after costs, not a forecast.', next: ['Chance of losing 20%', 'Is it luck?'] }; }
    if (topic === 'months' || topic === 'years') { var w = topic === 'months' ? 7 : 4, P = parts(T, function (t) { return iso(t.t0).slice(0, w); }), good = P.filter(function (p) { return p.total > 0; }).length, cut = P.length > 14 ? P.slice(-12) : P; return { text: good + ' of ' + P.length + ' ' + topic + ' made money.' + (cut.length < P.length ? ' The last 12:' : '') + '\n' + cut.map(function (p) { return p.k + ': ' + R(p.total) + ' (' + p.n + ' trade' + (p.n === 1 ? '' : 's') + ')'; }).join('\n'), next: ['Is it getting worse?', 'Best hours'] }; }
    if (topic === 'decay') {
      if (v.last) { var end = r.bars && r.bars.length ? r.bars[r.bars.length - 1].time : T[T.length - 1].t1, from = end - v.last * 86400, N = T.filter(function (t) { return t.t0 >= from; }), O = T.filter(function (t) { return t.t0 < from; }); if (!O.length) return { text: 'This whole test is inside that stretch. Test it since 2020 to compare.', next: ['Test it since 2020'] }; return { text: 'Since ' + iso(from).slice(0, 10) + ': ' + (N.length ? N.length + ' trades, ' + R(sum(N) / N.length) + ' a trade' : 'no trades') + '.\nBefore that: ' + O.length + ' trades, ' + R(sum(O) / O.length) + ' a trade.' + (N.length < 30 ? '\n' + N.length + ' recent trades are too few to call a change.' : ''), next: ['Month by month', 'Robustness check'] }; }
      var q = Math.ceil(T.length / 3), th = [T.slice(0, q), T.slice(q, 2 * q), T.slice(2 * q)].filter(function (g) { return g.length; }); if (th.length < 3 || q < 10) return { text: 'Only ' + T.length + ' trades: too few to split over time.', next: ['Test it since 2020'] };
      var d0 = ST.stats(th[0].map(function (t) { return t.R; })), d2 = ST.stats(th[2].map(function (t) { return t.R; })), se = Math.sqrt(d0.sd * d0.sd / d0.n + d2.sd * d2.sd / d2.n), z = se ? (d2.mean - d0.mean) / se : 0;
      return { text: th.map(function (g, i) { return ['First', 'Middle', 'Last'][i] + ' third (from ' + iso(g[0].t0).slice(0, 10) + '): ' + g.length + ' trades, ' + R(sum(g) / g.length) + ' a trade'; }).join('\n') + '\n' + (Math.abs(z) < 2 ? 'The change is within normal noise (t = ' + z.toFixed(1) + '), so I can’t say it is getting better or worse.' : z < 0 ? 'It is clearly weaker at the end (t = ' + z.toFixed(1) + ').' : 'It is clearly stronger at the end (t = ' + z.toFixed(1) + ').'), next: ['Month by month', 'Robustness check'] };
    }
    var W = T.filter(function (t) { return t.R > 0; }), Ls = T.filter(function (t) { return t.R <= 0; }), days = r.bars && r.bars.length ? (r.bars[r.bars.length - 1].time - r.bars[0].time) / 86400 : (T[T.length - 1].t1 - T[0].t0) / 86400;
    if (topic === 'length') { l = function (g) { var h = g.map(function (t) { return (t.t1 - t.t0) / 3600; }).sort(function (p, q2) { return p - q2; }), m = h[h.length >> 1]; return m < 1 ? Math.round(60 * m) + ' minutes' : m < 48 ? num(m) + ' hours' : num(m / 24) + ' days'; }; return { text: 'A typical trade lasts ' + l(T) + '.' + (W.length ? ' Winners: ' + l(W) + '.' : '') + (Ls.length ? ' Losers: ' + l(Ls) + '.' : '') + ' Weekends count in that time.', next: ['How do the trades end?', 'Best hours'] }; }
    if (topic === 'size') { if (!W.length || !Ls.length) return { text: 'It needs both wins and losses to compare; this test has ' + W.length + ' and ' + Ls.length + '.', next: [] }; x = sum(W) / W.length; l = -sum(Ls) / Ls.length; return { text: 'Average win ' + R(x) + ', average loss ' + R(-l) + '. At those sizes it breaks even at ' + pct(l / (x + l)) + ' won; it won ' + pct(a.winRate) + '.', next: ['Improve it', 'Is it luck?'] }; }
    if (topic === 'often') return { text: T.length + ' trades in ' + Math.round(days) + ' days: about ' + (T.length / days * 7).toFixed(1) + ' a week, ' + Math.round(T.length / days * 30.4) + ' a month.', next: ['How many trades do I need?', 'Best hours'] };
    if (topic === 'sharpe') { if (!a.sd) return { text: 'Too few trades for that.', next: [] }; var py = T.length / days * 365; return { text: 'Per trade: ' + String(num(a.mean / a.sd)).replace('-', '−') + ' (average ÷ spread). Over a year at this pace: about ' + String(num(a.mean / a.sd * Math.sqrt(py))).replace('-', '−') + ', from ' + Math.round(py) + ' trades a year.\nBuilt from trade results, so it is not directly comparable with a fund’s daily figure.', next: ['Is it luck?', 'Robustness check'] }; }
    if (topic === 'lucky') { var tp = T.slice().sort(function (p, q3) { return q3.R - p.R; }), t3 = tp.slice(0, 3), t10 = tp.slice(0, Math.max(1, Math.round(T.length / 10))); return { text: 'In all: ' + R(a.total) + '. Without the best trade: ' + R(a.total - tp[0].R) + '. Without the best three: ' + R(a.total - sum(t3)) + '. Without the best tenth (' + t10.length + '): ' + R(a.total - sum(t10)) + '.\n' + (a.total <= 0 ? 'It loses even with them.' : a.total - sum(t3) <= 0 ? 'So yes: it rests on a few trades.' : 'It does not hang on one or three trades. Nearly every rule loses without its best tenth.'), next: ['Is it luck?', 'Robustness check'] }; }
    return null;
  }
  function trade(r, n) {
    var t = r.trades[n - 1]; if (!t) return { text: 'There is no trade ' + n + '; the last test has ' + r.trades.length + '.', next: [] };
    var when = function (i, x) { var s = Number.isFinite(x) ? x : r.bars && r.bars[i] ? r.bars[i].time : null; return s ? iso(s).slice(0, 16).replace('T', ' ') + ' UTC' : ''; }, p = function (v) { return Number.isFinite(v) ? Number(v.toPrecision(7)) : '–'; }, end = { stop: 'the stop was hit', target: 'the target was hit', time: 'the time limit ran out', end: 'the candles ended', trail: 'the trailing stop was hit', be: 'the break-even stop was hit' }[t.why] || t.why, tx = 'Trade ' + n + ': ' + (t.dir > 0 ? 'buy' : 'sell') + ' at ' + p(t.entry) + ' on ' + when(t.i, t.t0) + '.\n' + (t.read ? 'Why it entered: ' + t.read + '.\n' : '') + 'Stop ' + p(t.stop) + ', target ' + p(t.target) + '. It closed at ' + p(t.exit) + ' on ' + when(t.j, t.t1) + ' because ' + end + ': ' + R(t.R) + '.';
    if (r.bars && t.dir && Number.isFinite(t.entry) && Number.isFinite(t.stop)) { var best = 0, rk = Math.abs(t.entry - t.stop); for (var i = t.i; i < t.j; i++) if (r.bars[i]) best = Math.max(best, t.dir > 0 ? r.bars[i].high - t.entry : t.entry - r.bars[i].low); if (rk && t.R <= 0) tx += '\nBefore its last candle it was ' + (best / rk < 0.25 ? 'never really in profit' : 'up to ' + R(best / rk) + ' in profit') + '. One losing trade is not a fault in the rule.'; }
    return { text: tx, next: ['show trade ' + n, 'Why did it lose?'] };
  }
  function slice(r, f, tried) {
    var at = function (t) { return Number.isFinite(t.t0) ? t.t0 : r.bars && r.bars[t.i] ? r.bars[t.i].time : NaN; }, T = r.trades.filter(function (t) { return Number.isFinite(t.R); }); if (!T.length) return { text: 'That test has no trades to filter.', next: [] };
    if (!f.dir && T.some(function (t) { return !Number.isFinite(at(t)); })) return { text: 'This test did not record when its trades opened, so I can’t filter by time.', next: [] };
    if ((f.hours || f.sessions) && /^\d+d$/.test(r.frame)) return { text: 'Daily candles all open at the same hour, so a session filter means nothing here. Use 4h or lower.', next: ['Which timeframe is best'] };
    var K = T.filter(function (t) { return keep(f, t, at(t)); }), X = T.filter(function (t) { return K.indexOf(t) < 0; }), s = function (l) { return ST.stats(l.map(function (t) { return t.R; })); }, cut = r.cut, y = { stats: s(K), outSample: s(K.filter(function (t) { return cut != null && t.i >= cut; })), requestedBars: r.requestedBars };
    if (!K.length) return { text: f.label.charAt(0).toUpperCase() + f.label.slice(1) + ': no trades left.', next: [] };
    var j = A.judge(y, tried), b = r.stats, e = y.stats;
    return { text: 'The last test, ' + f.label + ':\n' + A.headline(y) + '\nBefore: ' + b.n + ' trades, ' + R(b.mean) + ' a trade. The ' + X.length + ' left out made ' + (X.length ? R(sum(X) / X.length) + ' a trade' : 'nothing') + '.\nVerdict: ' + (e.mean > b.mean && b.mean !== e.mean && j.level !== 'promising' ? 'better on paper, but choosing it after seeing the trades makes it look good. ' : '') + j.line + '\nThis filters the trades already taken; in a real run, skipping one can let another in. Your setup is unchanged.', next: ['Best hours', 'Robustness check'] };
  }

  // ---- reading the request ----
  var VOCAB = ('test backtest compare improve optimise breakout engulfing failure liquidity sweep bollinger average averages cross moving nasdaq silver gold market timeframe strategy strategies target targets stop stops trailing risk daily hourly minute minutes hour hours candles since best worst longs shorts buys sells only london session monday tuesday wednesday thursday friday fridays random robustness challenge month monthly euro cable crude with without').split(' ');
  var REAL = new Set('sold hold told bold cold goals goal rest most cost costs both past last lost list best west nest text them then than when what chart start stock stocks great trend trends rate rates work works wide wise tests tested mouth moth loss long short right night might light sight eight fight tight sweet sleep steep wish hours ours your four house horse with worth worse words word minus month'.split(' '));
  function near(a, b) { if (Math.abs(a.length - b.length) > 1 || a[0] !== b[0]) return false; if (a.length === b.length) { var d = []; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) d.push(i); return d.length === 1 || d.length === 2 && d[1] === d[0] + 1 && a[d[0]] === b[d[1]] && a[d[1]] === b[d[0]]; } var s = a.length < b.length ? a : b, l = s === a ? b : a, k = 0; while (k < s.length && s[k] === l[k]) k++; return s.slice(k) === l.slice(k + 1); }
  function spell(q) { var fixed = []; var out = q.replace(/[a-z]{4,}/gi, function (w) { var x = w.toLowerCase(); if (REAL.has(x) || A.FILLER.has(x) || VOCAB.indexOf(x) >= 0) return w; var c = VOCAB.filter(function (v) { return v.length >= 4 && near(x, v); }); if (c.length !== 1) return w; fixed.push('“' + w + '” as “' + c[0] + '”'); return c[0]; }); return fixed.length ? { text: out, fixed: fixed } : null; }
  var block = function (bad, rest, u) { return { kind: 'blocked', bad: bad || [], rest: rest || [], understood: u || '' }; };

  function one(raw, cur) {
    var q = clean(raw).toLowerCase(), m, x; if (!q) return null; cur = cur || {};
    q = q.replace(/^(?:and|also|now|ok|okay|so|hey|please|can you|could you|would you|i want to|i want you to|let's|lets)\s+(?=\w)/, '').replace(/^please /, '');
    if (/\b(?:pine|python|script|code|indicator|chart layout)\b/.test(q)) return null;
    if ((m = /^(?:save|store) (?:this|it|that|the|my)?(?: current)?(?: setup| strategy| test| rule)?,? ?(?:as|called|named|under) (.{1,60})$/i.exec(clean(raw)))) return { kind: 'save', name: m[1] };
    if (/^(?:undo(?: that| it| this)?|go back(?: to (?:the )?(?:previous|last|old) (?:setup|settings))?|(?:restore|back to) (?:the )?(?:previous|last|old) (?:setup|settings))$/.test(q)) return { kind: 'undo' };
    if (/^(?:what (?:did|have) (?:i|we) (?:test|tested|try|tried|run)(?: so far| today)?|(?:show |list )?(?:my|all my) (?:tests|runs)(?: so far)?|(?:test|run) history|which (?:of (?:my|the) )?(?:tests?|runs?) (?:was|is|were|did) (?:the )?best|(?:my )?best (?:test|run) so far)$/.test(q)) return { kind: 'history' };
    if (/^(?:compare|how does) (?:this|it)(?: test| run)? (?:compare )?(?:with|to|against) (?:the |my )?(?:last|previous) (?:test|run|one)$|^what changed(?: since (?:the )?last (?:test|run))?$/.test(q)) return { kind: 'previous' };
    if ((m = /^(?:why (?:did|does) |explain |describe |tell me about |what happened (?:in|with|on) )trade (?:number |no\.? |#)?(\d+)\b.{0,20}$/.exec(q))) return { kind: 'trade', n: +m[1] };
    if (/^(?:show|open|replay)(?: me)? (?:the |my )?(worst|best|biggest) (?:trade|loss|win|loser|winner)(?: on (?:the )?chart)?$/.test(q)) return { kind: 'showTrade', best: /best|win/.test(q) && !/loss|loser/.test(q) };
    if ((m = /^(?:what if |try |test (?:it )?with )?(?:the |my )?(?:costs?|fees?) (?:were|was|are|is|of|at|to)? ?(\d+(?:\.\d+)?) ?%?$/.exec(q))) return +m[1] <= 100 ? { kind: 'test', set: { costPct: +m[1] }, notes: ['costs are a share of the risk on each trade'] } : block(['costs must be 100% or less']);
    if ((m = /^(?:show|open|replay)(?: me)? (?:the )?trade (?:number |no\.? |#)?(\d+)(?: on (?:the )?chart)?$/.exec(q))) return { kind: 'showTrade', n: +m[1] };
    // relative changes, worked out from the current settings
    if ((m = /^(?:what if (?:i |we )?|try |use |with |now |test (?:it )?with )?(half|halve|double|twice|triple)(?:d)?(?: of)?(?: the| my)? (risk|stop|target|costs?|size)(?: size| loss)?$/.exec(q)) || (m = /^(?:stress test|test|try)(?: it| this)?(?: with| at| using)? (half|double|twice|triple)(?: the)? (risk|stop|target|costs?|size)$/.exec(q))) {
      var key = { risk: 'riskPct', size: 'riskPct', stop: 'stopK', target: 'targetR', cost: 'costPct', costs: 'costPct' }[m[2]], f = /hal/.test(m[1]) ? 0.5 : m[1] === 'triple' ? 3 : 2, was = cur[key], lim = { riskPct: [0.1, 5], stopK: [0.3, 10], targetR: [0.3, 20], costPct: [0, 100] }[key]; if (!Number.isFinite(+was)) return null;
      var to = num(was * f); if (to < lim[0] || to > lim[1]) return block(['that would set the ' + m[2] + ' to ' + to + ', outside ' + lim[0] + ' to ' + lim[1]]); x = {}; x[key] = to; return { kind: 'test', set: x, notes: [m[2] + ' from ' + was + ' to ' + to] };
    }
    if ((m = /^(?:make (?:the )?|use (?:a )?|try (?:a )?|with (?:a )?)?(tighter|smaller|closer|wider|bigger|larger|further) (stop|target)$/.exec(q)) || (m = /^make (?:the )?(stop|target) (tighter|smaller|closer|wider|bigger|larger|further)$/.exec(q) ) ) { var a1 = m[1], a2 = m[2]; if (/stop|target/.test(a1)) { var tmp = a1; a1 = a2; a2 = tmp; } var ky = a2 === 'stop' ? 'stopK' : 'targetR'; if (!Number.isFinite(+cur[ky])) return null; x = {}; x[ky] = num(Math.max(0.3, cur[ky] * (/tight|small|clos/.test(a1) ? 0.75 : 1.5))); return { kind: 'test', set: x, notes: [a2 + ' from ' + cur[ky] + ' to ' + x[ky]] }; }
    if ((m = /^(?:compare|and compare|how does it compare)(?: it| this| that)? (?:with|to|against) (.+)$/.exec(q))) { x = A.read(m[1]); if (!x.rest.length && !x.bad.length && !Object.keys(x.set).length && x.markets.length + x.frames.length + x.rules.length) return { kind: 'compare', withCurrent: true, markets: x.markets, frames: x.frames, rules: x.rules, params: x.params, set: {}, notes: x.notes }; }
    if ((m = /^(?:find|give|show|suggest|recommend|search for)(?: me)? (?:a |an |the |some )?(?:best |good |profitable |working |winning )*(?:strateg(?:y|ies)|rule|system|setup|edge)\b(.*)$/.exec(q))) { x = A.read(m[1].replace(/\b(?:that|which) (?:actually )?(?:works?|makes? money|is profitable|wins?)\b/, ' ')); if (!x.bad.length && !x.rest.length) { var few = x.markets.length > 1; return { kind: 'compare', find: true, markets: x.markets, frames: x.frames.length ? x.frames : few ? [] : ['15m', '1h', '4h'], rules: x.rules.length > 1 ? x.rules : x.markets.length > 1 ? ['cross', 'rsi', 'macd', 'bb', 'donch', 'engulf', 'engulffail', 'sweep'] : Object.keys(A.LABEL).filter(function (k) { return k !== 'sequence'; }), params: x.params, set: x.set, notes: x.notes }; } }
    // questions first (none of them names a rule or a market)
    var rd = A.read(q), named = rd.rules.length + rd.markets.length + rd.frames.length > 0 && !/\b(?:prop|challenge|ftmo|chance|month|daily|recover|expect|average (?:win|loss|winner|loser|hold\w*|duration))\b/.test(q);
    var c = comboOf(q); if (c) return c.blocked ? block(c.blocked.bad, c.blocked.rest) : c;
    if (!named) { if (/^(?:would|what if|how would|how did|did|does|is|was|only|show).*\b(?:only )?(?:took|take|traded|trade|kept|did) (?:only )?(?:the )?(longs?|buys?|sells?|shorts?)\b/.test(q)) { var dn = /(sells?|shorts?)$/.test(q.replace(/ only$/, '')); return { kind: 'slice', f: { dir: dn ? -1 : 1, label: dn ? 'only sells' : 'only buys' } }; } for (var i = 0; i < ASK.length; i++) if (ASK[i][1].test(q)) return { kind: 'stat', topic: ASK[i][0], v: numbers(q) }; }
    var fl = filterOf(q); if (fl) {
      var left = fl.rest.replace(/^(?:what (?:would happen|happens|if)|how (?:would|does|did) it (?:do|look)|show|try(?: it)?|test it|and|what if)(?: (?:i|we|it|if|to))*$/, '').replace(/^(?:what (?:would happen|if)|how (?:would|does) it (?:do|look))(?: (?:i|we|if))*\s*/, '').replace(/^(?:trades?|trading|session|it|i|we)$/, '');
      if (!left) return { kind: 'slice', f: fl }; var t = A.parse(left); if (t && t.kind === 'test') return { kind: 'steps', steps: [t, { kind: 'slice', f: fl }] }; if (t && t.kind === 'blocked') return t; return block([], [left]);
    }
    var tn = tuneOf(q); if (tn && !/^(?:optimi[sz]e|improve)(?: it| this| the (?:strategy|rule))?$/.test(q)) { x = A.read(tn.rest); if (x.rest.length || x.bad.length) return block(x.bad, x.rest); if (x.markets.length > 1 || x.frames.length > 1 || x.rules.length > 1) return block(['I tune one rule on one market and timeframe at a time']); return { kind: 'tune', axes: tn.axes, whole: tn.whole, set: pack(x, x.rules[0]), notes: x.notes }; }
    if ((m = /^(?:the )?same(?: thing| test)?,? (?:but |on |for |with )+(.+)$/.exec(q))) return A.parse('test it with ' + m[1]);
    return A.parse(raw);
  }
  // -> null, or a list of steps. Every step of a chain must be understood before the first one runs.
  function plan(text, cur) {
    var raw = String(text || '').trim(); if (!raw || raw.length > 500 || /;/.test(raw)) return null;
    var pieces = raw.split(/\s*(?:,|\.)?\s+(?:and\s+)?(?:then|after that|afterwards)\s+/i).map(clean).filter(Boolean); if (pieces.length > 5) return [block(['I do up to 5 steps in one go'])];
    var steps = [], c = Object.assign({}, cur || {});
    for (var i = 0; i < pieces.length; i++) {
      var s = one(pieces[i], c), note = '';
      if (!s || s.kind === 'blocked') { var fix = spell(pieces[i]), t = fix && one(fix.text, c); if (t && t.kind !== 'blocked') { s = t; note = 'I read ' + fix.fixed.join(' and '); } }
      if (!s && pieces.length > 1 && /^(?:run|start)(?: (?:the|a))? (?:back)?test$/i.test(pieces[i])) s = { kind: 'test', set: {}, notes: [], same: true };
      if (!s) return pieces.length > 1 ? [block([], [pieces[i]])] : null;
      if (s.kind === 'blocked') return [s];
      if (note) s = Object.assign({}, s, { notes: (s.notes || []).concat([note]), spelled: note });
      steps = steps.concat(s.kind === 'steps' ? s.steps : [s]);
      if (s.set) Object.assign(c, s.set);
    }
    return steps;
  }
  function history(log, tried) {
    tried = Math.max(log.length, tried || 0);
    if (!log.length) return { text: 'Nothing tested in this tab yet.', next: ['Which rule is best'] };
    var L = log.slice().sort(function (a, b) { return b.r.stats.n >= 30 && a.r.stats.n < 30 ? 1 : a.r.stats.n >= 30 && b.r.stats.n < 30 ? -1 : (b.r.stats.mean || 0) - (a.r.stats.mean || 0); }), b = L[0], j = A.judge(b.r, tried);
    return { text: log.length + ' test' + (log.length === 1 ? '' : 's') + ' in this tab, best average first (under 30 trades last):\n' + L.slice(0, 8).map(function (x, i) { var s = x.r.stats, o = x.r.outSample; return (i + 1) + '. ' + x.label + ': ' + (s.n ? R(s.mean) + ' a trade, ' + s.n + ' trades' + (o && o.n ? ', held back ' + R(o.mean) : '') : 'no trades'); }).join('\n') + (L.length > 8 ? '\n… and ' + (L.length - 8) + ' more.' : '') + '\nVerdict on the first, counting ' + tried + ' version' + (tried === 1 ? '' : 's') + ' tried: ' + j.line, next: ['Robustness check', 'Which market is best'] };
  }
  function previous(log) {
    if (log.length < 2) return { text: 'There is only ' + log.length + ' test in this tab, so nothing to compare it with yet.', next: [] };
    var b = log[log.length - 1], a = log[log.length - 2], x = a.r.stats, y = b.r.stats, line = function (n, t) { return n + ': ' + t.label + '\n   ' + (A.headline(t.r) || 'no trades'); }, se = x.sd && y.sd ? Math.sqrt(x.sd * x.sd / x.n + y.sd * y.sd / y.n) : 0, z = se ? (y.mean - x.mean) / se : 0;
    return { text: line('Before', a) + '\n' + line('Now', b) + (x.n && y.n ? '\nThe average moved ' + R(y.mean - x.mean) + ' a trade. ' + (Math.abs(z) < 2 ? 'That is within normal noise, so it does not show that one is better.' : 'That is more than noise usually gives.') : ''), next: ['Robustness check', 'Improve it'] };
  }
  var api = Object.freeze({ plan: plan, one: one, tuneAxes: tuneAxes, tune: tune, combo: combo, comboText: comboText, stat: stat, robust: robust, trade: trade, slice: slice, history: history, previous: previous, versusRandom: versusRandom });
  if (node) module.exports = api; else root.AstraeaDeep = api;
})(typeof window !== 'undefined' ? window : this);
