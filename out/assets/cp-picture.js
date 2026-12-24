/* The picture of a chart (22 Dec 2026): a title with the market, the candle's numbers and the indicators, the chart drawn again at up to 4K, and where
   it came from. Pure drawing on canvases it is given; the page (charts-pro.js) decides what goes in. No account, name or balance is ever written. */
(function (root) {
  'use strict';
  var FONT = 'Inter, system-ui, sans-serif';
  // one chart: o = { w, h, k, look: {bg, ink, dim, line}, label, name, tf, ohlc: [[t, v]], change: {t, c}, inds: [[{t, c}]], layers: [canvas], tags: [], panes: [{y, t, c}] }
  function head(w, inds, x) { var rows = [[]], at = 0; (inds || []).forEach(function (I) { x.font = '500 12px ' + FONT; var W = I.reduce(function (s, p) { return s + x.measureText(p.t).width + 6; }, 14); if (at && at + W > w - 28) { rows.push([]); at = 0; } rows[rows.length - 1].push(I); at += W; }); return rows[0].length ? rows : []; }
  function card(o) {
    var cv = document.createElement('canvas'), x = cv.getContext('2d'), k = o.k, small = o.w < 560, rows = head(o.w, o.inds, x), H = (small ? 62 : 44) + rows.length * 18 + 6;
    cv.width = Math.round(o.w * k); cv.height = Math.round((o.h + H) * k); x.scale(k, k); x.fillStyle = o.look.bg; x.fillRect(0, 0, o.w, o.h + H); x.textBaseline = 'alphabetic';
    var X = 14, put = function (t, font, col, y, gap) { x.font = font + ' ' + FONT; x.fillStyle = col; x.fillText(t, X, y); X += x.measureText(t).width + gap; };
    put(o.label, '700 18px', o.look.ink, 28, 8); put(o.tf, '600 14px', o.look.ink, 28, 10); x.font = '500 13px ' + FONT; if (X + x.measureText(o.name).width < o.w - 14) put(o.name, '500 13px', o.look.dim, 28, 18);
    var y = 28; if (small) { X = 14; y = 50; } var fs = small ? 11 : 12.5;
    o.ohlc.forEach(function (p) { put(p[0], '500 ' + fs + 'px', o.look.dim, y, 4); put(p[1], '600 ' + fs + 'px', o.look.ink, y, small ? 7 : 10); }); if (o.change) { x.font = '600 ' + fs + 'px ' + FONT; if (X + x.measureText(o.change.t).width < o.w - 8) put(o.change.t, '600 ' + fs + 'px', o.change.c, y, 0); }
    rows.forEach(function (R, j) { X = 14; R.forEach(function (I) { I.forEach(function (p, n) { put(p.t, (n ? '600' : '500') + ' 12px', p.c || o.look.dim, y + 20 + j * 18, n === I.length - 1 ? 14 : 6); }); }); });
    x.fillStyle = o.look.line; x.fillRect(0, H - 1, o.w, 1 / k); x.imageSmoothingQuality = 'high';
    o.layers.forEach(function (L) { if (L && L.width) { x.drawImage(L, 0, H, o.w, o.h); L.width = L.height = 0; } });
    (o.panes || []).forEach(function (p) { X = 14; put(p.t, '500 12px', p.c || o.look.dim, H + p.y + 16, 0); });
    (o.tags || []).forEach(function (t) { x.font = '500 11px ' + FONT; var w = x.measureText(t.t).width; x.fillStyle = o.look.bg; x.globalAlpha = 0.75; x.fillRect(t.right - w - 6, H + t.y - 15, w + 6, 14); x.globalAlpha = 1; x.fillStyle = o.look.dim; x.fillText(t.t, t.right - w - 3, H + t.y - 4); });
    return { cv: cv, w: o.w, h: o.h + H, head: H };
  }
  // several charts as they stand on the page: each at its own place, the rows pushed down by the titles above them
  function place(C) { var tops = C.map(function (c) { return Math.round(c.y); }).filter(function (v, i, a) { return a.indexOf(v) === i; }).sort(function (a, b) { return a - b; }), x0 = Math.min.apply(null, C.map(function (c) { return c.x; })), out = [], add = {}, sum = 0;
    tops.forEach(function (t) { add[t] = sum; sum += Math.max.apply(null, C.filter(function (c) { return Math.round(c.y) === t; }).map(function (c) { return c.head; })); });
    C.forEach(function (c) { out.push({ x: c.x - x0, y: c.y - tops[0] + add[Math.round(c.y)] }); }); return { at: out, w: Math.max.apply(null, C.map(function (c, i) { return out[i].x + c.w; })), h: Math.max.apply(null, C.map(function (c, i) { return out[i].y + c.h; })) }; }
  function sheet(cards, k, look, foot) {
    var P = place(cards), F = 30, cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.width = Math.round(P.w * k); cv.height = Math.round((P.h + F) * k); x.fillStyle = look.bg; x.fillRect(0, 0, cv.width, cv.height);
    cards.forEach(function (c, i) { x.drawImage(c.cv, Math.round(P.at[i].x * k), Math.round(P.at[i].y * k)); c.cv.width = c.cv.height = 0; });   // its memory is let go at once: an 8K layer is 150 MB and more
    x.scale(k, k); x.fillStyle = look.line; x.fillRect(0, P.h, P.w, 1 / k);
    x.font = '600 12px ' + FONT; x.fillStyle = look.ink; x.fillText('Aureum Charts', 14, P.h + 20); x.font = '500 12px ' + FONT; x.fillStyle = look.dim; x.fillText(foot, P.w - 14 - x.measureText(foot).width, P.h + 20); return cv;
  }
  root.MXPicture = { card: card, sheet: sheet, place: place };
})(typeof window !== 'undefined' ? window : globalThis);
