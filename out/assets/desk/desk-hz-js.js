(function () {   // the header's "Sections" list on a phone
  const b = document.getElementById('ms-hdr-menu'), nav = document.getElementById('ms-hdr-sw'); if (!b || !nav) return;
  const set = (on, back) => { b.setAttribute('aria-expanded', String(on)); if (back) b.focus(); }, open = () => b.getAttribute('aria-expanded') === 'true';
  b.addEventListener('click', () => set(!open()));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open()) { e.preventDefault(); set(false, true); } });
  document.addEventListener('click', (e) => { if (open() && !b.contains(e.target) && (!nav.contains(e.target) || e.target.closest('a[href]'))) set(false); });
  document.addEventListener('focusin', (e) => { if (open() && !b.contains(e.target) && !nav.contains(e.target)) set(false); });
})();
// Haze Home (3 Dec 2026): the gold chart and the open-trade cards of the Home of a screen wider than 640 px. Display only: the
// trades come from what the page already worked out (MS_LIVE, grouped by MS_PS.openRows), the candles from /md/bars (the Desk's own
// candle feed; one request a chart, kept for a minute). A trade's stop and target are drawn as the record holds them, never changed.
(function () {
  var $ = function (id) { return document.getElementById(id); }, P = window.MS_PS, cv = $('hz-cv'); if (!P || !cv) return;
  var NS = 'http://www.w3.org/2000/svg', TF = '1h', cache = {}, last = '';
  var css = function (n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var el = function (t, a, txt) { var e = document.createElementNS(NS, t); for (var k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; return e; };
  var shown = function () { return cv.getBoundingClientRect().width > 0; };
  var dec = function (x) { return Math.min(5, (String(x.entry).split('.')[1] || '').length); };
  var px = function (v, d) { return (+v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); };
  function bars(sym, tf, n) {
    var k = sym + '|' + tf + '|' + n, c = cache[k]; if (c && c.p) return c.p; if (c && Date.now() - c.at < 55000) return Promise.resolve(c.b);
    // crypto has no broker feed: its candles come from the exchange source (Kraken answers its whole history, so keep the last n)
    var cx = /^(btc|eth|sol|xrp)$/.test(sym);
    // a request on its way is shared: three draws at load asked for the same candles three times
    var p = fetch('/md/bars?sym=' + encodeURIComponent(sym) + '&tf=' + tf + '&n=' + n + (cx ? '&src=kraken' : '')).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { var b = j && Array.isArray(j.bars) && j.bars.length ? j.bars.slice(-n) : null; if (b) cache[k] = { b: b, at: Date.now() }; else delete cache[k]; return b; }).catch(function () { delete cache[k]; return null; });
    cache[k] = { p: p }; return p;
  }
  // our own open gold trade (never a shadow record), if there is one
  var LIVE = function () { return window.msHomeLive ? window.msHomeLive() : window.MS_LIVE; };
  function goldTrades() { var L = LIVE(), it = L ? (L.items || []).filter(function (i) { return i && i.x && !i.x.tracker && !i.x.shadow && i.x.market === 'xau' && typeof i.fl === 'number' && isFinite(+i.x.entry) && isFinite(+i.x.stop); }) : []; return it.map(function (i) { return i.x; }); }
  function goldTrade() { return goldTrades()[0] || null; }
  function draw(b) {
    var W = 900, H = 380, padR = 76, padB = 24, padT = 10, x = goldTrade(), n = b.length, lv = [];
    if (x) { lv.push(['Stop', +x.stop, css('--au-loss')], [x.side === 'sell' ? 'Sell' : 'Buy', +x.entry, css('--au-ink')]); var tg = +(x.t1 || x.tp1); if (isFinite(tg) && tg > 0) lv.push(['Target', tg, css('--au-gain')]); }
    var hi = Math.max.apply(null, b.map(function (c) { return c.high; }).concat(lv.map(function (l) { return l[1]; }))), lo = Math.min.apply(null, b.map(function (c) { return c.low; }).concat(lv.map(function (l) { return l[1]; })));
    var pad = (hi - lo) * 0.05 || 1; hi += pad; lo -= pad;
    var y = function (v) { return padT + (hi - v) / (hi - lo) * (H - padT - padB); }, bw = (W - padR) / n, cx = function (i) { return i * bw + bw / 2; };
    var up = css('--au-gain'), dn = css('--au-loss'), grid = css('--au-line'), ink2 = css('--au-ink-2'), bg = css('--au-bg'), d = b[n - 1].close < 20 ? 4 : 1;
    while (cv.firstChild) cv.removeChild(cv.firstChild);
    for (var g = 0; g < 5; g++) { var v = lo + (hi - lo) * (g + 0.5) / 5;
      cv.appendChild(el('path', { d: 'M0 ' + y(v) + 'H' + (W - padR), stroke: grid, 'stroke-width': 1 }));
      if (!lv.some(function (l) { return Math.abs(y(l[1]) - y(v)) < 24; })) cv.appendChild(el('text', { x: W - padR + 10, y: y(v) + 4, fill: ink2, 'font-size': 12 }, px(v, d))); }
    // the time along the foot: the weekday (M15, H1), the date (H4) or the month (D1) where it changes
    var DN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], lx = -99, pk = '';
    b.forEach(function (c, i) { var t = new Date(c.time * 1000), k = TF === '1d' ? t.getUTCMonth() : t.getUTCDate(); if (k === pk) return; var first = pk === ''; pk = k; if (first || cx(i) - lx < 64 || cx(i) > W - padR - 30) return; lx = cx(i);
      cv.appendChild(el('text', { x: cx(i), y: H - 5, fill: ink2, 'font-size': 12 }, TF === '1d' ? MN[t.getUTCMonth()] : TF === '4h' ? t.getUTCDate() + ' ' + MN[t.getUTCMonth()] : DN[t.getUTCDay()])); });
    if (x) { var i0 = 0, op = +x.opened || 0; if (op > 1e12) op /= 1000; for (var i = 0; i < n; i++) if (b[i].time <= op) i0 = i;
      var x0 = cx(i0) - bw / 2, x1 = W - padR, tgt = lv[2];
      cv.appendChild(el('rect', { x: x0, y: Math.min(y(lv[0][1]), y(lv[1][1])), width: x1 - x0, height: Math.abs(y(lv[0][1]) - y(lv[1][1])), fill: lv[0][2], opacity: .1 }));
      if (tgt) cv.appendChild(el('rect', { x: x0, y: Math.min(y(tgt[1]), y(lv[1][1])), width: x1 - x0, height: Math.abs(y(tgt[1]) - y(lv[1][1])), fill: tgt[2], opacity: .1 })); }
    b.forEach(function (c, i) { var col = c.close >= c.open ? up : dn;
      cv.appendChild(el('path', { d: 'M' + cx(i) + ' ' + y(c.high) + 'V' + y(c.low), stroke: col, 'stroke-width': 1.2 }));
      cv.appendChild(el('rect', { x: cx(i) - bw * .32, y: y(Math.max(c.open, c.close)), width: bw * .64, height: Math.max(1.5, Math.abs(y(c.open) - y(c.close))), fill: col, rx: 1 })); });
    var ly = lv.map(function (l) { return y(l[1]); }), ord = ly.map(function (v, i) { return i; }).sort(function (a, b2) { return ly[a] - ly[b2]; });
    for (var q = 1; q < ord.length; q++) if (ly[ord[q]] - ly[ord[q - 1]] < 24) ly[ord[q]] = ly[ord[q - 1]] + 24;
    lv.forEach(function (l, li) { var x0 = x ? Math.max(0, x1s) : 0, yl = ly[li];
      cv.appendChild(el('path', { d: 'M' + x0 + ' ' + y(l[1]) + 'H' + (W - padR), stroke: l[2], 'stroke-width': 1.3, 'stroke-dasharray': l[0] === 'Stop' || l[0] === 'Target' ? '5 4' : '' }));
      cv.appendChild(el('rect', { x: W - padR + 4, y: yl - 11, width: padR - 6, height: 22, rx: 11, fill: l[2] }));
      cv.appendChild(el('text', { x: W - padR + 4 + (padR - 6) / 2, y: yl + 4, fill: bg, 'font-size': 12, 'font-weight': 600, 'text-anchor': 'middle' }, l[0])); });
    var c0 = b[n - 1], ref = b[Math.max(0, n - 25)].close, ch = (c0.close - ref) / ref * 100;
    cv.appendChild(el('circle', { cx: cx(n - 1), cy: y(c0.close), r: 4.5, fill: css('--au-ink') }));
    $('hz-px').innerHTML = '<b>' + px(c0.close, 2) + '</b> <span class="' + (ch >= 0 ? 'pos' : 'neg') + '">' + (ch >= 0 ? '+' : '−') + Math.abs(ch).toFixed(2) + '% ' + ({ '15m': 'over 6 trading hours', '1h': 'over 24 trading hours', '4h': 'over 4 trading days', '1d': 'over 24 trading days' }[TF] || 'over 24 candles') + '</span>' + (!LIVE() ? '' : x ? (goldTrades().length > 1 ? ' <span class="hz-dim">· ' + goldTrades().length + ' gold trades open, the newest drawn</span>' : '') : ' <span class="hz-dim">· no gold trade of ours is open</span>');   // 6 Dec 2026: "+1.39%" like Markets now, and a dot before the note
  }
  var x1s = 0;
  function chart() {
    if (!shown()) return;
    bars('xau', TF, 84).then(function (b) { var note = $('hz-note');
      if (!b) { if (note) { note.hidden = false; note.textContent = 'The gold candles are not available right now. The Charts page tries again on its own.'; } return; }
      if (note) note.hidden = true;
      var x = goldTrade(), op = x ? +x.opened || 0 : 0; if (op > 1e12) op /= 1000; var i0 = 0; b.forEach(function (c, i) { if (c.time <= op) i0 = i; }); x1s = x ? i0 * ((900 - 76) / b.length) : 0;
      try { draw(b); } catch (e) { window.MS_HZ_ERR = String(e && e.stack || e); } });
  }
  function cards() {
    var L = LIVE(), box = $('hz-cards'), sec = $('hz-sec'); if (!L || !box) return;
    var G0 = P.openRows(L.items), G = G0.filter(function (g) { return !FL || (FL === 's') === g.sh; }), top = G.slice(0, 3), sig = FL + '/' + top.map(function (g) { return g.id + ':' + g.n + ':' + (g.fl == null ? '' : g.fl.toFixed(2)); }).join('|') + '#' + G.length;
    box.hidden = sec.hidden = !G0.length; if (sig === last) return spark(box); last = sig;
    // 6 Dec 2026 (round 12): "13, all shadow" when none of them is ours, so the count does not read as 13 trades of ours
    { var nAll = G.reduce(function (s, g) { return s + g.n; }, 0), nSh = G.reduce(function (s, g) { return s + (g.sh ? g.n : 0); }, 0);
      $('hz-n').textContent = !FL && nAll && nSh === nAll ? nAll.toLocaleString('en-GB') + ', all shadow' : nAll.toLocaleString('en-GB'); }
    if (!top.length) { box.innerHTML = '<p class="hz-none">' + (FL === 's' ? 'No shadow record is open right now.' : 'No trade of ours is open right now.') + '</p>'; return; }
    box.innerHTML = top.map(function (g) { var x = g.x, d = dec(x), tg = +(x.t1 || x.tp1), pills = [], one = g.n === 1, plan = one && isFinite(tg) && tg > 0 && isFinite(+x.stop) && +x.entry !== +x.stop ? Math.abs(tg - x.entry) / Math.abs(x.entry - x.stop) : 0;
      if (one && isFinite(+x.stop)) pills.push('Stop ' + px(x.stop, d)); if (one && isFinite(tg) && tg > 0) pills.push('Target ' + px(tg, d)); if (plan > 0 && typeof g.fl === 'number' && g.fl > 0) pills.push(Math.round(Math.min(1, g.fl / plan) * 100) + '% of the way');
      if (!one) pills.push('Each with its own stop');
      return '<a class="hz-t" href="' + (x.obs ? '#obsidian' : '#trade/' + encodeURIComponent(g.id)) + '"><svg class="hz-sp" data-m="' + esc(x.market) + '" viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true"></svg>'
        + '<span class="hz-top"><span class="hz-side">' + (x.side === 'sell' ? 'Sell' : 'Buy') + '</span><span class="hz-tt"><b>' + esc(x.label) + '</b><small>' + (g.sh ? 'Shadow record' : x.obs ? 'Obsidian' + ((window.MS_PERMS || {}).obsidianX ? ' X' : '') : 'Our trade') + (g.n > 1 ? ', ' + g.n + ' entries' : since(x)) + '</small></span>'
        + (g.fl == null ? '<span class="hz-r hz-w">waiting</span>' : '<span class="hz-r ' + (g.fl > 0.004 ? 'pos' : g.fl < -0.004 ? 'neg' : '') + '">' + P.rT(g.fl) + '</span>') + '</span>'
        + '<span class="hz-b">' + pills.map(function (t) { return '<i>' + esc(t) + '</i>'; }).join('') + '</span></a>'; }).join('');
    spark(box);
  }
  // each card's price line (48 hourly closes), drawn once the card is on screen
  function spark(box) {
    // 6 Dec 2026: drawn while the cards are on screen. It asked whether the gold chart was, and a member without the charts has no gold
    // chart, so each card kept an empty band where its line belongs
    if (!box.getClientRects().length) return;
    [].forEach.call(box.querySelectorAll('.hz-sp:not([data-ok])'), function (sv) { sv.dataset.ok = '1'; bars(sv.dataset.m, '1h', 48).then(function (b) { if (!b || b.length < 3) { sv.dataset.ok = 'none'; return; }   /* not asked again at every redraw */
      var hi = Math.max.apply(null, b.map(function (c) { return c.close; })), lo = Math.min.apply(null, b.map(function (c) { return c.close; })), r = hi - lo || 1;
      var dd = b.map(function (c, i) { return (i ? 'L' : 'M') + (i / (b.length - 1) * 300).toFixed(1) + ' ' + (6 + (hi - c.close) / r * 88).toFixed(1); }).join('');
      sv.appendChild(el('path', { d: dd, fill: 'none', stroke: css(b[b.length - 1].close >= b[0].close ? '--au-gain' : '--au-loss'), 'stroke-width': 2, 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' })); }); });
  }
  var FL = ''; try { FL = localStorage.getItem('mxHzF') || ''; } catch (e) {} if (!/^[os]?$/.test(FL)) FL = '';
  function since(x) { var t = +x.opened || 0; if (t > 1e12) t /= 1000; if (!t) return ''; var a = Date.now() / 1000 - t; if (a < 0) return '';
    return a < 86400 ? ', since ' + new Date(t * 1000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' }) + (new Date(t * 1000).toLocaleDateString('en-GB', { timeZone: 'Europe/London' }) === new Date().toLocaleDateString('en-GB', { timeZone: 'Europe/London' }) ? '' : ' yesterday') : ', since ' + ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(t * 1000).getUTCDay()] + (a > 6 * 86400 ? ' ' + new Date(t * 1000).getUTCDate() + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][new Date(t * 1000).getUTCMonth()] : ''); }
  var fl = $('hz-fl'); function flSet() { if (fl) [].forEach.call(fl.querySelectorAll('button'), function (o) { o.setAttribute('aria-pressed', String(o.dataset.f === FL)); }); } flSet();
  if (fl) fl.addEventListener('click', function (e) { var b = e.target.closest('button[data-f]'); if (!b) return; FL = FL === b.dataset.f ? '' : b.dataset.f; try { localStorage.setItem('mxHzF', FL); } catch (er) {} flSet(); cards(); });
  // ── one menu: the Desk's own views in the header's pill (shown from 1180 px, where the foot menu is then hidden) ──
  var sw = document.querySelector('header nav.hdr-sw'), desk = sw && sw.firstElementChild;
  if (sw && desk && !sw.querySelector('.hz-v')) {
    desk.classList.add('hz-desk');
    [['home', '#home', 'Home', ''], ['charts', '/pro', 'Charts', ''], ['obsidian', '#obsidian', document.documentElement.dataset.role === 'owner' || (window.MS_PERMS || {}).obsidianX ? 'X' : 'Obsidian', ''], ['y', '/y', 'Y', 'own'], ['journal', '#journal', 'Journal', 'adm'], ['desks', '#ict', 'Desks', 'dsk'], ['users', '#users', 'Users', 'adm own']].forEach(function (v) {
      var a = document.createElement('a'); a.href = v[1]; a.className = ('hz-v ' + v[3]).trim(); a.dataset.hz = v[0]; if (v[0] === 'desks') { a.setAttribute('data-desks', ''); a.id = 'hz-nav-desks'; a.title = 'The desks: ICT, Mosha, Engulfing, MSNR'; } a.innerHTML = '<span>' + v[2] + '</span>'; sw.insertBefore(a, desk); });
    // 4 Dec 2026: a thin line between the Desk's own views and the other pages (Equinox, Macro, ChronosTrade, Live, Profile)
    var sep = document.createElement('span'); sep.className = 'hz-sep'; sep.setAttribute('aria-hidden', 'true'); sw.insertBefore(sep, desk);
    sw.classList.add('hz-on'); document.body.classList.add('hz-one');
    var dk = $('ms-nav-desks'), hd = $('hz-nav-desks'); // the Desks entry goes where the foot menu's Desks goes (a member's own desk)
    var syncD = function () { if (dk && hd) { hd.href = dk.getAttribute('href') || '#ict'; hd.hidden = dk.hidden; } };
    if (dk && typeof MutationObserver === 'function') new MutationObserver(syncD).observe(dk, { attributes: true, attributeFilter: ['href', 'hidden'] }); syncD();
  }
  function navCur() { if (!sw) return; var h = (location.hash || '#home').slice(1).split('/')[0] || 'home', k = /^(ict|mosha|eg|msnr)$/.test(h) ? 'desks' : h;
    [].forEach.call(sw.querySelectorAll('a.hz-v'), function (a) { var on = a.dataset.hz === k; a.classList.toggle('hz-cur', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); }
  navCur(); window.addEventListener('hashchange', navCur);
  // ── the hero: Today / This week, the answer, and the Council's message (what is open, what waits on you) ──
  var head = document.querySelector('#hs-home .hz-l .hs-head'), h1 = $('hs-a'), wk = null, PER = 'd';
  try { PER = localStorage.getItem('mxHzP') === 'w' ? 'w' : 'd'; } catch (e) {}
  if (head && h1 && !$('hz-tog')) {
    var tg0 = document.createElement('div'); tg0.className = 'hz-tog'; tg0.id = 'hz-tog'; tg0.setAttribute('role', 'group'); tg0.setAttribute('aria-label', 'Results of today or of this week');
    tg0.innerHTML = '<button type="button" data-p="d">Today</button><button type="button" data-p="w">This week</button>'; head.insertBefore(tg0, head.firstChild);
    wk = document.createElement('h1'); wk.className = 'hs-a'; wk.id = 'hz-wk'; h1.parentNode.insertBefore(wk, h1.nextSibling);
    // HZ_ALT (6 Dec 2026): the other period in one line under the answer, so today and the week read at one glance
    var alt = document.createElement('p'); alt.className = 'hz-alt'; alt.id = 'hz-alt'; alt.setAttribute('aria-live', 'polite'); wk.parentNode.insertBefore(alt, wk.nextSibling);
    var mg = document.createElement('div'); mg.className = 'hz-msg'; mg.innerHTML = '<span class="hz-av" aria-hidden="true"></span><div class="hz-mh"><b>' + ((window.MS_PERMS || {}).obsidianX ? 'Obsidian X' : 'Obsidian') + '</b><span class="hz-dn adm" id="hz-dn" hidden></span></div><div class="hz-mb"><p class="hz-mt" id="hz-mt"></p></div>';
    wk.parentNode.insertBefore(mg, $('hz-alt') ? $('hz-alt').nextSibling : wk.nextSibling);
    var mh = mg.querySelector('.hz-mh'), mb = mg.querySelector('.hz-mb'); if ($('hs-date')) mh.appendChild($('hs-date')); ['hs-s', 'hs-fwd', 'hs-pp'].forEach(function (id) { var e = $(id); if (e) mb.appendChild(e); });
    var per = function () { [].forEach.call(tg0.querySelectorAll('button'), function (o) { o.setAttribute('aria-pressed', String(o.dataset.p === PER)); }); h1.hidden = PER === 'w'; wk.hidden = PER !== 'w'; week(); };
    tg0.addEventListener('click', function (e) { var b = e.target.closest('button[data-p]'); if (!b) return; PER = b.dataset.p; try { localStorage.setItem('mxHzP', PER); } catch (er) {} per(); week(); }); per();
  }
  function week() { var T = window.MS_TODAY, W = T && T.W; if (!wk || !W) return; var c = W.R > 0.004 ? 'pos' : W.R < -0.004 ? 'neg' : '';
    var h = W.n ? 'This week: <b class="' + c + '">' + P.rT(W.R) + '</b><small>on ' + W.n + ' closed trade' + (W.n === 1 ? '' : 's') + '</small>' : 'Nothing closed this week yet'; if (wk._h !== h) { wk._h = h; wk.innerHTML = h; }
    // a "nothing closed" answer is a sentence, not a figure: it is set smaller, so the line under it (the other period) carries the result
    var D = T.D || { n: 0, R: 0 }, ln = function (w, X) { var k = X.R > 0.004 ? 'pos' : X.R < -0.004 ? 'neg' : ''; return X.n ? w + ' <b class="' + k + '">' + P.rT(X.R) + '</b> on ' + X.n + ' closed trade' + (X.n === 1 ? '' : 's') + '.' : (w === 'Today' ? 'Nothing closed today.' : 'Nothing closed this week yet.'); };
    h1.classList.toggle('hz-q', !D.n); wk.classList.toggle('hz-q', !W.n);
    var al = $('hz-alt'), a = PER === 'w' ? ln('Today', D) : ln('This week', W); if (al && al._h !== a) { al._h = a; al.innerHTML = a; } }
  function msg() { var L = LIVE(), mt = $('hz-mt'); if (!mt) return; var it = L ? (L.items || []).filter(function (i) { return i && i.x && !i.x.tracker; }) : null;
    var A = []; if (window.msLost && window.msLost()) A.push('The open trades could not be loaded.'); else if (!it) A.push('Reading the open trades…'); else { var o = it.filter(function (i) { return !i.x.shadow && typeof i.fl === 'number'; }).length, w = it.filter(function (i) { return !i.x.shadow && typeof i.fl !== 'number'; }).length, s = it.filter(function (i) { return i.x.shadow; }).length;
      A.push(o ? (o === 1 ? 'One trade of ours is open' : o + ' trades of ours are open') + ', each with its stop.' : 'No trade of ours is open.');
      if (w) A.push(w === 1 ? 'One order waits for its entry.' : w + ' orders wait for their entry.');
      var S = P.stopped ? P.stopped() : { sh: false, cob: '' };   // 6 Dec 2026: what stopped, read from config
      if (s) A.push(s + ' shadow record' + (s === 1 ? '' : 's') + (S.sh ? ' from before the 3 Dec stop ' + (s === 1 ? 'runs' : 'run') + ' to ' + (s === 1 ? 'its' : 'their') + ' exit.' : (s === 1 ? ' is' : ' are') + ' followed on paper.'));
      var f = document.querySelector('#hs-s .hs-f'); if (f && S.cob && /^Forward paper record of the main systems/.test(f.textContent)) f.textContent = 'Forward paper record of the council\'s own systems, before costs: no new trade since ' + S.cob + ', when the council moved to the Obsidian desk. Backtest replays are not counted here.'; }
    var nn = $('hs-need-n'), card = nn && nn.closest('section'), n = card && card.getClientRects().length ? parseInt(nn.textContent, 10) || 0 : 0, dn = $('hz-dn');
    if (dn) { dn.hidden = !n; dn.textContent = String(n); dn.title = n + ' waiting on you'; } if (n) A.push(n === 1 ? 'One decision is waiting on you.' : n + ' decisions are waiting on you.');
    var t = A.join(' '); if (mt.textContent !== t) mt.textContent = t; }
  document.addEventListener('ms:today', week); document.addEventListener('ms:live', msg); document.addEventListener('ms:council', msg);
  if (typeof MutationObserver === 'function' && $('hs-need-n')) new MutationObserver(msg).observe($('hs-need-n'), { childList: true, characterData: true, subtree: true });
  week(); msg(); setTimeout(function () { week(); msg(); }, 2500);
  var tf = $('hz-tf'); if (tf) tf.addEventListener('click', function (e) { var b = e.target.closest('button[data-tf]'); if (!b) return; TF = b.dataset.tf;
    [].forEach.call(tf.querySelectorAll('button'), function (o) { o.setAttribute('aria-pressed', String(o === b)); }); $('hz-tf-n').textContent = b.dataset.n; chart(); });
  var both = function () { cards(); chart(); };
  document.addEventListener('ms:live', both);
  window.addEventListener('hashchange', function () { setTimeout(both, 60); });
  if (typeof MutationObserver === 'function') new MutationObserver(function () { last = ''; both(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-tint'] });
  // Home may be shown after this script ran (another view first, or the sign-in gate): draw when the chart gets its width
  if (typeof ResizeObserver === 'function') { var w0 = 0; new ResizeObserver(function () { var w = cv.getBoundingClientRect().width; if (w > 0 && !w0) both(); w0 = w; }).observe(cv); }
  setInterval(function () { if (!document.hidden) chart(); }, 60000);
  window.MS_HZ = { chart: chart, cards: cards };
  both();
})();
