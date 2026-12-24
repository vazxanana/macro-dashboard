// Login 2: caps-lock hint, shake on a wrong password, the live gold strip (public snapshot) and the session line.
// Desk load (11 Nov): this script sits right under the card (it was 1.3 MB further down the page), so the strip and the proof
// line fill as soon as their two small requests answer, not when the whole page has arrived.
(function () {
  var R = document.documentElement; if (!document.getElementById('ms-gate')) return;
  try { if (!R.hasAttribute('data-gate') && R.dataset.role && R.dataset.role !== 'public') localStorage.setItem('ms-was-in', '1');
    else if (R.hasAttribute('data-gate') && localStorage.getItem('ms-was-in') && matchMedia('(max-width: 640px)').matches) { var gt = document.getElementById('ms-gate-t'); if (gt) gt.textContent = 'Welcome back'; var gs = document.querySelector('.gate-sub'); if (gs) gs.textContent = 'Sign in with your email or username.'; } } catch (e) {}
  var inp = document.getElementById('ms-gate-p'), caps = document.getElementById('ms-gate-caps'), err = document.getElementById('ms-gate-err'), card = document.querySelector('.gate-card');
  function capsCheck(e) { if (caps && e.getModifierState) caps.hidden = !e.getModifierState('CapsLock'); }
  if (inp) { inp.addEventListener('keydown', capsCheck); inp.addEventListener('keyup', capsCheck); inp.addEventListener('blur', function () { if (caps) caps.hidden = true; }); }
  function sess() { var d = new Date(), h = d.getUTCHours() + d.getUTCMinutes() / 60, w = d.getUTCDay(), on = [], el = document.getElementById('gs-sess'); if (!el) return;
    var Z = window.msSess(d); if (w === 6 || (w === 0 && h < Z.week) || (w === 5 && h >= Z.week)) { el.innerHTML = 'Forex and gold <b>closed</b> for the weekend · crypto trades 24/7'; return; }
    if (window.msShut(d)) { el.innerHTML = window.msShut(d) + ': forex and gold <b>closed</b> · crypto trades 24/7'; return; }
    ['Asia', 'London', 'New York'].forEach(function (n) { if (h >= Z[n][0] && h < Z[n][1]) on.push(n); });
    el.innerHTML = on.length ? '<b>' + on.join(' + ') + '</b> session open · ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) + ' your time' : 'Between sessions · ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) + ' your time'; }
  function px() { if (!R.dataset.gate) return;
    window.msData.json('snapshot.json').then(function (j) { var m = j && j.markets && j.markets.xau; var dot = document.querySelector('.gs-dot');
      if (!m || !m.price) { if (dot) dot.classList.add('off'); return; }
      document.getElementById('gs-px').textContent = (+m.price).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
      var t = m.trend || {}; document.getElementById('gs-tf').innerHTML = [['D1', t['1d']], ['H4', t['4h']], ['H1', t['1h']]].map(function (z) { return '<i class="' + (z[1] > 0 ? 'u' : z[1] < 0 ? 'd' : '') + '" title="' + z[0] + (z[1] > 0 ? ' up' : z[1] < 0 ? ' down' : ' flat') + '">' + z[0] + (z[1] > 0 ? '▲' : z[1] < 0 ? '▼' : '') + '</i>'; }).join(''); })
      .catch(function () { var dot = document.querySelector('.gs-dot'); if (dot) dot.classList.add('off'); }); }
  // What the sign-in card may say about the desk (pure; tests/qa-sweep.test.mjs runs it). T = trades.json rows or null.
  // Main system only: no shadow trade is counted or named, no system name is shown. Keep MAIN in step with SYS_K.
  window.msGateProof = function (T, now) {
    var MAIN = ['replica', 'mosha-bo', 'mcycle', 'trend', 'gtrend', 'gtrend5', 'gtl', 'geg', 'gmp'], out = { open: null, last: null, quiet: false };
    if (Array.isArray(T)) { var M = T.filter(function (t) { return t && !t.shadow && (MAIN.indexOf(t.k) >= 0 || t.k === 'main'); });   // 'main': the server's cut copy names no system (api/_guestcut.js)
      var open = M.filter(function (t) { return t.status === 'open'; }).length, wait = M.filter(function (t) { return t.status === 'pending'; }).length;
      out.open = { v: String(open), s: wait ? wait + ' waiting for ' + (wait === 1 ? 'its' : 'their') + ' entry' : 'paper trades, main system' };
      var last = M.filter(function (t) { return t.opened; }).sort(function (x, y) { return y.opened - x.opened; })[0];
      if (last) { var ago = Math.max(1, Math.round((now - last.opened) / 60));
        out.last = { v: (last.side === 'sell' ? '▼ ' : '▲ ') + (last.label || String(last.market || '').toUpperCase()), s: (last.side === 'sell' ? 'sell' : 'buy') + ' · ' + (ago < 60 ? ago + ' min ago' : ago < 1440 ? Math.round(ago / 60) + ' h ago' : Math.round(ago / 1440) + ' d ago') }; } }
    // 23 Dec 2026: nothing open and the last trade over a week old says nothing about the desk now: the row is not shown
    out.quiet = !!(out.open && !+out.open.v && !(last && now - last.opened < 7 * 86400));
    return out; };
  // live proof for guests: open paper trades, the latest signal, and a market tape (public council-data)
  // 11 Nov: the boxes hold their place from the first paint (the card no longer jumps when they fill), the open trades and
  // the last signal come from the same trades / snapshot requests the page already makes (window.msData)
  var set = function (id, v, cls) { var el = document.getElementById(id); if (el) { el.textContent = v; if (cls != null) el.className = cls; } };
  // 11 Nov 2026 (guest pass): a visitor is shown the main system only, as on the guest page (the card counted every open shadow
  // trade and named the latest shadow signal). No backtest figure since 23 Dec 2026
  function proof() { if (!R.dataset.gate) return;
    var get = function (f) { return window.msData.json(f); };
    Promise.all([get('trades.json'), get('snapshot.json')]).then(function (a) {
      var box = document.getElementById('gs-proof'); if (!box) return;
      if (a[0] == null && a[1] == null && !box.dataset.on) { box.hidden = true; return; }   // nothing could be read: no row of empty boxes
      var T0 = Array.isArray(a[0]) ? a[0] : a[0] && a[0].trades, S = a[1] || null, G = window.msGateProof(T0, Date.now() / 1000);
      // trades.json itself not read: the two boxes keep their dash (never "0")
      set('gs-p-open', G.open ? G.open.v : '—'); if (G.open) set('gs-p-open-s', G.open.s); box.dataset.on = '1';
      if (G.last) { set('gs-p-last', G.last.v); set('gs-p-last-s', G.last.s); }
      box.hidden = G.quiet;
      var M = S && S.markets, tape = document.getElementById('gs-tape-in'); if (M && tape) { var rows = Object.keys(M).map(function (k) { var m = M[k]; if (!m || !m.price) return ''; var ch = m.chg != null ? m.chg : m.change != null ? m.change : null; return '<i>' + (m.label || k.toUpperCase()) + '</i> ' + (+m.price).toLocaleString(undefined, { maximumFractionDigits: m.price > 100 ? 1 : 5 }) + (ch != null ? ' <span class="' + (ch > 0 ? 'u' : ch < 0 ? 'd' : '') + '">' + (ch > 0 ? '+' : '') + (+ch).toFixed(2) + '%</span>' : ''); }).filter(Boolean);
        if (rows.length) { tape.innerHTML = rows.join('<span aria-hidden="true">·</span>'); document.getElementById('gs-tape').hidden = false; } }
    }); }
  sess(); px(); proof(); setInterval(function () { if (R.dataset.gate) { sess(); } }, 30000); setInterval(px, 120000); setInterval(proof, 300000);
  window.msGateRefresh = function () { sess(); px(); proof(); };   // every Log in button shows the full card (8 Nov: from Charts it looked like the old one)
})();
