// X Charts: the Desk's chart markups (4 Dec 2026, owner: "the charts and chart pro should be one", chose X Charts).
// The Meridian markup (BO, earlier breaks, iBO, Origin, CF, VR, higher-timeframe origins, fresh entry zones, the next setup), the
// market cycle (ChoCh, pullback / continuation targets, the expected path, the internal range and its entry zones) and the Mosha
// layer, drawn on an X Charts chart. The structure readings are the Desk's own engine (msAnalyze, msInternal, msCycle, msMosha,
// msNextSetup …), copied from market-structure.html into the built page (scripts/charts-pro-page.mjs, "@ms-engine"), so there is
// one source. merItems, the painter (Overlay / paint), moshaNow and cycleNow are the Desk's code with its page globals replaced by
// this file's context (one market's six timeframes, the show switches, the chart's own colours).
// A reading of structure, not a tested rule: nothing here sends, stores or trades anything. Display only.
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof msAnalyze !== 'function' || typeof msCycle !== 'function') return;
  const CORE = window.CPC;   // the market's days (tradeDays)
  const PIVOT = 6, TZ = 0, CAP = 3000;   // TZ 0: X Charts keeps candle times in UTC and shifts only what it hands the chart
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
  const SHOW = { bo: true, hist: true, ibos: true, origin: true, cf: true, vr: true, next: true, htf: true, cycle: true, mosha: true, zones: true, detail: false, clean: false,
    ict: false, sess: true, news: true, kl: true, piv: false, ct: true };   // ict: the ICT markup in place of the Meridian layers (a separate edge)
  // the context merItems / moshaNow / cycleNow read, set for one chart just before they run (they run synchronously)
  let G = { show: SHOW, cycle: [], plan: null }, panes = {}, ACTIVE = [], CUR = null, HOST = null;
  const chartLight = () => !!(HOST && HOST.light());
  // ---- step 1b: the Desk's other chart layers (sessions, news, ICT, key levels, council trades) ----
  // session opens follow each city's own daylight-saving time (the Desk's zoned / sessionOpens)
  const dtf = {};
  function tzOffsetMin(tz, ms) {
    const f = dtf[tz] || (dtf[tz] = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }));
    const q = {}; f.formatToParts(new Date(ms)).forEach((x) => { q[x.type] = x.value; });
    return (Date.UTC(+q.year, +q.month - 1, +q.day, +q.hour % 24, +q.minute) - Math.floor(ms / 60000) * 60000) / 60000;
  }
  function zoned(tz, y, m, d, h, mi) { const g = Date.UTC(y, m, d, h, mi), o1 = tzOffsetMin(tz, g), o2 = tzOffsetMin(tz, g - o1 * 60000); return (g - o2 * 60000) / 1000; }
  const SESS = [
    { k: 'ldn', name: 'London', tz: 'Europe/London', o: 8, color: 'rgba(41,98,255,.75)' },
    { k: 'ny', name: 'New York', tz: 'America/New_York', o: 8, color: 'rgba(171,71,188,.8)' },
  ];
  const openCache = {};
  function sessionOpens(se, from, to) { const out = [];
    for (let day = Math.floor(from / 86400) - 1; day <= Math.floor(to / 86400) + 1; day++) { const ck = se.k + day;
      if (!(ck in openCache)) { const dt = new Date(day * 86400000), wd = dt.getUTCDay(); openCache[ck] = wd === 0 || wd === 6 ? null : zoned(se.tz, dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate(), se.o, 0); }
      const t = openCache[ck]; if (t !== null && t >= from && t <= to) out.push(t); }
    return out; }
  // high-impact news: the public weekly calendar the Desk reads, with the built-in NFP and FOMC dates when it cannot be read
  // UTC releases from council/events.mjs. Never guess a payroll date from the weekday.
  const scheduledReleases = {"NFP":[1767965400,1770816600,1772803800,1775219400,1778243400,1780662600,1782995400,1786105800,1788525000,1790944200,1793971800,1796391000,1799415000,1801834200,1804253400,1806669000,1809693000,1812112200,1814531400,1817555400,1819974600,1822998600,1825417800,1827840600],"CPI":[1768311000,1770989400,1773232200,1775824200,1778589000,1781094600,1784032200,1786537800,1789129800,1791981000,1794317400,1796909400,1799847000,1802352600,1804685400,1807619400,1810125000,1812630600,1815568200,1817987400,1820925000,1823517000,1825853400,1828445400],"PCE":[1769094000,1771594200,1773405000,1775737800,1777552200,1779971400,1782390600,1785414600,1787747400,1790771400,1793277000,1795613400,1798032600,1801143000,1803562200,1806496200,1809001800,1811421000,1813926600,1816864200,1819197000,1822307400,1824726600,1827063000,1829482200],"FOMC":[1769626800,1773856800,1777485600,1781719200,1785348000,1789581600,1793210400,1796842800,1801076400,1805306400,1808935200,1812564000,1816797600,1821031200,1826478000]};
  const NEWS_URL = '/api/weekly-calendar';
  let NEWS = [], newsAt = 0, newsBusy = false, GV = 0;   // GV: bumped when news or council trades change (part of each chart's signature)
  function shortName(title) {
    if (/non-farm/i.test(title)) return 'NFP'; if (/FOMC|federal funds|fed chair|powell/i.test(title)) return 'FOMC'; if (/core cpi|^cpi|consumer price/i.test(title)) return 'CPI';
    if (/PCE/i.test(title)) return 'PCE'; if (/GDP/i.test(title)) return 'GDP';
    if (/rate statement|cash rate|official bank rate|main refinancing|monetary policy|rate decision|overnight rate|policy rate/i.test(title)) return 'Rates';
    if (/unemployment|employment change|jobless/i.test(title)) return 'Jobs'; if (/retail sales/i.test(title)) return 'Retail'; if (/PMI/i.test(title)) return 'PMI';
    return title.split(' ').slice(0, 2).join(' '); }
  function builtinNews() {
    const names = { NFP: 'Non-Farm Payrolls', CPI: 'US CPI', PCE: 'US PCE', FOMC: 'FOMC rate decision' };
    return Object.entries(scheduledReleases).flatMap(([short, times]) =>
      times.map(t => ({ t, title: names[short], cur: 'USD', short })));
  }
  async function loadNews() {
    if (newsBusy || Date.now() - newsAt < 30 * 60e3) return; newsBusy = true;
    let list = builtinNews();
    try { const r = await fetch(NEWS_URL, { cache: 'no-store' }); const j = r.ok ? await r.json() : null;
      if (['current', 'cached'].includes(j?.status) && Array.isArray(j.events)) { const ff = j.events.map((x) => ({ t: Date.parse(x.date) / 1000, title: x.title, cur: x.country, short: shortName(x.title) })).filter((x) => isFinite(x.t));
        list = ff.concat(list.filter((b) => !ff.some((f) => f.cur === b.cur && f.short === b.short && Math.abs(f.t - b.t) < 3 * 3600))); } } catch (e) { /* calendar blocked: built-in dates only */ }
    NEWS = list.sort((a, b) => a.t - b.t); newsAt = Date.now(); newsBusy = false; GV++; if (HOST && HOST.redraw) HOST.redraw(); }
  // the currencies a market moves with: both sides of a forex pair, the dollar for everything else (as the Desk)
  const curOf = (k) => (/^[a-z]{6}$/.test(k) && !/^(xau|xag|xpt|xpd)/.test(k) ? [k.slice(0, 3).toUpperCase(), k.slice(3).toUpperCase()] : ['USD']);
  // vertical markers on M15 and lower: London and New York opens, the market's high-impact news
  function markerLines(bars, tf, D) {
    const out = [], n = bars.length; if (!n) return out;
    const t0 = bars[0].time - TZ, tN = bars[n - 1].time - TZ;
    const idxOf = (t) => { const tt = t + TZ; if (tt > bars[n - 1].time) return n - 1 + (tt - bars[n - 1].time) / tf.sec;
      let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (bars[m].time < tt) lo = m + 1; else hi = m; } return lo; };
    if (G.show.sess) SESS.forEach((se) => { const opens = sessionOpens(se, t0, tN + tf.sec);
      (D ? opens : opens.slice(-2)).forEach((t, k, arr) => out.push({ l: idxOf(t), color: se.color, text: k === arr.length - 1 || D ? `${se.name} open` : '' })); });
    if (G.show.news) { const cur = curOf(CUR ? CUR.k : ''); NEWS.forEach((ev) => {
      if (!cur.includes(ev.cur) || ev.t < t0 || ev.t > tN + 28 * tf.sec) return;
      out.push({ l: idxOf(ev.t), color: '#f0a500', text: `${ev.cur} ${ev.short}`, news: true }); }); }
    return out;
  }
  // ICT markup (the Desk's ICT mode; a separate edge, never mixed with the Meridian layers): the last four unfilled fair value gaps
  // each way, today's Asia and London ranges, the New York midnight open and the 50% of yesterday's range
  function fvgItems(B, items) { const n = B.length; let atr = 0; for (let i = Math.max(1, n - 50); i < n; i++) atr += B[i].high - B[i].low; atr /= Math.max(1, Math.min(49, n - 1));
    const up = [], dn = []; for (let i = Math.max(2, n - 400); i < n; i++) { if (B[i - 2].high < B[i].low && B[i].low - B[i - 2].high > atr * 0.15) up.push({ i, lo: B[i - 2].high, hi: B[i].low }); if (B[i - 2].low > B[i].high && B[i - 2].low - B[i].high > atr * 0.15) dn.push({ i, lo: B[i].high, hi: B[i - 2].low }); }
    const live = (g, bull) => { for (let j = g.i + 1; j < n; j++) { if (bull ? B[j].low <= g.lo : B[j].high >= g.hi) return false; } return true; };
    const U = up.filter((g) => live(g, true)).slice(-4), Dn = dn.filter((g) => live(g, false)).slice(-4);
    U.forEach((g) => items.boxes.push({ l1: g.i - 1, l2: n + 3, hi: g.hi, lo: g.lo, kind: 'fvg', fill: 'rgba(41,98,255,0.16)', stroke: 'rgba(41,98,255,0.55)' }));
    Dn.forEach((g) => items.boxes.push({ l1: g.i - 1, l2: n + 3, hi: g.hi, lo: g.lo, kind: 'fvg', fill: 'rgba(242,54,69,0.15)', stroke: 'rgba(242,54,69,0.55)' }));
    U.slice(-2).forEach((g) => items.lines.push({ l1: g.i - 1, l2: Math.min(n + 3, g.i + 8), p: g.hi, color: 'rgba(41,98,255,0.9)', w: 0.01, text: 'FVG +' }));
    Dn.slice(-2).forEach((g) => items.lines.push({ l1: g.i - 1, l2: Math.min(n + 3, g.i + 8), p: g.lo, color: 'rgba(242,54,69,0.9)', w: 0.01, text: 'FVG −', below: true })); }
  const etFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit' });
  const et = (ts) => { const q = Object.fromEntries(etFmt.formatToParts(new Date(ts * 1000)).map((x) => [x.type, x.value])); return { h: +q.hour, d: `${q.year}-${q.month}-${q.day}` }; };
  function ictSess(B, tf, items, PL, d) { const n = B.length;
    if (tf.sec <= 3600) {
      const today = et(B[n - 1].time).d; let asia = null, lon = null, mid = null;
      for (let i = n - 1; i >= 0 && i > n - 1500; i--) { const q = et(B[i].time), b = B[i];
        const isAsiaToday = q.h >= 20 && et(B[i].time + 86400).d === today, isLon = q.d === today && q.h >= 2 && q.h < 5;
        if (q.d === today && q.h === 0) mid = { p: b.open, i };
        if (isAsiaToday) asia = asia ? { hi: Math.max(asia.hi, b.high), lo: Math.min(asia.lo, b.low), i } : { hi: b.high, lo: b.low, i };
        if (isLon) lon = lon ? { hi: Math.max(lon.hi, b.high), lo: Math.min(lon.lo, b.low), i } : { hi: b.high, lo: b.low, i };
        if (q.d < today && q.h < 19) break; }
      if (asia) items.lines.push({ l1: asia.i, l2: n + 3, p: asia.hi, color: 'rgba(156,39,176,0.8)', w: 1, dash: true, text: 'Asia high' }, { l1: asia.i, l2: n + 3, p: asia.lo, color: 'rgba(156,39,176,0.8)', w: 1, dash: true, text: 'Asia low', below: true });
      if (lon) items.lines.push({ l1: lon.i, l2: n + 3, p: lon.hi, color: 'rgba(0,150,136,0.85)', w: 1, dash: true, text: 'London high' }, { l1: lon.i, l2: n + 3, p: lon.lo, color: 'rgba(0,150,136,0.85)', w: 1, dash: true, text: 'London low', below: true });
      if (mid) PL(mid.p, 'NY midnight open', 'rgba(255,152,0,0.85)', true);
    }
    if (d && d.length > 2) { const pd = CORE.prevDay(d, nowT(), CORE.CRYPTO.has(CUR.k)); if (pd) PL((pd.high + pd.low) / 2, 'EQ (50% yesterday)', 'rgba(138,148,168,0.9)', true); }
  }
  // key levels from the daily candles: previous day / week high and low, today's open, and (switch) the floor pivots
  function klList(d, show) { const L = [];
    if (show.kl !== false && d && d.length > 8) { const pw = CORE.prevWeek(d, nowT(), CORE.CRYPTO.has(CUR.k));
      if (pw.length) L.push(['PWH', Math.max(...pw.map((b) => b.high))], ['PWL', Math.min(...pw.map((b) => b.low))]); }   // the day's own levels (PDH, PDL, DO) are Pro's own lines
    if (show.piv === true && d && d.length > 2) { const pd = CORE.prevDay(d, nowT(), CORE.CRYPTO.has(CUR.k));
      if (pd) { const P0 = (pd.high + pd.low + pd.close) / 3, rg = pd.high - pd.low; L.push(['P', P0, 1], ['R1', 2 * P0 - pd.low, 1], ['S1', 2 * P0 - pd.high, 1], ['R2', P0 + rg, 1], ['S2', P0 - rg, 1]); } }
    return L; }
  const klLine = ([t, v, pv]) => (pv ? { price: +v, color: t === 'P' ? 'rgba(156,39,176,.8)' : 'rgba(156,39,176,.45)', lineWidth: 1, lineStyle: 2, axisLabelVisible: t === 'P', title: t }
    : { price: +v, color: t === 'DO' ? 'rgba(154,164,178,.55)' : /H$/.test(t) ? 'rgba(8,153,129,.55)' : 'rgba(242,54,69,.55)', lineWidth: 1, lineStyle: 1, axisLabelVisible: true, title: t });
  // council trades (the site's own council data, signed-in members): open / pending trades as entry, stop and target lines on H4 and
  // lower, the last sixty filled trades as entry arrows and exit dots with their R on H4, H1 and M15. Display only.
  let TRADES = [], tradesAt = 0, tradesBusy = false;
  async function loadTrades() {
    if (tradesBusy || Date.now() - tradesAt < 30e3 || typeof fetch !== 'function') return; tradesBusy = true;
    try { const r = await fetch('/cdata/trades.json?v=' + Math.floor(Date.now() / 60000) + '&m=1', { cache: 'no-store', credentials: 'same-origin' }); const j = r.ok ? await r.json() : null;
      if (Array.isArray(j)) { const sig = j.length + '|' + JSON.stringify(j.slice(-3).map((x) => [x.id, x.status, x.closed])); if (sig !== loadTrades.sig) { loadTrades.sig = sig; TRADES = j; GV++; if (HOST && HOST.redraw) HOST.redraw(); } } } catch (e) {}
    tradesAt = Date.now(); tradesBusy = false; }
  const ctOpen = (k) => TRADES.filter((x) => x && x.market === k && !x.shadow && (x.status === 'open' || x.status === 'pending') && isFinite(x.entry) && isFinite(x.stop));
  const ctPast = (k) => TRADES.filter((x) => x && x.market === k && !x.shadow && x.entry && (x.filled || x.opened) && !['pending', 'missed', 'expired', 'skipped'].includes(x.status)).sort((a, b) => (b.filled || b.opened) - (a.filled || a.opened)).slice(0, 60);
  function ctLines(k) { const L = []; ctOpen(k).forEach((x) => { const nm = `${x.side === 'buy' ? '▲' : '▼'} ${x.name || x.k}${x.status === 'pending' ? ' (limit)' : ''}`;
    L.push({ price: x.entry, color: '#2962ff', lineWidth: 2, lineStyle: x.status === 'pending' ? 2 : 0, axisLabelVisible: true, title: nm }, { price: x.stop, color: '#f23645', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: 'SL' });
    if (isFinite(x.t1)) L.push({ price: x.t1, color: '#089981', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: 'TP' }); }); return L; }
  function ctMarks(k, B, sec, tfId) { const have = new Set(B.map((b) => b.time)), bt = (t) => Math.floor(t / sec) * sec, mk = [];
    ctPast(k).forEach((x) => { const buy = x.side !== 'sell', te = bt(x.filled || x.opened);
      if (have.has(te)) mk.push({ time: te, position: buy ? 'belowBar' : 'aboveBar', shape: buy ? 'arrowUp' : 'arrowDown', color: '#2962ff', text: tfId === '15m' ? (x.name || x.k || '') : '' });
      if (x.closed && x.R != null && isFinite(x.R)) { const tc = bt(x.closed); if (have.has(tc)) mk.push({ time: tc, position: buy ? 'aboveBar' : 'belowBar', shape: 'circle', color: x.R > 0.05 ? '#089981' : x.R < -0.05 ? '#f23645' : '#8a94a8', text: `${x.R > 0 ? '+' : ''}${(+x.R).toFixed(1)}R` }); } });
    return mk.sort((a, b) => a.time - b.time); }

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
    ctx.font = '600 11px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';   // the page's own type (was Trebuchet)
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
    if (!mv || !A.trend) return null; const tf0 = TFS.find((t) => t.id === id), Bc = tf0 ? bars.slice(0, msClosedN(bars, tf0.sec, nowT(), TZ)) : bars;   // an EG needs a closed candle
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
    const CL = G.show.clean === true;   // X Charts: the clean look is a markup switch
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
  const closed = (B, sec) => { const k = msClosedN(B, sec, nowT(), 0); return k < B.length ? B.slice(0, k) : B; };
  function analyse(B, sec) { const C = closed(B, sec); return C.length >= 40 ? msAnalyze(C, PIVOT) : null; }
  // in a replay every timeframe stops at the replay's candle (23 Dec 2026): these are the live candles, so the higher timeframes' origins, the
  // cycle, the Mosha layer, the fresh zones and last week's levels were read from candles the replay hides. AT = that moment, null when live
  let AT = null; const nowT = () => (AT == null ? Date.now() / 1000 : AT);
  function cutAt(x, sec, own) {
    const L = x.bars, n = msClosedN(L.filter((b) => b.time < AT), sec, AT, 0), key = n + '|' + (n ? L[0].time + '|' + L[n - 1].time : '');
    if (!x.cut || x.cut.key !== key) x.cut = { key, bars: L.slice(0, n), A: n >= 40 ? msAnalyze(L.slice(0, n), PIVOT) : null };
    const f = L[n]; if (!x.cut.A || !f || f.time >= AT) return x.cut;
    const P = (own || []).filter((b) => b.time >= f.time && b.time < AT); if (!P.length) return x.cut;   // the candle still forming then, from the chart's own candles
    return { A: x.cut.A, bars: x.cut.bars.concat({ time: f.time, open: P[0].open, high: Math.max(...P.map((b) => b.high)), low: Math.min(...P.map((b) => b.low)), close: P[P.length - 1].close }) };
  }
  function setPanes(k, own) { const S = SETS.get(k) || {}, out = {}; for (const t of TFS) { const x = S[t.id]; if (!x || !x.A) continue; const c = AT == null ? x : cutAt(x, t.sec, own); if (c.A) out[t.id] = { A: c.A, bars: c.bars }; } return out; }
  const daysOf = (k) => { const d = (SETS.get(k) || {})['1d']; return d && (AT == null ? d.bars : d.bars.filter((b) => b.time < AT)); };
  const endOf = (B, sec) => (B.length ? B[B.length - 1].time + sec : null);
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
  function items(o) { AT = o.replay ? endOf(o.bars, o.sec) : null; try { return itemsAt(o); } finally { AT = null; } }
  function itemsAt(o) {
    const B = o.bars, n = B.length, tf = TFS.find((t) => t.id === o.tf) || { id: o.tf, label: o.tf, sec: o.sec }, own = TFS.some((t) => t.id === o.tf);
    const A = analyse(B, tf.sec); if (!A) return null;
    const S = A.last ? msNextSetup(B, A) : null, fmt = fmtOf(o.dec);
    panes = Object.assign(setPanes(o.k, B), own ? { [tf.id]: { A, bars: B } } : {}); ACTIVE = TFS.filter((t) => panes[t.id]);
    CUR = { k: o.k, dec: o.dec }; G = { show: Object.assign({}, SHOW, o.show || {}), cycle: [], plan: null };
    const it = { boxes: [], lines: [], labels: [], path: [], vlines: [], segs: [] }, pl = [];
    if (G.show.ict) {   // ICT: its own markup only (never mixed with the Meridian layers or the council's trades)
      fvgItems(B, it); const d = daysOf(o.k);
      ictSess(B, tf, it, (price, title, color, dash) => pl.push({ price, color, lineWidth: 1, lineStyle: dash ? 2 : 0, axisLabelVisible: true, title }), d);
      if (tf.sec <= 900) it.vlines = markerLines(B, tf, G.show.detail);
      return { items: it, S: null, own, fmt, cycle: [], lines: pl, marks: [] };
    }
    merItems(B, A, S, tf, it, fmt, own);
    if (tf.sec < 86400) { klList(daysOf(o.k), G.show).forEach((x) => pl.push(klLine(x))); }
    let marks = [];
    if (G.show.ct && !o.replay) { if (tf.sec <= 14400) ctLines(o.k).forEach((x) => pl.push(x)); if (['4h', '1h', '15m'].includes(tf.id)) marks = ctMarks(o.k, B, tf.sec, tf.id); }
    return { items: it, S, own, fmt, cycle: own ? cycleNow() : [], lines: pl, marks };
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
    const dropLines = () => { (st.extra || []).forEach((l) => { try { o.series.removePriceLine(l); } catch (e) {} }); st.extra = []; };
    const setMarks = (m) => { const LWC = window.LightweightCharts; if (!st.mk && !m.length) return; try { if (!st.mk && LWC && LWC.createSeriesMarkers) st.mk = LWC.createSeriesMarkers(o.series, []); if (st.mk) st.mk.setMarkers(m); } catch (e) {} };
    const clear = () => { if (st.on) { try { o.series.detachPrimitive(st.ov); } catch (e) {} st.on = false; } if (st.line) { try { o.series.removePriceLine(st.line); } catch (e) {} st.line = null; } dropLines(); setMarks([]); st.sig = ''; };
    if (!o.on || !o.bars || o.bars.length < 40) { clear(); return null; }
    const B = o.bars, sig = [o.k, o.tf, B.length, B[0].time, msClosedN(B, o.sec, Date.now() / 1000, 0), JSON.stringify(o.show || {}), verOf(o.k), GV, o.tz || 0, o.replay ? 1 : 0, HOST && HOST.light() ? 1 : 0].join('|');
    if (sig === st.sig && st.on) return st.res; st.sig = sig;
    const r = items(o); if (!r) { clear(); return null; }
    if (!st.on) { o.series.attachPrimitive(st.ov); st.on = true; }
    st.ov.set(r.items);
    if (st.line) { try { o.series.removePriceLine(st.line); } catch (e) {} st.line = null; }
    if (r.S && r.own && (o.show || {}).next !== false) st.line = o.series.createPriceLine({ price: r.S.invalid, color: '#787b86', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: 'Invalidation', lineVisible: !!(o.show || {}).detail });
    dropLines(); (r.lines || []).forEach((x) => { try { st.extra.push(o.series.createPriceLine(x)); } catch (e) {} });
    const tz = o.tz || 0; setMarks((r.marks || []).map((m) => Object.assign({}, m, { time: m.time + tz })));
    const px = B[B.length - 1].close; st.res = { stage: r.own ? stage(r.cycle, o.tf, px, r.fmt) : null, cycle: r.cycle };
    return st.res;
  }
  const VER = new Map(), verOf = (k) => VER.get(k) || 0;
  async function want(k, show) { const sh = Object.assign({}, SHOW, show || {}); if (sh.news) loadNews(); if (sh.ct && !sh.ict) loadTrades();
    if (await refresh(k)) { VER.set(k, verOf(k) + 1); if (HOST && HOST.redraw) HOST.redraw(k); } }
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
  // the structure assistant's facts on Pro (4 Dec 2026, step 1c): the Desk's window.msStructFacts, read from this market's own
  // analysis set (D1 to M5, closed candles, UTC) instead of the Desk's panes. Same shape, so the same assistant and the same
  // server check read it. Reads only; nothing stored.
  async function facts(k, label, dec, rp) {   // rp { bars, sec }: a chart in replay, read at its candle
    await refresh(k); AT = rp ? endOf(rp.bars, rp.sec) : null; const P0 = panes, nowS = Date.now() / 1000, rd = (v) => (isFinite(v) ? +(+v).toFixed(dec) : null), tfs = [], ivOf = {}, fmt = fmtOf(dec);
    let price = null, priceT = null, cycle = [];
    panes = setPanes(k, rp && rp.bars);
    try {
      for (const id of ['1d', '4h', '1h', '15m', '5m']) {
        const P = panes[id], tf = TFS.find((t) => t.id === id), A = P && P.A; if (!A || !P.bars || !tf) continue;
        const n = Math.min(A.n || 0, P.bars.length), B = P.bars.slice(0, n); if (n < 40) continue;
        const ut = (i) => (B[i] ? B[i].time : null), brk = (e) => ({ dir: e.dir, level: rd(e.level), t: ut(e.breakIdx), structure: !!e.structure });
        const ib = msInternal(B, n, PIVOT), iv = msInternalLeg(B, n, A.trend, ib.concat(A.events).sort((a, b) => a.breakIdx - b.breakIdx), PIVOT); ivOf[id] = iv;
        tfs.push({ tf: id, trend: A.trend || 0, closedThrough: ut(n - 1) == null ? null : ut(n - 1) + tf.sec, last: A.last ? brk(A.last) : null,
          protected: A.prot ? { level: rd(A.prot.p), t: ut(A.prot.i), swept: !!A.prot.swept } : null,
          extreme: A.ext ? { level: rd(A.ext.p), t: ut(A.ext.i), fixed: !!A.ext.fixed } : null,
          breaks: A.events.slice(-6).map(brk), internal: ib.slice(-4).map(brk),
          internalLeg: iv ? { dir: iv.dir, from: rd(iv.from), to: rd(iv.to), p50: rd(iv.p50), reached: !!iv.reached } : null });
        price = rd(B[n - 1].close); priceT = ut(n - 1) + tf.sec;
      }
      cycle = cycleNow().map((r) => { const P = panes[r.parent], q = P && P.A ? Math.min(P.A.n || 0, P.bars.length) : 0, px = q ? P.bars[q - 1].close : NaN, st = msStage(r, px, fmt), path = msPath(r, px, ivOf[r.parent]);
        return { parent: r.parent, child: r.child, dir: r.dir, phase: r.phase, p50: r.target ? rd(r.target.p50) : null, origin: r.target ? rd(r.target.origin) : null, ext: r.target ? rd(r.target.ext) : null,
          choch: r.choch ? { level: rd(r.choch.level), t: r.choch.t } : null, resume: r.resume ? { level: rd(r.resume.level), t: r.resume.t } : null,
          stage: st ? st.text : '', path: (path || []).map((g) => ({ to: rd(g.to), kind: g.kind })) }; });
    } finally { panes = P0; AT = null; }
    const up = tfs.filter((x) => x.last && x.last.dir > 0).length, down = tfs.filter((x) => x.last && x.last.dir < 0).length;
    return { market: k, label, facts: { at: Math.floor(nowS), dec, price, priceT, tfs, cycle, alignment: { up, down, n: tfs.length } } };
  }
  window.CPM = { SHOW, TFS, init(host) { HOST = host; }, want, paint: paintChart, cycleText, fmtOf, facts, _items: items };
})();
