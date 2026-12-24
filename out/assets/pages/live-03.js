(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var money = function (v) { return v == null || !isFinite(v) ? '—' : (v < 0 ? '−$' : '$') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var pct = function (v, d) { return v == null || !isFinite(v) ? '—' : (v * 100).toFixed(d == null ? 2 : d).replace(/\.?0+$/, '') + ' %'; };
  var cls = function (v) { return v > 0 ? 'up' : v < 0 ? 'dn' : ''; };
  // @live-words (6 Dec 2026): times in words and in UTC, as on the rest of the site ("4 Dec 2026, 20:45 UTC", never "12/4/2026,
  // 8:45:08 PM" in the browser's own order, nor "2026-12-01T15:30:35.000Z" inside a reason); markets by name, not by code
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], p2 = function (n) { return (n < 10 ? '0' : '') + n; };
  function stamp(x) { var d = new Date(typeof x === 'number' ? x : Date.parse(x)); return isFinite(d.getTime()) && d.getTime() > 0 ? d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + (d.getUTCFullYear() === new Date().getUTCFullYear() ? '' : ' ' + d.getUTCFullYear()) + ', ' + p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()) + ' UTC' : ''; }
  function clock(x) { var d = new Date(x); return isFinite(d.getTime()) ? p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()) + ' UTC' : ''; }
  function words(s) { return String(s == null ? '' : s).replace(/\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})/g, function (x) { return stamp(x) || x; })
    .replace(/\b(risk|balance) (\d+(?:\.\d+)?)\b(?! ?%)/g, function (x, w, v) { return w + ' ' + money(+v); }); }   // the bot's reasons give amounts in the account's dollars
  function mkt(k, names) { return (names && names[k]) || { nas100: 'Nasdaq 100', usdcad: 'USD/CAD', xau: 'Gold', usdjpy: 'USD/JPY' }[k] || k || ''; }
  function cut(s, n) { s = String(s); if (s.length <= n) return s; var c = s.slice(0, n), i = c.lastIndexOf(' '); return (i > n * 0.6 ? c.slice(0, i) : c).replace(/[\s,.:;·]+$/, '') + '…'; }
  // the stop-for-good tile: room above the line, or how far under it the balance already is (never a "room" of −$598.90)
  function lineTile(bal, line) { if (!line) return ['Room before the stop for good', 'No stop set', '']; var r = bal - line; return r < 0 ? ['Under the ' + money(line) + ' stop by', money(-r), 'dn'] : ['Room before the ' + money(line) + ' stop', money(r), r < 0.25 * line ? 'warn' : '']; }
  // @live-words end
  var S = { cfg: null, acct: null, live: null, form: {} };
  // the rules' own descriptions are never written in this page (CLAUDE.md, Obsidian: trades only): the owner's page reads them at
  // run time from obsidian/desk.json, a file /cdata gives whole to the owner alone (a member gets it cut, with no description;
  // anyone else gets nothing). A rule with no description there is shown as "Rule <id>". 6 Dec 2026.
  var NAMES = {};
  function names(d) { var R = (d && !d.trades && d.records) || [], N = {}; for (var i = R.length - 1; i >= 0; i--) { var r = R[i], k = String(r.kind || '').replace('obsidian-', ''); if (k && r.label && !N[k]) N[k] = String(r.label); } return N; }
  function rname(k) { return NAMES[k] ? k + ' · ' + cut(NAMES[k], 56) : 'Rule ' + k; }
  function cells(t) { var r0 = t.rows[0], h = r0 && r0.cells[0] && r0.cells[0].tagName === 'TH' ? [].map.call(r0.cells, function (c) { return c.textContent; }) : null; t.classList.toggle('has-h', !!h); if (!h) return;
    for (var i = 1; i < t.rows.length; i++) [].forEach.call(t.rows[i].cells, function (c, j) { c.setAttribute('data-l', h[j] || ''); }); }
  ['st-pos', 'sx-rules', 'tr-list', 'jb-list'].forEach(function (id) { var t = $(id); if (t) new MutationObserver(function () { cells(t); }).observe(t, { childList: true }); });
  ['linked-close-table'].forEach(function(id){
    var t=$(id); new MutationObserver(function(){cells(t);}).observe(t,{childList:true});
  });
  // the page never waits for that 2 MB file: it draws with "Rule <id>", reads the file in the background, then puts the
  // descriptions into every [data-rn] in place (no re-draw, so an unsaved form keeps its edits). The id → description map is kept
  // in sessionStorage for the tab's life, so a reload reads nothing. 6 Dec 2026.
  var NK = 'mxLiveRuleNames';
  function rn(k) { return '<span data-rn="' + esc(k) + '">' + esc(rname(k)) + '</span>'; }
  function swapNames(root) { [].forEach.call((root || document).querySelectorAll('[data-rn]'), function (e) { var k = e.getAttribute('data-rn'), t = rname(k); if (e.textContent !== t) e.textContent = t; var td = e.closest('td'); if (td) td.title = NAMES[k] || ''; }); }
  function keepNames(N) { NAMES = N; swapNames(); }
  // a phone (6 Dec 2026): the order list (100 rows) and the jobs list (60) stood as rows of seven lines each, and the page ran to
  // about 24,000 px. At 640 px and narrower each shows its newest 10; a button under it shows the rest (kept across refreshes).
  var MORE = {}, SKW = { skip: 'Skipped', error: 'Error' };
  var STW = { 'closed-broker': 'Closed at the broker', closed: 'Closed', open: 'Open', sent: 'Sent', placed: 'Order resting' };   // filled orders' status in words (6 Dec 2026)
  function capRows(id, what) { var t = $(id); if (!t) return; var n = Math.max(0, t.rows.length - 1), w = t.parentNode, b = w.nextElementSibling;
    if (!b || !b.classList.contains('more')) { b = document.createElement('button'); b.type = 'button'; b.className = 'btn more'; w.parentNode.insertBefore(b, w.nextSibling);
      b.onclick = function () { MORE[id] = !MORE[id]; capRows(id, what); if (!MORE[id]) t.scrollIntoView({ block: 'nearest' }); }; }
    var cap = n > 10 && !MORE[id]; t.classList.toggle('cap', cap); b.hidden = n <= 10; b.setAttribute('aria-expanded', String(!cap));
    b.textContent = cap ? 'Show all ' + n + ' ' + what : 'Show the newest 10 ' + what; }
  function loadNames() {
    if (S.names) return S.names;
    try { var c = JSON.parse(sessionStorage.getItem(NK) || 'null'); if (c && typeof c === 'object' && Object.keys(c).length) { keepNames(c); return (S.names = Promise.resolve()); } } catch (e) {}
    S.names = cdata('obsidian/desk.json').then(function (d) { var N = names(d); if (!Object.keys(N).length) { S.names = null; return; }
      keepNames(N); try { sessionStorage.setItem(NK, JSON.stringify(N)); } catch (e) {} });
    return S.names;
  }

  function get(url) { return fetch(url, { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); }); }
  function cdata(f) { return get('/cdata/' + f + '?m=1&v=' + Math.floor(Date.now() / 20000)).catch(function () { return null; }); }

  // the values in force: config.json live with the owner's saved settings laid over (the same as api/_live-settings.js apply)
  function effective() {
    var L = Object.assign({}, S.cfg.live || {}), st = S.cfg.settings || {};
    if (st.paused != null) L.paused = st.paused;
    if (st.rules) L.rulesOff = Object.keys(st.rules).filter(function (k) { return st.rules[k] === false; });
    if (st.riskBy) L.riskBy = Object.assign({}, L.riskBy || {}, st.riskBy);
    var skip = (L.skip || []).filter(function (x) { return x !== 'xau'; });
    if (st.gold === 'off') { L.skip = skip.concat('xau'); L.goldMin = false; } else if (st.gold === 'min') { L.skip = skip; L.goldMin = true; } else if (st.gold != null) { L.skip = skip; L.goldMin = false; L.goldRisk = st.gold; }
    if (st.dayStop != null) L.dayStop = st.dayStop;
    if (st.stopLine != null) L.stopLine = st.stopLine;
    return L;
  }
  function goldMode(L) { return (L.skip || []).indexOf('xau') >= 0 ? 'off' : L.goldMin ? 'min' : 'share'; }

  // ---- the account at a glance (6 Dec 2026): in words, from the files this page already reads; no ids
  function ago(ms) { var m = Math.max(0, Math.round((Date.now() - ms) / 60000)); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 48 * 60 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' days ago'; }
  function lastFill() { var best = 0;
    ((S.live && S.live.trades) || []).forEach(function (t) { if (t.positionId) best = Math.max(best, tsOf(t.openedAt || t.seenAt)); });
    [].concat((S.nq && S.nq.trades) || [], (S.vb && S.vb.trades) || []).forEach(function (t) { if (t.fill != null) best = Math.max(best, tsOf(t.openedAt || t.barT)); });
    return best; }
  // the account is read about every 23 minutes; after 90 without an answer the figures are old, and an order may not get through either
  function oldRead(A) { var t = A ? Date.parse(A.at) : NaN; return isFinite(t) && Date.now() - t > 90 * 60000 ? stamp(A.at) : ''; }
  // the day's first balance, only while that day is still today (UTC): yesterday's result is not today's
  function dayStartOf(A) { return A && A.day && A.day.start > 0 && (!A.day.day || A.day.day === new Date().toISOString().slice(0, 10)) ? A.day.start : null; }
  function botState(L, bal, line, dayLine, old) {
    if (!L.on) return ['Off', 'off', 'The live switch is off in the settings'];
    if (L.paused) return ['Paused', 'off', 'Paused on this page: no new trades'];
    if (old) return ['No answer from cTrader', 'off', 'The account was last read ' + old + '. New trades may not be sent until cTrader answers again'];
    if (line && bal != null && bal <= line) return ['Stopped', 'off', 'The balance is under the ' + money(line) + ' stop for good: no new trades until you restart'];
    if (dayLine && bal != null && bal <= dayLine) return ['Stopped for today', 'off', 'The daily stop was reached'];
    return ['Trading', 'on', 'On: new trades are sent when a rule fires']; }
  function renderGlance(A, L, bal, line, dayLine, dayStart) {
    var b = botState(L, bal, line, dayLine, oldRead(A)), lf = lastFill(), P = (A && A.positions) || [], ns = (A && A.noStop) || 0;
    var it = [['Live runner', b[0], b[1], b[2]],
      ['Today', A && dayStart ? money(bal - dayStart) : 'Not yet', A && dayStart ? cls(bal - dayStart) : '', A && dayStart ? 'Since the UTC day\'s first balance' : 'Waits for the UTC day\'s first balance'],
      ['Open', P.length ? P.length + ' position' + (P.length === 1 ? '' : 's') + (ns ? ', ' + ns + ' without a stop' : '') : 'None', ns ? 'off' : '', ''],
      ['Last fill', lf ? ago(lf) : 'None yet', '', lf ? stamp(lf) : 'No order has been filled yet']];
    $('glance').innerHTML = it.map(function (x) { return '<div title="' + esc(x[3]) + '"><dt>' + esc(x[0]) + '</dt><dd class="' + ({ on: 'up', off: 'dn' }[x[2]] || x[2]) + '">' + esc(x[1]) + '</dd></div>'; }).join(''); }
  function renderState() {
    var A = S.acct, L = effective();
    { var b0 = A && A.balance, ln0 = L.stopLine || (L.start ? L.start * (1 - (L.stopAt || 0.5)) : null), ds0 = L.dayStop || (A && A.dayStop), st0 = dayStartOf(A);
      renderGlance(A, L, b0, ln0, st0 && ds0 ? st0 * (1 - ds0) : null, st0); }
    if (!A) { $('st-sub').textContent = 'No broker snapshot yet.'; $('st-tiles').innerHTML = ''; $('st-pos').innerHTML = '<tr><td>Position data is unavailable.</td></tr>'; return; }
    var bal = A.balance, line = L.stopLine || (L.start ? L.start * (1 - (L.stopAt || 0.5)) : null), ds = L.dayStop || A.dayStop, dayStart = dayStartOf(A);
    var dayLine = dayStart && ds ? dayStart * (1 - ds) : null;
    $('st-sub').textContent = 'Account ' + (A.account || '') + (oldRead(A) ? ' · last read ' + stamp(A.at) + ', cTrader has not answered since' : ' · read ' + stamp(A.at)) + (L.paused ? ' · PAUSED: no new trades' : '');
    var t = [
      ['Balance', money(bal), ''],
      dayLine ? ['Room before the daily stop', money(bal - dayLine), ''] : dayStart ? ['Room before the daily stop: no daily stop set', 'Not set', 'mute'] : ['Room before the daily stop: set from the day\'s first balance', 'Not yet', 'mute'],
      lineTile(bal, line),
      ['Without a stop', String(A.noStop || 0), A.noStop ? 'dn' : 'up']
    ];
    $('st-tiles').innerHTML = t.map(function (x) { return '<div class="tile"><b class="' + x[2] + '">' + esc(x[1]) + '</b><span>' + esc(x[0]) + '</span></div>'; }).join('');
    heroAmount('st-tiles');
    var P = A.positions || [];
    $('st-pos').innerHTML = P.length ? '<tr><th>Market</th><th>Side</th><th>Entry</th><th>Stop</th><th>Target</th><th>Opened</th></tr>' + P.map(function (p) {
      return '<tr><td>' + esc(p.symbol) + '</td><td class="' + (p.side === 'buy' ? 'up' : 'dn') + '">' + esc(p.side) + '</td><td>' + esc(p.entry) + '</td><td class="' + (p.stop ? '' : 'dn') + '">' + esc(p.stop || 'NO STOP') + '</td><td>' + esc(p.target || 'None') + '</td><td>' + esc(p.openedAt ? stamp(p.openedAt) : '') + '</td></tr>'; }).join('') : '<tr><td>No open position.</td></tr>';
  }

  function renderForm() {
    var L = effective(), rb = L.riskBy || {}, base = L.risk || 0.005, gm = goldMode(L);
    var pc = function (v) { return +(v * 100).toFixed(4); };   // 0.14 × 100 is 14.000000000000002 to a computer (23 Dec 2026)
    S.form = { nas100: pc(rb.nas100 || base), usdcad: pc(rb.usdcad || base), gold: gm, goldPct: pc(L.goldRisk || base), dayStop: pc(L.dayStop || 0.15), stopLine: L.stopLine || '' };
    var n = function (k, label, hint, step, min, max) { return '<div class="row"><label for="f-' + k + '">' + label + '<small>' + hint + '</small></label><input type="number" id="f-' + k + '" data-k="' + k + '" step="' + step + '" min="' + min + '" max="' + max + '" value="' + S.form[k] + '"></div>'; };
    $('ct-form').innerHTML = n('nas100', 'Nasdaq 100', '% of the balance a trade (0.05 to 3)', 0.25, 0.05, 3) + n('usdcad', 'USD/CAD', '% a trade (0.05 to 3)', 0.25, 0.05, 3)
      + '<div class="row"><label for="f-gold">Gold<small>Smallest size (1 oz) every trade, off, or a share</small></label><select id="f-gold" data-k="gold"><option value="min">Smallest size</option><option value="off">Off</option><option value="share">A share</option></select></div>'
      + '<div class="row" id="r-goldPct"' + (gm === 'share' ? '' : ' hidden') + '><label for="f-goldPct">Gold risk<small>% a trade (0.05 to 5); the smallest size when under it</small></label><input type="number" id="f-goldPct" data-k="goldPct" step="0.25" min="0.05" max="5" value="' + S.form.goldPct + '"></div>'
      + n('dayStop', 'Daily stop', '% under the UTC day\'s first balance (5 to 50)', 1, 5, 50)
      + n('stopLine', 'Stop for good at', 'A balance: no new trade at or under it, until you restart', 1, 1, 1e9);
    $('f-gold').value = gm;
    paintPause();
    $('ct-form').oninput = function (e) { var k = e.target.dataset.k; if (!k) return; S.form[k] = e.target.type === 'number' ? +e.target.value : e.target.value; if (k === 'gold') $('r-goldPct').hidden = e.target.value !== 'share'; $('save-msg').textContent = 'Not saved yet'; };
    var off = L.rulesOff || [];
    $('ru-list').innerHTML = Object.keys(S.cfg.rules).map(function (k) { var mk = S.cfg.rules[k], goldOff = mk === 'xau' && gm === 'off';
      return '<div class="row"><label for="r-' + k + '">' + rn(k) + '<small>' + esc(S.cfg.markets[mk] || mk) + (goldOff ? ' · gold is off' : '') + '</small></label><input type="checkbox" id="r-' + k + '" data-rule="' + k + '"' + (off.indexOf(k) >= 0 ? '' : ' checked') + '></div>'; }).join('');
    $('ru-list').onchange = function () { $('save-msg').textContent = 'Not saved yet'; };
  }

  // Pause sends the last SAVED settings with only the pause changed (23 Dec 2026). It used to send the form: a half-typed risk made the
  // server refuse the pause, and a valid unsaved one was saved with it. What is typed stays on the page, still unsaved.
  function savePause(on) {
    var m = $('save-msg'), typed = /^Not saved/.test(m.textContent), b = $('pause'); b.disabled = true; m.textContent = typed ? 'Not saved yet. ' + (on ? 'Pausing…' : 'Starting again…') : 'Saving…';
    return fetch('/api/live-settings', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ settings: Object.assign({}, S.cfg.settings || {}, { paused: on }) }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || r.status); return j; }); })
      .then(function (j) { S.cfg.settings = j.settings; S.saves = (S.saves || 0) + 1; paintPause(); if (!typed) renderForm(); renderState(); m.textContent = (typed ? 'Not saved yet: your other changes. ' : '') + (on ? 'Paused. The bot sees it within about a minute' : 'Trading again. The bot sees it within about a minute'); })
      .catch(function (e) { m.textContent = 'Not saved: ' + (on ? 'the bot is NOT paused. ' : 'the bot is still paused. ') + e.message; })
      .then(function () { b.disabled = false; });
  }
  function paintPause() { var on = !!effective().paused; $('pause').setAttribute('aria-pressed', String(on)); $('pause').textContent = on ? 'Paused: tap to trade again' : 'Pause: send no new trades'; }
  function save() {
    var f = S.form, rules = {};
    Array.prototype.forEach.call(document.querySelectorAll('[data-rule]'), function (c) { rules[c.dataset.rule] = c.checked; });
    var s = { paused: !!effective().paused, rules: rules, riskBy: { nas100: f.nas100 / 100, usdcad: f.usdcad / 100 }, gold: f.gold === 'share' ? f.goldPct / 100 : f.gold, dayStop: f.dayStop / 100 };
    if (+f.stopLine > 0) s.stopLine = +f.stopLine;
    $('save-msg').textContent = 'Saving…';
    return fetch('/api/live-settings', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ settings: s }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || r.status); return j; }); })
      .then(function (j) { S.cfg.settings = j.settings; S.saves = (S.saves || 0) + 1; renderForm(); renderState(); $('save-msg').textContent = 'Saved. The bot uses it within about a minute'; })
      .catch(function (e) { $('save-msg').textContent = 'Not saved: ' + e.message; });
  }

  function renderStats() {
    var T = (S.live && S.live.trades) || [], closed = (S.acct && S.acct.closed) || [], byPos = {};
    // a position closed in parts has one deal a part: its result is their sum, its time the last one's
    closed.forEach(function (c) { var q = byPos[c.positionId]; byPos[c.positionId] = q ? { positionId: c.positionId, net: (+q.net || 0) + (+c.net || 0), closedAt: q.closedAt > c.closedAt ? q.closedAt : c.closedAt } : c; });
    // the bot's own trades apart from trades made by hand on the same account (3 Dec 2026): a closed deal with no live record of
    // the bot behind it, or a bot position whose volume was added to by hand, is the owner's own trade and is never in the bot's figures
    var botPos = {}; T.forEach(function (t) { if (t.positionId && !t.byHand) botPos[t.positionId] = 1; });
    var hand = closed.filter(function (c) { return !botPos[c.positionId]; }), handNet = hand.reduce(function (a, c) { return a + (+c.net || 0); }, 0), handN = Object.keys(hand.reduce(function (o, c) { o[c.positionId] = 1; return o; }, {})).length;
    var done = T.filter(function (t) { return t.positionId && !t.byHand && byPos[t.positionId]; }).map(function (t) { var c = byPos[t.positionId]; return { t: t, net: c.net, at: c.closedAt, R: t.riskUsd > 0 ? c.net / t.riskUsd : null }; })
      .sort(function (a, b) { return a.at < b.at ? -1 : 1; });
    var sum = done.reduce(function (a, x) { return a + x.net; }, 0), wins = done.filter(function (x) { return x.net > 0; }).length;
    var Rs = done.filter(function (x) { return x.R != null; }), avgR = Rs.length ? Rs.reduce(function (a, x) { return a + x.R; }, 0) / Rs.length : null;
    var eq = 0, pk = 0, dd = 0; done.forEach(function (x) { eq += x.net; pk = Math.max(pk, eq); dd = Math.min(dd, eq - pk); });
    $('sx-tiles').innerHTML = [['The bot\'s closed trades', String(done.length), ''], ['Won', done.length ? wins + ' (' + Math.round(100 * wins / done.length) + ' %)' : 'None yet', ''], ['Profit after costs', money(sum), cls(sum)],
      ['Average a trade', avgR == null ? 'None yet' : (avgR >= 0 ? '+' : '−') + Math.abs(avgR).toFixed(2) + 'R', cls(avgR)], ['Deepest drop', money(dd), dd < 0 ? 'dn' : ''],
      ['Your own trades by hand (30 days): ' + handN, handN ? money(handNet) : 'None', cls(handNet)]]
      .map(function (x) { return '<div class="tile"><b class="' + x[2] + '">' + esc(x[1]) + '</b><span>' + esc(x[0]) + '</span></div>'; }).join('');
    $('sx-sub').textContent = (done.length < 20 ? 'The bot\'s closed live trades, after costs (the broker\'s own figures). Too few to judge yet: ' + done.length + ' closed.' : 'The bot\'s closed live trades, after costs (the broker\'s own figures). A record of real trades, not proof of an edge.') + ' Trades you made by hand on this account are counted apart, in the last tile. Desk = the same trades on the paper desk, before costs; fill gap = how much worse (+) the live fill was than the desk\'s entry.';
    var svg = $('sx-eq'); svg.style.display = done.length > 1 ? '' : 'none';   // 4 Dec 2026: no empty 160 px box before the second closed trade
    var W = svg.clientWidth || 600, H = 160;
    if (done.length > 1) { var pts = [0], e2 = 0; done.forEach(function (x) { e2 += x.net; pts.push(e2); }); var mn = Math.min.apply(null, pts), mx = Math.max.apply(null, pts), sp = mx - mn || 1;
      var p = pts.map(function (v, i) { return (i / (pts.length - 1) * (W - 8) + 4).toFixed(1) + ',' + (H - 6 - (v - mn) / sp * (H - 12)).toFixed(1); }).join(' '), z = H - 6 - (0 - mn) / sp * (H - 12);
      var floor = H - 3;
      var chartFill = '4,' + floor + ' ' + p + ' ' + (W - 4) + ',' + floor;
      var guides = [0.25,0.5,0.75].map(function (r) { var y = (H*r).toFixed(1);
        return '<line x1="0" x2="' + W + '" y1="' + y + '" y2="' + y + '" stroke="var(--lc-line)" vector-effect="non-scaling-stroke"/>'; }).join('');
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      svg.innerHTML = '<defs><linearGradient id="live-equity-fill" x2="0%" y2="100%"><stop stop-color="var(--lc-key)" stop-opacity=".22"/><stop offset="1" stop-color="var(--lc-key)" stop-opacity="0"/></linearGradient></defs>'
        + guides + '<line x1="0" x2="' + W + '" y1="' + z.toFixed(1) + '" y2="' + z.toFixed(1) + '" stroke="var(--lc-muted)" opacity=".55" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>'
        + '<polygon fill="url(#live-equity-fill)" points="' + chartFill + '"/><polyline fill="none" stroke="var(--lc-key)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" points="' + p + '"/>';
    } else svg.innerHTML = '';
    var by = {}; done.forEach(function (x) { var k = String(x.t.kind || '').replace('obsidian-', '') || '?'; (by[k] = by[k] || []).push(x); });
    var ks = Object.keys(by).sort();
    $('sx-rules').innerHTML = ks.length ? '<tr><th>Rule</th><th>Trades</th><th>Won</th><th>Profit</th><th>Live average</th><th>Desk average</th><th>Fill gap</th></tr>' + ks.map(function (k) { var X = by[k], s2 = X.reduce(function (a, x) { return a + x.net; }, 0), w = X.filter(function (x) { return x.net > 0; }).length, R2 = X.filter(function (x) { return x.R != null; }), a = R2.length ? R2.reduce(function (q, x) { return q + x.R; }, 0) / R2.length : null;
      var avg = function (f) { var V = X.map(function (x) { return x.t[f]; }).filter(function (v) { return v != null && isFinite(v); }); return V.length ? V.reduce(function (q, v) { return q + +v; }, 0) / V.length : null; }, rr = function (v, none) { return v == null ? none : (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2) + 'R'; }, dk = avg('deskR'), gp = avg('gapR');
      return '<tr><td title="' + esc(NAMES[k] || '') + '">' + rn(k) + '</td><td>' + X.length + '</td><td>' + Math.round(100 * w / X.length) + ' %</td><td class="' + cls(s2) + '">' + money(s2) + '</td><td class="' + cls(a) + '">' + (a == null ? 'None' : (a >= 0 ? '+' : '−') + Math.abs(a).toFixed(2) + 'R') + '</td><td class="' + cls(dk) + '">' + rr(dk, 'Not on the desk') + '</td><td class="' + (gp > 0.05 ? 'dn' : '') + '">' + rr(gp, 'Not measured') + '</td></tr>'; }).join('') : '<tr><td>No closed live trade yet.</td></tr>';
    var rows = T.slice().reverse().slice(0, 100); setTimeout(function () { capRows('tr-list', 'orders'); }, 0);
    $('tr-list').innerHTML = rows.length ? '<tr><th>Seen</th><th>Rule</th><th>Market</th><th>Side</th><th>Status</th><th>Risk</th><th>Result</th></tr>' + rows.map(function (t) { var c = t.positionId && byPos[t.positionId];
      // an order that never reached the broker (skipped, or refused with an error) has no risk and no result: one line with its time,
      // rule, market, side and reason, instead of seven cells and two dashes (6 Dec 2026)
      if (!c && !t.riskShare && !t.positionId) { var why = t.why ? words(t.why) : '';
        return '<tr class="sk"><td colspan="7" title="' + esc(why) + '"><span class="sk-w">' + esc(t.seenAt ? stamp(t.seenAt) : '') + '</span> ' + esc(String(t.kind || '').replace('obsidian-', '')) + ' · ' + esc(mkt(t.market, S.cfg && S.cfg.markets)) + ' <span class="' + (t.side > 0 ? 'up' : 'dn') + '">' + (t.side > 0 ? 'buy' : 'sell') + '</span> · <b>' + esc(SKW[t.status] || t.status || 'Not sent') + '</b>' + (why ? ': ' + esc(cut(why, 110)) : '') + '</td></tr>'; }
      return '<tr><td>' + esc(t.seenAt ? stamp(t.seenAt) : '') + '</td><td>' + esc(String(t.kind || '').replace('obsidian-', '')) + '</td><td>' + esc(mkt(t.market, S.cfg && S.cfg.markets)) + '</td><td class="' + (t.side > 0 ? 'up' : 'dn') + '">' + (t.side > 0 ? 'buy' : 'sell') + '</td><td title="' + esc(words(t.why)) + '">' + esc(STW[t.status] || t.status || '') + (t.why ? ': ' + esc(cut(words(t.why), 72)) : '') + '</td><td>' + (t.riskShare ? pct(t.riskShare) : 'Not recorded') + '</td><td class="' + (c ? cls(c.net) : '') + '">' + (c ? money(c.net) : 'Not closed yet') + '</td></tr>'; }).join('') : '<tr><td>No live order yet.</td></tr>';
  }

  // the Nasdaq and breakout live jobs (council/nq-demo.mjs --live, council/vb-demo.mjs --live): display only
  var JOB = { l1: 'Nasdaq lead l1', l5: 'Nasdaq lead l5', uj: 'USD/JPY morning breakout', bo8: 'Gold 8-swing break', xau: 'Gold breakout of the day', usdjpy: 'USD/JPY breakout of the day' };
  var ST = { open: 'Open', placed: 'Order resting', closed: 'Closed', missed: 'Missed', skip: 'Skipped', nofill: 'Not filled', error: 'Error' };
  function tsOf(x) { var t = typeof x === 'number' ? x * 1000 : Date.parse(x); return isFinite(t) ? t : 0; }
  function renderJobs() {
    var T = [].concat((S.nq && S.nq.trades) || [], (S.vb && S.vb.trades) || []).map(function (t) { return { t: t, at: tsOf(t.openedAt || t.barT || t.day || t.exitAt) }; })
      .sort(function (a, b) { return b.at - a.at; }).slice(0, 60);
    $('jb-list').innerHTML = T.length ? '<tr><th>When</th><th>Rule</th><th>Status</th><th>Fill</th><th>Stop</th><th>Result</th></tr>' + T.map(function (x) { var t = x.t, R = +t.R;
      // a job day with no order at the broker (missed, skipped, not filled, an error) is one line with its reason, like a skipped order
      if (t.fill == null && t.R == null && t.stop == null) { var why = t.why ? words(t.why) : '';
        return '<tr class="sk"><td colspan="6" title="' + esc(why) + '"><span class="sk-w">' + esc(x.at ? stamp(x.at) : '') + '</span> ' + esc(JOB[t.rule] || JOB[t.market] || t.rule || t.market || '?') + ' · <b>' + esc(ST[t.status] || t.status || 'No order') + '</b>' + (why ? ': ' + esc(cut(why, 110)) : '') + '</td></tr>'; }
      return '<tr><td>' + esc(x.at ? stamp(x.at) : '') + '</td><td>' + esc(JOB[t.rule] || JOB[t.market] || t.rule || t.market || '?') + '</td><td title="' + esc(words(t.why)) + '">' + esc(ST[t.status] || t.status || '') + (t.why ? ': ' + esc(cut(words(t.why), 72)) : '') + '</td><td>' + esc(t.fill != null ? t.fill : 'No fill') + '</td><td>' + esc(t.stop != null ? t.stop : 'None') + '</td><td class="' + (t.R != null && isFinite(R) ? cls(R) : '') + '">' + (t.R != null && isFinite(R) ? (R >= 0 ? '+' : '−') + Math.abs(R).toFixed(2) + 'R' : t.fill != null ? 'Not closed yet' : 'No trade') + '</td></tr>'; }).join('')
      : '<tr><td>No trade from these jobs yet.</td></tr>';
    capRows('jb-list', 'trades');
  }

  function selectedLinkedDemo() {
    var field = $('v3-linked-account'), option = field.options[field.selectedIndex];
    return option && option.dataset.kind === 'demo' ? option.value : null;
  }
  var autoAccounts = [], autoState = null, autoStarting = false, autoStopping = false;
  var linkedViewRequest = 0, linkedViewController = null, linkedViewLast = null;
  function accountAmount(n, ccy, digits) {
    if (!Number.isFinite(n)) return 'Unavailable';
    var formatted = new Intl.NumberFormat('en-GB', { minimumFractionDigits: ccy ? 2 : 0, maximumFractionDigits: digits == null ? 2 : digits }).format(n);
    return ccy ? ccy + ' ' + formatted : formatted;
  }
  function linkedTiles(items) {
    return items.map(function(x) { return '<div class="tile"><b class="' + esc(x[2] || '') + '">' +
      esc(x[1]) + '</b><span>' + esc(x[0]) + '</span></div>'; }).join('');
  }
  function heroAmount(id) {
    var b = $(id).querySelector('.tile b'), m = b && /^(\D*)([\d,]+)(\.\d+)?$/.exec(b.textContent);
    if (m) b.innerHTML = '<small>' + esc(m[1]) + '</small>' + esc(m[2]) + '<small>' + esc(m[3] || '') + '</small>';
  }
  // one open position: what it is, what it makes, and where the price stands between its stop and its target
  function positionItem(p, signed) {
    var pnl = signed(p.pnl), buy = p.side === 'buy', e = +p.entry, sl = p.sl == null ? null : +p.sl, tp = p.tp == null ? null : +p.tp;
    var known = p.entry != null && Number.isFinite(e) && sl != null && tp != null && (buy ? sl < e && tp > e : sl > e && tp < e);
    var at = known ? 100 * Math.abs(e - sl) / Math.abs(tp - sl) : 0, now = railAt(p);
    var rail = known ? '<div class="pos-rail" style="--at:' + at.toFixed(1) + '%' + (now == null ? '' : ';--now:' + now.toFixed(1) + '%') + '" aria-hidden="true"><i></i><u' + (now == null ? ' hidden' : '') + '></u></div>' : '';
    return '<li data-id="' + esc(p.ref || '') + '"><div class="pos-top"><div><strong>' + esc(p.symbol || 'Market') + '</strong><span class="pos-side ' + (buy ? 'up' : 'dn') + '">' + (buy ? 'Buy' : 'Sell') + ' ' + esc(p.lots == null ? '' : p.lots) + '</span>' +
      (p.account ? '<small>' + esc(p.account) + '</small>' : '') + '</div>' +
      '<b class="live-net ' + ((pnl && pnl.net) || '') + '">' + esc((pnl && pnl.text) || pnl) + '</b></div>' + rail +
      '<dl class="pos-levels"><div class="' + (sl == null ? 'no-stop' : '') + '"><dt>Stop</dt><dd>' + esc(p.sl ?? 'No stop') + '</dd></div><div><dt>Entry</dt><dd>' + esc(p.entry ?? 'Unavailable') + '</dd></div>' +
      '<div><dt>Price now</dt><dd class="pos-now">' + esc(p.price ?? '–') + '</dd></div>' +
      '<div><dt>Target' + (known ? ' · ' + (Math.abs(tp - e) / Math.abs(e - sl)).toFixed(1) + 'R' : '') + '</dt><dd>' + esc(p.tp ?? 'None') + '</dd></div></dl>' +
      (p.symbol ? '<button class="pos-chart" type="button">See the chart</button>' : '') + '</li>';
  }
  function railAt(p) {
    if (p.price == null || p.sl == null || p.tp == null || +p.tp === +p.sl) return null;
    return Math.max(0, Math.min(100, 100 * (p.price - p.sl) / (p.tp - p.sl)));
  }
  // Draws a list of positions once; after that only the profit, the price and the marker move, so nothing under a finger is replaced.
  function paintPositions(ul, list, signedOf) {
    var sig = JSON.stringify(list.map(function (p) { return [p.ref, p.symbol, p.entry, p.sl, p.tp, p.lots, p.account]; }));
    if (!list.length || ul.dataset.sig !== sig) {
      ul.dataset.sig = sig;
      ul.innerHTML = list.length ? list.map(function (p) { return positionItem(p, signedOf(p)); }).join('') : '<li class="pos-none">No open trades.</li>';
      ul.querySelectorAll('.pos-chart').forEach(function (b) { b.onclick = function () { var id = b.closest('li').dataset.id; openTradeChart((ul.list || []).find(function (p) { return String(p.ref || '') === id; })); }; });
    } else list.forEach(function (p, i) {
      var li = ul.children[i], pnl = signedOf(p)(p.pnl), b = li.querySelector('.live-net'), rail = li.querySelector('.pos-rail'), now = railAt(p);
      b.textContent = (pnl && pnl.text) || pnl; b.className = 'live-net ' + ((pnl && pnl.net) || '');
      li.querySelector('.pos-now').textContent = p.price ?? '–';
      if (rail && now != null) { rail.style.setProperty('--now', now.toFixed(1) + '%'); rail.querySelector('u').hidden = false; }
    });
    ul.list = list;
  }
  // the recent closed fills as bars, oldest first: up for a win, down for a loss, the height its size
  function drawCloseBars(list, display) {
    var box = $('linked-close-bars'), rows = list.filter(function (h) { return Number.isFinite(h.net); }).slice().reverse();
    var top = Math.max.apply(null, rows.map(function (h) { return Math.abs(h.net); }).concat(0));
    box.hidden = rows.length < 2 || !top;
    var won = rows.filter(function (h) { return h.net > 0; }).length, lost = rows.filter(function (h) { return h.net < 0; }).length;
    box.setAttribute('aria-label', 'Last ' + rows.length + ' closing fills, oldest first: ' + won + ' won, ' + lost + ' lost');
    box.innerHTML = box.hidden ? '' : rows.map(function (h) { return '<i class="' + (h.net > 0 ? 'up' : h.net < 0 ? 'dn' : '') + '" style="--h:' + Math.max(5, 100 * Math.abs(h.net) / top).toFixed(0) + '%" title="' + esc(h.symbol + ' ' + h.side + ' · ' + display(h.net)) + '"></i>'; }).join('');
  }
  function linkedRows(id, headers, rows, empty) {
    var t = $(id);
    if (!rows.length) { t.innerHTML = '<tr><td>' + esc(empty) + '</td></tr>'; return; }
    t.innerHTML = '<tr>' + headers.map(x => '<th scope="col">' + esc(x) + '</th>').join('') +
      '</tr>' + rows.map(a => '<tr>' + a.map(x => x && x.trade != null ? '<td><button class="row-chart" type="button" data-trade="' + x.trade + '">' + esc(x.text) + '</button></td>' : x && x.net ? '<td class="live-net ' + x.net + '">' + esc(x.text) + '</td>' : '<td>' + esc(x) + '</td>').join('') + '</tr>').join('');
  }
  function drawLinkedCurve(points) {
    var fig = $('linked-curve'), graph = fig.querySelector('svg');
    if (!Array.isArray(points) || points.length !== 31 || !points.every(Number.isFinite)) {
      fig.hidden = true; graph.replaceChildren(); return;
    }
    var hi = Math.max(0,...points), lo = Math.min(0,...points), span = hi-lo;
    function y(n) { return span > 0 ? (122-112*(n-lo)/span).toFixed(2) : '66'; }
    var vertices = points.map(function(n,i){return (i*20) + ',' + y(n);}).join(' ');
    graph.innerHTML = '<line class="curve-zero" x1="0" x2="600" y1="' + y(0) + '" y2="' + y(0) + '"/>' +
      '<polygon class="curve-fill" points="0,132 ' + vertices + ' 600,132"/><polyline class="curve-result" points="' + vertices + '"/>';
    fig.hidden = false;
  }
  // read the curve: move over it (or drag on a phone) and the caption names the day and the total up to it
  function readCurve(j, signed) {
    var svg = $('linked-curve').querySelector('svg'), net = $('linked-curve-net'), pts = j.closedCurve, end = Date.parse(j.at), rest = net.textContent;
    if ($('linked-curve').hidden || !Number.isFinite(end)) { $('curve-from').textContent = $('curve-to').textContent = ''; svg.onpointermove = svg.onpointerleave = null; return; }
    var day = function (i) { return new Date(end - (30 - i) * 864e5).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }); };
    $('curve-from').textContent = day(0); $('curve-to').textContent = day(30);
    var line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('class', 'curve-at'); line.setAttribute('y1', '0'); line.setAttribute('y2', '132'); line.style.display = 'none'; svg.append(line);
    svg.onpointermove = function (e) {
      var r = svg.getBoundingClientRect(), i = Math.max(0, Math.min(30, Math.round(30 * (e.clientX - r.left) / r.width))), v = signed(pts[i]);
      line.setAttribute('x1', i * 20); line.setAttribute('x2', i * 20); line.style.display = '';
      net.textContent = (v.text || v) + ' by ' + day(i);
    };
    svg.onpointerleave = function () { line.style.display = 'none'; net.textContent = rest; };
  }
  var linkedNow = null, linkedDay = null, breakBy = 'market';
  function twoSigned(n) { var t = Math.abs(n).toFixed(2); return (+t ? (n > 0 ? '+' : '−') : '') + t; }   // no sign on a figure that rounds to 0.00
  function signedIn(c) { return function (n) { if (Math.abs(n) < 0.005) n = 0; return n ? { net: cls(n) || 'none', text: (n > 0 ? '+' : '−') + accountAmount(Math.abs(n), c) } : accountAmount(n, c); }; }
  // the closed list: the latest 20, or every fill of the day picked in the calendar
  function drawClosed(j, signed) {
    var list = linkedDay ? j.closes.filter(function (h) { return String(h.closedAt).slice(0, 10) === linkedDay; }) : j.closes.slice(0, 20), clear = $('linked-day-clear');
    clear.hidden = !linkedDay; clear.textContent = 'Show all days';
    clear.onclick = function (e) { e.preventDefault(); pickDay(null); };
    linkedRows('linked-close-table', ['Market','Side','Lots','Closed (UTC)','Net P&L'], list.map(function (h) {
      return [{ trade: j.closes.indexOf(h), text: h.symbol }, h.side, h.lots == null ? 'Unavailable' : h.lots, h.closedAt ? stamp(h.closedAt) : 'Unavailable', signed(h.net)];
    }), linkedDay ? 'Nothing closed on this day.' : 'No closed trades in the last 30 days.');
    drawCloseBars(list, function (n) { return accountAmount(n, j.account.currency); });
  }
  $('linked-close-table').onclick = function (e) { var b = e.target.closest('.row-chart'); if (b && linkedNow) openTradeChart(linkedNow.closes[+b.dataset.trade]); };
  function pickDay(day) {
    linkedDay = day === linkedDay ? null : day; drawClosed(linkedNow, signedIn(linkedNow.account.currency));
    $('linked-days').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.day === linkedDay)); });
    if (linkedDay) { var d = $('linked-close-table').closest('details'); d.open = true; d.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
  }
  // the last 30 days as a calendar, a day green or red by what closed on it (UTC days, the broker's own net)
  function drawDays(j, signed) {
    var box = $('linked-days'), end = Math.floor(Date.parse(j.at) / 864e5), by = {}; box.replaceChildren();
    if (!j.historyComplete || !Number.isFinite(end)) return;
    j.closes.forEach(function (h) { if (!Number.isFinite(h.net)) return; var d = String(h.closedAt).slice(0, 10); (by[d] = by[d] || { net: 0, n: 0 }).net += h.net; by[d].n++; });
    Object.keys(by).forEach(function (d) { by[d].net = Math.round(by[d].net * 100) / 100; });   // a day that ends level is level, not a hair above or under it
    var top = Math.max.apply(null, Object.keys(by).map(function (d) { return Math.abs(by[d].net); }).concat(0));
    var first = end - 30, lead = (new Date(first * 864e5).getUTCDay() + 6) % 7, html = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(function (d) { return '<span class="day-h">' + d + '</span>'; }).join('');
    for (var k = 0; k < lead; k++) html += '<span></span>';
    for (var i = first; i <= end; i++) {
      var iso = new Date(i * 864e5).toISOString().slice(0, 10), x = by[iso], date = new Date(i * 864e5), n = date.getUTCDate(), label = n === 1 || i === first ? date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : n;
      if (!x) { html += '<span class="day">' + label + '</span>'; continue; }
      var t = signed(x.net), short = (x.net > 0 ? '+' : x.net < 0 ? '−' : '') + new Intl.NumberFormat('en-GB', { maximumFractionDigits: Math.abs(x.net) < 10 ? 2 : 0, notation: Math.abs(x.net) >= 1e4 ? 'compact' : 'standard' }).format(Math.abs(x.net));
      html += '<button type="button" class="day ' + (x.net > 0 ? 'up' : x.net < 0 ? 'dn' : '') + '" data-day="' + iso + '" aria-pressed="false" style="--s:' + (top ? 18 + 34 * Math.abs(x.net) / top : 0).toFixed(0) + '%" aria-label="' +
        esc(date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }) + ': ' + (t.text || t) + ', ' + x.n + (x.n === 1 ? ' closed fill' : ' closed fills')) + '">' + label + '<b>' + short + '</b></button>';
    }
    box.innerHTML = html;
    box.querySelectorAll('button').forEach(function (b) { b.onclick = function () { pickDay(b.dataset.day); }; });
  }
  // where the result comes from: by market, by weekday, by hour (UTC)
  function drawBreak(j, signed) {
    var tabs = $('linked-break-tabs'), names = { market: 'Market', day: 'Weekday', hour: 'Hour' }, rows = {}; tabs.replaceChildren();
    $('linked-break-card').hidden = !j.historyComplete || !j.closes.length; if ($('linked-break-card').hidden) return;
    Object.keys(names).forEach(function (k) { var b = document.createElement('button'); b.type = 'button'; b.textContent = names[k]; b.dataset.on = String(k === breakBy); b.setAttribute('aria-pressed', String(k === breakBy));
      b.onclick = function () { breakBy = k; drawBreak(j, signed); $('linked-break-tabs').children[Object.keys(names).indexOf(k)].focus(); }; tabs.append(b); });
    j.closes.forEach(function (h) { if (!Number.isFinite(h.net)) return; var d = new Date(h.closedAt), o = breakBy === 'market' ? 0 : breakBy === 'day' ? (d.getUTCDay() + 6) % 7 : d.getUTCHours();
      var k = breakBy === 'market' ? h.symbol : breakBy === 'day' ? d.toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' }) : String(o).padStart(2, '0') + ':00 UTC';
      var r = rows[k] = rows[k] || { k: k, o: o, net: 0, n: 0, w: 0 }; r.net += h.net; r.n++; if (h.net > 0) r.w++; });
    var list = Object.keys(rows).map(function (k) { return rows[k]; }).sort(function (a, b) { return a.o - b.o || b.net - a.net; }), top = Math.max.apply(null, list.map(function (r) { return Math.abs(r.net); }).concat(0.01));
    $('linked-break').innerHTML = list.map(function (r) { var t = signed(r.net);
      return '<li><span>' + esc(r.k) + '<small>' + r.n + (r.n === 1 ? ' fill, ' : ' fills, ') + Math.round(100 * r.w / r.n) + '% won</small></span><i class="' + cls(r.net) + '" style="--w:' + (100 * Math.abs(r.net) / top).toFixed(0) + '%"></i><b class="live-net ' + cls(r.net) + '">' + esc(t.text || t) + '</b></li>'; }).join('');
  }
  // ---- one trade on its chart: candles from the site's own feed, the trade's levels as lines
  var SITE_KEY = { GOLD: 'xau', SILVER: 'xag', USTEC: 'nas100', NAS: 'nas100', NDX: 'nas100', US: 'us30', DJ: 'us30', SPX: 'spx500' };
  function siteKey(symbol) {
    var u = String(symbol || '').toUpperCase();
    if (/^(NAS|US(TEC|100)|NDX)/.test(u)) return 'nas100'; if (/^(US500|SPX)/.test(u)) return 'spx500'; if (/^(US30|DJ|WS30)/.test(u)) return 'us30';
    var m = /^[A-Z]+/.exec(u), k = m ? m[0] : '';
    if (/^XA[UG]USD/.test(k)) return k.slice(0, 3).toLowerCase();
    return SITE_KEY[k] || k.slice(0, 6).toLowerCase();
  }
  var chartLib = null, chartNow = null, chartSeq = 0;
  function loadChartLib() {
    return window.LightweightCharts ? Promise.resolve() : chartLib = chartLib || new Promise(function (ok, no) { var x = document.createElement('script'); x.src = $('trade-chart-lib').content.querySelector('script').getAttribute('src'); x.onload = ok; x.onerror = function () { chartLib = null; no(Error('chart')); }; document.head.append(x); });
  }
  function solid(token) {   // a token as plain rgb: the chart library reads no variables
    var c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }), p = document.createElement('span'); c.width = c.height = 1; p.style.color = 'var(' + token + ')'; $('trade-chart').append(p);
    x.fillStyle = getComputedStyle(p).color; x.fillRect(0, 0, 1, 1); p.remove(); var d = x.getImageData(0, 0, 1, 1).data; return 'rgb(' + d[0] + ',' + d[1] + ',' + d[2] + ')';
  }
  async function openTradeChart(t) {
    if (!t) return;
    var dlg = $('trade-chart'), box = $('trade-chart-box'), note = $('trade-chart-note'), seq = ++chartSeq, closed = t.closedAt ? Date.parse(t.closedAt) / 1000 : null, end = closed || Date.now() / 1000, start = t.openedAt ? Date.parse(t.openedAt) / 1000 : null;
    $('trade-chart-t').textContent = t.symbol + ' ' + (t.side === 'sell' ? 'sell' : 'buy');
    $('trade-chart-sub').textContent = [start ? 'Opened ' + stamp(t.openedAt) : null, closed ? 'closed ' + stamp(t.closedAt) : 'open now'].filter(Boolean).join(', ');
    if (chartNow) { chartNow.remove(); chartNow = null; } box.replaceChildren(); note.textContent = 'Loading the candles…'; if (!dlg.open) dlg.showModal();
    var F = [['1m', 60], ['5m', 300], ['15m', 900], ['1h', 3600], ['4h', 14400]], f = start ? F.find(function (x) { return (end - start) / x[1] <= 90; }) || F[4] : F[1];
    var from = Math.floor((start || end - 100 * f[1]) - 45 * f[1]), to = Math.ceil(closed ? Math.min(Date.now() / 1000, end + 25 * f[1]) : end);
    try {
      var got = await Promise.all([get('/md/bars?sym=' + encodeURIComponent(siteKey(t.symbol)) + '&tf=' + f[0] + '&from=' + from + '&to=' + to), loadChartLib()]);
      if (seq !== chartSeq || !dlg.open) return;
      var bars = got[0].bars; if (!Array.isArray(bars) || !bars.length) throw Error('no candles');
      var ink = solid('--lc-ink'), up = solid('--lc-rise'), dn = solid('--lc-fall'), mut = solid('--lc-muted'), line = 'rgba(' + mut.slice(4, -1) + ',.16)';
      var ch = chartNow = LightweightCharts.createChart(box, { autoSize: true, layout: { background: { color: 'transparent' }, textColor: mut, fontFamily: getComputedStyle(document.body).fontFamily }, grid: { vertLines: { color: line }, horzLines: { color: line } }, rightPriceScale: { borderColor: line }, timeScale: { borderColor: line, timeVisible: true } });
      var lv = [t.entry, t.exit, t.sl, t.tp].filter(function (x) { return x != null; }).map(Number), dec = Math.min(5, Math.max(2, Math.max.apply(null, lv.map(function (x) { return (String(x).split('.')[1] || '').length; }).concat(2))));
      var se = ch.addCandlestickSeries({ upColor: up, downColor: dn, wickUpColor: up, wickDownColor: dn, borderVisible: false, lastValueVisible: !closed, priceLineVisible: false, priceFormat: { type: 'price', precision: dec, minMove: Math.pow(10, -dec) },
        autoscaleInfoProvider: function (o) { var r = o(); if (r && lv.length) { r.priceRange.minValue = Math.min.apply(null, lv.concat(r.priceRange.minValue)); r.priceRange.maxValue = Math.max.apply(null, lv.concat(r.priceRange.maxValue)); } return r; } });
      se.setData(bars.map(function (b) { return { time: b.time, open: b.open, high: b.high, low: b.low, close: b.close }; }));
      [['Entry', t.entry, ink, 0], ['Exit', t.exit, mut, 2], ['Stop', t.sl, dn, 0], ['Target', t.tp, up, 0]].forEach(function (x) { if (x[1] != null) se.createPriceLine({ price: +x[1], color: x[2], lineWidth: 2, lineStyle: x[3], axisLabelVisible: true, title: x[0] }); });
      var on = function (at) { for (var i = bars.length - 1; i >= 0; i--) if (bars[i].time <= at) return bars[i].time; return null; }, buy = t.side !== 'sell', M = [];
      if (start && on(start) != null) M.push({ time: on(start), position: buy ? 'belowBar' : 'aboveBar', shape: buy ? 'arrowUp' : 'arrowDown', color: ink, text: 'In' });
      if (closed && on(closed) != null) M.push({ time: on(closed), position: buy ? 'aboveBar' : 'belowBar', shape: 'circle', color: t.net > 0 ? up : t.net < 0 ? dn : mut, text: 'Out' });
      se.setMarkers(M); ch.timeScale().fitContent();
      note.textContent = 'Candles from the site’s own feed, so they can differ slightly from your broker’s.' + (closed ? ' cTrader does not keep a closed trade’s stop and target.' : '');
    } catch (e) { if (seq === chartSeq) note.textContent = 'The candles for ' + t.symbol + ' could not be loaded.'; }
  }
  $('trade-chart-x').onclick = function () { $('trade-chart').close(); };
  $('trade-chart').onclick = function (e) { if (e.target === this) this.close(); };
  $('trade-chart').addEventListener('close', function () { chartSeq++; if (chartNow) { chartNow.remove(); chartNow = null; } });

  // ---- every account at once, live: one stream while the Overview is on the screen
  var overviewAll = true, allNow = null, allStream = null, allTimer = null, allFails = 0;
  function groupsOf(list) {   // demo money and real money are never added together, nor are two currencies
    var g = new Map(); list.forEach(function (a) { if (a.error || a.balance == null) return; var k = a.kind + '|' + (a.currency || ''); if (!g.has(k)) g.set(k, { kind: a.kind, currency: a.currency, list: [] }); g.get(k).list.push(a); });
    return Array.from(g.values()).sort(function (a, b) { return b.list.length - a.list.length; });
  }
  function totalOf(list, f) { var sum = 0; for (var a of list) { var v = f(a); if (v == null || !Number.isFinite(v)) return null; sum += v; } return sum; }
  function atStops(a) { return totalOf(a.positions, function (p) { return p.atStop; }); }
  function paintAll() {
    if (!allNow) return;
    var A = allNow.accounts, G = groupsOf(A), bad = A.filter(function (a) { return a.error || a.balance == null; }).length, box = $('all-totals');
    box.innerHTML = G.map(function (g, i) {
      var c = g.currency, signed = signedIn(c), day = totalOf(g.list, function (a) { return a.today && a.today.net; }), n = totalOf(g.list, function (a) { return a.today && a.today.n; }), open = totalOf(g.list, function (a) { return a.floating; }), bal = totalOf(g.list, function (a) { return a.balance; }),
        pos = [].concat.apply([], g.list.map(function (a) { return a.positions; })), bare = pos.filter(function (p) { return p.sl == null; }).length, stop = totalOf(g.list, atStops);
      var cell = function (name, v, more, cl) { var t = v && v.text || v; return '<div class="tile"><b class="' + (cl || v && v.net || '') + '">' + esc(t) + '</b><span>' + esc(name) + (more ? ' · ' + esc(more) : '') + '</span></div>'; };
      return '<div class="all-total" id="all-total-' + i + '"><div class="tiles"><div class="tile"><b>' + esc(accountAmount(bal, c)) + '</b><span>' + (g.kind === 'demo' ? 'Demo money' : 'Real money') + ' · ' + g.list.length + (g.list.length === 1 ? ' account' : ' accounts') + '</span></div>' +
        cell('Closed today', day == null ? 'Unavailable' : signed(day), day && bal - day > 0 ? twoSigned(100 * day / (bal - day)) + '%' : n === 0 ? 'no trades' : '') +
        cell('Open now', open == null ? 'Unavailable' : signed(open), pos.length ? pos.length + (pos.length === 1 ? ' trade' : ' trades') : 'no trades') +
        (bare ? cell('Without a stop', String(bare), '', 'dn no-stop') : cell('If every stop is hit', !pos.length ? 'Nothing at risk' : stop == null ? 'Not measured yet' : signed(stop))) + '</div></div>';
    }).join('') || '<p>No account could be read. Refresh to try again.</p>';
    G.forEach(function (g, i) { heroAmount('all-total-' + i); });
    var room = Array.from(document.querySelectorAll('#st-tiles .tile')).find(function (t) { return /^Room before the daily stop$/.test(t.querySelector('span').textContent); });
    $('all-note').textContent = [bad ? bad + (bad === 1 ? ' account' : ' accounts') + ' could not be read and is not in these totals.' : '', allNow.more ? allNow.more + ' more linked, not shown here.' : '', room ? 'Real-money bot: ' + room.querySelector('b').textContent + ' left before its daily stop.' : ''].filter(Boolean).join(' ');
    var open = []; A.forEach(function (a) { a.positions.forEach(function (p) { open.push({ ...p, currency: a.currency, account: (a.tail ? '•' + a.tail : 'Account') + (a.kind === 'demo' ? ' demo' : ' real money') }); }); });
    paintPositions($('all-open'), open, function (p) { return signedIn(p.currency); });
    var ul = $('all-list'), keys = A.map(function (a) { return a.key; }).join();
    if (ul.dataset.keys !== keys) { ul.dataset.keys = keys; ul.replaceChildren(); A.forEach(function (a) { var li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.onclick = function () { chooseAccount(a.key); }; li.append(b); ul.append(li); }); }
    A.forEach(function (a, i) { var signed = signedIn(a.currency), day = a.today ? signed(a.today.net) : 'Unavailable', fl = a.floating == null ? 'Unavailable' : signed(a.floating), td = function (n, v) { return '<span><small>' + n + '</small><b class="live-net ' + (v.net || '') + '">' + esc(v.text || v) + '</b></span>'; };
      ul.children[i].firstChild.innerHTML = '<span class="all-name"><strong>' + esc(a.tail ? '•' + a.tail : 'Linked account') + '</strong><em class="live-chip ' + (a.kind === 'demo' ? 'live-demo-chip">Demo' : 'live-risk-chip">Real money') + '</em></span>' +
        (a.error ? '<span class="all-bad">Could not be read</span>' : '<span><small>Balance</small><b>' + esc(accountAmount(a.balance, a.currency)) + '</b></span>' + td('Closed today', day) + td('Open now', fl)); });
  }
  function onAll(j) {
    allNow = j; $('all-status').textContent = 'Live · ' + new Date(j.at).toLocaleTimeString('en-GB', { timeZone: 'UTC' }) + ' UTC';
    if (overviewAll) paintAll();
    else if (linkedNow && !$('live-linked-content').hidden) {   // one account on the screen: its open trades move too
      var a = j.accounts.find(function (x) { return x.key === linkedNow.key; }); if (!a || a.error) return;
      var had = new Map(linkedNow.positions.map(function (p) { return [String(p.ref), p]; })), ids = a.positions.map(function (p) { return String(p.ref); });
      if (ids.length !== had.size || ids.some(function (id) { return !had.has(id); })) { if (Date.now() - (linkedViewLast && linkedViewLast.at || 0) > 15000) viewLinkedAccount(true); return; }
      linkedNow.positions = a.positions.map(function (p) { var o = had.get(String(p.ref)); return { ...o, sl: p.sl, tp: p.tp, price: p.price, pnl: p.pnl ?? o.pnl }; });
      paintPositions($('linked-position-table'), linkedNow.positions, function () { return signedIn(linkedNow.account.currency); });
      drawBalance({ ...linkedNow, balance: a.balance, floating: a.floating, equity: a.equity, openCount: a.positions.length });
    }
  }
  function streamWanted() { return !document.hidden && !$('live-overview').hidden && !$('app').hidden && autoAccounts.length > 0 && (overviewAll || !!$('live-account-view').value); }
  function streamSync() { if (!streamWanted()) { clearTimeout(allTimer); allTimer = null; if (allStream) allStream.abort(); } else if (!allStream && !allTimer) runStream(); }
  async function runStream() {
    var ac = allStream = new AbortController(), got = false, text = '';
    try {
      var r = await fetch('/api/ctrader-link', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'obsidian-v3-all' }), signal: ac.signal });
      if (!r.ok) throw Error(r.status === 429 ? 'busy' : 'failed');
      if (!/event-stream/.test(r.headers.get('content-type') || '')) { var why = await r.json(); allFails = 5; throw Error(why.state === 'reconnect' || why.state === 'not-linked' ? 'link' : 'failed'); }
      var reader = r.body.getReader(), dec = new TextDecoder();
      for (;;) {
        var x = await reader.read(); if (x.done) break; text += dec.decode(x.value, { stream: true });
        var parts = text.split('\n\n'); text = parts.pop();
        for (var part of parts) { var data = /^data: (\{.*)$/m.exec(part); if (data) { var j = JSON.parse(data[1]); if (Array.isArray(j.accounts)) { got = true; allFails = 0; onAll(j); } } }
      }
    } catch (e) {
      if (!ac.signal.aborted && !got) $('all-status').textContent = e.message === 'busy' ? 'Too many Live tabs are open. Close one to see moving figures.' : e.message === 'link' ? 'Reconnect cTrader in Accounts & orders to see your accounts.' : allNow ? 'Reconnecting. These figures are from ' + stamp(allNow.at) + '.' : 'Your accounts could not be read. Trying again…';
    } finally {
      if (allStream === ac) allStream = null;
      if (streamWanted() && !allTimer) allTimer = setTimeout(function () { allTimer = null; streamSync(); }, got ? 1000 : Math.min(60000, 3000 * Math.pow(2, allFails++)));
    }
  }
  document.addEventListener('visibilitychange', streamSync);
  function chooseAccount(key) { overviewAll = false; $('live-account-view').value = key; rememberOverview(key); viewLinkedAccount(true); $('live-account-cards').scrollIntoView({ block: 'nearest' }); }
  function chooseAll() { overviewAll = true; rememberOverview('all'); viewLinkedAccount(false); }

  function drawBalance(j) {
    var c = j.account.currency, display = function (n) { return accountAmount(n, c); };
    $('linked-balance-tiles').innerHTML = linkedTiles([
      ['Balance',display(j.balance)],['Equity',display(j.equity)],['Open P&L',display(j.floating),cls(j.floating)],
      ['Open positions',j.openCount],['Pending orders',j.pendingCount]
    ]);
    heroAmount('linked-balance-tiles');
  }
  function renderLinkedAccount(j) {
    var c = j.account.currency, display = function(n){return accountAmount(n,c);}, signed = signedIn(c);
    drawBalance(j);
    $('linked-performance-tiles').innerHTML = linkedTiles([
      ['Net closed P&L',display(j.netClosed),cls(j.netClosed)],
      ['Closing fills',j.closedCount == null ? 'Unavailable' : j.closedCount],
      ['Profitable fills',Number.isFinite(j.profitable) ? accountAmount(j.profitable,null,1) + '%' : 'Unavailable']
    ]);
    $('linked-positions-note').textContent = j.openCount > j.positions.length ?
      'Showing ' + j.positions.length + ' of ' + j.openCount + ' positions.' : '';
    $('linked-history-note').textContent = j.historyComplete ?
      'Tap a market to see the trade on its chart. The latest 20, after swap and commission; part closes count on their own.' :
      'Broker history is incomplete. Full-period totals are not shown.';
    linkedNow = j; paintPositions($('linked-position-table'), j.positions, function () { return signed; });
    linkedDay = null; drawClosed(j, signed); drawDays(j, signed); drawBreak(j, signed);
    drawLinkedCurve(j.closedCurve);
    { var n30 = signed(j.netClosed); $('linked-curve-net').textContent = Number.isFinite(j.netClosed) ? (n30.text || n30) + ' in 30 days' : ''; }
    readCurve(j, signed);
    $('live-linked-content').hidden = false;
    $('live-linked-status').textContent = j.at ? 'Snapshot: ' + stamp(j.at) : 'Broker snapshot.';
  }
  var overviewPicked = false, overviewListed = false, overviewButtonByKey = new Map();
  function rememberOverview(key) {
    overviewPicked = true;
    try { sessionStorage.setItem('mxLiveOverviewAccount', key); } catch (e) {}
  }
  function drawAccountDirectory() {
    var cards = $('live-account-cards'), view = $('live-account-view');
    for (const option of view.options) {
      const key = option.value, kind = option.dataset.kind;
      if (overviewButtonByKey.has(key)) continue;
      const card = document.createElement('button'), body = document.createElement('span'),
        label = document.createElement('strong'), sub = document.createElement('small'),
        badge = document.createElement('span');
      card.type = 'button'; card.className = 'live-account-card';
      if (!key) card.id = 'live-existing-account';
      label.textContent = key ? (option.dataset.tail ? 'Account •' + option.dataset.tail : 'Linked account') : 'Existing runner';
      sub.textContent = key ? 'cTrader account' : 'Separate from Obsidian V3';
      badge.className = 'live-chip ' + (kind === 'demo' ? 'live-demo-chip' : 'live-risk-chip');
      badge.textContent = kind === 'demo' ? 'Demo' : key ? 'Live' : 'Real money';
      card.onclick = function () {
        if (!overviewAll && view.value === key) { rememberOverview(key); return; }
        chooseAccount(key);
      };
      body.append(label, sub); card.append(body, badge); overviewButtonByKey.set(key,card);
    }
    const keys = new Set(Array.from(view.options, option => option.value));
    for (const [key,card] of overviewButtonByKey) {
      if (!keys.has(key)) { card.remove(); overviewButtonByKey.delete(key); }
    }
    if (!$('live-all-accounts')) { const all = document.createElement('button'), t = document.createElement('strong'); all.type = 'button'; all.id = 'live-all-accounts'; all.className = 'live-account-card'; t.textContent = 'All accounts'; all.append(t); all.onclick = chooseAll; cards.append(all); }
    $('live-all-accounts').hidden = !autoAccounts.length; cards.append($('live-all-accounts'));
    for (const key of [...keys].filter(Boolean).concat('')) cards.append(overviewButtonByKey.get(key));
  }
  function syncAccountDirectory(option) {
    for (const [key,card] of overviewButtonByKey) card.setAttribute('aria-pressed',String(!overviewAll && key === option.value));
    if ($('live-all-accounts')) $('live-all-accounts').setAttribute('aria-pressed', String(overviewAll));
    var row = $('live-account-cards'), chosen = overviewAll ? $('live-all-accounts') : overviewButtonByKey.get(option.value);   // a phone's row slides to the chosen account
    if (chosen && row.scrollWidth > row.clientWidth) row.scrollLeft = chosen.offsetLeft - row.offsetLeft - 16;
    $('live-account-name').textContent = !option.value ? 'Existing runner' :
      option.dataset.tail ? 'Account ending ' + option.dataset.tail : 'Linked cTrader account';
  }
  drawAccountDirectory();
  syncAccountDirectory($('live-account-view').options[0]);
  async function viewLinkedAccount(force) {
    var select = $('live-account-view'), option = select.options[select.selectedIndex], key = select.value;
    syncAccountDirectory(option);
    var all = overviewAll && autoAccounts.length > 0;
    $('live-all-view').hidden = !all;
    if (all) {
      ++linkedViewRequest; if (linkedViewController) linkedViewController.abort(); linkedViewController = null; linkedViewLast = null;
      $('live-runner-view').hidden = $('live-linked-view').hidden = true; paintAll(); streamSync(); return;
    }
    streamSync();
    if (!force && linkedViewLast && linkedViewLast.key === key && Date.now()-linkedViewLast.at < 300000) return;
    var seq = ++linkedViewRequest;
    if (linkedViewController) linkedViewController.abort();
    linkedViewController = null;
    $('live-runner-view').hidden = !!key;
    $('live-linked-view').hidden = !key;
    $('live-linked-content').hidden = true;
    var chip = $('live-account-kind');
    chip.dataset.kind = key ? option.dataset.kind : '';
    chip.textContent = !key ? 'Real-money runner' : option.dataset.kind === 'demo' ? 'Demo · read only' : 'Live · read only';
    if (!key) return;
    var cancel = linkedViewController = new AbortController();
    $('live-linked-status').textContent = 'Loading selected account…';
    try {
      var r = await fetch('/api/ctrader-link',{method:'POST',credentials:'same-origin',cache:'no-store',
        headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'obsidian-v3-account',account:key}),signal:cancel.signal});
      var j = await r.json();
      if (seq !== linkedViewRequest || select.value !== key) return;
      if (j.state === 'reconnect' || j.state === 'not-linked') {
        $('live-linked-status').textContent = 'Reconnect this account in Accounts & orders to view its stats.'; return;
      }
      if (!r.ok || j.state !== 'verified' || j.account?.kind !== option.dataset.kind ||
          !Array.isArray(j.positions) || !Array.isArray(j.closes)) throw new Error('account snapshot unavailable');
      j.key = key; renderLinkedAccount(j);
      linkedViewLast = {key:key,at:Date.now()};
    } catch (e) {
      if (seq === linkedViewRequest && select.value === key)
        $('live-linked-status').textContent = 'Could not load this account. Refresh to try again.';
    }
  }
  $('live-account-view').onchange = function(){ viewLinkedAccount(true); };
  $('live-view-selected-account').onclick = function(){
    var key = $('v3-linked-account').value, view = $('live-account-view');
    if (!key || !Array.from(view.options).some(o => o.value === key)) return;
    overviewAll = false; view.value = key; rememberOverview(key);
    if (location.hash !== '#live-overview') history.pushState(null,'','#live-overview');
    enterLiveArea('#live-overview',true);
    viewLinkedAccount(true);
  };
  function paintV3Switches() {
    paintV3Now();
    var root = $('v3-auto-accounts'), status = $('v3-auto-status'), typing = root.contains(document.activeElement) ? document.activeElement.dataset.risk : null;
    root.replaceChildren();
    var enabled = autoState?.enabled || [];
    var headline = enabled.length ? (autoState.available ? enabled.length + ' V3 account' + (enabled.length === 1 ? ' on' : 's on') : 'V3 routing unavailable') :
      autoState ? 'Automatic orders off' : 'Order status unavailable';
    $('v3-auto-count').textContent = headline;
    $('v3-auto-badge').setAttribute('aria-label', 'Obsidian V3: ' + headline);
    if (!autoStopping) $('v3-stop-all').disabled = false;
    var fixes=0;
    for (var a of autoAccounts) {
      var active = enabled.some(x => x.key === a.key && x.kind === a.kind);
      var row=document.createElement('div'); row.className='v3-switch-row'; row.dataset.state=active?'wait':'off';
      var detail=document.createElement('div'), head=document.createElement('div'), name=document.createElement('strong'),
        badge=document.createElement('span'), text=document.createElement('p'), btn=document.createElement('button');
      head.className='v3-switch-row-header'; text.className='v3-switch-status';
      name.textContent=a.tail?'Account ending '+a.tail:'Linked account';
      badge.className='live-chip '+(a.kind==='demo'?'live-demo-chip':'live-risk-chip');
      badge.textContent=a.kind==='demo'?'Demo':'Live · real money';
      text.textContent=!autoState?'Status unavailable':active?(autoState.available?'On for new V3 orders':'Arm saved · routing unavailable'):autoState.available?'Off':'Off · order routing unavailable';
      var seen=active&&autoState.available&&v3Record&&v3Record.checks.find(c=>c.key===a.key);
      if(seen)text.textContent=!seen.reason?'On · ready at '+v3Time(seen.at):seen.reason==='v3-trade-open'?'On · one V3 trade is open':'On, but not ready: '+v3Why(seen.reason);
      if(seen)row.dataset.state=!seen.reason||seen.reason==='v3-trade-open'?'ready':'fix';
      if(row.dataset.state==='fix')fixes++;
      if(active&&v3Small[a.key])text.textContent+='. '+v3Small[a.key];
      btn.className='btn';btn.type='button';btn.textContent=active?'Turn off':'Turn on';btn.dataset.on=String(active);
      btn.setAttribute('aria-label',btn.textContent+' V3 orders for '+(a.kind==='demo'?'demo':'live')+' '+name.textContent);
      btn.disabled=autoStarting||!autoState||(!active&&!autoState.available);
      (function(account,on){btn.onclick=function(){changeV3Switch(account,!on);};})(a,active);
      head.append(name,badge);detail.append(head,text);row.append(detail,btn);
      if(a.kind==='demo'){
        btn.textContent=active?'Turn V3 off':'Turn V3 on';
        PLANS.forEach(function(p){
          var set=(autoState?.[p.id]||[]).find(x=>x.key===a.key), runs=!!set&&set.on, box=document.createElement('div'), say=document.createElement('p'), sw=document.createElement('button');
          if(runs&&!active)row.dataset.state='ready';
          box.className='v3-original';say.className='v3-switch-status';say.textContent=planStatus(p,set);
          sw.className='btn';sw.type='button';sw.textContent=(runs?'Turn off ':'Turn on ')+p.name;sw.dataset.on=String(runs);
          sw.setAttribute('aria-label',sw.textContent+' for demo '+name.textContent);sw.disabled=autoStarting||!autoState;
          (function(account,on){sw.onclick=function(){changePlan(p,account,!on);};})(a,runs);
          box.append(say,sw);row.append(box);
        });
        if(autoState?.riskLimits)row.append(riskForm(a,name.textContent));
      }
      root.append(row);
    }
    if(typing){var back=root.querySelector('[data-risk="'+CSS.escape(typing)+'"]');if(back)back.focus({preventScroll:true});}
    if(fixes)headline+=' · '+(fixes===enabled.length?(fixes===1?'not connected':'none connected'):fixes+' not connected');
    $('v3-auto-count').textContent = headline;
    $('v3-auto-badge').setAttribute('aria-label', 'Obsidian V3: ' + headline);
    $('v3-auto-badge').dataset.state=!enabled.length||!autoState.available?'off':fixes?'fix':'ready';
    status.textContent=!autoState?'Order controls could not be verified. Refresh to retry.':
      !autoAccounts.length?'Link cTrader to see account controls.':
      autoState.available?'':'V3 order routing is not connected, so V3 cannot be turned on now.';
  }
  // The risk a trade of each strategy on one demo account (22 Dec 2026). What is typed is kept here, so the page's own refresh never wipes it.
  var riskDraft={}, riskSay={};
  function riskForm(a,name){
    var lim=autoState.riskLimits, saved=autoState.risk?.[a.key]||{}, draft=riskDraft[a.key]||{}, form=document.createElement('form'), acts=document.createElement('div'), save=document.createElement('button'), msg=document.createElement('span');
    form.className='v3-risk';form.noValidate=true;form.setAttribute('aria-label','Risk a trade for '+name);
    [['v3','V3 risk'],['original','Original risk'],['breakouts','Breakouts risk']].forEach(function(x){
      var id='risk-'+x[0]+'-'+a.key, wrap=document.createElement('div'), label=document.createElement('label'), box=document.createElement('span'), input=document.createElement('input'), unit=document.createElement('span');
      label.htmlFor=id;label.textContent=x[1];
      input.id=id;input.type='number';input.inputMode='decimal';input.step='0.05';input.min=lim.min/100;input.max=lim.max/100;input.dataset.risk=x[0]+':'+a.key;
      input.value=draft[x[0]]!=null?draft[x[0]]:String((saved[x[0]]||autoState.riskDefaults[x[0]])/100);
      input.oninput=function(){(riskDraft[a.key]=riskDraft[a.key]||{})[x[0]]=input.value;riskSay[a.key]='';msg.textContent='Not saved yet';msg.dataset.bad='false';save.disabled=false;};
      unit.textContent='%';unit.setAttribute('aria-hidden','true');box.className='v3-risk-box';box.append(input,unit);wrap.append(label,box);form.append(wrap);
    });
    save.type='submit';save.className='btn';save.textContent='Save risk';save.disabled=autoStarting||!riskDraft[a.key];save.setAttribute('aria-label','Save risk for '+name);
    msg.className='v3-risk-msg';msg.setAttribute('role','status');msg.textContent=riskSay[a.key]?.text||(riskDraft[a.key]?'Not saved yet':'Of the balance, each trade');msg.dataset.bad=String(!!riskSay[a.key]?.bad);
    acts.className='v3-risk-acts';acts.append(save,msg);form.append(acts);
    form.onsubmit=function(e){e.preventDefault();saveRisk(a);};
    return form;
  }
  async function saveRisk(a){
    var d=riskDraft[a.key]; if(!d||autoStarting)return;
    var lim=autoState.riskLimits, body={account:a.key,kind:'demo'}, wrong=false;
    ['v3','original','breakouts'].forEach(function(k){if(d[k]==null)return;var n=Math.round(+d[k]*100);if(String(d[k]).trim()===''||!Number.isFinite(n)||n<lim.min||n>lim.max)wrong=true;body[k]=n;});
    if(wrong){riskSay[a.key]={text:'Enter a risk from '+lim.min/100+'% to '+lim.max/100+'%',bad:true};paintV3Switches();return;}
    autoStarting=true;riskSay[a.key]={text:'Saving…'};paintV3Switches();
    try{await v3SwitchCall('obsidian-risk-set',body);if(riskDraft[a.key]===d)delete riskDraft[a.key];riskSay[a.key]={text:'Saved. Used from the next trade'};}
    catch(e){riskSay[a.key]={text:'Not saved: '+e.message,bad:true};}
    finally{autoStarting=false;paintV3Switches();}
  }
  // The other strategies of a demo account, each with its own switch and record: Obsidian Original (council/live-obsidian.mjs) and the
  // gold and USD/JPY breakouts (council/vb-demo.mjs --linked). They may run together with V3.
  var PLANS=[{id:'original',name:'Original',is:'is',action:'obsidian-original-set',file:'obsidian.json',ref:/^original-[0-9a-f]{12}$/,
      ask:'Orders leave within about a minute of the signal, slower than V3. V3 and Original take many of the same trades: with both on, those trades are up to double the size.'},
    {id:'breakouts',name:'breakouts',is:'are',action:'breakouts-set',file:'vb.json',ref:/^breakout-[0-9a-f]{12}$/,
      ask:'Each weekday at 00:00 UTC it rests a buy and a sell order on gold and on USD/JPY, each with its stop. Open trades close at 21:00 UTC. It starts at the next 00:00 UTC.'}];
  var planFiles={};
  function planStatus(p,set){
    var Name=p.name.charAt(0).toUpperCase()+p.name.slice(1);
    if(!autoState)return Name+': status unavailable';
    var d=set&&planFiles[set.ref], trades=d&&Array.isArray(d.trades)?d.trades:[], open=trades.filter(t=>t.status==='open').length, wait=trades.filter(t=>t.status==='placed'||t.status==='placing').length;
    if(!set||!set.on)return Name+' '+p.is+' off'+(open?'. '+open+(open===1?' open trade is':' open trades are')+' still looked after.':wait?'. Resting orders are being cancelled.':'');
    var bad=d&&d.lastError, last=trades.filter(t=>t.openedAt||t.placedAt).slice(-1)[0], when=last&&(last.openedAt||last.placedAt);
    if(bad&&Date.parse(bad.at)>set.at&&!(when&&when>bad.at))return Name+' '+p.is+' on, but the last try failed: '+String(bad.why).slice(0,120);
    var no=trades.slice(-1)[0];
    if(p.id==='breakouts'&&no&&['error','skip'].includes(no.status)&&no.why)return Name+' are on, but the last order was not placed: '+String(no.why).slice(0,140);
    return Name+' '+p.is+' on'+(open?' · '+open+(open===1?' trade open':' trades open'):'')+(wait?' · waiting on '+wait+(wait===1?' market':' markets'):'')+
      (when?' · last order '+v3Time(when)+(Number.isFinite(last.lateS)?', '+last.lateS+' s after its signal':''):' · no order yet');
  }
  async function refreshPlans(){
    var rows=PLANS.flatMap(p=>(autoState?.[p.id]||[]).filter(x=>p.ref.test(x.ref)).map(x=>[p,x]));
    await Promise.all(rows.map(async([p,x])=>{planFiles[x.ref]=await cdata('live/'+x.ref+'/'+p.file);}));
    if(rows.length&&!autoStarting)paintV3Switches();
  }
  async function changePlan(p,account,enable) {
    if (!autoState || autoStarting) return;
    var epoch=autoState.epoch;   // pinned before the confirmation, so a Stop All in another tab wins
    if (enable) {
      var title='Turn on '+p.name+' demo orders?', copy='This can place demo orders'+(account.tail?' for account ending '+account.tail:'')+'. '+p.ask;
      var yes=window.msConfirm?await window.msConfirm(copy,{title:title,ok:'Turn on'}):window.confirm(title+' '+copy);
      if(!yes) return;
    }
    autoStarting=true;paintV3Switches();
    var error='';
    try { await v3SwitchCall(p.action,{account:account.key,kind:'demo',enabled:enable,epoch:epoch,confirmation:enable?'DEMO':null}); }
    catch(e){await refreshV3Switches();error=e.message;}
    finally {autoStarting=false;paintV3Switches();if(error)$('v3-auto-status').textContent=error;}
  }
  function paintV3Now() {
    var list = $('v3-now-list'), on = autoState?.enabled || []; list.replaceChildren();
    var shown = autoAccounts.filter(function (a) { return on.some(function (x) { return x.key === a.key && x.kind === a.kind; }); });
    var hidden = on.length - shown.length;
    shown.forEach(function (a) {
      var c = v3Record && v3Record.checks.find(function (x) { return x.key === a.key; }), li = document.createElement('li'), name = document.createElement('span'), what = document.createElement('b');
      var open = c && c.reason === 'v3-trade-open';
      li.dataset.state = !autoState.available || !c ? 'wait' : !c.reason || open ? 'ready' : 'fix';
      name.textContent = (a.tail ? '•' + a.tail : 'Linked account') + (a.kind === 'demo' ? ' demo' : ' real money');
      what.textContent = !autoState.available ? 'Unavailable' : !c ? 'Waiting for a check' : open ? 'Trade open' : !c.reason ? 'Ready' : 'Not ready';
      li.append(name, what);
      if (li.dataset.state === 'fix') {
        var why = document.createElement('small'); why.textContent = v3Why(c.reason) + '.'; li.append(why);
        if (/:(no-trading-approval|view-only|account-not-approved)$/.test(c.reason)) { var fix = document.createElement('button'); fix.type = 'button'; fix.className = 'v3-fix'; fix.textContent = 'Reconnect'; fix.setAttribute('aria-label', 'Reconnect ' + name.textContent);
          fix.onclick = function () { location.hash = '#live-setup'; enterLiveArea('#live-setup', false); $('v3-ct-connect').scrollIntoView({ block: 'center' }); $('v3-ct-connect').click(); }; li.append(fix); }
      }
      list.append(li);
    });
    if (hidden > 0 || !on.length) { var li = document.createElement('li'); li.dataset.state = hidden > 0 ? 'fix' : 'off';
      li.textContent = !autoState ? 'Status unavailable' : hidden > 0 ? hidden + (hidden === 1 ? ' account is' : ' accounts are') + ' on but no longer linked to cTrader' : 'Off on every account'; list.append(li); }
    var mins = v3Record && v3Record.lastCheck ? Math.max(0, Math.floor((Date.now() - v3Record.lastCheck) / 60000)) : null;
    $('v3-now-check').textContent = mins === null ? '' : mins < 1 ? 'Checked just now' : mins < 60 ? 'Checked ' + mins + ' min ago' : 'Checked ' + v3Time(v3Record.lastCheck);
    var r = v3Record && v3Record.rows[0];
    $('v3-now-last').textContent = !v3Record ? '' : !r ? 'No signal yet.' : 'Last: ' + (r.market === 'xau' ? 'Gold' : 'Nasdaq 100') + ' ' + (r.side === 'buy' ? 'buy' : 'sell') + ', ' +
      ({ open: 'open', closed: 'closed' + (r.net == null ? '' : ' ' + twoSigned(r.net)), checking: 'checking', 'not-filled': 'not filled', skipped: 'skipped' }[r.state] || 'unknown') + ' · ' + v3Time(r.at);
  }
  async function v3SwitchCall(action, params) {
    var r=await fetch('/api/ctrader-link',{method:'POST',credentials:'same-origin',
      headers:{'Content-Type':'application/json'},body:JSON.stringify({action:action,...params})});
    var data=await r.json();
    if(!r.ok||!Number.isSafeInteger(data.epoch)||!Array.isArray(data.enabled)) throw Error(data.error||'V3 control could not be verified');
    if(!autoState||data.epoch>=autoState.epoch)autoState=data;
    paintV3Switches();
    return data;
  }
  // The account V3 was just turned on for may be too small for the broker's smallest order: say so now, not after a missed trade.
  var v3Small={};
  function v3SizeNote(t){
    var parts=[['gold','gold'],['nasdaq','Nasdaq']].filter(function(x){return Number.isSafeInteger(t?.[x[0]]);}).map(function(x){return '$'+t[x[0]].toLocaleString('en-GB')+' for '+x[1];});
    return parts.length?'This account is small, so V3 will miss some trades. To take most of them it needs about '+parts.join(' and ')+'.':'';
  }
  var v3Record=null;
  var V3_WHY={'v3-trade-open':'V3 already had a trade open on this account','market-not-on-this-account':'Gold or the Nasdaq is not offered on this account',
    'demo-connection-unavailable':'cTrader did not answer in time. Reconnect the account if this repeats','broker-unavailable':'cTrader did not answer in time',
    'below-minimum-volume':'The account is too small for the broker’s smallest size','quote-outside-entry-band':'The price had moved too far, or the spread was too wide',
    'account-not-flat':'This market already had a position or order','broker-confirmation-window-too-short':'It was too late to send the order safely',
    'invalid-protection':'The broker does not accept a stop or target that close','invalid-sizing':'The size could not be worked out for this account',
    'stale-signal':'The signal came before the account was turned on','control-changed':'The switch changed during the check','disarmed':'The switch was off'};
  // the connection check also names the step that failed (council/obsidian-v3-ctrader-transport.mjs)
  function v3Why(r){
    var p=String(r||'').split(':'), step=p[1], code=p[2];
    if(p[0]!=='demo-connection-unavailable'||!step)return V3_WHY[r]||'A safety check did not pass';
    if(step==='no-trading-approval')return 'No valid trading approval is saved. Use Connect with trading access';
    if(step==='view-only')return 'cTrader gave permission to view only. Reconnect with trading access';
    if(step==='account-not-approved')return 'This account was not ticked on cTrader’s approval screen. Reconnect and tick it';
    if(step==='netted-account')return 'This account keeps one net position a market, so strategies cannot share it. Use a hedged demo account';
    if(step==='socket')return 'cTrader’s demo server could not be reached';
    return 'cTrader '+(code==='timeout'?'did not answer in time':code==='closed'?'closed the connection':'refused')+' at step “'+step.replace(/-/g,' ')+'”'+(/^[A-Z]/.test(code||'')?' ('+code+')':'');
  }
  function v3Time(t){return new Date(t).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'UTC'})+' UTC';}
  function paintV3Record(){
    paintV3Now();
    var list=$('v3-record'), empty=$('v3-record-empty'), last=$('v3-last-check');
    list.replaceChildren();
    if(!v3Record){empty.hidden=false;empty.textContent='V3’s trades could not be read. Refresh to retry.';last.textContent='';return;}
    var mins=v3Record.lastCheck?Math.max(0,Math.floor((Date.now()-v3Record.lastCheck)/60000)):null;
    last.textContent=mins===null?'V3 has not checked the markets yet.':'V3 last checked '+(mins<1?'just now':mins<60?mins+' min ago':v3Time(v3Record.lastCheck))+
      (mins>7?'. It checks every 5 minutes while the markets are open.':'.');
    empty.hidden=v3Record.rows.length>0;empty.textContent='No V3 signal on your accounts yet.';
    for(var r of v3Record.rows){
      var a=autoAccounts.find(x=>x.key===r.key), li=document.createElement('li'), name=document.createElement('span'), out=document.createElement('b'), sub=document.createElement('small');
      name.textContent=(r.market==='xau'?'Gold':'Nasdaq 100')+' '+(r.side==='buy'?'buy':'sell');
      out.textContent=r.state==='closed'?(r.net===null?'Closed':twoSigned(r.net)):
        {open:'Open',checking:'Checking','not-filled':'Not filled',skipped:'Skipped'}[r.state]||'Unknown';
      if(r.state==='closed'&&Math.abs(r.net)>=.005)out.className=r.net>0?'up':'down';
      sub.textContent=v3Time(r.at)+(a&&a.tail?' · account '+a.tail:'')+(r.state==='skipped'?' · '+v3Why(r.reason):r.state==='closed'&&r.net!==null?' · in the account’s currency, after costs':'')+
        (Number.isFinite(r.sentMs)&&r.sentMs>=0?' · sent '+(r.sentMs/1000).toFixed(1)+' s after '+(r.fromPrice?'the first price':'the candle opened'):'');
      li.append(name,out,sub);list.append(li);
    }
  }
  async function refreshV3Record(){
    try{
      var r=await fetch('/api/ctrader-link',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'obsidian-auto-record'})});
      var d=await r.json();if(!r.ok||!Array.isArray(d.rows)||!Array.isArray(d.checks))throw Error('unavailable');
      v3Record=d;
    }catch(e){v3Record=null;}
    paintV3Record();if(!autoStarting)paintV3Switches();
  }
  async function refreshV3Switches() {
    try { await v3SwitchCall('obsidian-auto-status',{}); refreshPlans(); }
    catch { paintV3Switches(); }
  }
  async function changeV3Switch(account,enable) {
    if (!autoState || autoStarting) return;
    // Pin the epoch before confirmation, so a Stop All in another tab invalidates this request.
    var epoch=autoState.epoch;
    if (enable) {
      var live=account.kind==='live', title=live?'Turn on real-money V3 orders?':'Turn on demo V3 orders?';
      var keyText=account.tail?' for account ending '+account.tail:' for this account';
      var copy=(live?'This can place real-money orders and lose money':'This can place demo orders')+keyText+'.';
      var yes=window.msConfirm?await window.msConfirm(copy,{title:title,ok:'Turn on',danger:live}):window.confirm(title+' '+copy);
      if(!yes) return;
    }
    autoStarting=true;paintV3Switches();
    var error='';
    try { var done=await v3SwitchCall('obsidian-auto-set',{account:account.key,kind:account.kind,enabled:enable,epoch:epoch,
      confirmation:enable?(account.kind==='live'?'LIVE':'DEMO'):null}); v3Small[account.key]=enable?v3SizeNote(done.tooSmall):''; }
    catch(e){await refreshV3Switches();error=e.message;}
    finally {autoStarting=false;paintV3Switches();if(error)$('v3-auto-status').textContent=error;}
  }
  $('v3-stop-all').onclick=async function(){
    if(autoStopping) return;
    autoStopping=true;this.disabled=true;
    $('v3-stop-feedback').textContent='Stopping new orders…';
    try {
      await v3SwitchCall('obsidian-auto-stop-all',{});
      $('v3-stop-feedback').textContent='V3, Original and the breakouts are off for every account.';
    } catch {
      $('v3-stop-feedback').textContent='Stop not confirmed. Try again.';
    } finally {autoStopping=false;this.disabled=false;paintV3Switches();}
  };
  function setLinkedAccounts(accounts) {
    var field = $('v3-linked-account'), prior = field.value;
    if (!prior) try { prior = sessionStorage.getItem('mxLiveCTraderSelected') || ''; } catch (e) {}
    field.replaceChildren(new Option('Select a linked account', ''));
    var view = $('live-account-view'), shown = view.value;
    view.replaceChildren(new Option('Existing runner', ''));
    autoAccounts=[];
    for (var a of Array.isArray(accounts) ? accounts : []) {
      if (!/^[A-Za-z0-9_-]{43}$/.test(a.key) || !['live','demo'].includes(a.kind)) continue;
      var title = (a.kind === 'demo' ? 'Demo' : 'Live') + (/^\d{1,4}$/.test(a.tail) ? ' · ends in ' + a.tail : '');
      if (autoAccounts.some(item => item.key === a.key)) continue;
      var option = new Option(title, a.key); option.dataset.kind = a.kind;
      if (/^\d{1,4}$/.test(a.tail)) option.dataset.tail = a.tail;
      field.add(option);
      view.add(option.cloneNode(true));
      autoAccounts.push({key:a.key,kind:a.kind,tail:/^\d{1,4}$/.test(a.tail||'')?a.tail:null});
    }
    if (Array.from(field.options).some(o => o.value === prior)) field.value = prior;
    if (!overviewListed && autoAccounts.length) {
      var saved = null;
      try { saved = sessionStorage.getItem('mxLiveOverviewAccount'); } catch (e) {}
      if (!overviewPicked) overviewAll = !(saved === '' || autoAccounts.some(a => a.key === saved));
      if (!overviewPicked) shown = saved === '' || autoAccounts.some(a => a.key === saved) ? saved : autoAccounts[0].key;
      overviewListed = true;
    }
    var oldKey = view.value;
    view.value = Array.from(view.options).some(o => o.value === shown) ? shown : '';
    drawAccountDirectory();
    syncJournalPicker(view);
    if (overviewAll || view.value || oldKey !== shown || $('live-runner-view').hidden) viewLinkedAccount(false);
    else syncAccountDirectory(view.options[view.selectedIndex]);
    $('live-directory-status').textContent = autoAccounts.length ?
      autoAccounts.length + (autoAccounts.length === 1 ? ' account' : ' accounts') + ' linked' :
      'No accounts available from the cTrader connection.';
    $('live-view-selected-account').disabled = !field.value;
    $('v3-demo-review').disabled = !selectedLinkedDemo();
    resetDemoPreflight();
    $('v3-ct-connect').textContent = field.options.length>1 ? 'Manage cTrader connection' : 'Connect with trading access';
    if (v3Record) paintV3Record(); paintV3Switches();
  }

  var checkingLinks = false;
  async function checkV3Account() {
    if (checkingLinks) return;
    checkingLinks = true;
    var button = $('v3-ct-connect'), status = $('v3-ct-status');
    button.disabled = true; status.textContent = 'Checking connected accounts…';
    try {
      var r = await fetch('/api/ctrader-link', { method: 'POST', credentials: 'same-origin', cache: 'no-store',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'obsidian-v3-check' }), signal: AbortSignal.timeout(12000) });
      if (!r.ok) throw new Error('check failed');
      var j = await r.json();
      if (['not-linked','reconnect'].includes(j.state)) setLinkedAccounts([]);
      if (j.state === 'not-linked') status.textContent = 'No cTrader connection. Use Connect with trading access to link an account.';
      else if (j.state === 'reconnect') status.textContent = 'The cTrader connection has expired. Use Connect with trading access to reconnect.';
      else if (j.state === 'verified' && Number.isSafeInteger(j.live) && Number.isSafeInteger(j.demo) && j.live >= 0 && j.demo >= 0) {
        setLinkedAccounts(j.accounts);
        status.textContent = 'Verified: ' + j.live + ' live, ' + j.demo + ' demo. ' +
          (j.permission === 'trade' ? 'Trading permission granted. Automatic routing is separate.' : 'Current connection can only display stats. Reconnect to grant trading access.');
        button.textContent = j.permission === 'trade' ? 'Manage cTrader connection' : 'Connect with trading access';
      }
      else throw new Error('unknown status');
    } catch (e) {
      $('live-directory-status').textContent = 'Could not refresh connections. Try Refresh.';
      status.textContent = 'Could not verify the link. Try Refresh before reconnecting.';
    } finally { button.disabled = false; checkingLinks = false; }
  }

  $('v3-ct-connect').onclick = async function () {
    var button = $('v3-ct-connect'), status = $('v3-ct-status'); button.disabled = true;
    try {
      var r = await fetch('/api/ctrader-link', { method: 'POST', credentials: 'same-origin', cache: 'no-store',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'obsidian-v3-connect' }), signal: AbortSignal.timeout(12000) });
      if (!r.ok) throw new Error('connect failed');
      var url = new URL((await r.json()).url);
      if (url.origin !== 'https://id.ctrader.com' || url.pathname !== '/my/settings/openapi/grantingaccess/' ||
          url.searchParams.get('scope') !== 'trading') throw new Error('unknown link');
      location.assign(url.href);
    } catch (e) { status.textContent = 'Could not open cTrader authorization. Check that you are signed in and try again.'; }
    finally { button.disabled = false; }
  };
  var obsChoice = $('live-obs-strategy'), obsRequest = 0;
  async function selectObsidian(save) {
    var v = obsChoice.value, seq = ++obsRequest, status = $('live-obs-status');
    if (!['v3', 'v2', 'original'].includes(v)) return;
    if (save) try { sessionStorage.setItem('mxLiveObsidianReview', v); } catch (e) {}
    if (v === 'original') { status.textContent = 'Original runner settings and orders are shown below. Nothing was changed.'; return; }
    var label = v === 'v3' ? 'V3' : 'V2';
    status.textContent = label + ' · Historical paper only. Loading trade count…';
    var data = await (v === 'v3' ? cdata('obsidian/v3.json') : cdata('obsidian/v2.json'));
    if (seq !== obsRequest) return;
    status.textContent = data && Array.isArray(data.records) ?
      label + ' · ' + data.records.filter(function (x) { return x && x.endT != null; }).length.toLocaleString() + ' closed paper trades. No live orders.' :
      label + ' · Historical paper only. Trade count unavailable.';
  }
  obsChoice.onchange = function () { selectObsidian(true); };
  try { var savedObsidian = sessionStorage.getItem('mxLiveObsidianReview'); if (['v3', 'v2', 'original'].includes(savedObsidian)) obsChoice.value = savedObsidian; } catch (e) {}
  var ctReturn = new URLSearchParams(location.search).get('v3ct');
  if (ctReturn && !ctReturn.startsWith('demo-')) $('v3-ct-feedback').textContent = ctReturn === 'trade-linked' ?
    'Trading permission saved. No orders were sent or enabled.' : ctReturn === 'linked' ?
    'cTrader connection saved.' : ctReturn === 'expired' ? 'The cTrader approval expired or returned without a matching request. Start again from this tab.' : ctReturn === 'trade-required' || ctReturn === 'view-required' ? 'cTrader did not confirm trading permission. Reopen Connect with trading access.' : ctReturn === 'noaccount' ? 'cTrader did not return verifiable accounts. Reconnect and select the accounts you want to authorize.' : 'cTrader did not connect. Use Connect with trading access to try again.';

  var preflightGeneration=0;
  function resetDemoPreflight() {
    preflightGeneration++;
    $('v3-demo-preflight').disabled=!selectedLinkedDemo();
    $('v3-demo-preflight-status').textContent='';
  }
  $('v3-demo-preflight').onclick = async function () {
    var key=selectedLinkedDemo(); if(!key)return;
    var seq=++preflightGeneration,status=$('v3-demo-preflight-status');
    this.disabled=true;status.textContent='Checking the selected account on cTrader demo. This sends no orders.';
    try {
      var check=await demoCall('obsidian-v3-demo-preflight',{account:key});
      if(seq!==preflightGeneration||selectedLinkedDemo()!==key)return;
      if(check.state==='demo-grant-needed') {
        status.textContent='The automatic demo runner needs trading permission: connect cTrader again on this page.';
      } else if(check.state==='verified-demo'&&check.ordersSent===0) {
        status.textContent='cTrader verified this demo account. '+(check.usd?'USD account. ':'Account in another currency: V3 converts it. ')+
          (check.flat?'No open or pending orders. ':'Other trades are open: V3 skips a market that already has one. ')+
          (check.markets?.gold&&check.markets?.nasdaq?'Gold and Nasdaq available. ':'Gold or Nasdaq could not be verified. ')+
          (!autoState ? 'This check changes no switch.' : (autoState.enabled || []).some(function (x) { return x.key === key; }) ? 'V3 is on for this account.' : 'V3 is off for this account.');
      } else throw Error('Invalid demo probe');
    } catch {
      if(seq===preflightGeneration&&selectedLinkedDemo()===key)status.textContent='Could not verify this demo connection. No order was sent.';
    } finally {
      if(seq===preflightGeneration)this.disabled=!selectedLinkedDemo();
    }
  };
  var demoTicket = null, demoBusy = false, needsDemoApproval = false;
  $('v3-demo-review').disabled = true;
  function clearDemoTicket() { demoTicket = null; $('v3-demo-submit').hidden = true; }
  async function demoCall(action, body) {
    var r = await fetch('/api/ctrader-link', { method: 'POST', credentials: 'same-origin', cache: 'no-store',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ action: action }, body)), signal: AbortSignal.timeout(42000) });
    var j = await r.json();
    if (!r.ok) throw new Error(j.error || 'Demo request failed');
    return j;
  }
  async function demoAction(kind) {
    if (demoBusy) return;
    var status = $('v3-demo-status'), review = $('v3-demo-review'), connect = $('v3-ct-connect'),
      symbol = $('v3-demo-symbol').value, side = $('v3-demo-side').value, ticket = demoTicket;
    var account = selectedLinkedDemo();
    if (!account) { clearDemoTicket(); status.textContent = 'Select a linked demo account first.'; return; }
    clearDemoTicket(); demoBusy = review.disabled = connect.disabled = $('v3-linked-account').disabled = $('v3-demo-symbol').disabled = $('v3-demo-side').disabled = true;
    try {
      if (kind === 'connect') {
        var next = await demoCall('obsidian-demo-connect', { account: account });
        var u = new URL(next.url);
        if (u.origin !== 'https://id.ctrader.com' || u.pathname !== '/my/settings/openapi/grantingaccess/' || u.searchParams.get('scope') !== 'trading')
          throw new Error('Invalid cTrader link');
        return location.assign(u.href);
      }
      if (kind === 'review') {
        var checked = await demoCall('obsidian-demo-prepare', { account: account, symbol: symbol, side: side });
        if (checked.state !== 'review') {
          needsDemoApproval = true; review.textContent = 'Authorize this demo account';
          status.textContent = 'To submit a demo test, authorize this selected account. Do not approve any live accounts.';
          return;
        }
        status.textContent = 'DEMO ONLY: ' + side.toUpperCase() + ' ' + symbol + (checked.tail ? ' · account ending ' + checked.tail : '') +
          '. Market order at minimum size (max 0.01 lot), with stop. Confirm within 60 seconds.';
        demoTicket = checked.ticket; $('v3-demo-submit').hidden = false; return;
      }
      if (!ticket) return;
      status.textContent = 'Sending to your demo account…';
      var result = await demoCall('obsidian-demo-submit', { account: account, ticket: ticket });
      var text = { 'open': 'Confirmed: demo position is open with its stop. Manage it in cTrader.',
        'closed-no-stop': 'The demo order filled without a confirmed stop and was closed.',
        'filled-no-open-position': 'The demo order filled. No matching open position was found; check cTrader history.',
        'symbol-unavailable': 'This exact symbol is not available on the demo account.',
        'symbol-busy': 'No demo order sent. This symbol already has an open position or an order.',
        'size-unavailable': 'No demo order sent. The broker’s minimum exceeds the test size or could not be verified.',
        'quote-unavailable': 'No demo order sent. No usable broker quote; the market may be closed.',
        'relink': 'Demo account access changed. Connect it again.',
        'not-sent': 'No demo order sent. Check the demo account connection.' };
      status.textContent = text[result.state] || 'Submission not confirmed. Check cTrader before trying again.';
    } catch (e) { status.textContent = kind === 'submit' ? 'Submission not confirmed. Check cTrader before trying again.' :
      'Could not complete the demo request. Confirm the demo account link and try again.'; }
    finally { demoBusy = $('v3-linked-account').disabled = $('v3-demo-symbol').disabled = $('v3-demo-side').disabled = false; review.disabled = !selectedLinkedDemo(); connect.disabled = false; }
  }
  $('v3-demo-review').onclick = function () { return demoAction(needsDemoApproval ? 'connect' : 'review'); };
  $('v3-demo-submit').onclick = function () { return demoAction('submit'); };
  $('v3-demo-symbol').onchange = $('v3-demo-side').onchange = function () {
    clearDemoTicket(); $('v3-demo-status').textContent = 'Review the new selection before submitting.';
  };
  $('v3-linked-account').onchange = function () {
    clearDemoTicket(); resetDemoPreflight();
    $('live-view-selected-account').disabled = !this.value;
    try { sessionStorage.setItem('mxLiveCTraderSelected',$('v3-linked-account').value); } catch (e) {}
    needsDemoApproval = false; $('v3-demo-review').textContent = 'Review demo trade';
    $('v3-demo-review').disabled = !selectedLinkedDemo();
    $('v3-demo-status').textContent = selectedLinkedDemo() ? 'Review a test for this demo account.' : 'Real-money accounts cannot submit a demo test.';
  };
  if (ctReturn && ctReturn.indexOf('demo-') === 0) {
    $('v3-demo-test').open = true;
    $('v3-demo-status').textContent = ({
      'demo-linked':'Demo permission saved. Choose a symbol and review your test.',
      'demo-mismatch':'cTrader did not approve the account selected on Live. Choose that same demo account on the approval screen.',
      'demo-scope':'cTrader returned viewing permission only. The demo test needs permission to place a demo order.',
      'demo-refused':'Only demo accounts can be approved for this test. Remove any live accounts from the approval and retry.'
    })[ctReturn] || 'Demo permission was not saved. Please review the selected demo account and try again.';
  }

  var loadedLinks = false, journalUserPicked = false;
  function showJournal(force) {
    if (!$('live-journal').hidden && !$('app').hidden && window.msLiveTradeJournal)
      window.msLiveTradeJournal($('live-journal-account').value, force);
  }
  function syncJournalPicker(view) {
    var picker = $('live-journal-account'), selected = journalUserPicked ? picker.value : view.value;
    picker.replaceChildren(new Option('Saved entries · all accounts', ''));
    for (const option of view.options) if (option.value) picker.add(option.cloneNode(true));
    picker.value = Array.from(picker.options).some(o=>o.value===selected) ? selected : '';
    showJournal();
  }
  $('live-journal-account').onchange = function () { journalUserPicked = true; showJournal(); };
  document.addEventListener('DOMContentLoaded', function(){ showJournal(); }, {once:true});
  var liveAreas = ['live-overview', 'live-setup', 'live-risk', 'live-history', 'live-journal'];
  function showLiveArea(hash) {
    var key = hash === '#v3-live' ? 'live-setup' : String(hash || '').slice(1);
    if (!liveAreas.includes(key)) key = 'live-overview';
    liveAreas.forEach(function (id) {
      var panel = $(id), link = document.querySelector('.live-jump a[href="#' + id + '"]');
      panel.hidden = id !== key;
      if (id === key) link.setAttribute('aria-current', 'location'); else link.removeAttribute('aria-current');
    });
    if (key === 'live-journal') {
      if (!journalUserPicked) syncJournalPicker($('live-account-view')); else showJournal();
    }
    return $(key);
  }
  function enterLiveArea(hash, move) {
    var panel = showLiveArea(hash);
    if (move && !$('app').hidden) {
      var anchor = hash === '#v3-live' ? $('v3-live') : panel;
      panel.focus({ preventScroll:true });
      anchor.scrollIntoView({ block:'start' });
    }
  }
  var liveNav = document.querySelector('.live-jump');
  liveNav.addEventListener('click', function (event) {
    var a = event.target.closest('a[href^="#live-"]');
    if (!a || !liveNav.contains(a) || event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    // Keep the section navigation above its content instead of scrolling it behind the fixed header.
    event.preventDefault();
    if (location.hash !== a.hash) history.pushState(null, '', a.hash);
    var section = showLiveArea(a.hash);
    section.focus({ preventScroll:true });
    (window.matchMedia('(min-width:901px)').matches ? section : liveNav).scrollIntoView({ block:'start' });
    if (a.hash === '#live-overview' && (overviewAll || $('live-account-view').value)) viewLinkedAccount(false);
    streamSync();
  });
  window.addEventListener('hashchange', function () { enterLiveArea(location.hash, false); streamSync(); });
  window.addEventListener('popstate', function () { enterLiveArea(location.hash, false); streamSync(); });
  enterLiveArea(location.hash, false);
  if (window.matchMedia('(max-width:640px)').matches) document.querySelectorAll('.live-fold details').forEach(function (d) { d.open = false; });   // a phone: the first screen is the money and the open trades

  function load() {
    $('when').textContent = 'Loading…'; var saves = S.saves || 0;
    get('/api/live-settings').then(function (cfg) {
      if (saves !== (S.saves || 0) && S.cfg) cfg.settings = S.cfg.settings;   // read before a save that has landed since: the save is newer
      S.cfg = cfg; $('gate').hidden = true; $('app').hidden = false;
      showJournal();
      if (location.hash === '#v3-live' && !loadedLinks) enterLiveArea(location.hash, true);
      if (!obsRequest) selectObsidian(false);
      if (!loadedLinks) { loadedLinks = true; checkV3Account(); refreshV3Switches(); refreshV3Record(); setInterval(function(){if(!document.hidden&&(!$('live-setup').hidden||!$('live-overview').hidden))refreshV3Record();},60000); }
      return Promise.all([cdata('live/account.json'), cdata('live/obsidian.json'), cdata('live/nq.json'), cdata('live/vb.json')]).then(function (r) { S.acct = r[0] || S.acct; S.live = r[1] || S.live; S.nq = r[2] || S.nq; S.vb = r[3] || S.vb;   // a file missed once keeps its last reading
        renderState(); paintPause(); renderJobs(); if (!S.formShown || !/^(Not saved|Saving)/.test($('save-msg').textContent)) { renderForm(); S.formShown = true; } renderStats(); $('when').textContent = 'Updated ' + clock(Date.now()); if (!cfg.canWrite) $('save-msg').textContent = 'Saving is not set up on this site (no GitHub write token).'; loadNames(); });
    }).catch(function (e) {
      // one missed refresh does not take the page away (23 Dec 2026): it stays, and says so; only a lost sign-in closes it
      if (!$('app').hidden && e !== 401 && e !== 403) { $('when').textContent = 'Could not refresh at ' + clock(Date.now()) + '. Trying again in a minute'; return; }
      $('gate').hidden = false; $('app').hidden = true; $('when').textContent = '';
      // a signed-in member is not told to sign in: their own live account, where the owner allows one, is on the Profile
      // (MX_ME comes with a deferred script, which can load after this answer)
      new Promise(function (ok) { if (window.MX_ME || document.readyState === 'complete') ok(); else window.addEventListener('load', ok, { once: true }); }).then(function () { return window.MX_ME || null; }).then(function (me) { if (!me) return; var own = me.role === 'owner';
        $('gate-t').textContent = own ? 'The live settings could not be read. Check the connection, then press Refresh.' : 'This page is for the owner of the desk. Your own account settings are on your Profile.';
        $('gate-a').href = own ? '/#home' : '/#profile'; $('gate-a').textContent = own ? 'Go to the desk' : 'Open my Profile'; }); });
  }
  $('refresh').onclick = function(){ load(); checkV3Account(); refreshV3Switches(); refreshV3Record(); if (!$('live-overview').hidden && !overviewAll && $('live-account-view').value) viewLinkedAccount(true); };
  $('save').onclick = function () { save(); };
  $('pause').onclick = function () { var on = $('pause').getAttribute('aria-pressed') !== 'true'; var ask = window.msConfirm ? window.msConfirm('No new trade will be sent until you tap again. Open trades keep their stops and close with their records.', { title: 'Pause the live account?', ok: 'Pause', danger: true }) : Promise.resolve(true);
    (on ? ask : Promise.resolve(true)).then(function (y) { if (y) savePause(on); }); };
  load(); setInterval(function () {
    if (document.hidden) return;
    load();
    if (!$('live-overview').hidden && !overviewAll && $('live-account-view').value) viewLinkedAccount(false);
  }, 60000);
})();
