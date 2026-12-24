// Forward record of the live book (12 Nov 2026): renders coach.json `forward` (council/forward.mjs, written by the Trader on the
// decay monitor's 6-hour slot) into #ms-fwd. Reads the copy the page already loaded (window.MS_COUNCIL, event ms:council); fetches
// nothing; changes nothing. The protocol it measures against was adopted by the owner on 12 Nov 2026 (decision 43): a crossed stop line
// is acted on by the Trader (council/forward.mjs stopSwitch), not by this page.
(function (W) {
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var num = function (v) { return typeof v === 'number' && isFinite(v); };
  var fR = function (v, d) { d = d == null ? 2 : d; return num(v) ? (v > 0.5 * Math.pow(10, -d) ? '+' : v < -0.5 * Math.pow(10, -d) ? '−' : '') + Math.abs(v).toFixed(d) + 'R' : '—'; };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var dTxt = function (s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? (+m[3]) + ' ' + MON[+m[2] - 1] + ' ' + m[1] : ''; };
  var dU = function (t) { return num(t) ? dTxt(new Date(t * 1000).toISOString()) : ''; };
  // words for every state (the colour is never the only signal)
  var ST = { clear: ['st-good', 'Not reached'], crossed: ['st-bad', 'Crossed'], later: ['st-wait', 'Checked later'],
    pass: ['st-good', 'Passes'], fail: ['st-bad', 'Fails'], running: ['st-wait', 'Counting'], watch: ['st-watch', 'Watch'], nodata: ['st-wait', 'Not measurable yet'] };
  var chip = function (s) { var x = ST[s] || ['', s]; return '<span class="fw-st ' + x[0] + '">' + esc(x[1]) + '</span>'; };
  var HEAD = { ok: 'fw-st-ok', below: 'fw-st-bad', stop: 'fw-st-bad', few: 'fw-st-few' };
  var WHERE = { inside: 'inside the expected range', above: 'above the expected range', below: 'below the expected range' };

  // the one sentence: state first, then n and the dates, then the total against the range for the time elapsed
  function sentence(F) {
    var r = F.record || {}, b = F.band || {}, to = r.lastAt ? dU(r.lastAt) : '', mo = Math.round(r.months || 0), min = F.protocol && F.protocol.minPositions;
    var open = r.open ? ' ' + r.open + ' open, ' + fR(r.floating) + ' floating before costs.' : '';
    var lead = '<b class="' + (HEAD[F.status] || '') + '">' + esc(F.head) + '</b>: ';
    if (!r.n) return lead + 'no position of the book has closed since ' + esc(dTxt(r.from)) + '.' + open;
    var rec = r.n + ' position' + (r.n === 1 ? '' : 's') + ' closed ' + (to && to === dTxt(r.from) ? 'on ' + esc(to) : 'from ' + esc(dTxt(r.from)) + ' to ' + esc(to)) + ', ' + fR(r.total) + ' after costs';   // one day reads "on 12 Nov 2026" (6 Dec 2026)
    if (F.status === 'few') return lead + rec + '; the expected range means little under ' + esc(min) + ' positions.' + open;
    return lead + rec + ', ' + esc(WHERE[b.where] || '') + ' for ' + (mo < 1 ? 'under a month' : mo + ' month' + (mo === 1 ? '' : 's')) + ' (' + fR(b.p5, 1) + ' to ' + fR(b.p95, 1) + ').' + open;
  }
  function chart(F) {
    var host = $('ms-fwd-chart'); if (!host) return;
    var w = Math.max(240, host.clientWidth || 0), h = host.clientHeight || 150, P = (F.bandPts || []).filter(function (p) { return Array.isArray(p) && p.length === 4; });
    var r = F.record || {}, path = [[0, 0]].concat(r.path || []), show = (F.band && F.band.show) || 12;
    if (!P.length) { host.innerHTML = ''; return; }
    var floors = [], fl = (F.protocol && F.protocol.floor) || {}; [12, 24, 36].forEach(function (m) { if (num(fl[m]) && m <= show) floors.push([m, fl[m]]); });
    var ys = [0, r.total, r.marked].concat(P.map(function (p) { return p[1]; }), P.map(function (p) { return p[3]; }), floors.map(function (f) { return f[1]; })).filter(num);
    var lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys), pad = (hi - lo) * 0.08 || 1; lo -= pad; hi += pad;
    var L = 40, R = 12, T = 8, B = 22, X = function (m) { return L + (w - L - R) * Math.min(1, Math.max(0, m / show)); }, Y = function (v) { return T + (h - T - B) * (1 - (v - lo) / (hi - lo)); };
    var band = P.map(function (p) { return X(p[0]).toFixed(1) + ',' + Y(p[3]).toFixed(1); }).concat(P.slice().reverse().map(function (p) { return X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1); })).join(' ');
    var mid = P.map(function (p, i) { return (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[2]).toFixed(1); }).join('');
    var rec = path.map(function (p, i) { return (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1); }).join('') + (num(r.months) ? 'L' + X(r.months).toFixed(1) + ' ' + Y(r.total).toFixed(1) : '');
    var ticks = ''; for (var m = 0; m <= show; m += show > 24 ? 12 : 6) ticks += '<text x="' + X(m).toFixed(1) + '" y="' + (h - 5) + '" text-anchor="' + (m === 0 ? 'start' : m === show ? 'end' : 'middle') + '">' + (m ? m + ' mo' : 'start') + '</text>';
    var stops = floors.map(function (f) { return '<circle class="fw-stop" cx="' + X(f[0]).toFixed(1) + '" cy="' + Y(f[1]).toFixed(1) + '" r="4"><title>Stop line at ' + f[0] + ' months: below ' + fR(f[1], 1) + '</title></circle>'; }).join('');
    var nowX = X(num(r.months) ? r.months : 0);
    host.innerHTML = '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none">'
      + '<line class="fw-zero" x1="' + L + '" x2="' + (w - R) + '" y1="' + Y(0).toFixed(1) + '" y2="' + Y(0).toFixed(1) + '"/>'
      + '<text x="' + (L - 6) + '" y="' + (Y(0) + 4).toFixed(1) + '" text-anchor="end">0R</text>'
      + '<text x="' + (L - 6) + '" y="' + (Y(P[P.length - 1][3]) + 4).toFixed(1) + '" text-anchor="end">' + fR(P[P.length - 1][3], 0) + '</text>'
      + '<text x="' + (L - 6) + '" y="' + (Y(P[P.length - 1][1]) + 4).toFixed(1) + '" text-anchor="end">' + fR(P[P.length - 1][1], 0) + '</text>'
      + '<polygon class="fw-band" points="' + band + '"/><path class="fw-mid" d="' + mid + '"/>' + stops
      + '<path class="fw-rec" d="' + rec + '"/>'
      + (num(r.marked) && r.marked !== r.total ? '<circle class="fw-mark" cx="' + nowX.toFixed(1) + '" cy="' + Y(r.marked).toFixed(1) + '" r="3.5"><title>With open trades marked to the price: ' + fR(r.marked) + '</title></circle>' : '')
      + '<circle class="fw-now" cx="' + nowX.toFixed(1) + '" cy="' + Y(r.total).toFixed(1) + '" r="4"><title>Forward total now: ' + fR(r.total) + '</title></circle>'
      + ticks + '</svg>';
    host.setAttribute('aria-label', 'Forward total ' + fR(r.total) + ' after ' + (num(r.months) ? r.months.toFixed(1) : '0') + ' months, against an expected range of ' + fR(F.band && F.band.p5, 1) + ' to ' + fR(F.band && F.band.p95, 1) + ' for that time (protocol adopted 12 Nov 2026)');
  }
  function rows(F) {
    var out = '<tr class="fw-sec"><td colspan="3">Stop lines (any one sends the book back to a paper shadow, by the protocol you adopted on 12 Nov 2026)</td></tr>';
    (F.stops || []).forEach(function (s) {
      var dd = function (v, d) { return num(v) ? Math.abs(v).toFixed(d == null ? 2 : d) + 'R' : '\u2014'; };
      var val = s.id === 'S1' ? 'Worst drawdown so far ' + dd(s.value) + (F.record && num(F.record.ddMarked) && F.record.ddMarked !== s.value ? ' (' + dd(F.record.ddMarked) + ' with open trades marked to the price)' : '') + '; the line: more than ' + dd(s.line, 1)
        : s.state === 'later' ? 'Total today ' + fR(s.value) + '; checked on ' + esc(dTxt(s.dueDay)) + ': below ' + fR(s.line, 1)
        : 'Total on ' + esc(dTxt(s.dueDay)) + ' ' + fR(s.value) + '; the line: below ' + fR(s.line, 1);
      out += '<tr><td class="fw-name"><b>' + esc(s.id) + '</b><small>' + esc(s.rule) + '</small></td><td class="fw-val">' + val + '</td><td>' + chip(s.state) + '</td></tr>';
    });
    var E = F.exec || {};
    out += '<tr class="fw-sec"><td colspan="3">Execution checks on the Council demo account, first ' + esc(E.window || 30) + ' copies (' + esc(E.trades || 0) + ' so far)</td></tr>';
    (E.checks || []).forEach(function (c) { out += '<tr><td class="fw-name"><b>' + esc(c.id) + '</b><small>' + esc(c.label) + '</small></td><td class="fw-val">' + esc(c.text) + '</td><td>' + chip(c.state) + '</td></tr>'; });
    return out;
  }
  function render() {
    var sum = $('ms-fwd-sum'), body = $('ms-fwd-b'), host = $('ms-fwd-chart'); if (!sum || !body) return;
    var C = W.MS_COUNCIL, F = C && C.coach && C.coach.forward;
    if (!F || !F.record) { sum.textContent = F && F.error ? 'Forward record: ' + F.error + '.' : 'No reading yet: the first one comes with the next Coach rebuild (every 6 hours).'; body.innerHTML = ''; if (host) host.innerHTML = ''; return; }
    sum.innerHTML = sentence(F); body.innerHTML = rows(F); chart(F); foot(C && C.config);
    var at = $('ms-fwd-at'); if (at && F.at) { var stale = W.MS_HC ? W.MS_HC.stampTxt(F.at, 6) : new Date(F.at).toLocaleString('en-GB'); at.textContent = stale; at.classList.toggle('hc-stale', /^Stale/.test(stale)); }
  }
  // the foot says what stopped (6 Dec 2026): the Mosha cycle with the shadow systems (systemsOff, 3 Dec), the book itself when the council
  // became Obsidian (councilObsidian, 4 Dec); read from config, display only
  function stopNote(cfg) { var co = cfg && cfg.councilObsidian; return co && co.on === true ? dTxt(co.from) : ''; }
  function foot(cfg) {
    var mc = $('ms-fwd-mc'), cb = $('ms-fwd-cob'), off = cfg && Array.isArray(cfg.systemsOff) ? cfg.systemsOff : [], d = stopNote(cfg);
    if (mc) mc.textContent = 'The Mosha cycle (live on paper 11-14 Nov by your choice, then a paper shadow' + (off.indexOf('mcycle') >= 0 ? ' until it stopped on 3 Dec 2026' : '') + ') is not part of the protocol\'s book and is not counted here.';
    if (cb) cb.textContent = d ? ' Since ' + d + ' the council trades the Obsidian desk: Gold trend and Gold daily engulf record no new trade, so this record holds their trades up to then.' : '';
  }
  // Home's one line (18 Nov 2026): the live book against the plan you adopted, in words, linking to this card; owner and reviewers
  // (class adm), wider than 640 px (#hs-home); the same reading, no new figure
  function brief(F) {
    var r = F.record || {}, n = r.n || 0, since = dTxt(r.from);
    var what = n ? n + ' position' + (n === 1 ? '' : 's') + ' closed since ' + since + ', ' + fR(r.total) + ' after costs' : 'no position closed since ' + since;
    var C = W.MS_COUNCIL, d = stopNote(C && C.config);
    return (d ? 'The older gold book, stopped ' + esc(d) : 'Live book against its plan') + ': <b class="' + (HEAD[F.status] || '') + '">' + esc(F.head) + '</b> · ' + esc(what) + (r.open ? ' · ' + r.open + ' open' : '')
      + ' · <a href="#council/systems">See the forward record</a>';
  }
  function home() {
    var e = $('hs-fwd'); if (!e) return; var C = W.MS_COUNCIL, F = C && C.coach && C.coach.forward;
    if (!F || !F.record || !F.head) { e.hidden = true; return; }
    var h = brief(F); if (e._h !== h) { e._h = h; e.innerHTML = h; } e.hidden = false;
  }
  document.addEventListener('ms:council', home); setTimeout(home, 0);
  W.MS_FWD = { render: render, sentence: sentence, brief: brief, home: home };
  document.addEventListener('ms:council', render);
  if (W.ResizeObserver) { var ro = new ResizeObserver(function () { var C = W.MS_COUNCIL, F = C && C.coach && C.coach.forward; if (F && F.record) chart(F); }); var hh = document.getElementById('ms-fwd-chart'); if (hh) ro.observe(hh); }
  setTimeout(render, 0);
})(window);
