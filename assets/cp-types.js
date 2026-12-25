/* X Charts: the chart types built from price, not from time (24 Dec 2026, the owner's "do all" list): Renko, range bars, line break, Kagi, point and figure.
   Each is built from the candles of the chosen timeframe. A finished part comes only from finished candles, so it never disappears again; the last part is the
   one still forming, and follows the running price. Pure (window.CPT, tests/cp-types.test.mjs) except `series`, which draws Kagi and point and figure. */
(function (root) {
  'use strict';
  const NAMES = { renko: ['Renko', 'Bricks of one size, a new one each time price moves that far'], range: ['Range bars', 'Every bar has the same height'], lbreak: ['Line break', 'A new line when the close passes the last three'], kagi: ['Kagi', 'One line that turns when price turns far enough'], pnf: ['Point and figure', 'Columns of X (up) and O (down)'] };
  // two more ways to draw the same time candles (25 Dec 2026)
  const MORE = { volc: ['Volume candles', 'A wider candle for a busier one'], hilo: ['High-low bars', 'Only the range, with its two prices when zoomed in'] };
  const IDS = Object.keys(NAMES), SIZES = [0.5, 1, 2, 4];
  // a round number near v: 1, 2, 2.5 or 5 times a power of ten, never finer than the market's own last decimal
  function round(v, dec) { const least = +Math.pow(10, -dec).toFixed(dec); if (!(v > least)) return least; const m = Math.pow(10, Math.floor(Math.log10(v) + 1e-9)); let best = m; for (const q of [1, 2, 2.5, 5, 10]) if (Math.abs(q * m - v) < Math.abs(best - v)) best = q * m; const r = +(Math.round(best / least) * least).toFixed(dec); return r > 0 ? r : least; }
  // the box: the usual height of a candle here (the middle one of the last 300), made round
  function boxOf(bars, dec, mult) { const B = bars.slice(-301, -1), T = []; for (let i = 1; i < B.length; i++) T.push(Math.max(B[i].high, B[i - 1].close) - Math.min(B[i].low, B[i - 1].close)); T.sort((a, b) => a - b); return round((T.length ? T[T.length >> 1] : (bars.length ? bars[0].close : 1) * 0.001) * (mult || 1), dec); }
  // bars: time candles, the last one still running unless `done`. Returns [{ time, open, high, low, close, volume }]; Kagi adds `cut` and `thick`, point and figure `up`
  function build(type, bars, box, done) {
    const out = [], n = bars.length; if (!n || !(box > 0)) return out; const fin = done ? n : n - 1, live = done ? null : bars[n - 1];
    let last = -Infinity, vol = 0, from = bars[0].time; const clean = (v) => +v.toFixed(8);
    const put = (o, h, l, c, x) => { const time = Math.max(from, last + 1); last = time; out.push({ time, open: clean(o), high: clean(h), low: clean(l), close: clean(c), volume: vol, ...x }); vol = 0; };
    const body = (o, c, x) => put(o, Math.max(o, c), Math.min(o, c), c, x);
    if (type === 'renko') {
      let top = Math.round(bars[0].close / box) * box, bot = top; const e = box * 1e-6;
      const step = (c) => { while (c >= top + box - e) { body(top, top + box); bot = top; top += box; } while (c <= bot - box + e) { body(bot, bot - box); top = bot; bot -= box; } };
      for (let i = 0; i < fin; i++) { const m = out.length; vol += bars[i].volume || 0; step(bars[i].close); if (out.length > m) from = i + 1 < n ? bars[i + 1].time : bars[i].time; }
      if (live) { vol += live.volume || 0; const c = live.close, o = c > top ? top : c < bot ? bot : out.length ? out[out.length - 1].close : top; body(o, c, { live: true }); }
    } else if (type === 'range') {
      let o = bars[0].open, h = o, l = o, c = o; const e = box * 1e-6;
      const walk = (p) => { while (Math.max(h, p) - Math.min(l, p) >= box - e) { const up = p > c || (p === c && p >= h), q = up ? l + box : h - box; put(o, up ? q : h, up ? l : q, q); o = h = l = c = q; if (Math.abs(p - q) < e) return; } h = Math.max(h, p); l = Math.min(l, p); c = p; };
      for (let i = 0; i < fin; i++) { const b = bars[i], m = out.length; vol += b.volume || 0; for (const p of b.close >= b.open ? [b.open, b.low, b.high, b.close] : [b.open, b.high, b.low, b.close]) walk(p); if (out.length > m) from = i + 1 < n ? bars[i + 1].time : b.time; }
      if (live) { vol += live.volume || 0; const p = live.close; put(o, Math.max(h, p), Math.min(l, p), p, { live: true }); }
    } else if (type === 'lbreak') {
      let o = bars[0].close; const L = [];
      const at = (c) => { const Q = L.slice(-3); if (!Q.length) return c === o ? null : o; const hi = Math.max(...Q.map((x) => Math.max(x[0], x[1]))), lo = Math.min(...Q.map((x) => Math.min(x[0], x[1]))), z = Q[Q.length - 1]; return c > hi ? Math.max(z[0], z[1]) : c < lo ? Math.min(z[0], z[1]) : null; };
      for (let i = 0; i < fin; i++) { const c = bars[i].close, s = at(c); vol += bars[i].volume || 0; if (s != null) { body(s, c); L.push([s, c]); from = i + 1 < n ? bars[i + 1].time : bars[i].time; } }
      if (live) { vol += live.volume || 0; const s = at(live.close); body(s != null ? s : L.length ? L[L.length - 1][1] : o, live.close, { live: true }); }
    } else if (type === 'kagi') {
      // a line turns after a move of two boxes the other way; it is thick above the last shoulder and thin below the last waist
      const rev = 2 * box; let a = bars[0].close, z = a, dir = 0, thick = false, sh = null, wa = null, start = bars[0].time; const c0 = a;
      const seg = (x) => { const t0 = thick; let cut = null; if (dir > 0 && !thick && sh != null && z > sh) { cut = sh; thick = true; } else if (dir < 0 && thick && wa != null && z < wa) { cut = wa; thick = false; } from = start; body(a, z, { cut, thick: t0, ...x }); };
      for (let i = 0; i < fin; i++) { const c = bars[i].close; vol += bars[i].volume || 0;
        if (!dir) { if (Math.abs(c - c0) >= rev) { dir = Math.sign(c - c0); thick = dir > 0; z = c; } continue; }
        if ((c - z) * dir > 0) z = c; else if ((z - c) * dir >= rev) { seg(); if (dir > 0) sh = z; else wa = z; a = z; z = c; dir = -dir; start = bars[i].time; } }
      if (live) { const c = live.close; vol += live.volume || 0; if (dir && (z - c) * dir >= rev) { seg(); if (dir > 0) sh = z; else wa = z; a = z; dir = -dir; z = c; start = live.time; } else if ((c - z) * dir > 0) z = c; }
      if (dir) seg({ live: !done }); else body(c0, bars[n - 1].close, { cut: null, thick: false, live: !done });
      if (live) { const q = out[out.length - 1]; q.close = live.close; q.end = z; }
    } else if (type === 'pnf') {
      // boxes are whole steps of the box size; a column turns after three boxes the other way
      const cell = (c, up) => (up ? Math.floor(c / box + 1e-6) : Math.ceil(c / box - 1e-6)); let up = null, lo = cell(bars[0].close, true), hi = lo, start = bars[0].time;
      const col = (x) => { from = start; const t = (hi) * box, b = lo * box; put(up ? b : t, t, b, up ? t : b, { up: up !== false, ...x }); };
      const feed = (c, t) => { const u = cell(c, true), d = cell(c, false); if (up == null) { if (u > hi) { up = true; hi = u; } else if (d < lo) { up = false; lo = d; } return; }
        if (up) { if (u > hi) hi = u; else if (d <= hi - 3) { col(); up = false; hi -= 1; lo = d; start = t; } } else if (d < lo) lo = d; else if (u >= lo + 3) { col(); up = true; lo += 1; hi = u; start = t; } };
      for (let i = 0; i < n; i++) { vol += bars[i].volume || 0; feed(bars[i].close, bars[i].time); }
      col({ live: !done }); if (live) out[out.length - 1].close = live.close;
    }
    return out;
  }
  // Kagi and point and figure are drawn here (a series of the chart library); look() gives { up, dn, box }
  function series(type, look) {
    let D = null;
    const draw = (target, y) => target.useBitmapCoordinateSpace(({ context: x, horizontalPixelRatio: hr, verticalPixelRatio: vr }) => {
      if (!D || !D.visibleRange) return; const { from, to } = D.visibleRange, L = look(), Y = (v) => { const q = y(v); return q == null ? null : q * vr; }; x.save(); x.lineCap = 'butt';
      let most = 0; if (type === 'volc') for (let i = from; i < to; i++) most = Math.max(most, (D.bars[i].originalData || {}).volume || 0);
      for (let i = from; i < to; i++) { const b = D.bars[i], d = b.originalData, X = b.x * hr; if (!d || d.open == null) continue;
        if (type === 'volc' || type === 'hilo') {
          const up = d.close >= d.open, yh = Y(d.high), yl = Y(d.low); if (yh == null || yl == null) continue; x.fillStyle = up ? L.up : L.dn;
          if (type === 'volc') { const w = Math.max(1, Math.round(D.barSpacing * 0.92 * hr * (most ? Math.max(0.12, (d.volume || 0) / most) : 0.6))), a = Y(Math.max(d.open, d.close)), z = Y(Math.min(d.open, d.close)), k = Math.max(1, Math.round(hr)); x.fillRect(Math.round(X - k / 2), yh, k, Math.max(1, yl - yh)); x.fillRect(Math.round(X - w / 2), a, w, Math.max(1, z - a)); }
          else { const w = Math.max(1, Math.round(D.barSpacing * 0.5 * hr)); x.fillRect(Math.round(X - w / 2), yh, w, Math.max(1, yl - yh)); if (D.barSpacing >= 62) { x.font = `500 ${Math.round(12 * vr)}px Inter, system-ui, sans-serif`; x.textAlign = 'center'; x.fillStyle = L.ink; x.fillText(L.fmt(d.high), X, yh - 5 * vr); x.fillText(L.fmt(d.low), X, yl + 14 * vr); } }
          continue;
        }
        if (type === 'kagi') {
          const end = d.end != null ? d.end : d.close, y0 = Y(d.open), y1 = Y(end), yc = d.cut != null ? Y(d.cut) : null; if (y0 == null || y1 == null) continue;
          const ink = (on) => { x.strokeStyle = on ? L.up : L.dn; x.lineWidth = Math.max(1, Math.round((on ? 3 : 1.4) * hr)); }, line = (a, z, on) => { ink(on); x.beginPath(); x.moveTo(X, a); x.lineTo(X, z); x.stroke(); };
          if (yc != null) { line(y0, yc, d.thick); line(yc, y1, !d.thick); } else line(y0, y1, d.thick);
          const nx = D.bars[i + 1]; if (nx) { const on = d.cut != null ? !d.thick : d.thick; ink(on); const w = x.lineWidth / 2; x.beginPath(); x.moveTo(X - w, y1); x.lineTo(nx.x * hr + w, y1); x.stroke(); }
        } else {
          const s = L.box, n = Math.round((d.high - d.low) / s), up = d.up, w = Math.max(1.5, D.barSpacing * 0.4) * hr; x.strokeStyle = up ? L.up : L.dn; x.fillStyle = x.strokeStyle; x.lineWidth = Math.max(1, 1.5 * hr);
          const y0 = Y(d.low - s / 2), y1 = Y(d.low + s / 2); if (y0 == null || y1 == null) continue; const h = Math.abs(y0 - y1) * 0.42;
          if (h < 2 || w < 2.5) { const a = Y(d.high + s / 2); x.globalAlpha = 0.8; x.fillRect(X - w, a, 2 * w, y0 - a); x.globalAlpha = 1; continue; }   // too small for letters: a plain column
          x.beginPath(); for (let k = 0; k <= n; k++) { const c = Y(d.low + k * s); if (up) { x.moveTo(X - w, c - h); x.lineTo(X + w, c + h); x.moveTo(X + w, c - h); x.lineTo(X - w, c + h); } else { x.moveTo(X + w, c); x.ellipse(X, c, w, h, 0, 0, 2 * Math.PI); } } x.stroke();
        } }
      x.restore(); });
    return { renderer: () => ({ draw }), update: (d) => { D = d; }, priceValueBuilder: (d) => [d.high, d.low, d.close], isWhitespace: (d) => d.open == null, defaultOptions: () => ({ color: '#888', lastValueVisible: true, priceLineVisible: true }), destroy() {} };
  }
  const api = { NAMES, MORE, IDS, SIZES, round, boxOf, build, series };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CPT = api;
})(typeof window !== 'undefined' ? window : globalThis);
