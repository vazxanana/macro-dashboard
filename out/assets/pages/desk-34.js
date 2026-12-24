// ─── Trade replay (7 Nov): tap any paper trade (Meridian trades, Active trades, systems, the ICT desk, the edge scoreboard's
// equity-curve readout) and its chart opens as a sheet: entry, stop, target, the stop's path, the exit, the R, the note and what
// blocked it, on M5 / M15 / H1 / H4. Deep link #trade/<id>[/<tf>] (e.g. #trade/xau-rscalp-1793563759/M15); Esc or back closes it.
// The pure parts (link parsing, the stop's path, candle grouping, blocker names) are tested in tests/trade-viewer.test.mjs.
(function (W) {
  var TF = { m1: '1m', '1m': '1m', m5: '5m', '5m': '5m', m15: '15m', '15m': '15m', h1: '1h', '1h': '1h', '60m': '1h', h4: '4h', '4h': '4h', d1: '1d', '1d': '1d' };
  var TFL = { '1m': 'M1', '5m': 'M5', '15m': 'M15', '1h': 'H1', '4h': 'H4', '1d': 'D1' };
  var ID = /^[A-Za-z0-9][\w.:-]{0,119}$/;
  // '#trade/<id>' or '#trade/<id>/<tf>' -> { id, tf } (tf '5m' | '15m' | '1h' | '4h' | '1m' | '1d' or null); anything else -> null
  function parse(h) {
    var m = /^#?trade\/([^/?#]+)(?:\/([^/?#]*))?\/?$/.exec(String(h == null ? '' : h).trim()); if (!m) return null;
    var id; try { id = decodeURIComponent(m[1]); } catch (e) { return null; }
    if (!ID.test(id)) return null;
    return { id: id, tf: (m[2] && TF[m[2].toLowerCase()]) || null };
  }
  function href(id, tf) { return '#trade/' + encodeURIComponent(id) + (tf && TFL[tf] ? '/' + TFL[tf] : ''); }
  // ICT desk records: <market>-<b|s>-<signal time>[-r] on the desk's futures (nq, es, ym, rty, gc); everything else is the council's
  function desk(id) { return /^(nq|es|ym|rty|gc)-[bs]-\d{9,}/.test(String(id)) ? 'ict' : 'council'; }
  // group candles into longer ones (M5 -> M15, H1 -> H4), buckets on UTC multiples of sec
  function agg(bars, sec) {
    var out = [], c = null;
    (bars || []).forEach(function (b) { var t = Math.floor(b.time / sec) * sec;
      if (!c || c.time !== t) { c = { time: t, open: b.open, high: b.high, low: b.low, close: b.close }; out.push(c); }
      else { c.high = Math.max(c.high, b.high); c.low = Math.min(c.low, b.low); c.close = b.close; } });
    return out;
  }
  // the stop through the trade, candle by candle, under the trade's own rule: break-even once +be R is reached, then (trail [a, b])
  // from +a R the stop follows b R behind the best price; it never loosens. Each point is the stop in force during that candle;
  // the walk stops on the candle that touches it. Returns { pts: [{ time, value }], last, moved }.
  function trail(o) {
    var s = o.side < 0 ? -1 : 1, e = +o.entry, st = +o.stop, r0 = +o.r0 || Math.abs(e - st), tr = o.trail && o.trail.length === 2 && +o.trail[0] < 100 ? o.trail : null, be = +o.be || 0;
    var pts = [], mfe = 0, B = o.bars || [], first = true;
    if (!(r0 > 0)) return { pts: pts, last: st, moved: false };
    for (var i = 0; i < B.length; i++) {
      var b = B[i]; if (b.high == null || b.low == null) continue;
      pts.push({ time: b.time, value: st });
      if (!first && (s > 0 ? b.low <= st : b.high >= st)) break;
      first = false;
      mfe = Math.max(mfe, (s > 0 ? b.high - e : e - b.low) / r0);
      if (be && mfe >= be && (e - st) * s > 0) st = e;
      if (tr && mfe >= +tr[0]) { var ns = e + s * (mfe - +tr[1]) * r0; if ((ns - st) * s > 0) st = ns; }
    }
    return { pts: pts, last: st, moved: st !== +o.stop || pts.some(function (p) { return p.value !== +o.stop; }) };
  }
  // the stop's path for a viewer: a recorded path (x.stops = [[time, price], ...]) when the record has one, else rebuilt from the chart's
  // candles (data[iE .. iX], iX < 0 = to the end) for trades whose stop moved by rule; null when there is nothing to draw
  function stopPath(x, data, iE, iX, opt) {
    opt = opt || {}; var tz = opt.tz || 0, D = (data || []).slice(Math.max(0, iE), iX >= 0 ? iX + 1 : undefined);
    if (!x || !D.length) return null;
    if (Array.isArray(x.stops) && x.stops.length) {
      var R = x.stops.map(function (q) { return [+q[0] + tz, +q[1]]; }).sort(function (a, b) { return a[0] - b[0]; }), k = 0, v = R[0][1], pts = [];
      D.forEach(function (b) { while (k < R.length && R[k][0] <= b.time) { v = R[k][1]; k++; } pts.push({ time: b.time, value: v }); });
      return { pts: pts, last: pts[pts.length - 1].value, kind: 'recorded' };
    }
    var stop0 = opt.stop0 != null ? +opt.stop0 : +x.stop, r0 = opt.r0 || x.r0 || Math.abs(x.entry - stop0), be = opt.be || null;
    // the systems' runners (10R cap, tp1 = where the trail starts) trail 1R behind the best price (council/trader.mjs: replica, NQ open, Mosha, H4 trendline, engulf, pullback)
    var tr = x.trail && x.trail.length === 2 && +x.trail[0] < 100 ? x.trail : !x.trail && x.tp1 != null && +x.rr >= 10 && r0 > 0 ? [Math.abs(x.tp1 - x.entry) / r0, 1] : null;
    if (!tr && !be) return null;
    var r = trail({ side: opt.s != null ? opt.s : (x.side === 'sell' ? -1 : 1), entry: x.entry, stop: stop0, r0: r0, trail: tr, be: be, bars: D });
    return r.moved ? { pts: r.pts, last: r.last, kind: 'rebuilt' } : null;
  }
  // why a shadow trade was not taken live (council trader's blockedBy codes, council/trader.mjs)
  var BLK = { paused: 'Setup paused', market: 'Market paused or skipped', minRR: 'Reward:risk under the minimum', news: 'High-impact news within the hour', d1: 'Against the D1 rule',
    cf: 'Confirmation-break rule', choch: 'M15/M5 CHoCH rule', m15c: 'M15 CHoCH rule', struct: 'Structure rule', session: 'Session rule', off: 'Setup switched off', rrBand: 'Outside its reward:risk band',
    exposure: 'Already 2 trades or an opposite trade open here', duplicate: 'Same stop and target as an open trade', usd: 'Too many trades on the same dollar bet', focus: 'Not a focus market',
    replica: 'This market trades the gold replica live', reentry: 'A Scalp the same way lost here in the last 3 h', 'owner-shadow': 'Shadow by the owner’s decision', test: 'Test stream, not live' };
  function blockName(k) { return BLK[k] || String(k || '').replace(/[-_]+/g, ' ').replace(/^./, function (c) { return c.toUpperCase(); }); }
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  // the note + blockers strip under the council viewer's levels; withNote: the header shows the review instead of the note
  function nbHtml(x, withNote) {
    var b = (x && x.blockedBy) || [], out = '';
    if (b.length) out += '<div class="nb-row"><span class="nb-k">' + (x.shadow ? 'Shadow: blocked by' : 'Blocked by') + '</span>' + b.map(function (k) { return '<span class="nb-b">' + esc(blockName(k)) + '</span>'; }).join('') + '</div>';
    if (withNote && x.note) out += '<p class="nb-n"><span class="nb-k">Note</span>' + esc(x.note) + '</p>';
    return out;
  }
  // the stop path's entry in the council viewer's key (el = #ms-tv-k); f formats a price
  function keyTrail(el, sp, f, color) {
    if (!el) return; var o = el.querySelector('.tv-trl'); if (o) o.remove(); if (!sp) return;
    var s = el.ownerDocument.createElement('span'); s.className = 'tv-trl'; s.style.color = color || '';
    s.innerHTML = '<i></i><span style="color:var(--ink-dim)">Stop path ' + (sp.kind === 'recorded' ? 'as recorded' : 'rebuilt from these candles') + ', last <b>' + esc(f ? f(sp.last) : sp.last) + '</b></span>';
    var a = el.querySelector('a'); if (a) el.insertBefore(s, a); else el.appendChild(s);
  }
  var API = { parse: parse, href: href, desk: desk, agg: agg, trail: trail, stopPath: stopPath, blockName: blockName, nbHtml: nbHtml, keyTrail: keyTrail };
  W.MS_TRV = API;
  if (!W.document || !W.history) return;

  // ─── router: the sheet and the address bar agree, so back closes it and a #trade link opens it ───
  var Rt = { pushed: false, base: null, y: 0, quiet: false, busy: false };
  var dlg = function (k) { return document.getElementById(k === 'ict' ? 'ict-tv' : 'ms-tv'); };
  var openDlg = function () { var a = dlg('ms'), b = dlg('ict'); return a && a.open ? a : b && b.open ? b : null; };
  var openId = function () { var a = dlg('ms'), b = dlg('ict'); return a && a.open && W.msTvCur ? W.msTvCur() : b && b.open && W.msIctCur ? W.msIctCur() : null; };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var restore = function () { var y = Rt.y; if (!y) return; [0, 60, 280].forEach(function (t) { setTimeout(function () { if (!openDlg()) W.scrollTo({ top: y, behavior: 'instant' }); }, t); }); };
  function toast(t, b) {
    var box = document.getElementById('ms-toasts'); if (!box) return; var el = document.createElement('div'); el.className = 'ms-toast'; el.innerHTML = '<b></b><span></span>';
    el.querySelector('b').textContent = t; el.querySelector('span').textContent = b; box.appendChild(el); setTimeout(function () { el.remove(); }, 8000);
  }
  // a viewer opened (tap, link or timeframe change): the first time, a history entry for the sheet; after that, keep the link current
  API.opened = function (k, id, tf) {
    var want = href(id, tf);
    if (parse(location.hash)) { if (location.hash !== want) history.replaceState(history.state && history.state.trv ? { trv: id } : history.state, '', want); return; }
    Rt.base = location.hash || '#home'; Rt.y = W.scrollY; history.pushState({ trv: id }, '', want); Rt.pushed = true;
  };
  function onClose() {
    if (Rt.quiet || !parse(location.hash)) return;
    if (Rt.pushed && history.state && history.state.trv) { Rt.pushed = false; history.back(); restore(); }
    else { Rt.pushed = false; history.replaceState(null, '', Rt.base && !parse(Rt.base) ? Rt.base : '#council/trades'); }
  }
  // show the page that belongs behind a sheet (a cold #trade link lands on Home otherwise): council trades, or the ICT desk
  async function showBase(hash, push) {
    var v = hash.slice(1).split('/')[0], el = document.getElementById('v-' + v);
    if (el && !el.hidden) { if (!push && parse(location.hash)) history.replaceState(null, '', hash); return; }   // already there: the pasted link's entry still becomes the page behind the sheet, so closing the sheet lands on it
    Rt.busy = true;
    if (push) history.pushState(null, '', hash); else history.replaceState(null, '', hash);
    W.dispatchEvent(new HashChangeEvent('hashchange'));
    for (var i = 0; i < 40 && el && el.hidden; i++) await sleep(40);
    Rt.busy = false;
  }
  async function route(p) {
    if (Rt.routing === p.id) return; Rt.routing = p.id;
    try { await route1(p); } finally { Rt.routing = null; }
  }
  async function route1(p) {
    var ict = desk(p.id) === 'ict' && !!document.documentElement.dataset.ict, mine = history.state && history.state.trv === p.id;
    if (!mine) {   // a typed / pasted / shared link: the page behind it, then the sheet's own history entry
      var base = ict ? '#ict' : '#council/trades';
      await showBase(base, false); history.pushState({ trv: p.id }, '', href(p.id, p.tf)); Rt.base = base; Rt.y = 0;
    }
    Rt.pushed = true;
    for (var i = 0; i < 80; i++) {
      if (!parse(location.hash) || parse(location.hash).id !== p.id) return;   // the user moved on
      if (ict && W.msIctOpen) { if (await W.msIctOpen(p.id, p.tf)) return; ict = false; }
      if (W.msFindTrade && W.msFindTrade(p.id)) { W.msOpenTrade(p.id, p.tf); return; }
      if (i > 6 && W.msCouncilLoaded && W.msCouncilLoaded()) break;
      await sleep(400);
    }
    toast('Trade not found', 'No paper trade ' + p.id + ' in the council or ICT desk records this page can read.');
    Rt.pushed = false; history.replaceState(null, '', Rt.base || '#council/trades'); W.dispatchEvent(new HashChangeEvent('hashchange'));
  }
  function onNav() {
    if (Rt.busy) return;
    var p = parse(location.hash), d = openDlg();
    if (!p) { if (d) { Rt.quiet = true; d.close(); Rt.quiet = false; Rt.pushed = false; restore(); } return; }
    if (d && openId() === p.id) return;
    route(p);
  }
  // open a trade by id from elsewhere on the page (the scoreboard readout): the ICT desk's sheet lives in its own page, so that page
  // comes up behind it; back returns here
  API.can = function (id) { return !!((W.msFindTrade && W.msFindTrade(id)) || (desk(id) === 'ict' && document.documentElement.dataset.ict && W.msIctOpen)); };
  API.open = async function (id, tf) {
    if (W.msFindTrade && W.msFindTrade(id)) { W.msOpenTrade(id, tf); return; }
    if (!(desk(id) === 'ict' && W.msIctOpen)) return;
    var from = location.hash || '#home', y = W.scrollY;
    await showBase('#ict', true);
    history.replaceState({ trv: id }, '', href(id, tf)); Rt.base = from; Rt.y = y; Rt.pushed = true;
    if (!(await W.msIctOpen(id, tf))) { toast('Trade not on the desk', 'The ICT desk does not list ' + id + ' (grade F and retired markets are hidden).'); history.back(); restore(); }
  };
  function wire() {
    ['ms', 'ict'].forEach(function (k) { var d = dlg(k); if (d && !d.dataset.trv) { d.dataset.trv = '1'; d.addEventListener('close', onClose); } });
    W.addEventListener('popstate', onNav); W.addEventListener('hashchange', onNav);
    if (parse(location.hash)) setTimeout(onNav, 0);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
})(window);
