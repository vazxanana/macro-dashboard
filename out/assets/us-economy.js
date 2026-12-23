/* The US economy and the yield curve, drawn once for two pages (22 Dec 2026, owner: "Improve Markets and Macro"): the Markets page's Monitor and
   the Macro desk. Reads macro/us-economy.json (council/us-economy.mjs, FRED). read(), one() and the drawings are pure; mount() puts them in a
   box and redraws the curve to its width. A reading of published figures: no forecast, no signal, and no rule reads it. */
(function (root) {
  'use strict';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], G = ['Inflation', 'Jobs', 'Growth'];
  var num = function (v) { return typeof v === 'number' && isFinite(v); }, sg = function (v, d) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d == null ? 0 : d); };
  var day = function (s) { var p = String(s).split('-'); return +p[2] + ' ' + MON[p[1] - 1] + ' ' + p[0]; };
  function when(x, d) { var p = String(d).split('-'); return x.f === 'q' ? 'Q' + (Math.floor((p[1] - 1) / 3) + 1) + ' ' + p[0] : x.f === 'w' ? 'week to ' + +p[2] + ' ' + MON[p[1] - 1] : MON[p[1] - 1] + ' ' + p[0]; }
  function val(x, v) {
    if (!num(v)) return '—';
    var n = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: x.unit === '%' || x.unit === '' ? 1 : x.unit === 'm' ? 2 : 0, maximumFractionDigits: x.unit === 'm' ? 2 : 1 });
    return (v < 0 ? '−' : x.label === 'Payrolls' && v > 0 ? '+' : '') + n + (x.unit === '%' ? '%' : x.unit);
  }
  // three prints back: the way it has been going, or level when it hardly moved
  function drift(x) { var h = x && x.hist; if (!h || h.length < 4) return null; var a = h[h.length - 4][1], b = h[h.length - 1][1], hi = -1e9, lo = 1e9; h.forEach(function (r) { hi = Math.max(hi, r[1]); lo = Math.min(lo, r[1]); }); return Math.abs(b - a) < (hi - lo) * 0.1 ? 0 : b > a ? 1 : -1; }
  function curveRead(c) {
    if (!c || !c.now) return null;
    var y = c.now.y, i2 = c.t.indexOf('2Y'), i10 = c.t.indexOf('10Y'), i3 = c.t.indexOf('3M'), gap = Math.round((y[i10] - y[i2]) * 100), g3 = Math.round((y[i10] - y[i3]) * 100), o = { gap: gap, g3: g3, inv: [] };
    for (var i = 1; i < y.length; i++) if (y[i] < y[i - 1] - 0.005) o.inv.push(c.t[i - 1] + ' to ' + c.t[i]);
    o.shape = gap < 0 || g3 < 0 ? 'inverted' : gap < 25 ? 'nearly flat' : 'upward';
    if (c.m1) {
      var a = Math.round((y[i2] - c.m1.y[i2]) * 100), b = Math.round((y[i10] - c.m1.y[i10]) * 100); o.d2 = a; o.d10 = b;
      // which end moved, in the desk's words: steeper or flatter, led by the short or the long end
      o.move = Math.abs(b - a) < 5 ? 'The gap has hardly changed over the month.' : 'Over the month it got ' + (b > a ? 'steeper' : 'flatter') + ', mostly through the ' + (Math.abs(a) > Math.abs(b) ? '2-year (' + sg(a) + ' bp)' : '10-year (' + sg(b) + ' bp)') + '.';
    }
    return o;
  }
  function read(d) {
    var e = (d && d.econ) || {}, out = [], c = e.corepce, u = e.unemp, p = e.payrolls, way = function (x) { var k = drift(x); return k === 1 ? 'higher' : k === -1 ? 'lower' : 'about level'; };
    if (d && d.fed) out.push(['The Fed', 'Its rate is ' + d.fed.lo.toFixed(2) + '% to ' + d.fed.hi.toFixed(2) + '%' + (d.fed.since ? ', in force since ' + day(d.fed.since) + ' (' + sg(d.fed.move) + ' bp)' : '') + '.' + (c ? ' Less core PCE that is a real rate of about ' + sg(d.fed.hi - c.v, 1) + '%.' : '')]);
    if (c) out.push(['Inflation', 'Core PCE ' + val(c, c.v) + ', ' + (c.v > 2.05 ? (c.v - 2).toFixed(1) + ' points above the 2% goal' : c.v < 1.95 ? (2 - c.v).toFixed(1) + ' points below the 2% goal' : 'at the 2% goal') + ' and ' + way(c) + ' over three prints' + (e.cpi ? '; CPI ' + val(e.cpi, e.cpi.v) : '') + '.']);
    if (u) out.push(['Jobs', 'Unemployment ' + val(u, u.v) + (p ? '; payrolls ' + val(p, p.v) + ' in ' + when(p, p.date) : '') + '.' + (d.sahm && num(d.sahm.v) ? ' The Sahm reading is ' + (d.sahm.v < 0 ? '−' : '') + Math.abs(d.sahm.v).toFixed(2) + (d.sahm.v >= 0.5 ? ': at or above 0.50, the mark reached early in past recessions.' : '; 0.50 marked the start of past recessions.') : '')]);
    var k = curveRead(d && d.curve); if (k) out.push(['Curve', 'The 10-year pays ' + Math.abs(k.gap) + ' bp ' + (k.gap < 0 ? 'less' : 'more') + ' than the 2-year: ' + k.shape + '. ' + (k.move || '')]);
    return out;
  }
  function one(d) {
    var e = (d && d.econ) || {}, k = curveRead(d && d.curve), L = [];
    if (e.corepce) L.push('Core PCE <b>' + esc(val(e.corepce, e.corepce.v)) + '</b>'); if (e.unemp) L.push('unemployment <b>' + esc(val(e.unemp, e.unemp.v)) + '</b>');
    if (e.payrolls) L.push('payrolls <b>' + esc(val(e.payrolls, e.payrolls.v)) + '</b>'); if (k) L.push('10-year less 2-year <b>' + sg(k.gap) + ' bp</b>');
    return L.join(' · ');
  }
  function curveSvg(c, w) {
    w = Math.max(280, Math.round(w || 640)); var h = w < 520 ? 220 : 260, l = 40, r = w < 520 ? 14 : 92, t = 14, b = 28, n = c.t.length, S = [['y1', c.y1], ['m1', c.m1], ['now', c.now]].filter(function (x) { return x[1]; });
    var all = [].concat.apply([], S.map(function (x) { return x[1].y; })), lo = Math.floor(Math.min.apply(null, all) * 2) / 2, hi = Math.ceil(Math.max.apply(null, all) * 2) / 2; if (hi - lo < 1) hi = lo + 1;
    var st = hi - lo > 2.5 ? 1 : 0.5, X = function (i) { return l + i * (w - l - r) / (n - 1); }, Y = function (v) { return t + (hi - v) / (hi - lo) * (h - t - b); }, o = '';
    for (var g = Math.ceil(lo / st) * st; g <= hi + 1e-9; g += st) o += '<line class="ue-g" x1="' + l + '" x2="' + (w - r) + '" y1="' + Y(g).toFixed(1) + '" y2="' + Y(g).toFixed(1) + '"/><text x="' + (l - 6) + '" y="' + (Y(g) + 4).toFixed(1) + '" text-anchor="end">' + g.toFixed(1) + '%</text>';
    c.t.forEach(function (k, i) { if (w >= 420 || i % 2 === 0) o += '<text x="' + X(i).toFixed(1) + '" y="' + (h - 8) + '" text-anchor="middle">' + k + '</text>'; });
    S.forEach(function (x) { o += '<polyline class="ue-l ue-' + x[0] + '" points="' + x[1].y.map(function (v, i) { return X(i).toFixed(1) + ',' + Y(v).toFixed(1); }).join(' ') + '"/>'; });
    // the stretches that slope down, drawn over today's line
    var y = c.now.y; for (var i = 1; i < n; i++) if (y[i] < y[i - 1] - 0.005) o += '<line class="ue-l ue-inv" x1="' + X(i - 1).toFixed(1) + '" y1="' + Y(y[i - 1]).toFixed(1) + '" x2="' + X(i).toFixed(1) + '" y2="' + Y(y[i]).toFixed(1) + '"/>';
    if (r > 40) { var ends = S.map(function (x) { return { k: x[0], y: Y(x[1].y[n - 1]) + 4 }; }).sort(function (p, q) { return p.y - q.y; }); for (var q = 1; q < ends.length; q++) ends[q].y = Math.max(ends[q].y, ends[q - 1].y + 14); ends.forEach(function (z) { o += '<text class="ue-n" x="' + (w - r + 9) + '" y="' + z.y.toFixed(1) + '">' + { now: 'Latest', m1: 'Month ago', y1: 'Year ago' }[z.k] + '</text>'; }); }
    o += '<circle class="ue-d" cx="' + X(n - 1).toFixed(1) + '" cy="' + Y(y[n - 1]).toFixed(1) + '" r="4"/><g class="ue-cur" hidden><line y1="' + t + '" y2="' + (h - b) + '"/></g>';
    var bw = (w - l - r) / (n - 1); c.t.forEach(function (k, i) { o += '<rect class="ue-h" data-i="' + i + '" data-x="' + X(i).toFixed(1) + '" x="' + (X(i) - bw / 2).toFixed(1) + '" y="0" width="' + bw.toFixed(1) + '" height="' + h + '"/>'; });
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" role="img" aria-label="US Treasury yields from one month to thirty years: latest, a month ago and a year ago. The table below has every number.">' + o + '</svg>';
  }
  function spark(x) {
    var H = x.hist.slice(-(x.f === 'w' ? 52 : 25)), v = H.map(function (r) { return r[1]; }).concat(num(x.goal) ? [x.goal] : []), lo = Math.min.apply(null, v), hi = Math.max.apply(null, v), W = 96, h = 28, Y = function (a) { return (3 + (hi - a) / (hi - lo || 1) * (h - 6)).toFixed(1); };
    var P = H.map(function (r, i) { return (3 + i * (W - 6) / (H.length - 1)).toFixed(1) + ',' + Y(r[1]); });
    return '<svg class="ue-s" viewBox="0 0 ' + W + ' ' + h + '" width="' + W + '" height="' + h + '" aria-hidden="true">' + (num(x.goal) ? '<line class="ue-goal" x1="0" x2="' + W + '" y1="' + Y(x.goal) + '" y2="' + Y(x.goal) + '"/>' : '') + '<polyline class="ue-l ue-now" points="' + P.join(' ') + '"/><circle class="ue-d" cx="' + P[P.length - 1].split(',')[0] + '" cy="' + P[P.length - 1].split(',')[1] + '" r="2.5"/></svg>';
  }
  // the month between the two newest figures has none: October 2025 was never measured, so nothing can be compared with it a year later (23 Dec 2026)
  function gapped(x) { var m = function (d) { var p = String(d).split('-'); return +p[0] * 12 + +p[1]; }; return x && x.prevDate && x.f === 'm' && m(x.date) - m(x.prevDate) > 1; }
  function econTable(d) {
    var e = d.econ || {}, rows = G.map(function (g) {
      var L = Object.keys(e).filter(function (k) { return e[k].g === g; }); if (!L.length) return '';
      return '<tr class="ue-gr"><th colspan="6" scope="rowgroup">' + g + '</th></tr>' + L.map(function (k) { var x = e[k], c = x.v - x.prev;
        return '<tr data-k="' + k + '"><th scope="row">' + esc(x.label) + '<small>' + esc(x.sub) + '</small></th><td class="ue-v"><b>' + esc(val(x, x.v)) + '</b><small>' + esc(when(x, x.date)) + '</small></td><td>' + esc(val(x, x.prev)) + '<small>' + (gapped(x) ? esc(when(x, x.prevDate)) + ', ' : '') + (Math.abs(c) < 1e-9 ? 'no change' : (c > 0 ? '▲ up' : '▼ down')) + '</small></td><td>' + esc(val(x, x.y1)) + '</td><td class="ue-sp">' + spark(x) + '</td></tr>'; }).join('');
    }).join('');
    return '<div class="ue-wrap" tabindex="0" role="region" aria-label="US economic releases"><table class="ue-t"><caption class="ue-sr">The main US releases: the latest figure and its period, the one before, a year earlier and the last two years as a line.</caption><thead><tr><th scope="col">Release</th><th scope="col">Latest</th><th scope="col">Before</th><th scope="col">Year ago</th><th scope="col">Two years</th></tr></thead><tbody>' + rows + '</tbody></table></div>' + (Object.keys(e).some(function (k) { return gapped(e[k]); }) ? '<p class="ue-note">Where a month is named under Before, the month after it has no figure.' + (Object.keys(e).some(function (k) { return gapped(e[k]) && e[k].prevDate === '2026-09-01'; }) ? ' US prices were not collected in October 2025, so October 2026 has nothing to be compared with.' : '') + '</p>' : '');
  }
  function curveTable(c) {
    var p = function (v) { return num(v) ? v.toFixed(2) + '%' : '—'; };
    return '<details class="ue-det"><summary>Every maturity as a table</summary><div class="ue-wrap" tabindex="0" role="region" aria-label="Yields by maturity"><table class="ue-t"><thead><tr><th scope="col">Maturity</th><th scope="col">Latest</th><th scope="col">Month ago</th><th scope="col">Year ago</th></tr></thead><tbody>' + c.t.map(function (k, i) { return '<tr><th scope="row">' + k + '</th><td><b>' + p(c.now.y[i]) + '</b></td><td>' + p(c.m1 && c.m1.y[i]) + '</td><td>' + p(c.y1 && c.y1.y[i]) + '</td></tr>'; }).join('') + '</tbody></table></div></details>';
  }
  function mount(box, d) {
    if (!box || !d || (!d.curve && !Object.keys(d.econ || {}).length)) return false;
    var c = d.curve; box.classList.add('ue');
    box.innerHTML = '<ul class="ue-r">' + read(d).map(function (r) { return '<li><b>' + esc(r[0]) + '</b> ' + esc(r[1]) + '</li>'; }).join('') + '</ul>'
      + (c ? '<h4 class="ue-hd">Treasury yield curve</h4><p class="ue-key"><span class="k-now">' + esc(day(c.now.date)) + '</span>' + (c.m1 ? '<span class="k-m1">' + esc(day(c.m1.date)) + '</span>' : '') + (c.y1 ? '<span class="k-y1">' + esc(day(c.y1.date)) + '</span>' : '') + (curveRead(c).inv.length ? '<span class="k-inv">Slopes down</span>' : '') + '</p><div class="ue-c"><div class="ue-p"></div><div class="ue-tip" hidden></div></div>' + curveTable(c) : '')
      + '<h4 class="ue-hd">The main releases</h4>' + econTable(d) + '<p class="ue-note">Source: FRED, St. Louis Fed. These are the latest revised figures, so they can differ from the first print. Maturities are spaced evenly. Published numbers, not a forecast or advice.</p>';
    if (!c) return true;
    var plot = box.querySelector('.ue-p'), tip = box.querySelector('.ue-tip'), w0 = 0;
    var draw = function () { var w = plot.clientWidth; if (w > 0 && w !== w0) { w0 = w; plot.innerHTML = curveSvg(c, w); tip.hidden = true; } };
    var show = function (e) {
      var r = e.target.closest && e.target.closest('.ue-h'); if (!r) return; var i = +r.dataset.i, x = +r.dataset.x, cur = plot.querySelector('.ue-cur'), p = function (o) { return o ? o.y[i].toFixed(2) + '%' : '—'; };
      cur.removeAttribute('hidden'); cur.firstChild.setAttribute('x1', x); cur.firstChild.setAttribute('x2', x);
      tip.innerHTML = '<b>' + c.t[i] + '</b><span>Latest <i>' + p(c.now) + '</i></span><span>Month ago <i>' + p(c.m1) + '</i></span><span>Year ago <i>' + p(c.y1) + '</i></span>'; tip.hidden = false;
      tip.style.left = Math.max(0, Math.min(w0 - tip.offsetWidth, x + (x > w0 / 2 ? -tip.offsetWidth - 12 : 12))) + 'px';
    };
    plot.addEventListener('pointermove', show); plot.addEventListener('pointerdown', show);
    plot.addEventListener('pointerleave', function () { tip.hidden = true; var k = plot.querySelector('.ue-cur'); if (k) k.setAttribute('hidden', ''); });
    draw(); if (box.ueRo) box.ueRo.disconnect(); if (root.ResizeObserver) { box.ueRo = new ResizeObserver(draw); box.ueRo.observe(plot); }
    return true;
  }
  var api = { read: read, one: one, curveRead: curveRead, curveSvg: curveSvg, econTable: econTable, drift: drift, val: val, when: when, mount: mount };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MXEcon = api;
})(typeof window !== 'undefined' ? window : this);
