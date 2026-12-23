/* The Evolution tab of the Obsidian desk (22 Dec 2026, owner: "build the Evolution page on the Desk"). Owner only: the server answers
   404 to anyone else. Reads council-data obsidian/evolve/state.json and the month's log (council/evolve.mjs), and has two controls
   (/api/evolve): pause, and go back one version. Loaded when the tab is first opened (template #ms-evolve-src). No rule name is
   written in this file: they come from the owner's own data. */
(function (root) {
  'use strict';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var num = function (x, d) { return Number.isFinite(x) ? (x < 0 ? '−' : x > 0 ? '+' : '') + Math.abs(x).toFixed(d == null ? 2 : d) : '–'; };
  var many = function (n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var day = function (v) { var d = new Date(typeof v === 'number' ? v * 1000 : v); return isNaN(d) ? '' : d.getUTCDate() + ' ' + MON[d.getUTCMonth()]; };
  var clock = function (t) { return new Date(t * 1000).toISOString().slice(11, 16); };
  var ago = function (at, now) { var m = Math.max(0, Math.round((now - Date.parse(at)) / 60000)); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 2880 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' days ago'; };
  var cap = function (s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); };
  var MK = { xau: 'Gold', nas100: 'Nasdaq', usdcad: 'USD/CAD' };
  var BY = { rule: 'Rule', session: 'Session', side: 'Side', cost: 'Cost', news: 'US news', crowd: 'Other trades', vix: 'VIX', trend: 'Daily trend', vol: 'Volatility' };
  var VAL = { asia: 'Asian session', london: 'London morning', newyork: 'New York', late: 'Late evening', buy: 'Buys', sell: 'Sells', dear: 'Cost over 5% of risk', cheap: 'Cost 5% of risk or less', near: 'Near a top US release', clear: 'Away from US releases',
    alone: 'No other trade open', 'another-open': 'Another trade open', '20 or more': 'VIX 20 or more', 'under 20': 'VIX under 20', 'with': 'With the daily trend', against: 'Against the daily trend', high: 'High volatility', normal: 'Normal volatility' };
  var say = function (s) { return s.by === 'rule' ? 'Rule ' + s.value : VAL[s.value] || s.value; };

  // ── the loop: what is at each step now ──
  function loop(S, logged) {
    var died = S.graveyard.filter(function (g) { return g.from !== 'study'; }).length, tried = 0, k; for (k in S.learn) tried += S.learn[k].tried || 0;
    var N = [['Log', logged, 'trades with the market around them'], ['Suggest', S.running.length + tried, 'ideas from where it loses'], ['Test', S.running.length, 'of ' + S.limits.slots + ' places, on new trades only'],
      ['Pass', S.versions.filter(function (v) { return v.test; }).length, died ? many(died, 'idea') + ' buried on the way' : 'none has been read yet'], ['In force', S.champion.v, 'on the council’s demo account']];
    return '<ol class="ev-loop' + (S.on === false ? ' ev-off' : '') + '">' + N.map(function (n, i) { return '<li><b>' + esc(n[1]) + '</b><span>' + n[0] + '</span><small>' + esc(n[2]) + '</small></li>'; }).join('') + '</ol><p class="ev-back"><span>Every new result goes back into the log</span></p>';
  }
  function status(S, now) {
    if (S.on === false) return 'Paused. Nothing is suggested, tested or left out. The log goes on.';
    var late = now - Date.parse(S.at) > 3 * 3600e3;
    return (S.champion.skips.length ? 'Version ' + S.champion.v + ' leaves out ' + many(S.champion.skips.length, 'kind') + ' of trade on demo.' : 'The desk trades every rule as it is.') + ' ' + (S.running.length ? many(S.running.length, 'idea') + ' being tested.' : 'No idea is being tested.') + ' Checked ' + ago(S.at, now) + (late ? '. It should check about every 35 minutes, so something is holding it up' : '') + '.';
  }
  function tests(S, now) {
    if (!S.running.length) return '<p class="ev-none">' + (S.on === false ? 'Paused: no test runs.' : 'No idea is bad enough and common enough to test right now. It looks again at each check.') + '</p>';
    return '<ul class="ev-tests">' + S.running.map(function (r) {
      var c = r.now || { n: 0, days: 0 }, L = S.limits, p = Math.min(1, c.n / L.need), q = Math.min(1, c.days / L.days), w = Math.round(100 * Math.min(p, q)), s = r.suggestedBy || {};
      return '<li><h3>' + esc(cap(r.idea)) + '</h3><div class="ev-bar" role="img" aria-label="' + c.n + ' of ' + L.need + ' trades, ' + c.days + ' of ' + L.days + ' days"><i style="width:' + w + '%"></i></div>' +
        '<p class="ev-nums"><span><b>' + c.n + '</b> of ' + L.need + ' trades</span><span><b>' + c.days + '</b> of ' + L.days + ' days</span><span>' + (c.n ? 'Saved so far <b class="' + (c.saved >= 0 ? 'up' : 'dn') + '">' + num(c.saved) + 'R</b> a trade' : 'Waiting for its first new trade') + '</span></p>' +
        '<p class="ev-why">Suggested ' + day(r.at) + ': these ' + s.n + ' trades made ' + num(s.mean) + 'R each. No verdict before ' + day(r.start + L.days * 86400) + '.</p></li>'; }).join('') + '</ul>';
  }
  function versions(S, C) {
    var L = S.versions.slice().reverse(), can = S.champion.skips.length > 0, waiting = C && C.back === S.champion.v && can;
    return '<ol class="ev-vers">' + L.map(function (v) { var on = v.state === 'in force', t = v.test; return '<li' + (on ? ' class="on"' : '') + '><b>' + esc(v.v) + '</b><div><p>' + esc(cap(v.change)) + '</p><small>' + day(v.at) + (on ? ', in force on demo' : ', kept for rollback') +
      (t ? '. Saved ' + num(t.saved) + 'R a trade over ' + t.n + ' new trades, t ' + num(t.t, 1).replace('+', '') : '') + '</small></div></li>'; }).join('') + '</ol>' +
      (waiting ? '<p class="ev-none" role="status">Going back: the demo account already trades the desk as it was. The history updates at the ' + (S.on === false ? 'first check after you resume' : 'next check') + '.</p>' : can ? '<button type="button" class="ms-tbtn" data-ev="back">Go back one version</button>' : '<p class="ev-none">Nothing to go back to yet. The first version that passes will show here with a button to undo it.</p>');
  }
  // ── where the money goes: mean result a trade by group, on one shared scale ──
  function money(S, mk) {
    var A = (S.read.slices || []).filter(function (s) { return s.market === mk; }); if (!A.length) return '<p class="ev-none">Fewer than ten closed trades here so far.</p>';
    var M = Math.max.apply(null, A.map(function (s) { return Math.abs(s.mean); }).concat(.1)), G = Object.keys(BY).map(function (b) { return [b, A.filter(function (s) { return s.by === b; }).sort(function (a, c) { return a.mean - c.mean; })]; }).filter(function (g) { return g[1].length > 1; });   // one value alone compares with nothing
    return '<div class="ev-money">' + G.map(function (g) { return '<section><h3>' + BY[g[0]] + (g[1][0].readOnly ? ' <small>read only</small>' : '') + '</h3><ul>' + g[1].map(function (s) { var w = 50 * Math.abs(s.mean) / M;
      return '<li><span class="ev-l">' + esc(say(s)) + '</span><span class="ev-d" aria-hidden="true"><i class="' + (s.mean < 0 ? 'dn' : 'up') + '" style="' + (s.mean < 0 ? 'right' : 'left') + ':50%;width:' + w.toFixed(1) + '%"></i></span><b class="' + (s.mean < 0 ? 'dn' : 'up') + '">' + num(s.mean) + 'R</b><small>' + many(s.n, 'trade') + '</small></li>'; }).join('') + '</ul></section>'; }).join('') + '</div>';
  }
  function log(T, all, failed) {
    if (!T.length && failed) return '<p class="ev-none">The trade log could not be read. It tries again in two minutes.</p>';
    if (!T.length) return '<p class="ev-none">No trade logged this month or last.</p>';
    var R = T.slice(0, all ? 200 : 12);
    return '<div class="ev-scroll" tabindex="0" role="region" aria-label="Trades with the market around them"><table><thead><tr><th>Entry (UTC)</th><th>Trade</th><th class="r">Result</th><th class="r">VIX</th><th>Trend</th><th>Volatility</th><th>Session</th><th>US news</th></tr></thead><tbody>' + R.map(function (e) {
      var r = e.net == null ? '<span class="ev-open">Open</span>' : '<b class="' + (e.net < 0 ? 'dn' : 'up') + '">' + num(e.net) + 'R</b>';
      return '<tr><td>' + day(e.t) + ' ' + clock(e.t) + '</td><td>' + (MK[e.market] || esc(e.market)) + ' ' + (e.side === 'buy' ? 'buy' : 'sell') + ' <small>' + esc(e.rule) + (e.paper ? ', paper' : '') + '</small></td><td class="r">' + r + '</td><td class="r">' + (e.vix == null ? '–' : e.vix.toFixed(1)) + '</td><td>' + (e.trend ? cap(e.trend) : '–') + '</td><td>' + (e.vol ? cap(e.vol) : '–') + '</td><td>' + esc(VAL[e.session] || '–') + '</td><td>' + (e.news === 'near' ? 'Near' : 'Clear') + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      (T.length > 12 && !all ? '<button type="button" class="ms-tbtn" data-ev="more">Show ' + (T.length > 200 ? 'the last 200' : 'all ' + T.length) + '</button>' : '');
  }
  function graves(S) {
    var own = S.graveyard.filter(function (g) { return g.from !== 'study'; }).reverse(), st = S.graveyard.filter(function (g) { return g.from === 'study'; });
    return (own.length ? '<ul class="ev-graves">' + own.map(function (g) { return '<li><p>' + esc(cap(g.idea)) + '</p><small>' + day(g.at) + ', ' + esc(g.why) + (g.n ? ' (' + many(g.n, 'trade') + (Number.isFinite(g.saved) ? g.saved < 0 ? ', they made ' + num(-g.saved) + 'R each' : ', leaving them out saved ' + num(g.saved) + 'R each' : '') + ')' : '') + '</small></li>'; }).join('') + '</ul>' : '<p class="ev-none">No idea has failed a test here yet.</p>') +
      '<details><summary>' + many(st.length, 'filter') + ' that failed in earlier studies, never tried again</summary><ul class="ev-graves">' + st.map(function (g) { return '<li><p>' + esc(g.idea) + '</p></li>'; }).join('') + '</ul></details>';
  }
  var card = function (cls, title, note, id, body) { return '<section class="card ' + cls + '" aria-labelledby="' + id + '-h"><div class="ms-k"><h2 id="' + id + '-h">' + title + '</h2>' + (note ? '<small>' + note + '</small>' : '') + '</div><div id="' + id + '">' + body + '</div></section>'; };
  function page(D, ui, now) {
    var S = D.S, C = D.C || {}, all = S.read.all || {}, mks = Object.keys(MK).filter(function (m) { return (S.read.slices || []).some(function (s) { return s.market === m; }); }), first = S.running.map(function (r) { return r.rule; }).filter(function (r) { return mks.indexOf(r) >= 0; })[0], mk = mks.indexOf(ui.mk) >= 0 ? ui.mk : first || mks[0];
    return '<div class="ev-top"><p class="ev-say" role="status">' + esc(status(S, now)) + '</p>' + (C.canWrite ? '<button type="button" class="ms-tbtn" data-ev="' + (C.on === false ? 'resume' : 'pause') + '">' + (C.on === false ? 'Resume' : 'Pause') + '</button>' : '') + '</div><p class="ev-msg" id="ev-msg" role="alert">' + esc(ui.msg || '') + '</p>' +
      '<section class="card ev-hero" aria-label="The loop">' + loop(S, D.logged) + '</section>' +
      '<div class="ev-two">' + card('ev-t', 'Being tested', 'Each idea leaves some trades out. It is judged once, on trades made after it was suggested.', 'ev-tests', tests(S, now)) + '<div class="ev-side">' + card('ev-v', 'Versions', '', 'ev-vers', versions(S, C)) + card('ev-x', 'Graveyard', 'A buried idea cannot come back under another name.', 'ev-graves', graves(S)) + '</div></div>' +
      card('ev-m', 'Where the money goes', 'Average result a trade after costs, from ' + many(all.n || 0, 'forward trade') + '. For reading: small groups swing a lot.', 'ev-money', (mks.length ? '<div class="ev-seg" role="group" aria-label="Market">' + mks.map(function (m) { return '<button type="button" data-ev-mk="' + m + '" aria-pressed="' + (m === mk) + '">' + MK[m] + '</button>'; }).join('') + '</div>' : '') + money(S, mk)) +
      card('ev-g', 'Trade log', 'The market as it was known at each entry.', 'ev-log', log(D.T, ui.all, D.noLog));
  }

  // ── reading and the two controls ──
  var ui = { mk: null, all: false, msg: '' }, D = null, host = null, busy = false, timer = null;
  var get = function (f) { return fetch((root.MS_CDATA || '/cdata/') + 'obsidian/evolve/' + f, { cache: 'no-cache', credentials: 'same-origin' }).then(function (r) { if (r.status === 404) return null; if (!r.ok) throw new Error('read ' + r.status); return r.json(); }); };
  function months(now) { var d = new Date(now), k = function (x) { return x.toISOString().slice(0, 7); }; return [k(d), k(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1)))]; }
  function load() {
    var now = Date.now(), M = months(now), bad = 0, miss = function () { bad++; return null; };
    return Promise.all([get('state.json'), get('log-' + M[0] + '.json').catch(miss), get('log-' + M[1] + '.json').catch(miss),
      fetch('/api/evolve', { cache: 'no-store', credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })]).then(function (x) {
      if (!x[0]) return { none: true };
      var T = [].concat(x[1] ? x[1].trades : [], x[2] ? x[2].trades : []).sort(function (a, b) { return b.t - a.t; }), c = x[3], old = D && !D.none ? D : null;
      if (bad && old) T = old.T;   // a month that did not answer keeps the last list, never a half one
      if (!c && old && old.C) c = { canWrite: old.C.canWrite, settings: { on: old.C.on, back: old.C.back, at: old.C.at } };
      // the switch as saved, not as the loop last wrote it: that file follows up to about 35 minutes later (23 Dec 2026)
      if (c && c.settings && typeof c.settings.on === 'boolean') x[0].on = c.settings.on;
      return { S: x[0], T: T, noLog: bad > 0, logged: x[0].logged != null ? x[0].logged : T.length, C: c ? Object.assign({ canWrite: c.canWrite }, c.settings) : null }; });
  }
  function draw() {
    if (!host || !D) return; var box = host.querySelector('.ev-body');
    if (D.none) { box.innerHTML = '<section class="card ev-none-c"><h2>It has not started yet</h2><p>The first check of the council’s loop writes the log and suggests the first idea. It checks about every 35 minutes.</p></section>'; return; }
    var a = document.activeElement, key = a && box.contains(a) && (a.dataset.ev || a.dataset.evMk), html = page(D, ui, Date.now()); if (box._h === html) return; var fold = box.querySelector('details'), open = fold && fold.open, sc = box.querySelector('.ev-scroll'), at = sc ? [sc.scrollLeft, sc.scrollTop] : null;
    box._h = html; box.innerHTML = html;   // redrawn every two minutes: what was opened and scrolled stays so
    if (open && (fold = box.querySelector('details'))) fold.open = true; if (at && (sc = box.querySelector('.ev-scroll'))) { sc.scrollLeft = at[0]; sc.scrollTop = at[1]; }
    if (key) { var b = box.querySelector('[data-ev="' + key + '"],[data-ev-mk="' + key + '"]') || (/^(pause|resume)$/.test(key) && box.querySelector('[data-ev="pause"],[data-ev="resume"]')); if (b) b.focus(); }
  }
  var saves = 0;
  function refresh() { var n = saves; return load().then(function (x) { if (n !== saves || busy) return; /* read before a save: the save is newer */ D = x; ui.msg = ''; draw(); }, function () {
    if (D) { ui.msg = 'The newest figures could not be read. These are the last ones.'; draw(); } else { host.querySelector('.ev-body').innerHTML = '<section class="card ev-none-c"><h2>The figures could not be read</h2><p>Check the connection, then try again.</p><button type="button" class="ms-tbtn" data-ev="retry">Try again</button></section>'; } }); }
  var ask = function (o) { return root.msConfirm ? root.msConfirm(o.text, { title: o.title, ok: o.ok }) : Promise.resolve(root.confirm(o.title + '\n\n' + o.text)); };
  function save(body, b) { if (busy) return; busy = true; saves++; b.setAttribute('aria-disabled', 'true');
    fetch('/api/evolve', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'not saved'); return j; }); })
      .then(function (j) { D.C = Object.assign({ canWrite: true }, j.settings); D.S.on = j.settings.on; ui.msg = ''; }, function (e) { ui.msg = 'Not saved: ' + e.message + '.'; }).then(function () { busy = false; b.removeAttribute('aria-disabled'); draw(); }); }
  function click(e) { var b = e.target.closest('[data-ev],[data-ev-mk]'); if (!b) return;
    if (b.dataset.evMk) { ui.mk = b.dataset.evMk; draw(); return; }
    var k = b.dataset.ev; if (k === 'more') { ui.all = true; draw(); } else if (k === 'retry') refresh(); else if (k === 'resume') save({ on: true }, b);
    else if (k === 'pause') save({ on: false }, b);
    else if (k === 'back') ask({ title: 'Go back one version?', text: 'The demo account trades the kind of trade version ' + D.S.champion.v + ' leaves out again. The idea goes to the graveyard and is not tried again.', ok: 'Go back' }).then(function (y) { if (y) save({ back: D.S.champion.v }, b); }); }
  root.renderEvolve = function (el) { if (el !== host) { host = el; host.addEventListener('click', click); }
    refresh(); clearInterval(timer); timer = setInterval(function () { if (host && !host.hidden && host.getClientRects().length && !document.hidden) refresh(); }, 120000); };
  root.MS_EVOLVE = { page: page, status: status, months: months };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.MS_EVOLVE;
})(typeof window !== 'undefined' ? window : globalThis);
