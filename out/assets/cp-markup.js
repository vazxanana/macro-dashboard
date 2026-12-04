// Aureum Charts Pro: the Desk's chart markups (4 Dec 2026, owner: "the charts and chart pro should be one", chose Charts Pro).
// The Meridian markup (BO, earlier breaks, iBO, Origin, CF, VR, higher-timeframe origins, fresh entry zones, the next setup), the
// market cycle (ChoCh, pullback / continuation targets, the expected path, the internal range and its entry zones) and the Mosha
// layer, drawn on a Charts Pro chart. The structure readings are the Desk's own engine (msAnalyze, msInternal, msCycle, msMosha,
// msNextSetup …), copied from market-structure.html into the built page (scripts/charts-pro-page.mjs, "@ms-engine"), so there is
// one source. merItems, the painter (Overlay / paint), moshaNow and cycleNow are the Desk's code with its page globals replaced by
// this file's context (one market's six timeframes, the show switches, the chart's own colours).
// A reading of structure, not a tested rule: nothing here sends, stores or trades anything. Display only.
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof msAnalyze !== 'function' || typeof msCycle !== 'function') return;
  const PIVOT = 6, TZ = 0, CAP = 3000;   // TZ 0: Charts Pro keeps candle times in UTC and shifts only what it hands the chart
  const TFS = [
    { id: '1d', label: 'D1', sec: 86400, poll: 300 }, { id: '4h', label: 'H4', sec: 14400, poll: 120 }, { id: '1h', label: 'H1', sec: 3600, poll: 60 },
    { id: '15m', label: 'M15', sec: 900, poll: 30 }, { id: '5m', label: 'M5', sec: 300, poll: 20 }, { id: '1m', label: 'M1', sec: 60, poll: 10 },
  ];
  const Z = {
    sell: { fill: 'rgba(242,54,69,0.20)', stroke: 'rgba(178,40,51,0.85)', cf: 'rgba(242,54,69,0.30)', line: '#f23645' },
    buy:  { fill: 'rgba(8,153,129,0.16)', stroke: 'rgba(6,122,103,0.85)', cf: 'rgba(8,153,129,0.28)', line: '#089981' },
    vr:   { fill: 'rgba(255,152,0,0.18)', stroke: 'rgba(224,134,0,0.9)' },
    htf:  'rgba(41,98,255,0.85)', proj: '#2962ff',
  };
  const CYC = '#a64dc9', RTR = '#e08a1e';
  // the switches, as on the Desk (Settings → Chart layers → Meridian markup); detail off = the fewer labels of the Desk's default
  const SHOW = { bo: true, hist: true, ibos: true, origin: true, cf: true, vr: true, next: true, htf: true, cycle: true, mosha: true, zones: true, detail: false, clean: false };
  // the context merItems / moshaNow / cycleNow read, set for one chart just before they run (they run synchronously)
  let G = { show: SHOW, cycle: [], plan: null }, panes = {}, ACTIVE = [], CUR = null, HOST = null;
  const chartLight = () => !!(HOST && HOST.light());
  function markerLines() { return []; }   // session opens and news markers: the council layers' step

  class Overlay {
    constructor() { this.items = { boxes: [], lines: [], labels: [], path: [], vlines: [], segs: [] }; this.views = [new View(this, 'bottom'), new View(this, 'top')]; }
    attached(p) { this.chart = p.chart; this.series = p.series; this.req = p.requestUpdate; }
    detached() {}
    updateAllViews() {}
    paneViews() { return this.views; }
    set(items) { this.items = items; if (this.req) this.req(); }
  }
  class View {
    constructor(o, z) { this.o = o; this.z = z; }
    zOrder() { return this.z; }
    renderer() {
      const o = this.o, z = this.z;
      return { draw(target) {
        const run = (ctx) => { try { paint(o, z, ctx); } catch (err) { /* not laid out yet */ } };
        if (target.useMediaCoordinateSpace) target.useMediaCoordinateSpace((s) => run(s.context));
        else target.useBitmapCoordinateSpace((s) => { s.context.save(); s.context.scale(s.horizontalPixelRatio, s.verticalPixelRatio); run(s.context); s.context.restore(); });
      } };
    }
  }
  // a colour mixed over a background at a share (hex or rgb[a] in, rgb out; null when a colour cannot be read): the label tags
  const rgbOf = (c) => { if (!c) return null; let m = /^#([0-9a-f]{6})$/i.exec(c); if (m) { const n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
    m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/.exec(c); return m ? [+m[1], +m[2], +m[3]] : null; };
  const mixOn = (c, bg, a) => { const f = rgbOf(c), b = rgbOf(bg); if (!f || !b) return null; return `rgb(${f.map((v, i) => Math.round(b[i] + (v - b[i]) * a)).join(',')})`; };
  function paint(o, z, ctx) {
    if (!o.chart || !o.series) return;
    const ts = o.chart.timeScale(), s = o.series;
    const X = (l) => ts.logicalToCoordinate(l), Y = (p) => s.priceToCoordinate(p);
    const it = o.items, t = { bg: HOST ? HOST.bg() : '#131722', text: HOST ? HOST.ink() : '#d1d4dc' };   // 27 Nov 2026: label backings take the chart's own background (the paper look on a dark page)
    ctx.font = '600 11px Figtree, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';   // the page's own type (was Trebuchet)
    if (z === 'bottom') {
      const HH = ctx.canvas.height / (window.devicePixelRatio || 1);
      const CWd = ctx.canvas.width / (window.devicePixelRatio || 1), seenD = new Set();   // a day off either edge is not drawn: they all landed on one column and made a dark line
      (it.days || []).forEach((i) => { const x = X(i - 0.5); if (x === null || x < 1 || x > CWd - 1 || seenD.has(Math.round(x))) return; seenD.add(Math.round(x)); ctx.strokeStyle = chartLight() ? 'rgba(20,30,50,0.07)' : 'rgba(200,210,230,0.06)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, 0); ctx.lineTo(Math.round(x) + 0.5, HH); ctx.stroke(); });
      const vrow = []; o._vr = [];
      (it.vlines || []).forEach((v) => {
        const x = X(v.l); if (x === null) return;
        ctx.strokeStyle = v.color; ctx.lineWidth = 1; ctx.setLineDash(v.news ? [2, 3] : [4, 4]);
        ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, 0); ctx.lineTo(Math.round(x) + 0.5, HH); ctx.stroke(); ctx.setLineDash([]);
        if (v.text) { ctx.save(); ctx.font = '600 10px -apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, sans-serif';
          const w = ctx.measureText(v.text).width, x1 = x + 4; let row = v.news ? 1 : 0; while (vrow.some((q) => q.row === row && x1 < q.x2 + 6 && x1 + w > q.x1 - 6) && row < 5) row++; vrow.push({ row, x1, x2: x1 + w });
          const ty = 40 + row * 14; ctx.globalAlpha = 0.86; ctx.fillStyle = t.bg; if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x1 - 3, ty - 10, w + 6, 14, 3); ctx.fill(); } else ctx.fillRect(x1 - 3, ty - 10, w + 6, 14);
          o._vr.push({ x1: x1 - 3, x2: x1 + w + 3, y1: ty - 11, y2: ty + 4 });
          ctx.globalAlpha = 1; ctx.fillStyle = v.color; ctx.textAlign = 'left'; ctx.fillText(v.text, x1, ty); ctx.restore(); }
      });
      // markings upgrade (7 Nov): zones fade toward the open end, crisp hairline edges, rounded small boxes, a clean risk/reward tool
      const rgba = (c, a) => { const m = /rgba?\(([^)]+)\)/.exec(c || ''); if (!m) return c; const q = m[1].split(',').map((v) => v.trim()); return `rgba(${q[0]},${q[1]},${q[2]},${a})`; };
      const alpha = (c) => { const m = /rgba\(([^)]+)\)/.exec(c || ''); return m ? +m[1].split(',')[3] : 1; };
      const hline = (xa, xb, y) => { ctx.beginPath(); ctx.moveTo(xa, Math.round(y) + 0.5); ctx.lineTo(xb, Math.round(y) + 0.5); ctx.stroke(); };
      const rrect = (x, y, w, h, r) => { ctx.beginPath(); if (ctx.roundRect && r) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); };
      for (const b of it.boxes) {
        let x1 = X(b.l1), x2 = X(b.l2); const y1 = Y(b.hi), y2 = Y(b.lo);
        if ([x1, x2, y1, y2].some((v) => v === null)) continue;
        const w = x2 - x1, h = y2 - y1, k = b.kind;
        if (k === 'origin' || k === 'htf') {
          const base = b.fill || rgba(b.stroke, 0.09), a = alpha(base) * (k === 'htf' ? 1 : 0.5), g = ctx.createLinearGradient(x1, 0, x2, 0);
          g.addColorStop(0, rgba(base, a * 1.15)); g.addColorStop(b.open ? 0.6 : 1, rgba(base, a * 0.8)); g.addColorStop(1, rgba(base, b.open ? a * 0.12 : a * 0.8));
          ctx.fillStyle = g; ctx.fillRect(x1, y1, w, h);
          const sg = ctx.createLinearGradient(x1, 0, x2, 0), sc = k === 'htf' ? b.stroke : b.stroke;
          sg.addColorStop(0, sc); sg.addColorStop(b.open ? 0.7 : 1, sc); sg.addColorStop(1, b.open ? rgba(sc, 0.1) : sc);
          ctx.strokeStyle = sg; ctx.lineWidth = k === 'htf' ? 1.25 : 1; ctx.setLineDash(k === 'htf' ? [6, 4] : []);
          hline(x1, x2, y1); hline(x1, x2, y2);
          ctx.beginPath(); ctx.moveTo(Math.round(x1) + 0.5, y1); ctx.lineTo(Math.round(x1) + 0.5, y2); ctx.stroke();
          if (!b.open) { ctx.beginPath(); ctx.moveTo(Math.round(x2) + 0.5, y1); ctx.lineTo(Math.round(x2) + 0.5, y2); ctx.stroke(); }
          ctx.setLineDash([]);
        } else if (k === 'rw' || k === 'rk') {
          ctx.fillStyle = rgba(b.fill, k === 'rw' ? 0.17 : 0.15); rrect(x1, y1, w, h, 3); ctx.fill();
          ctx.strokeStyle = rgba(b.stroke, 0.55); ctx.lineWidth = 1;
          const ey = Y(b.entry), far = Math.abs(ey - y1) < 1 ? y2 : y1;   // the edge away from entry is the target / stop
          hline(x1, x2, far);
          if (ey !== null) { ctx.strokeStyle = 'rgba(140,150,170,0.9)'; ctx.lineWidth = 1.5; hline(x1, x2, ey); }
        } else {   // chart visual pass (28 Nov 2026): a lighter fill, a soft hairline, and a 2 px edge in the zone's colour at its start
          ctx.fillStyle = rgba(b.fill, alpha(b.fill) * 0.55); rrect(x1, y1, w, h, 3); ctx.fill();
          ctx.strokeStyle = rgba(b.stroke, Math.min(0.55, alpha(b.stroke))); ctx.lineWidth = 1; rrect(Math.round(x1) + 0.5, Math.round(y1) + 0.5, Math.round(w), Math.round(h), 3); ctx.stroke();
          if (h > 4 && w > 3) { ctx.fillStyle = rgba(b.stroke, Math.min(0.9, alpha(b.stroke))); rrect(Math.round(x1), y1 + 1, 2, h - 2, 1); ctx.fill(); }
        }
      }
      if (!o.allBottom) return;   // screenshots only capture the bottom layer: draw everything there while saving
    } else if (o.allBottom) return;
    const texts = [];
    (it.segs || []).forEach((sg) => {
      const x1 = X(sg.l1), x2 = X(sg.l2), y1 = Y(sg.p1), y2 = Y(sg.p2);
      if ([x1, x2, y1, y2].some((v) => v === null)) return;
      ctx.strokeStyle = sg.color; ctx.lineWidth = sg.w || 1.5; ctx.setLineDash(sg.dash ? [5, 4] : []);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
      if (sg.arrow) { const a = Math.atan2(y2 - y1, x2 - x1), h = 10; ctx.fillStyle = sg.color; ctx.beginPath(); ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - h * Math.cos(a - 0.45), y2 - h * Math.sin(a - 0.45)); ctx.lineTo(x2 - h * Math.cos(a + 0.45), y2 - h * Math.sin(a + 0.45)); ctx.closePath(); ctx.fill();
        if (sg.text) texts.push({ pr: 0.5, x: x2 + 8, y: y2 + (y2 > y1 ? 14 : -6), align: 'left', text: sg.text, color: sg.color }); }
    });
    it.lines.forEach((ln, k) => {
      const x1 = X(ln.l1), x2 = X(ln.l2), y = Y(ln.p);
      if ([x1, x2, y].some((v) => v === null)) return;
      ctx.strokeStyle = ln.color; ctx.lineWidth = ln.w || 1.6; ctx.lineCap = 'round'; ctx.setLineDash(ln.dash ? [4, 4] : []);
      ctx.beginPath(); ctx.moveTo(x1, Math.round(y) + 0.5); ctx.lineTo(x2, Math.round(y) + 0.5); ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'butt';
      if (ln.bo) {   // where the break happened: a ringed dot at the breaking candle, a small tick at the level's start
        ctx.fillStyle = t.bg; ctx.beginPath(); ctx.arc(x2, Math.round(y) + 0.5, 4.5, 0, 7); ctx.fill();
        ctx.fillStyle = ln.color; ctx.beginPath(); ctx.arc(x2, Math.round(y) + 0.5, 3, 0, 7); ctx.fill();
        ctx.strokeStyle = ln.color; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x1, Math.round(y) - 3.5); ctx.lineTo(x1, Math.round(y) + 4.5); ctx.stroke();
      }
      // label the middle of the part of the line on screen (a line that starts off the left edge put its word at the edge, cut)
      const cw = ctx.canvas.width / (window.devicePixelRatio || 1), vx1 = Math.max(x1, 24), vx2 = Math.min(x2, cw - 24);
      if (ln.text) texts.push({ pr: 3 - k / 1000, text: ln.text, x: vx2 > vx1 ? (vx1 + vx2) / 2 : (x1 + x2) / 2, y: ln.below ? y + 14 : y - 6, align: 'center', color: ln.color });
    });
    if (it.path.length > 1) {
      ctx.strokeStyle = Z.proj; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.beginPath();
      it.path.forEach((p, k) => { const x = X(p.l), y = Y(p.p); if (x === null || y === null) return; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      ctx.stroke(); ctx.setLineDash([]);
      const a = it.path[it.path.length - 2], b = it.path[it.path.length - 1];
      const ax = X(a.l), ay = Y(a.p), bx = X(b.l), by = Y(b.p);
      if ([ax, ay, bx, by].every((v) => v !== null)) {
        const ang = Math.atan2(by - ay, bx - ax);
        ctx.fillStyle = Z.proj; ctx.beginPath(); ctx.moveTo(bx, by);
        ctx.lineTo(bx - 11 * Math.cos(ang - 0.4), by - 11 * Math.sin(ang - 0.4));
        ctx.lineTo(bx - 11 * Math.cos(ang + 0.4), by - 11 * Math.sin(ang + 0.4)); ctx.fill();
      }
    }
    // chart visual pass (28 Nov 2026): "now" = a ringed dot on the last candle's close, in the chart's own ink (display only)
    try { const D = s.data ? s.data() : null, L = D && D.length ? D[D.length - 1] : null, c = L && (L.close != null ? L.close : L.value);
      if (c != null && it.nowDot !== false) { const x = X(D.length - 1), y = Y(c);
        if (x !== null && y !== null) { const ink = chartLight() ? '#131722' : '#e6e9ef'; ctx.fillStyle = mixOn(ink, t.bg, 0.16) || t.bg; ctx.beginPath(); ctx.arc(x, y, 6.5, 0, 7); ctx.fill();
          ctx.fillStyle = t.bg; ctx.beginPath(); ctx.arc(x, y, 3.6, 0, 7); ctx.fill(); ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(x, y, 2.4, 0, 7); ctx.fill(); } } } catch (e) {}
    for (const lb of it.labels) {
      const x = X(lb.l), y = Y(lb.p);
      if (x === null || y === null) continue;
      texts.push(lb.pill ? { pr: 0, pill: true, text: lb.text, x, y: y + (lb.dy || 0), bg: lb.bg }
        : { pr: 1, text: lb.text, x: x + (lb.dx || 0), y: y + (lb.dy || 0), align: lb.align || 'left', color: lb.color || t.text });
    }
    // Draw the most important text first and skip anything that would sit on top of it
    const taken = (o._vr || []).slice(), W = ctx.canvas.width / (window.devicePixelRatio || 1);
    const hit = (r) => taken.some((q) => r.x1 < q.x2 && r.x2 > q.x1 && r.y1 < q.y2 && r.y2 > q.y1);
    const HH2 = ctx.canvas.height / (window.devicePixelRatio || 1);
    taken.push({ x1: W - 64, x2: W + 1, y1: HH2 - 50, y2: HH2 + 1 });   // the chart's own buttons sit in the lower right corner
    texts.sort((a, b) => a.pr - b.pr).forEach((tx) => {
      const w = ctx.measureText(tx.text).width + (tx.pill ? 12 : 0);
      let x1 = tx.pill || tx.align === 'center' ? tx.x - w / 2 : tx.align === 'right' ? tx.x - w : tx.x;
      if (x1 + w > W - 6) x1 = W - 6 - w;   // keep labels inside the plot instead of running under the price scale
      if (x1 < 4) x1 = 4;
      if (x1 + w < 0 || x1 > W) return;
      let y = tx.y, r = null;
      for (const dy of [0, -15, 15, -30, 30, 45, 60]) {   // nudge a clashing label up or down before giving up on it
        const yy = tx.y + dy, rr = { x1: x1 - 3, x2: x1 + w + 3, y1: yy - 11, y2: yy + (tx.pill ? 9 : 4) };
        if (rr.y1 < 30 || rr.y2 > HH2 - 2) continue;   // the top strip belongs to the OHLC readout
        if (!hit(rr)) { y = yy; r = rr; break; }
      }
      if (!r && tx.pill) r = { x1: x1 - 3, x2: x1 + w + 3, y1: tx.y - 11, y2: tx.y + 9 };   // pills always show; they only move when a free spot exists
      if (!r) return;
      taken.push(r);
      if (tx.pill) {
        ctx.fillStyle = tx.bg; ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x1, y - 10, w, 18, 9); else ctx.rect(x1, y - 10, w, 18);
        ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.textAlign = 'left'; ctx.fillText(tx.text, x1 + 6, y + 3);
      } else {
        // chart visual pass (28 Nov 2026): a label is a small tag tinted with its own colour over the chart's background, so it
        // reads over candles and zones and says which mark it belongs to; the text colour is the mark's own
        const col = chartLight() && tx.color === '#9aa4b8' ? '#5d6577' : tx.color, tint = mixOn(col, t.bg, 0.13);
        ctx.save(); ctx.globalAlpha = 0.94; ctx.fillStyle = tint || t.bg; ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x1 - 4, y - 12, w + 8, 17, 4); else ctx.rect(x1 - 4, y - 12, w + 8, 17);
        ctx.fill(); ctx.restore();
        ctx.textAlign = 'left'; ctx.fillStyle = col; ctx.fillText(tx.text, x1, y);
      }
    });
  }


  function moshaNow(id, bars) {
    const up = { '4h': '1d', '1h': '4h', '15m': '1h', '5m': '15m' }[id], hp = up && panes[up], P = panes[id];
    if (!hp || !hp.A || !hp.bars || !hp.bars.length || !P || !P.A) return null;
    const A = hp.A, H = hp.bars, mv = A.last && A.last.dir === A.trend ? A.last : A.events.slice().reverse().find((e) => e.dir === A.trend);
    if (!mv || !A.trend) return null; const tf0 = TFS.find((t) => t.id === id), Bc = tf0 ? bars.slice(0, msClosedN(bars, tf0.sec, Date.now() / 1000, TZ)) : bars;   // an EG needs a closed candle
    const M = msMosha({ dir: A.trend, level: mv.level, t: H[mv.breakIdx].time, ext: A.ext ? A.ext.p : NaN, far: A.trend > 0 ? mv.bot : mv.top },
      { events: P.A.events.map((e) => ({ dir: e.dir, level: e.level, t: Bc[e.breakIdx] ? Bc[e.breakIdx].time : Infinity, fromT: Bc[e.fromIdx] ? Bc[e.fromIdx].time : 0, top: e.top, bot: e.bot })), bars: Bc },
      CUR && CUR.k === 'xau' ? 0.3 : 0);
    if (M) M.htf.label = (TFS.find((t) => t.id === up) || {}).label || up;
    return M;
  }
  function cycleNow() {
    const legs = ['1d', '4h', '1h', '15m', '5m'].filter((id) => panes[id] && panes[id].A && panes[id].bars && panes[id].bars.length).map((id) => {
      const P = panes[id], A = P.A, B = P.bars, tf = TFS.find((t) => t.id === id);
      const mv = A.last && A.last.dir === A.trend ? A.last : A.events.slice().reverse().find((e) => e.dir === A.trend);
      return { id, label: tf.label, dir: A.trend || 0, ext: A.ext ? A.ext.p : NaN, move: mv ? { level: mv.level, top: mv.top, bot: mv.bot, t: B[mv.breakIdx].time } : null,
        events: A.events.map((e) => ({ dir: e.dir, level: e.level, structure: e.structure, t: B[e.breakIdx].time, fromT: B[e.fromIdx].time })) };
    });
    return msCycle(legs);
  }

  function merItems(bars, A, S, tf, items, f, own) { const n = bars.length; const fmt = f;
    const D = G.show.detail, low = tf.sec <= 900;
    // clean look (13 Nov 2026, owner: "too much labels"): one "BO" word on the last break and one "CF" on the last CF, nothing more
    const CL = G.show.clean === true;   // Charts Pro: the clean look is a markup switch
    if (low) items.vlines = markerLines(bars, tf, D);
    if (tf.sec <= 3600) { items.days = []; for (let i = 1; i < n; i++) { const a = new Date((bars[i - 1].time - TZ) * 1000), b2 = new Date((bars[i].time - TZ) * 1000); if (a.getDate() !== b2.getDate()) items.days.push(i); } }
    const recent = A.events.slice(D ? -2 : -1), seen = new Set();
    const evs = A.events.slice(D ? (low ? -8 : -14) : (low ? -3 : -5));
    // earlier breaks (12 Nov 2026, owner: "it needs to show more previous data", the way Photon marks every break): every older
    // break in the loaded candles as a thin dashed line, BOS (with the trend) or ChoCh (the trend flipped); the recent ones above
    if (G.show.bo && G.show.hist !== false) A.events.slice(0, A.events.length - evs.length).forEach((e) => {
      const sell = e.dir < 0; items.lines.push({ l1: e.fromIdx, l2: e.breakIdx, p: e.level, color: (sell ? Z.sell : Z.buy).line, w: 1, dash: true, text: e.structure ? 'ChoCh' : 'BOS', below: sell });
    });
    // internal breaks (12 Nov 2026, owner: "I'd like the iBOS as well", "I mean iBO", and a marked chart): every close beyond a
    // labelled swing (msInternal, the chart's own HH / HL / LH / LL swings) over the whole loaded history, every one an iBO with its
    // direction: in Mosha's terms a break of an internal swing is an i.BO, never a ChoCh (the external structure keeps the bias).
    // Thin dotted lines; a level the major structure already draws is skipped
    if (G.show.ibos !== false) {
      const major = new Set(A.events.map((e) => e.level));
      msInternal(bars, A.n || n, PIVOT).filter((e) => !major.has(e.level)).forEach((e) => {
        const sell = e.dir < 0; items.lines.push({ ibos: true, l1: e.fromIdx, l2: e.breakIdx, p: e.level, color: sell ? 'rgba(242,54,69,.7)' : 'rgba(8,153,129,.7)', w: 1, dash: true, text: `iBO ${sell ? '▼' : '▲'}`, below: sell });
      });
      // clean look (13 Nov 2026, owner: "its missing ibos"): every iBO line stays, only the last one keeps its word
      if (CL) { const ib = items.lines.filter((l) => l.ibos); ib.slice(0, -1).forEach((l) => { l.text = ''; }); if (ib.length) ib[ib.length - 1].text = 'iBO'; }
    }
    // fresh entry zones (msZones): the unmitigated order block of each BO / iBO, the three nearest to price a side, out to the right edge
    if (own && G.show.zones !== false) {
      const nc = A.n || n, brk = A.events.map((e) => ({ dir: e.dir, fromIdx: e.fromIdx, breakIdx: e.breakIdx, kind: 'bo' }))
        .concat(msInternal(bars, nc, PIVOT).map((e) => ({ dir: e.dir, fromIdx: e.fromIdx, breakIdx: e.breakIdx, kind: 'ibo' })));
      const fresh = msZones(bars, brk, nc).filter((z) => z.fresh);
      const px = bars[n - 1].close;   // the three nearest to price a side (the next ones price can come back to)
      [1, -1].forEach((d) => fresh.filter((z) => z.dir === d).sort((a, b) => Math.abs((a.lo + a.hi) / 2 - px) - Math.abs((b.lo + b.hi) / 2 - px)).slice(0, 3).forEach((z) => { const dem = d > 0;
        items.boxes.push({ kind: 'oz', open: true, l1: z.i, l2: n + 20, lo: z.lo, hi: z.hi, fill: dem ? 'rgba(8,153,129,.13)' : 'rgba(242,54,69,.13)', stroke: dem ? 'rgba(8,153,129,.75)' : 'rgba(242,54,69,.75)', dash: true });
        items.labels.push({ l: n + 20, dx: -4, align: 'right', p: dem ? z.lo : z.hi, dy: dem ? 14 : -5, text: `${dem ? 'Demand' : 'Supply'} OB`, color: dem ? Z.buy.line : Z.sell.line });
      }));
    }
    evs.forEach((e, k) => {
      const c = e.dir < 0 ? Z.sell : Z.buy, sell = e.dir < 0;
      if (G.show.bo) items.lines.push({ bo: true, l1: e.fromIdx, l2: e.breakIdx, p: e.level, color: c.line, text: CL ? (k === evs.length - 1 ? 'BO' : '') : k >= evs.length - (D ? 5 : 2) ? (e.structure ? 'BO Structure' : (sell ? 'BO Sell' : 'BO Buy')) : '', below: sell });
      if (!recent.includes(e)) return;
      const end = e.endIdx !== null ? e.endIdx : n + 26;
      if (G.show.origin) {
        items.boxes.push({ kind: 'origin', open: e.endIdx === null, l1: e.start, l2: end, lo: e.bot, hi: e.top, fill: c.fill, stroke: c.stroke });
        items.labels.push({ l: e.endIdx === null ? n + 1 : e.start + 1, dx: 4, p: sell ? e.bot : e.top, dy: sell ? -6 : 14, text: `Origin ${fmt(e.bot)}–${fmt(e.top)}`, color: c.line });
      }
      if (G.show.cf) e.cf.forEach((f) => {
        if (seen.has(f.i) || (!D && !f.post)) return; seen.add(f.i);
        items.boxes.push({ kind: 'cf', l1: f.i - 1, l2: f.i + 3, lo: f.lo, hi: f.hi, fill: c.cf, stroke: c.stroke });
        if (!CL || (e === recent[recent.length - 1] && f === e.cf[e.cf.length - 1])) items.labels.push({ l: f.i + 1, p: sell ? f.hi : f.lo, dy: sell ? -6 : 15, text: CL ? 'CF' : f.post ? 'CF ✓' : 'CF', align: 'center', color: c.line });
      });
      const vrPt = e.vr ? e.vr : (e === A.last && A.ext ? { i: A.ext.i, p: A.ext.p } : null);
      if (G.show.vr && vrPt && (sell ? vrPt.p < e.bot : vrPt.p > e.top)) {
        const mid = ((sell ? e.top : e.bot) + vrPt.p) / 2;
        if (G.show.origin !== false) items.lines.push({ l1: vrPt.i, l2: end, p: mid, color: '#9aa4b8', w: 1, dash: true, text: `50% ${fmt(mid)} · ${sell ? 'main ↑ internal ↓' : 'internal ↑ main ↓'}`, below: !sell });
      }
      if (G.show.vr && e.vrBox) {
        items.boxes.push({ kind: 'vr', l1: e.vr.i - 2, l2: Math.min(end, e.vr.i + 14), lo: e.vrBox.lo, hi: e.vrBox.hi, fill: Z.vr.fill, stroke: Z.vr.stroke });
        items.labels.push({ l: e.vr.i, p: sell ? e.vrBox.lo : e.vrBox.hi, dy: sell ? 15 : -6, text: 'VR', align: 'center', color: Z.vr.stroke });
      }
    });
    // Higher-timeframe origins as dashed reference boxes (the barrier this TF trades from)
    if (own && G.show.htf) {
      const idx = ACTIVE.findIndex((x) => x.id === tf.id);
      ACTIVE.slice(0, idx).filter((h) => h.id !== '5m').slice(D ? -2 : -1).forEach((h) => {
        const hp = panes[h.id];
        const he = hp && hp.A && hp.A.last;
        if (!he || he.endIdx !== null) return;
        const t0 = hp.bars[he.start].time;
        let l1 = bars.findIndex((b) => b.time >= t0); if (l1 < 0) return;
        items.boxes.push({ kind: 'htf', open: true, l1, l2: n + 26, lo: he.bot, hi: he.top, stroke: Z.htf, dash: true });
        items.labels.push({ l: n + 26, dx: -4, align: 'right', p: he.top, dy: 14, text: `${h.label} Origin`, color: Z.htf });
      });
    }
    // market cycle (msCycle): the ChoCh that starts a pullback of the timeframe above, and the targets of the legs above this one
    if (own && G.show.cycle !== false) { const CY = G.cycle = cycleNow(), at = (t) => { const i = bars.findIndex((b) => b.time >= t); return i < 0 ? n - 1 : i; };
      CY.filter((r) => r.child === tf.id && r.choch).forEach((r) => {
        const up = r.dir < 0, i0 = at(r.choch.fromT), i1 = at(r.choch.t);
        items.lines.push({ l1: i0, l2: Math.min(n + 6, i1 + 14), p: r.choch.level, color: CYC, w: 2, text: `ChoCh ${up ? '▲' : '▼'} · ${r.pl} ${r.phase === 'resumed' ? 'pulled back here' : 'pullback starts'}`, below: !up });
        if (r.resume) { const tx = `ChoCh ${up ? '▼' : '▲'} · ${r.pl} continuation starts`, same = items.lines.find((x) => x.bo && x.p === r.resume.level);
          if (same) same.text = same.text ? `${same.text} · ${tx}` : tx;   // the same break as this chart's BO: one line, one label
          else items.lines.push({ l1: at(r.resume.fromT), l2: Math.min(n + 6, at(r.resume.t) + 14), p: r.resume.level, color: CYC, w: 2, text: tx, below: up }); }
      });
      const above = { '4h': ['1d'], '1h': ['4h'], '15m': ['4h', '1h'], '5m': ['4h', '1h'] }[tf.id] || [];
      above.forEach((id) => { const r = CY.find((x) => x.parent === id); if (!r || !r.target || r.phase === 'none') return; const T = r.target, lo = r.dir < 0;
        if (r.phase === 'pullback') {
          items.lines.push({ l1: n - 30, l2: n + 26, p: T.p50, color: CYC, dash: true, w: 1, text: `${r.pl} pullback target · 50% ${fmt(T.p50)}`, below: lo });
          items.lines.push({ l1: n - 30, l2: n + 26, p: T.origin, color: CYC, dash: true, w: 1, text: `${r.pl} origin ${fmt(T.origin)}`, below: lo });
        } else { const t0 = r.resume ? r.resume.t : r.choch ? r.choch.t : 0, hit = bars.some((b) => b.time >= t0 && (lo ? b.low <= T.ext : b.high >= T.ext));
          items.lines.push({ l1: n - 30, l2: n + 26, p: T.ext, color: CYC, dash: true, w: 1, text: `${r.pl} target · ${lo ? 'low' : 'high'} ${fmt(T.ext)}${hit ? ' · reached, no close beyond' : ''}`, below: !lo }); }
      });
    }
    // the expected move (13 Nov 2026, owner: "it should show an arrow of the move he is expecting and which market cycle we are in
    // right now in each timeframe"): from the last close to where this timeframe's cycle points next (msCycle, the row whose
    // parent is this chart): moving / continuation -> its extreme; pulling back -> its 50%, then its origin once past the 50%.
    // A reading of structure, not a tested rule; nothing reads it.
    // 13 Nov, later: two legs (msPath): the dashed amber retrace first, then the solid purple leg back with the move.
    // and the internal leg (msInternalLeg): its 50% is the nearer retrace while the move runs; a chart with no cycle row (M5, M1)
    // gets the internal path alone: retrace to the internal 50%, then the break of the internal low / high.
    if (own) { const row = (G.cycle = cycleNow()).find((r) => r.parent === tf.id), nc = A.n || n, px = bars[n - 1].close;
      const iv = msInternalLeg(bars, nc, row && row.dir ? row.dir : A.trend, msInternal(bars, nc, PIVOT).concat(A.events).sort((a, b) => a.breakIdx - b.breakIdx), PIVOT);
      let path = msPath(row, px, iv);
      if (!path && !row && iv) { const a = (k, x, y) => (k < 0 ? y < x : y > x);
        path = iv.reached ? (a(iv.dir, px, iv.to) ? [{ from: px, to: iv.to, dir: iv.dir, kind: 'with', word: 'Break of the internal low' }] : null)
          : a(-iv.dir, px, iv.p50) ? [{ from: px, to: iv.p50, dir: -iv.dir, kind: 'retrace', word: 'Retrace to internal 50%' }].concat(a(iv.dir, iv.p50, iv.to) ? [{ from: iv.p50, to: iv.to, dir: iv.dir, kind: 'with', word: 'then' }] : []) : null;
        if (path && iv.dir > 0) path.forEach((g) => { g.word = g.word.replace('internal low', 'internal high'); }); }
      if (iv) { const ic = iv.reached ? 'rgba(224,138,30,.25)' : 'rgba(224,138,30,.55)', sell = iv.dir < 0;   // the internal range: high / 50% / low, and the entry zones on its 50% (also in the clean look)
        items.lines.push({ l1: iv.fromIdx, l2: n + 9, p: iv.p50, color: ic, w: 1, dash: true, text: (path || []).some((g) => g.to === iv.p50) || iv.reached ? '' : '50%', below: !sell });   // the arrow already names it
        if (!CL) [[iv.from, sell ? 'Internal high' : 'Internal low', iv.fromIdx], [iv.to, sell ? 'Internal low' : 'Internal high', iv.toIdx]].forEach(([p, w, i]) => items.lines.push({ l1: i, l2: n + 9, p, color: ic, w: 1, dash: true, text: `${w} ${fmt(p)}`, below: (w === 'Internal low') }));
        const zs = G.show.zones !== false ? msZones(bars, A.events.map((e) => ({ dir: e.dir, fromIdx: e.fromIdx, breakIdx: e.breakIdx, kind: 'bo' })).concat(msInternal(bars, nc, PIVOT).map((e) => ({ ...e, kind: 'ibo' }))), nc) : [];
        msEntryZones(bars, nc, iv, zs).forEach((z, k) => { const c = sell ? Z.sell : Z.buy;
          items.boxes.push({ kind: 'ez', open: true, l1: z.i, l2: n + 20, lo: z.lo, hi: z.hi, fill: sell ? 'rgba(242,54,69,.2)' : 'rgba(8,153,129,.2)', stroke: c.line });
          if (!k) items.labels.push({ l: n + 20, dx: -4, align: 'right', p: sell ? z.hi : z.lo, dy: sell ? -5 : 14, text: `${sell ? 'Sell' : 'Buy'} zone`, color: c.line }); }); }
      (path || []).forEach((g, k) => { const a = k ? n + 9 : n - 1, b = k || path.length === 1 ? (k ? n + 20 : n + 16) : n + 9;
        items.segs.push({ l1: a, p1: g.from, l2: b, p2: g.to, color: g.kind === 'retrace' ? RTR : CYC, w: 2, arrow: true, dash: g.kind === 'retrace', text: `${g.kind === 'retrace' ? 'Pullback' : 'Target'} ${fmt(g.to)}` }); }); }
    // the Mosha layer (msMosha): the storyline of the timeframe above read on this one, with its VR, CF zone, stop and target
    // M1 reads both sides inside the last closed H1 candle (msSides): the side with a VR and a CF is the trade, a VR alone is not
    if (own && tf.id === '1m' && G.show.vr !== false) { const nc = A.n || n, h0 = Math.floor(bars[nc - 1].time / 3600) * 3600 - 3600, X = msSides(bars, nc, h0);
      if (X) { const j1 = bars.findIndex((b) => b.time >= h0 + 3600), e = j1 < 0 ? nc - 1 : j1 - 1; let hl = -Infinity, ll = Infinity; for (let j = X.i0; j <= e; j++) { hl = Math.max(hl, bars[j].high); ll = Math.min(ll, bars[j].low); }
        items.boxes.push({ kind: 'h1c', l1: X.i0, l2: e, lo: ll, hi: hl, fill: 'rgba(140,140,140,.10)', stroke: 'rgba(140,140,140,.45)' });
        [X.sell, X.buy].forEach((sd) => { if (!sd) return; const sell = sd.dir < 0, col = sell ? 'rgba(242,54,69,' : 'rgba(8,153,129,';
          items.boxes.push({ kind: 'svr', l1: sd.vr.i0, l2: sd.vr.i1 + 2, lo: sd.vr.lo, hi: sd.vr.hi, fill: col + '.07)', stroke: col + '.55)' });
          items.labels.push({ l: sd.vr.i1, p: sell ? sd.vr.hi : sd.vr.lo, dy: sell ? -6 : 15, align: 'center', text: `VR ${sell ? '▼' : '▲'}`, color: col + '.9)' });
          if (sd.cf) { const z = sd.cf.zone; items.boxes.push({ kind: 'oz', open: true, l1: z.i, l2: n + 20, lo: z.lo, hi: z.hi, fill: col + '.18)', stroke: col + '.9)' });
            items.labels.push({ l: n + 20, dx: -4, align: 'right', p: sell ? z.hi : z.lo, dy: sell ? -5 : 14, text: `CF ${sell ? '▼' : '▲'} · ${sd.cf.touched ? 'pulled back' : 'wait for the pullback'}`, color: col + '.95)' }); } });
        const w = (sd, nm) => !sd ? '' : sd.state === 'cf' ? `${nm}: VR + CF` : `${nm}: VR only`, top = Math.max(...bars.slice(X.i0, nc).map((b) => b.high));
        const parts = X.pick > 0 ? [w(X.buy, 'Buy'), w(X.sell, 'Sell')] : [w(X.sell, 'Sell'), w(X.buy, 'Buy')];
        items.labels.push({ l: n + 20, dx: -4, align: 'right', p: top, dy: -10, text: parts.filter(Boolean).join(' · '), color: X.pick < 0 ? Z.sell.line : X.pick > 0 ? Z.buy.line : 'rgba(140,140,140,.9)' }); } }
    if (own && G.show.mosha !== false) { const M = moshaNow(tf.id, bars); if (M) { const at = (t) => { const i = bars.findIndex((b) => b.time >= t); return i < 0 ? n - 1 : i; }, up = M.dir > 0, pl = M.htf.label, arr = up ? '▲' : '▼';
      // the BO of the timeframe above: its broken level (one of the method's barriers)
      if (isFinite(M.barrier)) items.lines.push({ l1: at(M.htf.t) - 4, l2: n + 20, p: M.barrier, color: 'rgba(255,152,0,.7)', w: 1, dash: true, text: `${pl} BO ${up ? 'buy' : 'sell'} ${fmt(M.barrier)}`, below: up });
      if (M.vr) { items.boxes.push({ kind: 'mvr', l1: at(M.vr.fromT), l2: Math.min(n + 4, at(M.vr.t) + 6), lo: M.vr.lo, hi: M.vr.hi, fill: 'rgba(255,152,0,.08)', stroke: 'rgba(255,152,0,.8)' });
        items.labels.push({ l: at(M.vr.t), p: up ? M.vr.hi : M.vr.lo, dy: up ? -6 : 15, text: `VR · after ${pl} BO ${arr}`, align: 'center', color: '#ff9800' }); }
      const say = { 'wait-cf': `Mosha: VR in, wait for the CF ${arr}${M.deep === false ? ' (pullback under 50% so far)' : ''}`, 'bo-on': `Mosha: closed beyond the VR with no CF, the ${pl} BO goes on`, 'vr-broken': 'Mosha: the move ran past the VR, repeat the SOP', 'wait-pullback': `Mosha: CF ${arr} in, wait for the pullback into it`, 'wait-eg': `Mosha: in the CF zone, wait for an EG ${arr}`, 'cf-failed': 'Mosha: CF failed, wait for a new CF nearer the origin' }[M.state];
      if (M.cf) { const T = M.trade, live = T && T.status === 'filled', i0 = at(M.cf.fromT);
        items.boxes.push({ kind: 'mcf', l1: i0, l2: live || M.state !== 'eg' ? n + 20 : Math.min(n + 4, at(T && T.endT ? T.endT : M.cf.t) + 2), lo: M.cf.lo, hi: M.cf.hi, fill: up ? 'rgba(8,153,129,.16)' : 'rgba(242,54,69,.16)', stroke: '#ff9800' });
        items.labels.push({ l: at(M.cf.t), p: up ? M.cf.lo : M.cf.hi, dy: up ? 15 : -6, text: M.state === 'cf-failed' ? 'CF failed' : `${M.cf.again ? 'New CF' : 'CF'} ${arr}${M.case === 2 ? ' · inside the VR, likely to fail' : ''}`, align: 'center', color: '#ff9800' });
        if (M.eg) items.labels.push({ l: at(M.eg.t), p: up ? M.eg.lo : M.eg.hi, dy: up ? 17 : -8, text: `EG ${arr} entry ${fmt(M.eg.entry)}`, pill: true, bg: up ? '#089981' : '#f23645' });
        if (T) { items.lines.push({ l1: at(M.eg.t), l2: n + 20, p: T.entry, color: '#ff9800', w: 1, text: '', below: false });
          items.lines.push({ l1: at(M.eg.t), l2: n + 20, p: T.stop, color: 'rgba(242,54,69,.85)', w: 1, dash: true, text: `Mosha stop ${fmt(T.stop)}`, below: up }); } }
      // the expected move: with the BO to the VR's extreme; after a failed CF, back toward the BO level
      if (M.expect && !(M.trade && M.trade.status !== 'filled')) { const E = M.expect, ex = E.side < 0;
        items.lines.push({ l1: Math.max(at(E.fromT), n - 30), l2: n + 20, p: E.to, color: E.failed ? 'rgba(140,140,140,.8)' : 'rgba(255,152,0,.9)', w: 1, dash: true, text: `Expected ${ex ? '▼' : '▲'} ${E.failed ? 'back to the BO level' : 'to the VR'} ${fmt(E.to)}${M.trade ? ` · ${M.trade.rr.toFixed(1)}R` : ''}`, below: !ex }); }
      if (say && !M.trade) items.labels.push({ l: n + 2, dx: 4, p: M.cf ? (up ? M.cf.lo : M.cf.hi) : M.vr ? (up ? M.vr.hi : M.vr.lo) : bars[n - 1].close, dy: up ? 15 : -6, text: say, color: '#ff9800' }); } }
    const pos = own && G.show.plan && G.plan;
    if (pos) {
      const pl = G.plan, l1 = n + 3, l2 = n + 20;
      items.boxes.push({ kind: 'rw', entry: pl.entry, l1, l2, lo: Math.min(pl.entry, pl.t1), hi: Math.max(pl.entry, pl.t1), fill: 'rgba(8,153,129,0.20)', stroke: 'rgba(8,153,129,0.7)' });
      items.boxes.push({ kind: 'rk', entry: pl.entry, l1, l2, lo: Math.min(pl.entry, pl.stop), hi: Math.max(pl.entry, pl.stop), fill: 'rgba(242,54,69,0.20)', stroke: 'rgba(242,54,69,0.7)' });
      items.labels.push({ l: l1 + 8, p: pl.t1, text: `${pl.name} ${pl.sell ? 'SELL' : 'BUY'} · ${pl.rr.toFixed(1)}R`, pill: true, bg: pl.sell ? '#f23645' : '#089981', dy: pl.sell ? 16 : -16 });
    }
    if (!pos && own && G.show.next && S && S.proj.length && (tf.id === '4h' || tf.id === '1h')) {
      items.path = S.proj;
      S.proj.forEach((p) => { if (p.t) items.labels.push({ l: p.l, p: p.p, text: p.t, pill: true, bg: Z.proj, dy: p.t.startsWith('②') ? (S.sell ? -18 : 18) : (S.sell ? 18 : -18) }); });
    }
  }


  // ---- one market's six timeframes (the analysis set the cycle, the Mosha layer and the higher-timeframe origins read) ----
  const SETS = new Map();   // market -> { tfId: { bars, A, at, busy } }
  const closed = (B, sec) => { const k = msClosedN(B, sec, Date.now() / 1000, 0); return k < B.length ? B.slice(0, k) : B; };
  function analyse(B, sec) { const C = closed(B, sec); return C.length >= 40 ? msAnalyze(C, PIVOT) : null; }
  function setPanes(k) { const S = SETS.get(k) || {}, out = {}; for (const t of TFS) if (S[t.id] && S[t.id].A) out[t.id] = { A: S[t.id].A, bars: S[t.id].bars }; return out; }
  async function refresh(k) {
    if (!HOST) return false; let S = SETS.get(k); if (!S) { S = {}; SETS.set(k, S); if (SETS.size > 6) SETS.delete(SETS.keys().next().value); }
    const now = Date.now() / 1000; let changed = false;
    await Promise.all(TFS.map(async (t) => { const x = S[t.id] || (S[t.id] = { bars: [], A: null, at: 0, busy: false });
      if (x.busy || now - x.at < t.poll) return; x.busy = true;
      try { const B = await HOST.bars(k, t.id, x.bars.length ? 'n=300' : 'n=1500'); if (B && B.length) {
          const nb = x.bars.length && B[0].time > x.bars[0].time ? x.bars.filter((b) => b.time < B[0].time).concat(B).slice(-CAP) : B.slice(-CAP);
          const sig = nb.length + '|' + nb[nb.length - 1].time + '|' + nb[nb.length - 1].close;
          if (sig !== x.sig) { x.sig = sig; x.bars = nb; x.A = analyse(nb, t.sec); changed = true; } }
        x.at = Date.now() / 1000; } catch (e) { x.at = Date.now() / 1000 - t.poll / 2; } finally { x.busy = false; } }));
    return changed;
  }
  // ---- per chart ----
  const OV = new WeakMap();   // chart record -> { ov, line, sig }
  function fmtOf(dec) { const nf = new Intl.NumberFormat('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }); return (v) => (v == null || !isFinite(v) ? '—' : nf.format(v)); }
  // what a chart shows: the Meridian items of its own candles; on one of the six timeframes also the cycle, the Mosha layer, the
  // higher-timeframe origins, the next setup and the fresh zones (the Desk's "own" panes); another timeframe gets its own breaks only
  function items(o) {
    const B = o.bars, n = B.length, tf = TFS.find((t) => t.id === o.tf) || { id: o.tf, label: o.tf, sec: o.sec }, own = TFS.some((t) => t.id === o.tf);
    const A = analyse(B, tf.sec); if (!A) return null;
    const S = A.last ? msNextSetup(B, A) : null, fmt = fmtOf(o.dec);
    panes = Object.assign(setPanes(o.k), own ? { [tf.id]: { A, bars: B } } : {}); ACTIVE = TFS.filter((t) => panes[t.id]);
    CUR = { k: o.k, dec: o.dec }; G = { show: Object.assign({}, SHOW, o.show || {}), cycle: [], plan: null };
    const it = { boxes: [], lines: [], labels: [], path: [], vlines: [], segs: [] };
    merItems(B, A, S, tf, it, fmt, own);
    return { items: it, S, own, fmt, cycle: own ? cycleNow() : [] };
  }
  // the stage of each timeframe (the Desk's chart-header tag): Moving / Pulling back / Continuation, or the trend
  function stage(CY, id, px, fmt) {
    const r = CY.find((x) => x.parent === id), st = typeof msStage === 'function' ? msStage(r, px, fmt) : null;
    if (st) return { w: st.text.split(' · ')[0].replace(/^\d /, ''), cls: ['', 'move', 'pullback', 'resumed'][st.step], tip: `${st.text}. ${st.tip}` };
    const up = CY.find((x) => x.child === id && x.phase !== 'none'), su = up && msStage(up, px, fmt);
    if (su) return { w: `In ${up.pl} ${su.text.replace(/^\d /, '').split(' · ')[0].toLowerCase()}`, cls: ['', 'move', 'pullback', 'resumed'][su.step], tip: `${id.toUpperCase()} sits inside this ${up.pl} stage. ${su.tip}` };
    const d = r && r.dir ? r.dir : panes[id] && panes[id].A ? panes[id].A.trend : 0; return d ? { w: `Trend ${d < 0 ? '▼' : '▲'}`, cls: 'trend', tip: 'This timeframe\'s own trend.' } : null;
  }
  // o = { k, tf, sec, dec, bars (UTC, as drawn), show, chart, series, LW }: draws (or clears, show.on false) the markup on one chart
  function paintChart(o) {
    let st = OV.get(o.series); if (!st) { st = { ov: new Overlay(), line: null, sig: '' }; OV.set(o.series, st); }
    const clear = () => { if (st.on) { try { o.series.detachPrimitive(st.ov); } catch (e) {} st.on = false; } if (st.line) { try { o.series.removePriceLine(st.line); } catch (e) {} st.line = null; } st.sig = ''; };
    if (!o.on || !o.bars || o.bars.length < 40) { clear(); return null; }
    const B = o.bars, sig = [o.k, o.tf, B.length, B[0].time, msClosedN(B, o.sec, Date.now() / 1000, 0), JSON.stringify(o.show || {}), verOf(o.k), HOST && HOST.light() ? 1 : 0].join('|');
    if (sig === st.sig && st.on) return st.res; st.sig = sig;
    const r = items(o); if (!r) { clear(); return null; }
    if (!st.on) { o.series.attachPrimitive(st.ov); st.on = true; }
    st.ov.set(r.items);
    if (st.line) { try { o.series.removePriceLine(st.line); } catch (e) {} st.line = null; }
    if (r.S && r.own && (o.show || {}).next !== false) st.line = o.series.createPriceLine({ price: r.S.invalid, color: '#787b86', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: 'Invalidation', lineVisible: !!(o.show || {}).detail });
    const px = B[B.length - 1].close; st.res = { stage: r.own ? stage(r.cycle, o.tf, px, r.fmt) : null, cycle: r.cycle };
    return st.res;
  }
  const VER = new Map(), verOf = (k) => VER.get(k) || 0;
  async function want(k) { if (await refresh(k)) { VER.set(k, verOf(k) + 1); if (HOST && HOST.redraw) HOST.redraw(k); } }
  // the market cycle in words (the Desk's cycle strip): each timeframe's move, its lower timeframe's reading, and what H4 says
  function cycleText(CY, fmt) {
    if (!CY || !CY.some((r) => r.phase !== 'none')) return null;
    const ar = (d) => (d < 0 ? '▼' : '▲'), way = (d) => (d < 0 ? 'down' : 'up');
    const chips = CY.filter((r) => r.phase !== 'none').map((r) => ({ cls: r.phase, text: `${r.pl} ${ar(r.dir)} ${r.phase === 'move' ? 'moving' : r.phase === 'pullback' ? 'pulling back' : 'continuation'}`, tip: `${r.cl} read against ${r.pl}` }));
    const r4 = CY.find((r) => r.parent === '4h' && r.child === '1h'); let say = '';
    if (r4 && r4.target) { const T = r4.target, hl = r4.dir < 0 ? 'low' : 'high';
      say = r4.phase === 'move' ? `H4 is moving ${way(r4.dir)} and H1 agrees: no pullback yet. An H1 ChoCh ${ar(-r4.dir)} would start it.`
        : r4.phase === 'pullback' ? `H1 ChoCh ${ar(-r4.dir)} at ${fmt(r4.choch.level)}: the H4 move ${way(r4.dir)} is pulling back. Pullback target: H4 50% ${fmt(T.p50)}, then the H4 origin ${fmt(T.origin)}.`
        : r4.resume ? `H1 ChoCh ${ar(r4.dir)} at ${fmt(r4.resume.level)}, the first after the pullback: the H4 continuation has started. Target the H4 ${hl} ${fmt(T.ext)}.` : ''; }
    return { chips, say };
  }
  window.CPM = { SHOW, TFS, init(host) { HOST = host; }, want, paint: paintChart, cycleText, fmtOf, _items: items };
})();
