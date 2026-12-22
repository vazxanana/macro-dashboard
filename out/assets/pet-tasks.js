/* The pet's tasks (22 Dec 2026, owner: "he must be like a real personal assistant that can do tasks inside the website"): open a
   chart, set a price alert or a reminder, keep a to-do list, change the look, go to a page, remember the account size and risk,
   do sums. Several in one sentence ("open gold 15m and remind me in 10 minutes"). Everything stays on this device; no language model,
   no cost. It never places, changes or cancels an order, and never touches a trade rule or another member.
   plan() is pure; run() and tick() take their world as an argument, so tests/pet-tasks.test.mjs runs them offline. */
(function (root) {
  'use strict';
  var D = typeof module !== 'undefined' && module.exports ? require('./pet-desk.js') : root.AureumPetDesk;
  if (!D) return;
  var TF_NAME = { '1m': '1-minute', '5m': '5-minute', '15m': '15-minute', '30m': '30-minute', '1h': '1-hour', '4h': '4-hour', '1d': 'daily', '1w': 'weekly' };
  function frameIn(q) {
    var m;
    if ((m = /\b(1|5|15|30) ?-?(?:m|min|mins|minute)s?\b/.exec(q)) || (m = /\bm(1|5|15|30)\b/.exec(q))) return m[1] + 'm';
    if ((m = /\b(1|4) ?-?(?:h|hr|hour)s?\b/.exec(q)) || (m = /\bh(1|4)\b/.exec(q))) return m[1] + 'h';
    if (/\b(daily|d1|1d)\b/.test(q)) return '1d';
    if (/\b(weekly|w1|1w)\b/.test(q)) return '1w';
    return /\bhourly\b/.test(q) ? '1h' : null;
  }
  var toNum = function (s) { var m = /^([\d.]+)(k|m)?$/i.exec(String(s).replace(/[,$]/g, '')); return m ? +m[1] * (/k/i.test(m[2] || '') ? 1e3 : /m/i.test(m[2] || '') ? 1e6 : 1) : NaN; };
  var minutes = function (n, unit) { return +n * (/^d/.test(unit) ? 1440 : /^h/.test(unit) ? 60 : 1); };
  var PLACES = { journal: ['/#journal', 'your journal'], obsidian: ['/#obsidian', 'Obsidian'], profile: ['/#profile', 'your profile'], settings: ['/#profile', 'your profile'],
    calendar: ['/#council/calendar', 'the calendar'], 'this week': ['/#council/week', 'This week'], 'all trades': ['/#council/trades', 'all trades'], 'trade history': ['/#council/trades', 'all trades'],
    council: ['/#council', 'the council'], users: ['/#users', 'the Users page'] };
  var TINTS = /^(?:set |change |make )?(?:the )?(?:site |accent )?(?:colou?r|tint)(?: to| it)? (sage|gold|blue|lilac|rose|red|pure black|pitch black|black|teal|copper|olive|plum|indigo|slate)$|^(?:make (?:it|the site) )(sage|gold|blue|lilac|rose|red|pure black|pitch black|black|teal|copper|olive|plum|indigo|slate)$/;

  // an expression of numbers and + - * / ( ), read without eval
  function sum(text) {
    var s = text.replace(/,/g, '').replace(/×|x(?= ?\d)/g, '*').replace(/÷/g, '/').replace(/([\d.]+) ?% of ?/g, '($1/100)*').replace(/\s+/g, ''), i = 0;
    if (!/^[\d.()+\-*/]+$/.test(s) || !/\d\)?[+\-*/]\(?-?[\d.]/.test(s)) return null;
    var atom = function () { if (s[i] === '-') { i++; return -atom(); } if (s[i] === '(') { i++; var v = add(); if (s[i++] !== ')') throw 0; return v; } var m = /^\d*\.?\d+/.exec(s.slice(i)); if (!m) throw 0; i += m[0].length; return +m[0]; };
    var mul = function () { var v = atom(); while (s[i] === '*' || s[i] === '/') v = s[i++] === '*' ? v * atom() : v / atom(); return v; };
    var add = function () { var v = mul(); while (s[i] === '+' || s[i] === '-') v = s[i++] === '+' ? v + mul() : v - mul(); return v; };
    try { var out = add(); return i === s.length && isFinite(out) ? Math.round(out * 1e8) / 1e8 : null; } catch (e) { return null; }
  }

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
      if ((m = /(\d+) ?(min|mins|minutes?|m|h|hrs?|hours?|days?)\b ?before (?:the )?(?:next )?(news|release|event|cpi|nfp|fomc|pce|ppi|gdp)/i.exec(rest))) { out.before = minutes(m[1], m[2].toLowerCase()); out.key = /news|release|event/i.test(m[3]) ? null : m[3].toLowerCase(); strip(m[0]); }
      else if ((m = /(?:\bin |^)?(\d+) ?(min|mins|minutes?|h|hrs?|hours?|days?)\b(?: from now| time)?/i.exec(rest))) { out.in = minutes(m[1], m[2].toLowerCase()); strip(m[0]); }
      else if ((m = /\bat (\d{1,2})(?::(\d\d))? ?(am|pm)?\b/i.exec(rest))) {
        var h = +m[1]; if (/pm/i.test(m[3] || '') && h < 12) h += 12; if (/am/i.test(m[3] || '') && h === 12) h = 0;
        if (h > 23 || +(m[2] || 0) > 59) return { do: 'remindwhen' };
        out.at = [h, +(m[2] || 0)]; strip(m[0]);
      } else return { do: 'remindwhen' };
      if (/\btomorrow\b/i.test(rest)) { out.tomorrow = true; strip(/\btomorrow\b/i); }
      out.text = rest.replace(/^(?:to|about|that|:|-)\s+/i, '').trim();
      return out;
    }

    // price alerts
    if (/^(?:show |list )?(?:me )?(?:my )?(?:price )?alerts$/.test(q)) return { do: 'alerts' };
    if (/^(?:cancel|delete|remove|clear) (?:my |the |all )?(?:price )?alerts?$/.test(q)) return { do: 'unalert', market: market };
    if (/^(?:(?:set|add|make|create) (?:an? )?(?:price )?alert|(?:alert|tell|notify|warn|ping) me (?:when|if|once|at))\b/.test(q)) {
      // the price is the last number that is not part of a market's name (US30, NAS100)
      n = q.replace(/\b(?:us30|nas ?100|de40|ger40|jp225|uk100|spx500|us500|us100|s&p ?500)\b/g, ' ').match(/\d[\d,]*(?:\.\d+)?k?/g);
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
    if ((m = /^(?:my )?(?:account|balance|equity)(?: size)? (?:is |= ?)?\$? ?([\d,.]+[km]?)$/.exec(q))) return { do: 'account', value: toNum(m[1]) };
    if ((m = /^(?:my risk(?: per trade)? is|i risk|risk) ([\d.]+) ?%(?: (?:a|per) trade)?$/.exec(q))) return { do: 'riskpct', value: +m[1] };
    if (/^forget (?:my )?(?:account|risk|sizing)$/.test(q)) return { do: 'forget' };

    // the look
    if ((m = /^(?:(?:switch|change|go|turn)(?: (?:to|on))? )?(?:the )?(dark|light) (?:mode|theme)(?: on)?$|^(?:switch|go) (dark|light)$/.exec(q))) return { do: 'theme', value: m[1] || m[2] };
    if (/^(?:(?:switch|change|turn|go)(?: to| on)? )?(?:the )?deep ?water(?: theme| look| on)?$|^turn on (?:the )?deep ?water$/.test(q)) return { do: 'look', value: 'deep' };
    if (/^(?:(?:switch|change|go)(?: back)?(?: to)? )?(?:the )?(?:standard|normal|aureum|old) (?:look|theme)$|^(?:turn off )?deep ?water off$|^turn off (?:the )?deep ?water$/.test(q)) return { do: 'look', value: 'standard' };
    if ((m = TINTS.exec(q))) return { do: 'tint', value: /^(?:pure|pitch) /.test(m[1] || m[2]) ? 'pure' : m[1] || m[2] };
    if ((m = /^(?:(?:switch|change|go)(?: to)? )?(?:the )?(full|simple) (?:phone )?view$/.exec(q))) return { do: 'view', value: m[1] };

    // places on the Desk (the other pages are the companion's own navigation)
    if ((m = /^(?:open|go to|take me to|show me|show) (?:the |my )?(journal|obsidian|profile|settings|calendar|this week|all trades|trade history|council|users)(?: page)?$/.exec(q))) return { do: 'go', to: m[1] };

    // a chart
    var frame = frameIn(q);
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

  // one sentence, one or several tasks; a sentence only splits when every part is a task of its own
  function plan(text, last) {
    var whole = String(text || ''), parts = whole.split(/\s*(?:;|, and then| and then| then| and also| and(?= (?:remind|alert|tell me when|open|show|add|note|set|switch|turn)))\s+/i).filter(Boolean);
    if (parts.length > 1 && parts.length <= 4) {
      var memory = last, steps = parts.map(function (p) { var s = one(p, memory); if (s && s.market) memory = { market: s.market }; return s; });
      if (steps.every(Boolean)) return steps;
    }
    var s = one(whole, last);
    return s ? [s] : null;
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
      case 'remind': {
        var at, what = s.text;
        if (s.in) at = now + s.in * 6e4;
        else if (s.at) { var d = new Date(now); d.setHours(s.at[0], s.at[1], 0, 0); if (s.tomorrow || d.getTime() <= now) d.setDate(d.getDate() + 1); at = d.getTime(); }
        else {
          var ev = ((await env.events()) || []).filter(function (e) { return Date.parse(e.at) - s.before * 6e4 > now && (!s.key || new RegExp({ nfp: 'non-farm|nonfarm', fomc: 'fomc|federal funds' }[s.key] || s.key, 'i').test(e.key)); })
            .sort(function (a, b) { return Date.parse(a.at) - Date.parse(b.at); })[0];
          if (!ev) return { text: 'I see no upcoming release like that on the desk’s calendar, so no reminder was set.' };
          at = Date.parse(ev.at) - s.before * 6e4; what = what || String(ev.key).split('|').join(' ') + ' in ' + s.before + ' minutes';
        }
        if (mem.reminders.length >= 30) return { text: 'You already have 30 reminders. Cancel one first.' };
        mem.reminders.push({ at: at, text: (what || 'Your reminder').slice(0, 200) }); mem.reminders.sort(function (a, b) { return a.at - b.at; }); keep();
        return { text: 'Reminder set for ' + when(at, now) + ': ' + (what || 'your reminder') + '. It shows while a page of the site is open on this device.' };
      }
      case 'reminders': return { text: mem.reminders.length ? 'Your reminders:\n' + mem.reminders.map(function (r, i) { return '• ' + (i + 1) + '. ' + when(r.at, now) + ' · ' + r.text; }).join('\n') : 'You have no reminders.' };
      case 'unremind': {
        if (s.n != null && !mem.reminders[s.n - 1]) return { text: 'There is no reminder ' + s.n + '.' };
        var gone = s.n != null ? mem.reminders.splice(s.n - 1, 1).length : mem.reminders.splice(0).length; keep();
        return { text: gone ? 'Cancelled ' + gone + (gone === 1 ? ' reminder.' : ' reminders.') : 'You have no reminders.' };
      }
      case 'alerthow': return { text: 'Which market and price? For example “alert me when gold drops below 3,550”.' };
      case 'alert': {
        var a = env.alerts(), price = await env.price(s.market), dir = s.dir || (price != null ? (s.price >= price ? 'a' : 'b') : null);
        if (!(s.price > 0) || !dir) return { text: 'I couldn’t read the price of ' + name(s.market) + ', so say “above” or “below”.' };
        if (price != null && (dir === 'a' ? price >= s.price : price <= s.price)) return { text: name(s.market) + ' is already ' + (dir === 'a' ? 'above ' : 'below ') + px(s.market, s.price) + ' (now ' + px(s.market, price) + '), so I set no alert.' };
        if (a.length >= 20) return { text: 'You already have 20 alerts. Clear some first.' };
        a.push({ k: s.market, d: dir, p: s.price, id: s.market + dir + s.price + '-' + now }); env.saveAlerts(a);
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
      case 'look': return { text: s.value === 'deep' ? 'Switching to Deep water.' : 'Back to the standard look.', after: function () { env.look(s.value); } };
      case 'tint': env.tint(s.value); return { text: 'The site’s colour is now ' + (s.value === 'pure' ? 'pure black' : s.value) + '.' };
      case 'view': env.view(s.value); return { text: s.value === 'full' ? 'Phone view set to full.' : 'Phone view set to simple.' };
      case 'go': { var p = PLACES[s.to]; return env.canGo(p[0]) ? { text: 'Opening ' + p[1] + '.', go: p[0] } : { text: 'That page isn’t available to this account.' }; }
      case 'chart': {
        var here = await env.chart(s.market, s.frame);
        if (here) return { text: here };
        var k = s.market || 'xau';
        return { text: 'Opening the ' + (s.frame ? TF_NAME[s.frame] + ' ' : '') + name(k) + ' chart.', go: '/pro?s=' + k + (s.frame ? '&tf=' + s.frame : '') };
      }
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
  var BEFORE = null, KEEPS = /^(remind|unremind|alert|unalert|note|unnote|account|riskpct|forget)$/, same = function (a, b) { return JSON.stringify(a) === JSON.stringify(b); };
  var wait = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };
  function checked(env) {
    var w = Object.create(env);
    w.save = function (m) { env.save(m); if (!same(env.load(), m)) throw Error('kept'); };
    w.saveAlerts = function (a) { env.saveAlerts(a); if (!same(env.alerts(), a)) throw Error('kept'); };
    w.price = async function (k) { var p = await env.price(k); if (p == null) { await (env.wait || wait)(900); p = await env.price(k); } return p; };
    return w;
  }
  async function safely(s, env) {
    var mem = env.load(), alerts = env.alerts();
    if (s.do === 'undo') {
      if (!BEFORE) return { text: 'There is nothing to undo. I can take back the last reminder, alert, list or sizing change of this visit.' };
      var b = BEFORE; try { env.save(b.mem); env.saveAlerts(b.alerts); } catch (e) { return { text: 'That could not be undone: this browser is not keeping changes right now.' }; }
      BEFORE = null; return { text: 'Undone. Your reminders, alerts and list are as they were before that.' };
    }
    try {
      var r = await step(s, env);
      if ((s.do === 'theme' || s.do === 'tint' || s.do === 'view') && env.shows && !env.shows(s.do, s.value)) return { text: 'I tried to change that, but the page did not take it. Try again after a reload.' };
      if (KEEPS.test(s.do) && (!same(mem, env.load()) || !same(alerts, env.alerts()))) BEFORE = { mem: mem, alerts: alerts };
      return r;
    } catch (e) {
      return { text: KEEPS.test(s.do) ? 'Not done: this browser did not keep it. Its storage may be full or switched off (a private window does that).' : s.do === 'chart' ? 'The chart did not change. Try again, or pick the market on the toolbar.' : 'That did not work. Nothing was changed.' };
    }
  }
  async function run(steps, env) {
    var lines = [], go = null, after = null, w = checked(env);
    for (var i = 0; i < steps.length; i++) { var r = await safely(steps[i], w); lines.push(r.text); go = r.go || go; after = r.after || after; }
    return { text: lines.join('\n'), go: go, after: after };
  }
  // what has come due: reminders (removed once shown) and price alerts (removed once hit)
  async function tick(env, watchAlerts) {
    var now = env.now(), mem = env.load(), out = [];
    var due = (mem.reminders || []).filter(function (r) { return r.at <= now; });
    if (due.length) { BEFORE = null; mem.reminders = mem.reminders.filter(function (r) { return r.at > now; }); env.save(mem); due.forEach(function (r) { out.push({ text: 'Reminder: ' + r.text }); }); }
    if (watchAlerts) {
      var list = env.alerts(), seen = {}, hit = [];
      for (var i = 0; i < list.length; i++) {
        var a = list[i]; if (!(a.k in seen)) seen[a.k] = await env.price(a.k);
        var p = seen[a.k]; if (p != null && (a.d === 'a' ? p >= a.p : p <= a.p)) { hit.push(a.id); out.push({ text: name(a.k) + ' is ' + (a.d === 'a' ? 'at or above ' : 'at or below ') + px(a.k, a.p) + ' (now ' + px(a.k, p) + ')' }); }
      }
      if (hit.length) BEFORE = null, env.saveAlerts(env.alerts().filter(function (x) { return hit.indexOf(x.id) < 0; }));
    }
    return out;
  }
  // a size question takes the remembered account and risk where it names none
  function fill(ask, mem) {
    if (ask && ask.intent === 'size' && !ask.cash) { if (!ask.account && mem.account) ask.account = mem.account; if (!ask.pct && mem.pct) ask.pct = mem.pct; }
    return ask;
  }

  var api = Object.freeze({ plan: plan, run: run, tick: tick, fill: fill, sum: sum });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AureumPetTasks = api;
})(typeof window !== 'undefined' ? window : this);
