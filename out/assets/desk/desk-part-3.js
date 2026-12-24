// ═══ OVERDRIVE · living data + focus mode (7 Nov) ═══
(function () {
  var R = document.documentElement, E = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var still = function () { return R.dataset.motion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches; };
  var fR = function (v, d) { return (+Math.abs(v).toFixed(d == null ? 2 : d) ? (v > 0 ? '+' : '−') : '') + Math.abs(v).toFixed(d == null ? 2 : d) + 'R'; };
  var fUsd = function (v) { return (v >= 0 ? '+' : '−') + '$' + Math.abs(v).toLocaleString(undefined, { maximumFractionDigits: 0 }); };
  var fPx = function (v, d) { return v == null ? '—' : (+v).toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d }); };

  // ── rolling digits ──
  function wheel(f, t) { var o = document.createElement('span'), w = document.createElement('span'); o.className = 'odo'; w.style.setProperty('--f', f); w.style.setProperty('--t', t); for (var x = 0; x < 10; x++) { var i = document.createElement('i'); i.textContent = x; w.append(i); } o.append(w); return o; }
  function roll(el, from, to) {
    if (!el || from === to || still() || !/\d/.test(from)) return;
    var n = to.length, o = from.length < n ? Array(n - from.length + 1).join(' ') + from : from.slice(-n), h = document.createElement('span'), any = false;
    for (var k = 0; k < n; k++) { var c = to[k], d = o[k];
      if (/\d/.test(c) && /\d/.test(d) && c !== d) { any = true; h.append(wheel(d, c)); } else h.append(c); }
    if (!any) return;
    var said = document.createElement('span'); said.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)'; said.textContent = to; h.setAttribute('aria-hidden', 'true'); el.replaceChildren(said, h);
    clearTimeout(el.__odo); el.__odo = setTimeout(function () { if (el.isConnected) el.textContent = to; }, 760);
  }
  window.msRoll = roll;
  var MEM = {}, busy = false;
  function watch(id, sel, key) {
    var host = document.getElementById(id); if (!host) return;
    new MutationObserver(function () { if (busy) return; busy = true;
      try { host.querySelectorAll(sel).forEach(function (el, i) { if (el.querySelector('.odo')) return; var k = id + '|' + (key ? key(el, i) : i), t = el.textContent.trim(); if (MEM[k] != null && MEM[k] !== t) roll(el, MEM[k], t); MEM[k] = t; }); } finally { busy = false; } })
      .observe(host, { childList: true, subtree: true });
  }
  function rowKey(el, i) { var r = el.closest('[data-tid]'); if (r) return r.getAttribute('data-tid'); var g = el.closest('li,details,div'); var b = g && g.querySelector('b'); return (b ? b.textContent : '') + i; }
  watch('ms-active', '.a-r', rowKey); watch('h-active', 'b');

  // ── equity curves draw themselves the first time they are seen ──
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { var h = e.target; if (!e.isIntersecting || h.dataset.drawn || !h.querySelector('svg path')) return; h.dataset.drawn = '1';
      if (still()) return;
      h.querySelectorAll('svg path').forEach(function (p) { try { p.style.setProperty('--len', Math.ceil(p.getTotalLength()) + 1); } catch (x) {} });
      h.classList.add('eq-draw'); setTimeout(function () { h.classList.remove('eq-draw'); }, 1700); }); }, { threshold: 0.35 });
    ['ms-c-eq'].forEach(function (id) { var h = document.getElementById(id); if (!h) return; io.observe(h);
      new MutationObserver(function () { if (!h.dataset.drawn) { io.unobserve(h); io.observe(h); } }).observe(h, { childList: true }); });
  }

  // ── Market pulse (Home) ──
  var LASTPX = {};
  function pulse() {
    var sec = document.getElementById('h-pulse'), row = document.getElementById('h-pulse-row'), L = window.MS_LIVE;
    if (!sec || !row || !L || !L.snap || !L.snap.markets || R.dataset.mode !== 'admin') return;
    var M = L.snap.markets, open = {};
    (L.items || []).forEach(function (i) { if (!i.x.shadow && i.x.status === 'open') open[i.x.market] = (open[i.x.market] || 0) + 1; });
    var ks = Object.keys(M).filter(function (k) { return M[k] && M[k].price; }).map(function (k) { var t = M[k].trend || {}, v = [t['1d'] || 0, t['4h'] || 0, t['1h'] || 0]; return { k: k, m: M[k], v: v, a: v[0] + v[1] + v[2] }; });
    ks.sort(function (p, q) { return Math.abs(q.a) - Math.abs(p.a) || (q.v[0] === q.v[1]) - (p.v[0] === p.v[1]) || p.m.label.localeCompare(q.m.label); });
    var nm = { 1: 'up', '-1': 'down', 0: 'flat' };
    row.innerHTML = ks.map(function (o) { var d = o.m.dec != null ? o.m.dec : 2, n = open[o.k] || 0, prev = LASTPX[o.k], fl = prev != null && o.m.price !== prev ? (o.m.price > prev ? ' flash-u' : ' flash-d') : '';
      var tip = (o.m.name || o.m.label) + ': D1 ' + nm[o.v[0]] + ', H4 ' + nm[o.v[1]] + ', H1 ' + nm[o.v[2]] + (n ? ' · ' + n + ' open trade' + (n > 1 ? 's' : '') : '') + ' · open its chart';
      return '<a class="pz ' + (o.a > 0 ? 'up' : o.a < 0 ? 'dn' : '') + (o.k === L.inst ? ' cur' : '') + fl + '" style="--a:' + (Math.abs(o.a) / 3).toFixed(2) + '" href="?s=' + encodeURIComponent(o.k) + '#charts" title="' + E(tip) + '" aria-label="' + E(tip) + '">'
        + '<span class="pz-l">' + E(o.m.label) + (n ? '<span class="pz-n">' + n + '</span>' : '') + '</span><span class="pz-p">' + fPx(o.m.price, d) + '</span>'
        + '<span class="pz-tf" aria-hidden="true">' + o.v.map(function (x) { return '<i class="' + (x > 0 ? 'u' : x < 0 ? 'd' : '') + '"></i>'; }).join('') + '</span></a>'; }).join('');
    ks.forEach(function (o) { LASTPX[o.k] = o.m.price; });
    // say whose numbers these are and how old: the council's last scan (D1 from OANDA for gold and forex), flagged when over 45 minutes old
    var hk = sec.querySelector('.h-pulse-k'), at = Date.parse(L.snap.at);
    if (hk && isFinite(at)) { var old = Date.now() - at > 45 * 60e3; hk.textContent = 'council trend on D1 · H4 · H1, strongest first · scan ' + new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' UTC' + (old ? ' (old)' : ''); hk.classList.toggle('c-warn', old); }
    sec.hidden = !ks.length; edge(row);
  }
  function edge(el) { var l = el.scrollLeft > 2, r = el.scrollLeft + el.clientWidth < el.scrollWidth - 2, v = (l ? 'l' : '') + (l && r ? ' ' : '') + (r ? 'r' : ''); if (v) el.setAttribute('data-more', v); else el.removeAttribute('data-more'); }
  document.addEventListener('scroll', function (e) { if (e.target && e.target.id === 'h-pulse-row') edge(e.target); }, true);
  window.addEventListener('resize', function () { var r = document.getElementById('h-pulse-row'); if (r) edge(r); });

  // ── Focus mode ──
  var D = document.getElementById('ms-focus'), LIST = document.getElementById('fx-list'), SH = document.getElementById('fx-sh'), tick = null;
  try { SH.checked = localStorage.getItem('msFocusSh') === '1'; } catch (x) {}
  function session() { var d = new Date(), h = d.getUTCHours() + d.getUTCMinutes() / 60, wd = d.getUTCDay(), on = [], Z = window.msSess(d);
    if (wd === 6 || (wd === 0 && h < Z.week) || (wd === 5 && h >= Z.week)) on.push('weekend'); else if (window.msShut(d)) on.push(window.msShut(d) + ', markets closed');
    else { ['Asia', 'London', 'New York'].forEach(function (n) { var a = Z[n][0], b = Z[n][1]; if (a < b ? h >= a && h < b : h >= a || h < b) on.push(n); }); if (!on.length) on.push('between sessions'); }
    return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' · ' + on.join(' + '); }
  function age(x) { var a = Math.max(0, Date.now() / 1000 - (x.filled || x.opened || Date.now() / 1000)); return a < 3600 ? Math.round(a / 60) + 'm' : a < 172800 ? (a / 3600).toFixed(1) + 'h' : Math.round(a / 86400) + 'd'; }
  function render() {
    if (!D || !D.open) return;
    var L = window.MS_LIVE || { items: [] }, M = (L.snap && L.snap.markets) || {};
    var A = (L.items || []).filter(function (i) { return (i.x.status === 'open' || i.x.status === 'pending') && (SH.checked || !i.x.shadow); });
    A.sort(function (p, q) { return (p.x.shadow ? 1 : 0) - (q.x.shadow ? 1 : 0) || (q.fl || 0) - (p.fl || 0); });
    var tot = 0, usd = 0, n = 0;
    var seen = {};
    A.forEach(function (i, idx) { var x = i.x, id = String(x.id || idx), s = x.side === 'sell' ? -1 : 1, r0 = x.r0 || Math.abs(x.entry - x.stop) || 1, d = x.dec != null ? x.dec : (M[x.market] && M[x.market].dec != null ? M[x.market].dec : 2);
      var tgt = x.tp1 != null ? x.tp1 : x.t1 != null ? x.t1 : null, hi = tgt != null ? tgt : x.entry + s * 3 * r0, span = (hi - x.stop) || 1, f = function (v) { return Math.max(0, Math.min(1, (v - x.stop) / span)); };
      var px = i.px, fl = i.fl; if (fl != null && x.status === 'open') { tot += fl; n++; } if (i.usd != null) usd += i.usd;
      var toStop = px != null ? (px - x.stop) * s / r0 : null, toTgt = px != null && tgt != null ? (tgt - px) * s / r0 : null, rt = fl == null ? (x.status === 'pending' ? 'Waiting for fill' : 'No live price') : fR(fl);
      seen[id] = 1;
      var c = LIST.querySelector('[data-fx="' + CSS.escape(id) + '"]');
      if (!c) { c = document.createElement('li'); c.setAttribute('data-fx', id);
        c.innerHTML = '<div class="fx-c-h"><span class="fx-side"></span><span class="fx-m"></span><span class="fx-n"></span><span class="fx-age"></span></div>'
          + '<div class="fx-r"><b></b><span class="fx-u"></span></div>'
          + '<div class="fx-trk" role="img"><div class="fx-bar"></div><i class="fx-tick"></i><i class="fx-dot"></i><span class="fx-lab l"></span><span class="fx-lab r"></span></div>'
          + '<div class="fx-d"><span><em>Price</em><span class="fx-px"></span></span><span><em>To stop</em><span class="fx-ts"></span></span><span><em>To target</em><span class="fx-tt"></span></span></div>';
        LIST.appendChild(c); }
      c.className = 'fx-c ' + (s < 0 ? 'sell' : 'buy') + (x.shadow ? ' sh' : '');
      var q = function (k) { return c.querySelector(k); };
      q('.fx-side').textContent = s < 0 ? 'SELL' : 'BUY'; q('.fx-m').textContent = x.label || x.market; q('.fx-n').textContent = (x.name || '') + (x.shadow ? ' · shadow' : '') + (x.paper ? ' · paper' : ''); q('.fx-age').textContent = age(x);
      var b = q('.fx-r b'), was = b.textContent; b.className = fl == null ? 'wait' : fl >= 0 ? 'pos' : 'neg'; if (was !== rt) { b.textContent = rt; if (was) roll(b, was, rt); }
      q('.fx-u').textContent = i.usd != null ? fUsd(i.usd) : '';
      var tk = q('.fx-trk'); tk.style.setProperty('--e', (f(x.entry) * 100).toFixed(1) + '%'); q('.fx-tick').style.left = (f(x.entry) * 100).toFixed(1) + '%';
      var dot = q('.fx-dot'); dot.hidden = px == null; if (px != null) { dot.style.left = (f(px) * 100).toFixed(1) + '%'; dot.className = 'fx-dot ' + (fl == null ? '' : fl >= 0 ? 'pos' : 'neg'); }
      q('.fx-lab.l').textContent = 'stop ' + fPx(x.stop, d); q('.fx-lab.r').textContent = tgt != null ? 'target ' + fPx(tgt, d) : '+3R (no fixed target)';
      tk.setAttribute('aria-label', px == null ? 'No live price yet' : 'Price ' + Math.round(f(px) * 100) + '% of the way from stop to ' + (tgt != null ? 'target' : '+3R'));
      q('.fx-px').textContent = fPx(px, d); q('.fx-ts').textContent = toStop == null ? '—' : toStop.toFixed(2) + 'R'; q('.fx-tt').textContent = toTgt == null ? (tgt == null ? 'trails' : '—') : toTgt.toFixed(2) + 'R';
      LIST.appendChild(c); });
    LIST.querySelectorAll('[data-fx]').forEach(function (c) { if (!seen[c.getAttribute('data-fx')]) c.remove(); });
    var em = LIST.querySelector('.fx-empty'); if (!A.length && !em) LIST.insertAdjacentHTML('beforeend', '<li class="fx-empty"><b>No open trades</b>Running trades appear here with their live R, price and distance to stop and target.' + (SH.checked ? '' : ' Tick Shadow to include the shadow book.') + '</li>'); else if (A.length && em) em.remove();
    var T = document.getElementById('fx-tot'), tt = n ? fR(tot) : '—', was = T.textContent; T.className = !n ? '' : tot >= 0 ? 'pos' : 'neg'; if (was !== tt) { T.textContent = tt; if (was) roll(T, was, tt); }
    document.getElementById('fx-tot-s').textContent = n ? n + ' running' + (usd ? ' · ' + fUsd(usd) : '') : '';
    document.getElementById('fx-foot').textContent = L.at ? 'Updated ' + new Date(L.at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' · $ at the sizing guide on $50k · F or Esc to leave' : 'Waiting for live data…';
  }
  function openF() { if (!D || D.open || R.dataset.guest != null || R.dataset.gate != null) return; LIST.innerHTML = ''; D.showModal(); render(); document.getElementById('fx-sess').textContent = session();
    clearInterval(tick); tick = setInterval(function () { document.getElementById('fx-sess').textContent = session(); }, 1000); }
  function closeF() { if (D && D.open) D.close(); }
  if (D) { D.addEventListener('close', function () { clearInterval(tick); var b = document.getElementById('ms-focus-btn'); if (b) b.focus(); });
    document.getElementById('fx-x').addEventListener('click', closeF);
    SH.addEventListener('change', function () { try { localStorage.setItem('msFocusSh', SH.checked ? '1' : '0'); } catch (x) {} render(); }); }
  var fb = document.getElementById('ms-focus-btn'); if (fb) fb.addEventListener('click', openF);
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'f' && e.key !== 'F' || e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target; if (t && (t.closest('input,textarea,select,[contenteditable="true"]'))) return;
    if (D && D.open) { e.preventDefault(); closeF(); return; }
    if (location.hash.split('/')[0] === '#charts' && !e.shiftKey) return;   // on Charts, F fits the charts; Shift+F opens focus
    if (document.querySelector('dialog[open]')) return; e.preventDefault(); openF(); });

  document.addEventListener('ms:live', function () { pulse(); render(); });
  window.addEventListener('hashchange', function () { setTimeout(pulse, 30); });
})();
