// The morning page (24 Dec 2026, owner: improvement 10 of 10): the overnight moves, today's releases, what is open and the levels near the price, on
// one screen. Every number is read from the site's own feeds: candles (/md/bars), the council's calendar and headlines (/cdata), the member's
// linked cTrader accounts. Facts only: no direction is given. The functions above `if (typeof document` are pure (tests/morning.test.mjs).
(function (root) {
  'use strict';
  var MK = [['xau', 'Gold', 2], ['xag', 'Silver', 3], ['nas100', 'Nasdaq 100', 0], ['spx500', 'S&P 500', 0], ['eurusd', 'EUR/USD', 4], ['gbpusd', 'GBP/USD', 4], ['usdjpy', 'USD/JPY', 2], ['wtico', 'US oil', 2]];
  // the last 17:00 in New York before `now` (ms), in seconds: where the trading day ends
  function nyClose(now) {
    var f = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', hour: '2-digit', minute: '2-digit' }), H = Math.floor(now / 36e5) * 36e5;
    for (var i = 0; i < 26; i++) { var t = H - i * 36e5; if (/^17:00/.test(f.format(t))) return t / 1000; }
    return null;
  }
  // since that close (after a weekend: since the last candle before it): change, range and where the price stands in it
  function overnight(bars, now) {
    var c = nyClose(now), before = null, B = []; (bars || []).forEach(function (b) { if (b.time < c) before = b; else B.push(b); });
    if (!before) return null; var last = B.length ? B[B.length - 1] : before; if (!B.length) return { px: last.close, ch: 0, hi: null, lo: null, at: null, t: last.time, quiet: true };
    var hi = Math.max.apply(null, B.map(function (b) { return b.high; })), lo = Math.min.apply(null, B.map(function (b) { return b.low; }));
    return { px: last.close, ch: (last.close / before.close - 1) * 100, hi: hi, lo: lo, at: hi > lo ? (last.close - lo) / (hi - lo) : null, t: last.time, quiet: false };
  }
  // the usual day: the average high-to-low of the last 14 finished days, gaps included
  function usual(days) { var D = days.slice(-15), s = 0, n = 0; for (var i = 1; i < D.length; i++) { s += Math.max(D[i].high, D[i - 1].close) - Math.min(D[i].low, D[i - 1].close); n++; } return n >= 10 ? s / n : null; }
  var step = function (px) { var p = Math.pow(10, Math.floor(Math.log10(px))); return px / p >= 5 ? p / 10 : px / p >= 2 ? p / 20 : p / 40; };
  // yesterday's, this week's and last week's highs and lows, and the round numbers: the nearest above and the nearest below
  function levels(days, px, now) {
    var iso = function (t) { return new Date(t * 1000).toISOString().slice(0, 10); }, today = iso(now / 1000), D = days.filter(function (d) { var g = new Date(d.time * 1000).getUTCDay(); return g !== 0 && g !== 6; }), past = D.filter(function (d) { return iso(d.time) < today; }), L = [];
    var wk = function (t) { return Math.floor((t / 86400 + 3) / 7); }, W = wk(now / 1000), of = function (n) { return past.filter(function (d) { return wk(d.time) === n; }); };
    var add = function (B, name) { if (B.length) { L.push([Math.max.apply(null, B.map(function (b) { return b.high; })), name + ' high'], [Math.min.apply(null, B.map(function (b) { return b.low; })), name + ' low']); } };
    if (!past.length) return { up: null, down: null, atr: null };
    var y = past[past.length - 1], yd = Date.parse(today) / 864e5 - Math.floor(y.time / 86400); add([y], yd === 1 ? 'yesterday\'s' : new Date(y.time * 1000).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' }) + '\'s'); if (of(W).length > 1) add(of(W), 'this week\'s'); add(of(W - 1), 'last week\'s');
    var s = step(px), r = Math.floor(px / s) * s; L.push([r === px ? r - s : r, 'round number'], [r + s, 'round number']);
    var pick = function (up) { var C = L.filter(function (l) { return up ? l[0] > px : l[0] < px; }).sort(function (a, b) { return up ? a[0] - b[0] : b[0] - a[0]; }); return C.length ? { p: C[0][0], name: C[0][1] } : null; };
    return { up: pick(true), down: pick(false), atr: usual(past) };
  }
  // today's releases by the reader's own clock: high and medium impact, in order; null = the calendar was not read
  function today(cal, now) {
    if (!Array.isArray(cal) || !cal.length) return null; var a = new Date(now); a.setHours(0, 0, 0, 0); var b = new Date(a); b.setDate(b.getDate() + 1);
    return cal.filter(function (e) { return e && e.at * 1000 >= a && e.at * 1000 < b && /^(high|medium|holiday)$/i.test(e.impact || ''); }).sort(function (x, y) { return x.at - y.at || (/high/i.test(y.impact) - /high/i.test(x.impact)); });
  }
  // the day's bank holidays as one line
  function holidays(L) { var h = (L || []).filter(function (e) { return /holiday/i.test(e.impact); }).map(function (e) { return e.country; }); return h.filter(function (c, i) { return h.indexOf(c) === i; }); }
  // the calendar covers a week: an empty day may only be called empty when the file reaches it
  function covers(cal, now) { return Array.isArray(cal) && cal.some(function (e) { return e.at * 1000 >= now - 864e5; }); }
  var pure = { MK: MK, nyClose: nyClose, overnight: overnight, usual: usual, levels: levels, today: today, holidays: holidays, covers: covers, step: step };
  if (typeof module === 'object' && module.exports) { module.exports = pure; return; }
  root.mxMorning = pure; if (typeof document === 'undefined') return;

  var D = document, $ = function (i) { return D.getElementById(i); }, esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var fmt = function (v, d) { return (+v).toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d }); }, sign = function (v, t) { return (v > 0 ? '+' : v < 0 ? '\u2212' : '') + t; };
  var get = function (u, o) { return fetch(u, Object.assign({ credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined }, o)).then(function (r) { if (!r.ok) { var e = new Error(r.status); e.status = r.status; throw e; } return r.json(); }); };
  var hm = function (s) { return new Date(s * 1000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); }, ME = null, ROWS = {};
  function head() { var n = new Date(), h = n.getHours(); $('mo-h').textContent = (h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening') + (ME && ME.name ? ', ' + ME.name : ''); $('mo-d').textContent = n.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }); }

  function row(m) {
    var R = ROWS[m[0]], o = R && R.o, L = R && R.L, a = '<a href="/markets?s=' + m[0] + '">' + esc(m[1]) + '</a>';
    if (!R) return '<tr><th scope="row">' + a + '</th><td colspan="5" class="mut">Loading…</td></tr>'; if (!o) return '<tr><th scope="row">' + a + '</th><td colspan="5" class="mut">No prices just now</td></tr>';
    var lv = function (l) { return l ? '<b>' + fmt(l.p, m[2]) + '</b><small>' + esc(l.name) + (L.atr ? ' \u00b7 ' + Math.round(Math.abs(l.p - o.px) / L.atr * 100) + '% of a usual day' : '') + '</small>' : '<span class="mut">none near</span>'; };
    return '<tr><th scope="row">' + a + '</th><td class="n" data-l="Price"><b>' + fmt(o.px, m[2]) + '</b></td><td class="n ' + (o.ch > 0 ? 'up' : o.ch < 0 ? 'dn' : '') + '" data-l="Since the close">' + (o.quiet ? '<span class="mut">closed</span>' : sign(+o.ch.toFixed(2), Math.abs(o.ch).toFixed(2) + '%')) + '</td><td data-l="Overnight range">' + (o.hi == null ? '<span class="mut">\u2013</span>' :
      '<span class="mo-r" aria-hidden="true"><i style="left:' + Math.round((o.at == null ? 0.5 : o.at) * 100) + '%"></i></span><small>' + fmt(o.lo, m[2]) + ' to ' + fmt(o.hi, m[2]) + (L.atr ? ' \u00b7 ' + Math.round((o.hi - o.lo) / L.atr * 100) + '% of a usual day' : '') + '</small>') + '</td><td data-l="Next level above">' + lv(L.up) + '</td><td data-l="Next level below">' + lv(L.down) + '</td></tr>';
  }
  function drawRows() { $('mo-mk').innerHTML = MK.map(row).join(''); }
  var DAYS = {};
  function prices() {
    var now = Date.now(); return Promise.all(MK.map(function (m) { var k = m[0], day = new Date(now).toISOString().slice(0, 10);
      return Promise.all([get('/md/bars?sym=' + k + '&tf=15m&n=400'), DAYS[k] && DAYS[k].day === day ? DAYS[k].b : get('/md/bars?sym=' + k + '&tf=1d&n=40').then(function (j) { DAYS[k] = { day: day, b: j }; return j; })]).then(function (x) { var o = overnight(x[0].bars, now); ROWS[k] = { o: o, L: o ? levels(x[1].bars, o.px, now) : null }; }).catch(function () { if (!ROWS[k]) ROWS[k] = {}; else ROWS[k].old = true; }); })).then(function () { drawRows();
      var c = nyClose(now), at = Math.max.apply(null, [0].concat(MK.map(function (m) { var o = ROWS[m[0]] && ROWS[m[0]].o; return o ? o.t : 0; }))), old = MK.some(function (m) { return ROWS[m[0]] && ROWS[m[0]].old; });
      $('mo-pn').textContent = 'Overnight counts from New York\'s 17:00 close (' + hm(c) + ' your time).' + (at && now / 1000 - at > 3600 ? ' The markets are closed: the last prices are from ' + new Date(at * 1000).toLocaleString('en-GB', { weekday: 'long', hour: '2-digit', minute: '2-digit' }) + '.' : '') + (old ? ' Some prices could not be refreshed and may be a few minutes old.' : ''); });
  }
  function calendar() {
    return get('/cdata/macro/cache.json').then(function (j) { return j.cal; }, function () { return null; }).then(function (cal) {
      var now = Date.now(), T = today(cal, now), H = holidays(T), L = T && T.filter(function (e) { return !/holiday/i.test(e.impact); }), next = false;
      $('mo-cal').innerHTML = !L || !covers(cal, now) ? '<li class="mut">The calendar could not be read just now, so a release may be close. Check it before a trade.</li>' : (!L.length ? '<li class="mut">No high or medium impact release today.</li>' : L.map(function (e) {
        var past = e.at * 1000 < now, nx = !past && !next; if (nx) next = true; var mins = Math.round((e.at * 1000 - now) / 6e4);
        return '<li class="' + (past ? 'past' : '') + (nx ? ' next' : '') + '"><time>' + hm(e.at) + '</time><span><b>' + esc(e.country) + ' ' + esc(e.title) + '</b><small>' + [/high/i.test(e.impact) ? 'High impact' : 'Medium impact', e.actual && 'came in at ' + esc(e.actual), e.forecast && 'forecast ' + esc(e.forecast), e.previous && 'before ' + esc(e.previous), nx && (mins < 60 ? 'in ' + Math.max(1, mins) + ' min' : 'in ' + Math.floor(mins / 60) + ' h ' + mins % 60 + ' min')].filter(Boolean).join(' \u00b7 ') + '</small></span></li>'; }).join('')) + (H.length ? '<li><small>Bank holiday today: ' + esc(H.join(', ')) + '. Thin trading.</small></li>' : '');
      return get('/cdata/macro/week-ahead.json').then(function (w) { var iso = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }), d = (w.days || []).find(function (x) { return x.day === iso; }), t = d && d.market && d.market.text; $('mo-hol').hidden = !t; $('mo-hol').textContent = t || ''; }).catch(function () {});
    });
  }
  function open() {
    var u = ME && ME.u, own = !!ME && (u === 'owner' || ME.role === 'owner'), can = own || !!(ME && ME.perms && ME.perms.obsidian === true), ses = null; try { ses = localStorage.getItem('ms-ct-sess-' + u); } catch (e) {}
    var ob = !can ? Promise.resolve('') : get('/cdata/obsidian/home.json').then(function (j) { var L = (j.records || []).filter(function (r) { return r.status === 'open'; });
      return '<h3>Obsidian, paper</h3>' + (L.length ? '<ul class="mo-l">' + L.map(function (r) { var k = r.market || 'xau', m = MK.find(function (x) { return x[0] === k; }), d = m ? m[2] : /jpy/.test(k) ? 3 : 5; return '<li><b>' + (r.side > 0 ? 'Buy ' : 'Sell ') + esc(m ? m[1] : /^[a-z]{6}$/.test(k) ? k.slice(0, 3).toUpperCase() + '/' + k.slice(3).toUpperCase() : k.toUpperCase()) + '</b><small>entry ' + fmt(r.entry, d) + ' \u00b7 stop ' + fmt(r.stop, d) + (r.target > 0 ? ' \u00b7 target ' + fmt(r.target, d) : ' \u00b7 no fixed target') + '</small>' + (typeof r.float === 'number' ? '<span class="n ' + (r.float > 0 ? 'up' : r.float < 0 ? 'dn' : '') + '">' + sign(r.float, Math.abs(r.float).toFixed(2) + ' R') + '</span>' : '') + '</li>'; }).join('') + '</ul>' : '<p class="mut">No trade is open.</p>'); }).catch(function () { return '<h3>Obsidian, paper</h3><p class="mut">The trades could not be read just now.</p>'; });
    var ct = !ses ? Promise.resolve('<p class="mut">Link your cTrader account in the <a href="/#journal">Journal</a> to see its open trades here.</p>') : get('/api/ctrader-link', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'balances', session: ses }) }).then(function (d) {
      var A = (d.accounts || []).filter(function (a) { return !a.error; }); if (d.linked === false || !A.length) return '<p class="mut">Link your cTrader account in the <a href="/#journal">Journal</a> to see its open trades here.</p>';
      return '<h3>Your cTrader accounts</h3><ul class="mo-l">' + A.map(function (a) { var f = a.floating; return '<li><b>' + (a.live ? 'Live' : 'Demo') + (a.login ? ' \u00b7' + esc(String(a.login).slice(-4)) : '') + '</b><small>' + (a.open ? a.open + ' open trade' + (a.open === 1 ? '' : 's') : 'nothing open') + '</small>' + (a.open && typeof f === 'number' ? '<span class="n ' + (f > 0 ? 'up' : f < 0 ? 'dn' : '') + '">' + sign(f, fmt(Math.abs(f), 2) + ' ' + esc(a.currency || '')) + '</span>' : '') + '</li>'; }).join('') + '</ul>'; }).catch(function () { return '<h3>Your cTrader accounts</h3><p class="mut">cTrader does not answer just now.</p>'; });
    return Promise.all([ob, ct]).then(function (x) { $('mo-op').innerHTML = x.join(''); });
  }
  function news() {
    return get('/cdata/macro/market-news.json').then(function (j) { var seen = {}, L = [], M = j.markets || {}; [['usd', 2], ['spx500', 1], ['xau', 1], ['eur', 1], ['gbp', 1], ['jpy', 1], ['wtico', 1]].forEach(function (q) { var left = q[1]; (M[q[0]] || []).forEach(function (x) { if (left > 0 && x && x.title && !seen[x.title] && /^https:\/\//.test(x.link || '') && Date.now() - Date.parse(x.at) < 36 * 36e5) { seen[x.title] = 1; left--; L.push(x); } }); });
      L.sort(function (a, b) { return a.at < b.at ? 1 : -1; }); $('mo-nw').innerHTML = L.slice(0, 6).map(function (x) { return '<li><a href="' + esc(x.link) + '" target="_blank" rel="noopener noreferrer">' + esc(x.title) + '</a><small>' + esc(x.src || '') + ' \u00b7 ' + new Date(x.at).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) + '</small></li>'; }).join('') || '<li class="mut">No headline in the last day and a half.</li>'; })
      .catch(function () { $('mo-nw').innerHTML = '<li class="mut">The headlines could not be read just now.</li>'; });
  }
  var AT = 0;
  function all() { AT = Date.now(); head(); return Promise.all([prices(), calendar(), open(), news()]).then(function () { $('mo-at').textContent = 'Updated ' + new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); }); }
  function start() {
    head(); drawRows(); (root.MX_ME || Promise.resolve(null)).then(function (me) {
      ME = me && me.role !== 'public' ? me : null; $('mo-in').hidden = !!ME; $('mo-g').hidden = !ME; if (!ME) { $('mo-at').textContent = ''; return; }
      all(); $('mo-re').addEventListener('click', all);
      setInterval(function () { if (D.visibilityState === 'visible' && Date.now() - AT > 12e4) all(); }, 2e4); D.addEventListener('visibilitychange', function () { if (D.visibilityState === 'visible' && Date.now() - AT > 6e4) all(); });
    });
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : globalThis);
