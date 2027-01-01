/* Drawing tools like ChronosTrade on the Desk's charts (18 Nov 2026, owner: "chart should have the same chronotrades charts
   features all of them"). Display only: a drawing never places, changes or refuses an order and moves no stop.
   - Tools: trend line, horizontal line, horizontal ray, vertical line, box, Fibonacci retracement, arrow, text, parallel channel,
     price and date range, anchored VWAP, measured move, ATR band (19 Nov 2026); magnet (off / weak / strong) on the candle's
     open / high / low / close; select, move, resize by handles; a style bar (5 colours, width, dashed, extend, label, lock,
     clone, delete; a text's words and size); Alt+T / H / J / V / R / F / A / X / M; a double-click edits a text; Delete removes the selected drawing, Esc lets go.
   - Every chart the page registers (window.msCharts) of the same market shows the same drawings: draw on one, see it on all.
   - A right-click on a chart: Reset chart view, Delete this drawing, Remove the last drawing, Delete all drawings.
   - Shapes are ChronosTrade's ({ type, t1, p1, t2, p2 | price, col, w, ls, ext, lock, lbl }), the geometry, hit test, magnet,
     resize and move are its pure helpers (window.BT from assets/backtest-engine.js). Stored per market in this browser
     (localStorage ms-dr-<market>) with times in UTC; a chart shows its own time zone (cx.TZ is added on the way in).
   Pure parts on window.MSDraw for the tests: COLS, toChart, toUTC. */
(function () {
  'use strict';
  const COLS = { draw: '--accent', up: '--buy', dn: '--sell', gold: '#d4a72c', ink: '--ink' };
  const KEY = (mk) => 'ms-dr-' + mk, MAGK = 'ms-dr-mag';
  const fin = (v) => typeof v === 'number' && Number.isFinite(v);
  const fibFont = (d) => Number.isInteger(d.fibFont) && d.fibFont >= 8 && d.fibFont <= 24 ? d.fibFont : 12;
  const toChart = (d, TZ) => { const o = { ...d }; for (const k of ['t1', 't2', 't3', 't4']) if (fin(o[k])) o[k] += TZ; if(d.vertices)o.vertices=d.vertices.map(([t,p])=>[t+TZ,p]); return o; };
  const toUTC = (d, TZ) => { const o = { ...d }; for (const k of ['t1', 't2', 't3', 't4']) if (fin(o[k])) o[k] -= TZ; if(d.vertices)o.vertices=d.vertices.map(([t,p])=>[t-TZ,p]); return o; };
  // Loaded-window coordinates, never TradingView's inaccessible chart bar numbering.
  function barWindow(rows,TZ=0){
    if(!Array.isArray(rows)||!Number.isSafeInteger(TZ)||!rows.length||rows.length>50000)return [];
    const ts=rows.map(b=>b?.time-TZ);
    return ts.every((t,i)=>Number.isSafeInteger(t)&&(!i||t>ts[i-1]))?ts:[];
  }
  function barNumber(ts,time){
    let lo=0,hi=ts.length;
    while(lo<hi){const mid=(lo+hi)>>1;if(ts[mid]<time)lo=mid+1;else hi=mid;}
    return ts[lo]===time?lo+1:null;
  }
  function barTime(ts,raw){
    const text=String(raw).trim();
    if(!/^\d+$/.test(text))return null;
    const i=Number(text);
    return Number.isSafeInteger(i)&&i>=1&&i<=ts.length?ts[i-1]:null;
  }
  // every price reached since the last look at a market (`was`: its price, its last candle and that candle's range then): [lowest, highest]. A wick between two looks, or while the
  // browser had the tab asleep, counts; what the candle had already reached before the last look does not (23 Dec 2026)
  function swept(was, B, sec) {
    const px = B[B.length - 1].close; let lo = Math.min(was.px, px), hi = Math.max(was.px, px);
    if (was.sec === sec) for (let i = B.length - 1; i >= 0 && B[i].time >= was.t; i--) { const b = B[i], same = b.time === was.t; if (!same || b.high > was.hi) hi = Math.max(hi, b.high); if (!same || b.low < was.lo) lo = Math.min(lo, b.low); }
    return [lo, hi];
  }
  const api = { COLS, toChart, toUTC, barWindow, barNumber, barTime, swept };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window === 'undefined') return;
  window.MSDraw = api; api.tool = (t, stay) => setTool(t || null, stay); api.state = () => ({ tool: TOOL, stay: STAY, draft: !!DRAFT, hint: (document.getElementById('ms-dhint') || {}).hidden === false ? document.getElementById('ms-dhint').textContent : '' }); api.undo = () => back(UNDO, REDO); api.parsePrice = (v) => parsePrice(v);

  const BT = () => window.BT;
  document.addEventListener('ms:rate', () => { try { paintAll(); const x = POS_EDIT, v = x && SETD && SETD.querySelector('[data-pos-preview]'); if (v) v.textContent = positionSummary(x.draft, x.cx); } catch (e) {} });   // a currency rate arrived: the position tool's size follows
  const CX = [];   // the registered charts
  const ST = {};   // market -> shapes (UTC times)
  // a shared view (22 Dec 2026, /pro?v=): its drawings live in memory only; the reader's own are neither shown nor written
  let VIEW = null; const isMk = (k) => k.indexOf('ms-dr-') === 0 && !['ms-dr-mag', 'ms-dr-sty', 'ms-dr-fav'].includes(k);
  const ls = { get(k) { if (VIEW && isMk(k)) return VIEW[k] || null; try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { if (VIEW) { VIEW[k] = v; return; } try { localStorage.setItem(k, v); } catch (e) {} if (window.CPSYNC) window.CPSYNC.touch(); } };
  // The ownership flag lives only in storage. The editor, clipboard and planner see
  // ordinary shapes, so duplicating a Saturn line creates a member's own line.
  const saturnShapes = new WeakMap();
  const rememberSaturn = d => saturnShapes.set(d, JSON.stringify(d));
  const unchangedSaturn = d => saturnShapes.has(d) && saturnShapes.get(d) === JSON.stringify(d);
  const storedShapes = list => JSON.stringify(list.map(d => unchangedSaturn(d) ? {...d, saturnOwned:true} : d));
  function restoredShapes(raw) {
    const list = BT().drawNorm(raw);
    if (Array.isArray(raw) && list.length === raw.length)
      list.forEach((d,i) => { if (raw[i]?.saturnOwned === true) rememberSaturn(d); });
    return list;
  }
  const load = (mk) => { if (!ST[mk]) { let a = []; try { a = JSON.parse(savedOf(mk)); } catch (e) {} ST[mk] = BT() ? restoredShapes(a) : []; } return ST[mk]; };
  // undo / redo (27 Nov 2026): every save keeps the market's previous saved drawings; memory only, 100 steps, cleared on a reload
  const SAVED = {}, UNDO = [], REDO = [];
  let MULTI = null;   // several drawings of one market in hand (25 Dec 2026): { mk, cx, s: Set of the drawings }
  const savedOf = (mk) => (mk in SAVED ? SAVED[mk] : (SAVED[mk] = ls.get(KEY(mk)) || '[]'));
  const save = (mk, verified) => { const now = storedShapes(ST[mk] || []), prev = savedOf(mk); if (prev !== now) { UNDO.push([mk, prev]); if (UNDO.length > 100) UNDO.shift(); REDO.length = 0; } SAVED[mk] = now; if (now === verified) window.CPSYNC?.touch(); else ls.set(KEY(mk), now); udState(); try { document.dispatchEvent(new CustomEvent('ms:lines')); } catch (e) {} if (typeof listDraw === 'function') try { listDraw(); } catch (e) {} };
  // the account's copy moved (assets/cp-sync.js): the markets named are read again; the undo steps of an older copy go
  api.reload = (mks) => { for (const mk of mks) { delete ST[mk]; delete SAVED[mk]; } UNDO.length = REDO.length = 0; SEL = HOV = GES = MULTI = null;
    try { STY = JSON.parse(ls.get(STYK) || '{}') || {}; FAV = (JSON.parse(ls.get(FAVK) || '[]') || []).filter((k) => typeof k === 'string' && NAME[k]); } catch (e) {} readTpl(); if (document.getElementById('ms-dr-bar')) { favMark(); favs(); } bar(); paintAll(); udState(); if (typeof listDraw === 'function') try { listDraw(); } catch (e) {} };
  api.saved = (mk) => load(mk).slice();
  // Saturn's plans (batch 124): several drawings put on and taken off in one undo step. A drawing is taken off only while it is still
  // exactly as it was put on and not locked; one the member changed stays and is counted. Returns what was stored, as text.
  api.copyRoomZone=(mk,z)=>{if(VIEW)return false;load(mk).push({type:"r",t1:z.t1,t2:z.t2,p1:z.p1,p2:z.p2,col:"draw"});save(mk);paintAll();return true};
  api.apply = (mk, add, drop) => { if (VIEW || !BT()) return null; const L = load(mk), text = (d) => JSON.stringify(d), added = []; let kept = 0;
    for (const s of drop || []) { const at = L.findIndex((d) => !d.lock && unchangedSaturn(d) && text(d) === s); if (at >= 0) { L.splice(at, 1); continue; }
      let was = null; try { was = JSON.parse(s); } catch (e) {} if (was && L.some((d) => d.type === was.type && (text({ ...d, lock: undefined }) === s || (was.type === 'h' || was.type === 'b' ? d.price === was.price : was.type === 'x' ? d.text === was.text && d.t1 === was.t1 : d.t1 === was.t1 || d.p1 === was.p1)))) kept++; }
    for (const d of BT().drawNorm((add || []).map((d) => ({ ...d })))) { rememberSaturn(d); L.push(d); added.push(text(d)); }
    SEL = HOV = MULTI = null; save(mk); bar(); paintAll(); let saved = []; try { saved = JSON.parse(ls.get(KEY(mk)) || '[]').map(({saturnOwned,...d}) => text(d)); } catch (e) {}
    return { added: added.filter((s) => saved.includes(s)), kept }; };
  api.isSaturn = unchangedSaturn;
  // Keep shape identity local. A row number is only meaningful in this exact saved list.
  const canRemoveMark = d => unchangedSaturn(d) && !d.lock && !d.alert && !d.fired;
  api.saturnMarks = cx => {
    if (VIEW || !BT() || !cx?.visible()) return null;
    const mk = mkOf(cx), list = load(mk);
    if ((ls.get(KEY(mk)) || '[]') !== savedOf(mk)) return null;
    const rows = list.filter(unchangedSaturn).map(d => {
      const name = NAME[d.zone?.kind] || NAMES[d.type] || d.type;
      const point = fmtP(cx, d.price ?? d.p1 ?? d.vertices?.[0]?.[1]);
      const detail = [point, fmtP(cx,d.p2)].filter(Boolean).join(' → ');
      const label = [name, detail, fmtT(d.t1 ?? d.vertices?.[0]?.[0]), d.lock ? 'locked' : d.alert || d.fired ? 'alert' : ''].filter(Boolean).join(' · ');
      return {shape:d, label, removable:canRemoveMark(d)};
    });
    return {rows, snapshot:storedShapes(list)};
  };
  api.actSaturnMark = (cx, d, action) => {
    if (VIEW || !BT() || !cx?.visible() || GES || DRAFT || FIB_EDIT || POS_EDIT || (SETD && !SETD.hidden))
      return 'Finish editing your drawing first.';
    const mk = mkOf(cx), list = load(mk), i = list.indexOf(d);
    if (i < 0 || !unchangedSaturn(d) || (ls.get(KEY(mk)) || '[]') !== savedOf(mk))
      return 'The drawing changed. Refresh Saturn marks.';
    if (action === 'focus') {
      if (HIDE || !onInterval(cx,d)) return 'Show this drawing on the current timeframe first.';
      if (TOOL) setTool(null);
      MULTI = HOV = null; SEL = {mk,i}; SELC = LASTCX = cx;
      focusOn(cx,d); paintAll(); bar(); listDraw();
      return '';
    }
    if (action !== 'remove' || !canRemoveMark(d)) return 'This drawing is protected.';
    // Check the write before changing selection, in-memory shapes or undo history.
    const next = list.slice(); next.splice(i,1);
    const now = storedShapes(next);
    try { localStorage.setItem(KEY(mk),now); } catch { return 'I could not save this change. The mark is still there.'; }
    if (ls.get(KEY(mk)) !== now) return 'I could not verify storage. Reload this chart.';
    ST[mk] = next; SEL = HOV = MULTI = null;
    save(mk,now); bar(); paintAll();
    return '';
  };
  api.clearSaturn = mk => {
    if (VIEW || !BT() || GES || DRAFT) return null;
    const list = load(mk);
    let kept = 0;
    const rest = list.filter(d => {
      if (!saturnShapes.has(d)) return true;
      if (d.lock || d.alert || d.fired || !unchangedSaturn(d)) { kept++; return true; }
      return false;
    });
    const removed = list.length - rest.length;
    if (removed) {
      ST[mk] = rest;
      SEL = HOV = MULTI = null;
      save(mk); bar(); paintAll();
      if (ls.get(KEY(mk)) !== SAVED[mk]) return null;
    }
    return {removed, kept};
  };
  api.hide = (on) => setHide(on);
  api.unselect = () => { SEL = HOV = MULTI = null; bar(); paintAll(); };
  api.view = (draws) => { VIEW = {}; for (const mk of Object.keys(draws || {})) VIEW[KEY(mk)] = JSON.stringify(Array.isArray(draws[mk]) ? draws[mk] : []); };
  // the page's own changes in the same undo list (25 Dec 2026: the indicators of X Charts). own[key] = { get: () => text now, set: (text) => void }; a run of changes within a second is one step
  api.own = {}; let STEPT = 0, STEPK = '';
  api.step = (key, prev) => { const now = Date.now(), run = STEPK === key && now - STEPT < 1000 && UNDO.length && UNDO[UNDO.length - 1][0] === key; STEPT = now; STEPK = key; REDO.length = 0; if (!run) { UNDO.push([key, prev]); if (UNDO.length > 100) UNDO.shift(); } udState(); };
  function back(from, to) { const it = from.pop(); if (!it) { note(from === UNDO ? 'Nothing to undo.' : 'Nothing to redo.'); return false; } const [mk, s] = it; STEPK = ''; MULTI = null;
    if (api.own[mk]) { const h = api.own[mk]; to.push([mk, h.get()]); h.set(s); bar(); paintAll(); udState(); return true; }
    to.push([mk, savedOf(mk)]);
    let a = []; try { a = JSON.parse(s); } catch (e) {} ST[mk] = BT() ? restoredShapes(a) : a; SAVED[mk] = s; ls.set(KEY(mk), s); SEL = null; HOV = null; GES = null; bar(); paintAll(); udState(); return true; }
  const udState = () => { const u = document.querySelector('#ms-dr-bar [data-ud]'), r = document.querySelector('#ms-dr-bar [data-rd]'); if (u) u.disabled = !UNDO.length; if (r) r.disabled = !REDO.length; };   // undo / redo as buttons (15 Dec 2026): a phone has no Ctrl+Z
  let HIDE = false;   // "Hide drawings" (27 Nov 2026): memory only, a new tool or a new drawing shows them again
  function setHide(on) { HIDE = !!on; if (HIDE) { SEL = null; HOV = null; } document.documentElement.toggleAttribute('data-dr-hidden', HIDE); const hb = document.querySelector('#ms-dr-bar [data-dh]'); if (hb) { hb.setAttribute('aria-pressed', String(HIDE)); hb.title = HIDE ? 'Show drawings (Alt+Shift+H)' : 'Hide all drawings (Alt+Shift+H)'; } bar(); paintAll(); note(HIDE ? 'Drawings hidden (Alt+Shift+H shows them).' : 'Drawings shown.'); }
  let SELC = null, TOOL = null, MAG = ls.get(MAGK) == null ? 1 : +(ls.get(MAGK) || 0) || 0,   /* the weak magnet is the default: a point lands on a candle's high, low, open or close when it is near one */
     SEL = null, HOV = null, GES = null, DRAFT = null;   // SEL / HOV = { mk, i }
  // a see-through token (the soft look's rgba surfaces and lines) is flattened onto the page colour: a canvas needs a solid colour
  const auSolid = (function () { var R = /^rgba\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)[,\s\/]+([\d.]+)\s*\)$/; return function (v) { var m = R.exec(v || ''); if (!m || +m[4] >= 1 || +m[4] < 0.4) return v;   /* tints, grids and bands stay see-through */ var b = getComputedStyle(document.documentElement).getPropertyValue('--au-bg').trim(), h = /^#([0-9a-f]{6})$/i.exec(b), q = h ? [0, 2, 4].map(function (i) { return parseInt(h[1].substr(i, 2), 16); }) : (document.documentElement.getAttribute('data-theme') === 'light' ? [238, 240, 244] : [18, 19, 21]), a = +m[4]; return '#' + [1, 2, 3].map(function (i) { return ('0' + Math.round(+m[i] * a + q[i - 1] * (1 - a)).toString(16)).slice(-2); }).join(''); }; })();
  const css = (n) => auSolid(getComputedStyle(document.documentElement).getPropertyValue(n).trim());
  const HEX = /^#[0-9a-f]{6}$/i;   // a colour of the member's own (15 Dec 2026, d.cc), beside the five named ones
  const colOf = (d) => { if (HEX.test(d.cc || '')) return d.cc; const c = COLS[d.col || 'draw']; return c.startsWith('--') ? css(c) || '#2962ff' : c; };
  const mkOf = (cx) => cx.market();
  const view = (cx) => { const B = cx.bars() || []; return { bars: B, n: B.length, sec: cx.sec() }; };
  // the chart library places whole indexes only (a fractional one comes back as 0): a time inside a candle, or on a chart of another
  // timeframe, is placed between its two neighbours
  const l2x = (cx, lg) => { const ts = cx.chart.timeScale(), k = Math.floor(lg), a = ts.logicalToCoordinate(k), b = ts.logicalToCoordinate(k + 1); return a == null || b == null ? null : a + (lg - k) * (b - a); };
  const x2l = (cx, x) => { const ts = cx.chart.timeScale(), k = ts.coordinateToLogical(x); if (k == null) return null; const a = ts.logicalToCoordinate(k), b = ts.logicalToCoordinate(k + 1); return a == null || b == null || b === a ? k : k + (x - a) / (b - a); };
  const X = (cx, t) => { const v = view(cx), lg = BT().tfLogical(v.bars, v.n, v.sec, t); return lg == null ? null : l2x(cx, lg); };
  const Y = (cx, p) => { try { return cx.series.priceToCoordinate(p); } catch (e) { return null; } };
  const T = (cx, x) => { const v = view(cx), lg = x2l(cx, x); return lg == null ? null : BT().tfTimeAt(v.bars, v.n, v.sec, lg); };
  const P = (cx, y) => { try { return cx.series.coordinateToPrice(y); } catch (e) { return null; } };
  // Shift while placing the second point (TradingView's rule): a line goes level, upright or at 45 degrees from its first point,
  // a box or an ellipse becomes a square / circle. Works in screen pixels, then goes back to time and price.
  const SQ = { r: 1, o: 1 };
  const P3 = (t) => BT()?.THREE_ANCHOR_TYPES.includes(t);
  const CATALOG = Object.freeze({
    pitchfan:['Pitchfan','M3 20L21 3M3 20L22 9M3 20L22 14M3 20L22 19M11 8l2 8',['the start of the trend','the trend extreme','the first correction extreme']],
    gannbox:['Gann Box','M3 3H21V21H3ZM3 9H21M3 15H21M9 3V21M15 3V21',['the first time/price corner','the opposite time/price corner']],
    xabcd:['XABCD Pattern','M2 18L7 5L12 14L17 8L22 19',['the X pivot']],
    abcd:['ABCD Pattern','M3 5L9 16L15 9L21 20',['the A pivot']],
    ell5:['Elliott impulse wave (12345)','M2 20L6 12L9 16L14 6L17 11L22 3',['the 0 pivot']],
    ellabc:['Elliott correction wave (ABC)','M3 4L9 15L14 9L21 20',['the 0 pivot']],
    elltri:['Elliott triangle wave (ABCDE)','M2 3L6 19L10 7L14 16L18 9L22 13',['the 0 pivot']],
    gannfan:['Gann Fan','M3 20L21 3M3 20L22 10M3 20L22 17',['the fan origin','the 1/1 calibration point']],
    arrowmarker:['Arrow Marker','M4 20L20 4M12 4H20V12',['the tail','the point to highlight']],
    arrowup:['Arrow Mark Up','M12 3L4 12H9V21H15V12H20Z',['the point to mark']],
    arrowdown:['Arrow Mark Down','M12 21L4 12H9V3H15V12H20Z',['the point to mark']],
    flat:['Flat Top/Bottom','M3 16L21 6M3 19H21',['where the sloped edge starts','where the sloped edge ends','the flat boundary price']],
    disjoint:['Disjoint Channel','M2 14L15 5M8 21L21 12',['where the first line starts','where the first line ends','where the second line starts']],
    circle:['Circle','M12 4a8 8 0 1 1 0 16a8 8 0 1 1 0-16zM12 12h1',['the centre point','the radius']],
    brush:['Brush','M4 20c3-4 5-3 7-7l6-8c1-1 3 1 2 2l-6 8c-2 4-5 5-9 5Z',['draw']],
    highlighter:['Highlighter','M4 20l2-4 9-12 5 4-9 12-7 1ZM8 21h12',['highlight']],
    path:['Path','M3 16L8 9L13 14L21 5M16 5h5v5',['the first point']],
    polyline:['Polyline','M3 16L8 7L15 10L21 5L19 19Z',['the first point']],
    arc:['Arc','M3 16Q12 1 21 16',['the start','the end','a point on the arc']],
    doublecurve:['Double Curve','M2 16Q7 1 12 11T22 6',['the start','the end','the first bend control','the second bend control']],
    curve:['Curve','M3 16Q7 1 21 12',['the start','the end','the bend control']],
    rotbox:['Rotated Rectangle','M3 13L16 4L21 11L8 20Z',['the first corner','the length and tilt of the edge','the width of the rectangle']],
    pfi:['Inside Pitchfork','M4 20L20 9M6 13L20 4M10 22L22 14',['point A','point B','point C']],
    pfs:['Schiff Pitchfork','M3 19L19 9M3 12L19 2M8 22L22 13',['point A','point B','point C']],
    pfm:['Modified Schiff Pitchfork','M4 19L21 10M5 11L20 3M10 22L22 15',['point A','point B','point C']]
  });
  const markArrow=t=>t==='arrowup'||t==='arrowdown';
  const special=t=>Object.hasOwn(CATALOG,t);
  function aligned(cx, d, a, ev) {
    if (!ev || !ev.shiftKey || !d || d.t1 == null || d.p1 == null) return a;
    const x1 = X(cx, d.t1 + cx.TZ), y1 = Y(cx, d.p1); if (x1 == null || y1 == null) return a;
    let dx = a.x - x1, dy = a.y - y1; const ax = Math.abs(dx), ay = Math.abs(dy);
    if (SQ[d.type]) { const m = Math.max(ax, ay); dx = (dx < 0 ? -1 : 1) * m; dy = (dy < 0 ? -1 : 1) * m; }
    else if (ay < ax * 0.4142) dy = 0; else if (ax < ay * 0.4142) dx = 0; else { const m = (ax + ay) / 2; dx = (dx < 0 ? -1 : 1) * m; dy = (dy < 0 ? -1 : 1) * m; }
    const t = T(cx, x1 + dx), p = P(cx, y1 + dy); if (t == null || p == null) return a;
    return { x: x1 + dx, y: y1 + dy, t, p };
  }
  const size = (cx) => { const ts = cx.chart.timeScale(); let th = 26; try { th = ts.height(); } catch (e) {} let H = Math.max(0, cx.el.clientHeight - th); if (cx.paneH) { try { const p = cx.paneH(); if (p > 0) H = Math.min(H, p); } catch (e) {} } return { W: ts.width(), H }; };
  const onInterval = (cx,d) => d.hid ? false : isPosition(d.type)?BT().positionVisible(d.posStyle,cx.sec(),cx.interval?.()):BT().drawingVisible(d,cx.interval?.());
  const geo = (cx, d) => {
    if(!onInterval(cx,d))return null;
    const { W, H } = size(cx);
    let scale;
    if(d.type==='ft'||d.type==='cyc'||d.type==='fbt'||d.type==='reg'||d.type==='gannfan'||d.type==='pitchfan'){
      const v=view(cx);
      scale={bars:v.bars,toIndex:t=>BT().tfLogical(v.bars,v.n,v.sec,t),toX:i=>fin(i)?l2x(cx,i):null,
        visibleFirst:x2l(cx,0),visibleLast:x2l(cx,W)};
    }
    return BT().drawGeom(toChart(d,cx.TZ),t=>X(cx,t),p=>Y(cx,p),W,H,scale);
  };
  const isVolumeProfile=t=>t==='avp'||t==='frvp';
  const avpBar=(cx,x)=>(cx.bars()||[])[Math.round(x2l(cx,x)??NaN)];
  const barAt = (cx, t) => { const v = view(cx); return BT().closedBarAt(v.bars, v.n, v.sec, t, Infinity); };
  const snap = (cx, t, p) => BT().drawSnap(barAt(cx, t), p, (q) => Y(cx, q), MAG);
  const pt = (cx, ev) => { const r = cx.el.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top, t = T(cx, x), p0 = P(cx, y); return { x, y, t, p: t != null && p0 != null ? snap(cx, t, p0) : p0 }; };

  // ---- drawing ----
  function canvasOf(cx) { if (cx.cv && cx.cv.isConnected) return cx.cv; const c = document.createElement('canvas'); c.className = 'ms-dr-cv'; c.setAttribute('aria-hidden', 'true'); cx.el.appendChild(c); cx.cv = c; return c; }
  function positionPaint(x,cx,d,g,W,H,col,selected,hovered,axis){
    const st={...BT().POSSTYLE_DEFAULTS,...d.posStyle};
    const line=st.lineColor||col;
    const left=Math.min(g.x1,g.x2),right=Math.max(g.x1,g.x2);
    if(left>W||right<0)return;
    x.save();
    for(const [y,color,opacity] of [[g.yt,st.targetColor,st.targetOpacity],[g.ys,st.stopColor,st.stopOpacity]]){
      x.globalAlpha=opacity/100;x.fillStyle=color;x.fillRect(left,Math.min(y,g.y1),right-left,Math.abs(y-g.y1));
    }
    x.globalAlpha=1;
    for(const [y,color] of [[g.yt,st.lineColor||st.targetColor],[g.ys,st.lineColor||st.stopColor],[g.y1,line]]){
      x.strokeStyle=color;x.beginPath();x.moveTo(left,y);x.lineTo(right,y);x.stroke();
    }
    const labelMode=(mode,touch)=>mode==='always'||(mode==='active'&&touch);
    if(labelMode(st.priceLabels,selected||hovered))for(const [y,price,color] of [[g.y1,d.p1,line],[g.yt,d.p2,st.targetColor],[g.ys,d.sl,st.stopColor]]){
      if(y>=9&&y<=H-9)axis.push({y,text:cx.fmt(price),color,ink:st.textColor,active:selected});
    }
    if(!labelMode(st.stats,selected)){x.restore();return;}
    const metrics=BT().positionMetrics?.(d,positionContract(cx))??null;
    const sg=d.type==='lp'?1:-1, risk=sg*(d.p1-d.sl), reward=sg*(d.p2-d.p1);
    const valid=risk>0&&reward>0;
    const cur=metrics&&metrics.currency?metrics.currency+' ':'';
    const money=(n)=>metrics&&fin(n)?cur+n.toLocaleString('en-GB',{maximumFractionDigits:2}):null;
    const pct=(distance,field)=>metrics&&fin(metrics[field])?Math.abs(metrics[field]):d.p1!==0?Math.abs(distance/d.p1*100):null;
    const targetTxt=st.compact?'TP':'Target', stopTxt=st.compact?'SL':'Stop';
    const info=(key,fallback=true)=>st.info?.[key]??fallback;
    const explicit=!!st.info;
    const outcomeBars=valid&&!st.hideOutcome?(cx.bars()||[]):null;
    const outcome=outcomeBars?BT().positionOutcome(d,outcomeBars,cx.TZ):null;
    const reference=!outcome&&outcomeBars&&info('openPL')?BT().positionRightEdgeReference(d,outcomeBars,cx.TZ):null;
    const outcomeAllowed=outcome&&(outcome.state==='open'?info('openPL'):info('closedPL'));
    const outcomeCash=outcomeAllowed&&fin(outcome.offset)&&fin(metrics?.qty)&&fin(metrics?.profit)&&reward>0?money(Math.abs(outcome.offset)*metrics.profit/reward):null;
    const outcomeText=outcomeAllowed&&outcome.state==='ambiguous'?'Sim: intrabar order unknown':outcomeAllowed&&fin(outcome.offset)?
      (explicit?'Sim '+(outcome.state==='open'?'open':'closed')+' P/L: ':'Sim '+outcome.state+': ')+(outcome.offset>0?'+':outcome.offset<0&&explicit&&outcomeCash?'−':'')+(explicit&&outcomeCash?outcomeCash:cx.fmt(outcome.offset)+' price move'):
      reference?'Price reference: '+(reference.offset>0?'+':'')+cx.fmt(reference.offset)+' (no simulated fill)':'';
    const stat=[!st.hideRatio&&info('rewardRisk')&&valid?(st.compact?'R/R ':'Reward/risk ')+(metrics?.rr??reward/risk).toFixed(2):'',
      !st.hideSize&&info('quantity')&&fin(metrics?.qty)?(st.compact?'Qty ':'Quantity ')+metrics.qty.toLocaleString('en-GB',{maximumFractionDigits:Math.max(0,Math.min(8,metrics.precision??2))})+(metrics.capped?' (leverage limit)':''):'',outcomeText];
    function tag(text,y,color,offset){
      if(!text)return;
      const height=st.fontSize+8;
      x.font='600 '+st.fontSize+'px Inter, system-ui, sans-serif';x.textBaseline='middle';
      const width=Math.min(W-8,x.measureText(text).width+16);
      if(width<18||y<-height||y>H+height)return;
      const px=Math.max(4,Math.min(W-width-4,left+5)),py=Math.max(0,Math.min(H-height,y-height/2+offset));
      x.setLineDash([]);x.fillStyle='#151b25';x.fillRect(px,py,width,height);
      x.fillStyle=color;x.fillRect(px,py,3,height);x.fillStyle=st.textColor;x.fillText(text,px+8,py+height/2,width-14);
    }
    function level(key,prefix,price,pctValue,ticks,cash,balance){
      const parts=[];
      if(info(key+'Price'))parts.push(cx.fmt(price));
      if(info(key+'Percent')&&fin(pctValue))parts.push(pctValue.toFixed(2)+'%');
      if(info(key+'Tick',!st.compact)&&fin(ticks))parts.push(ticks.toLocaleString('en-GB',{maximumFractionDigits:4})+' ticks');
      if(info(key+'Amount',!st.compact)&&cash)parts.push(cash);
      if(!explicit&&!st.compact&&balance)parts.push('Balance '+balance);
      return parts.length?prefix+' '+parts.join(' · '):'';
    }
    if(!st.hideReward)tag(level('target',targetTxt,d.p2,pct(reward,'targetPct'),metrics?.targetTicks,money(metrics?.profit)?'+'+money(metrics.profit):null,money(metrics?.targetBalance)),g.yt,st.targetColor,g.yt>g.y1?18:-18);
    if(!st.hideRisk)tag(level('stop',stopTxt,d.sl,pct(risk,'stopPct'),metrics?.stopTicks,money(metrics?.loss)?'−'+money(metrics.loss):null,money(metrics?.stopBalance)),g.ys,st.stopColor,g.ys>g.y1?18:-18);
    tag(valid?[(d.type==='lp'?'Long':'Short'),...stat.filter(Boolean)].join(' · '):'Check stop and target sides',g.y1,line,0);
    x.restore();
  }
  function positionAxis(x,cx,w,H,labels){
    let width;try{width=cx.chart.priceScale('right').width();}catch(e){return;}
    if(!(width>16)||!labels.length)return;
    const used=[];x.save();x.font='600 11px Inter, system-ui, sans-serif';x.textBaseline='middle';
    labels.sort((a,b)=>Number(b.active)-Number(a.active));
    for(const {y,text,color,ink} of labels){
      if(y<9||y>H-9||used.some(v=>Math.abs(v-y)<18))continue;
      used.push(y);x.fillStyle='#151b25';x.fillRect(w-width,y-9,width,18);x.fillStyle=color;x.fillRect(w-width,y-9,3,18);
      x.fillStyle=ink;x.fillText(text,w-width+6,y,width-9);
    }
    x.restore();
  }
  const avpCache=new WeakMap(), avpVolumeFormat=new Intl.NumberFormat(undefined,{notation:'compact',maximumFractionDigits:1});
  function paintAVP(x,cx,d,g,W,H,axis,selected){
    const fixed=d.type==='frvp';
    const source=cx.profileSource?.(), B=source?.bars??cx.bars()??[], count=source?.count??B.length, last=B[count-1], st=BT().anchoredStyle(d.avpSettings);
    const key=[count,B[0]?.time,last?.time,last?.open,last?.high,last?.low,last?.close,last?.volume,d.t1,d.t2,st.rows,st.area].join('|');
    if(!avpCache.has(cx))avpCache.set(cx,new WeakMap());
    const cached=avpCache.get(cx);
    let cache=cached.get(d);
    if(cache?.key!==key||cache.bars!==B){
      cache={key,bars:B,P:fixed?BT().fixedRangeProfile(B,count,d.t1+(source?0:cx.TZ),d.t2+(source?0:cx.TZ),st):BT().anchoredProfile(count===B.length?B:B.slice(0,count),d.t1+(source?0:cx.TZ),st)};
      cached.set(d,cache);
    }
    const {P}=cache, start=Math.max(0,Math.min(g.x1,g.x2)-3), end=Math.min(W,(fixed?Math.max(g.x1,g.x2):X(cx,last&&last.time+(source?cx.TZ:0))??W)+3), width=(end-start)*st.width/100;
    x.save();x.font='600 11px Inter, system-ui, sans-serif';x.lineWidth=1;x.setLineDash([3,4]);
    x.strokeStyle='#7287a9';x.beginPath();x.moveTo(g.x1,0);x.lineTo(g.x1,H);if(fixed&&g.x2!==g.x1){x.moveTo(g.x2,0);x.lineTo(g.x2,H);}x.stroke();x.setLineDash([]);
    x.fillStyle='#9eabc2';
    const profileName=fixed?'Fixed Range VP':'Anchored VP';
    const hint=P.reason?profileName+' unavailable: '+P.reason:profileName+' · chart-candle estimate · '+(cx.volumeKind?.()||'feed volume')+(P.skipped?' · '+P.skipped+' skipped':'');
    x.fillText(hint,Math.max(4,Math.min(start+6,W-12)),14,Math.max(1,W-Math.min(start+6,W-12)-4));
    if(P.reason||!(width>0)){x.restore();return;}
    const max=Math.max(...P.buckets.map(b=>st.mode==='delta'?Math.abs(b.up-b.down):b.sum));
    for(const [i,b] of P.buckets.entries()){
      if(!st.histogram||!b.sum||!max)continue;
      const top=Y(cx,b.high),bottom=Y(cx,b.low);if(!fin(top)||!fin(bottom))continue;
      const y=Math.min(top,bottom), h=Math.max(1,Math.abs(bottom-top)-1);
      const up=st.mode==='total'?b.sum:st.mode==='delta'?Math.max(0,b.up-b.down):b.up;
      const down=st.mode==='total'?0:st.mode==='delta'?Math.max(0,b.down-b.up):b.down;
      const a=up/max*width,bw=down/max*width, inside=i>=P.vaLo&&i<=P.vaHi, left=st.side==='left'?start:end-a-bw;
      x.globalAlpha=inside?.66:.3;x.fillStyle=inside?st.areaUp:st.up;if(a>0)x.fillRect(left,y,a,h);
      x.fillStyle=inside?st.areaDown:st.down;if(bw>0)x.fillRect(left+a,y,bw,h);
      if(st.values&&h>=11&&a+bw>22){x.globalAlpha=1;x.fillStyle='#fff';x.fillText(avpVolumeFormat.format(st.mode==='delta'?b.up-b.down:b.sum),left+2,y+10,a+bw-4);}
    }
    x.globalAlpha=1;
    for(const [f,price] of [['poc',P.pocPrice],['vah',P.vah],['val',P.val]]){
      if(!st[f])continue;const y=Y(cx,price);if(!fin(y))continue;
      x.setLineDash(f==='poc'?[]:[4,4]);x.strokeStyle=st.line;x.beginPath();x.moveTo(start,y);x.lineTo(end,y);x.stroke();
      if(st.labels)axis.push({y,text:cx.fmt(price),color:st.line,ink:'#fff',active:selected});
    }
    x.restore();
  }
  const catalogDash=v=>v==='dash'?[6,4]:v==='dot'?[1,3]:[];
  function paintCatalog(x,cx,d,g,col,fcol,W,H){
    if(g.patternPivots){
      const s={...BT().CATALOG_DEFAULTS,...d.shapeStyle},edge=s.lineColor||col,ink=s.textColor||edge;
      x.save();x.lineWidth=s.width;x.strokeStyle=edge;x.setLineDash(catalogDash(s.line));
      if(s.fill)for(const polygon of g.patternFill||[]){
        x.globalAlpha=s.fillOpacity/100;x.fillStyle=s.fillColor||edge;x.beginPath();
        polygon.forEach((q,i)=>i?x.lineTo(...q):x.moveTo(...q));x.closePath();x.fill();
      }
      x.globalAlpha=s.opacity/100;x.beginPath();g.curvedPath.forEach((q,i)=>i?x.lineTo(...q):x.moveTo(...q));x.stroke();
      x.globalAlpha=1;x.fillStyle=ink;x.font=(s.textItalic?'italic ':'')+(s.textBold?'700 ':'500 ')+s.textFont+'px system-ui';
      x.textAlign='center';
      g.patternPoints.forEach(([px,py],i)=>{if(px>=0&&px<=W&&py>=0&&py<=H)x.fillText(g.patternPivots[i],px,Math.max(11,py-9));});
      if(!s.patternHideRatios)for(const {key,value,point:[px,py]} of g.patternRatios)if(px>=0&&px<=W&&py>=0&&py<=H)
        x.fillText(key+' '+value.toLocaleString('en-GB',{maximumFractionDigits:3}),px,Math.max(11,py-5));
      x.restore();return;
    }
    if(BT().strokeTool(d.type)){
      const style=BT().strokeAppearance(d);
      x.save();x.globalAlpha=style.opacity;x.strokeStyle=style.color||col;x.lineWidth=style.width;x.lineCap='round';x.lineJoin='round';
      x.setLineDash(catalogDash(d.shapeStyle?.line||d.ls));x.beginPath();
      g.curvedPath.forEach(([px,py],i)=>i?x.lineTo(px,py):x.moveTo(px,py));x.stroke();x.restore();return;
    }
    if(d.type==='gannbox'){
      if(!g.gannBox)return;
      const {left,right,top,bottom,price,time,style}=g.gannBox;
      const unified=d.shapeStyle?.oneColor,base=d.shapeStyle?.lineColor||col;
      const line=(a,b,color,opacity=100)=>{x.globalAlpha=opacity/100;x.strokeStyle=color;x.beginPath();x.moveTo(...a);x.lineTo(...b);x.stroke();};
      const label=(row,px,py,color,align)=>{if(px<0||px>W||py<8||py>H-2)return;
        x.globalAlpha=1;x.fillStyle=color;x.textAlign=align;x.fillText(String(+(100*row.ratio).toFixed(4))+'%',px,py);
      };
      x.save(); x.setLineDash([]); x.lineWidth=d.shapeStyle?.width||1; x.font='600 10px system-ui';
      for(const [rows,k,start,end,opacity] of [[price,'y',top,bottom,style.priceFill],[time,'x',left,right,style.timeFill]]){
        if(!opacity)continue;
        const sorted=[...rows].sort((a,b)=>a[k]-b[k]);
        const bounds=[start,...sorted.map(v=>v[k]),end];x.globalAlpha=opacity/100;
        for(let j=1;j<bounds.length;j+=2){x.fillStyle=unified?base:sorted[j-1]?.row.color||base;
          if(k==='y')x.fillRect(left,bounds[j-1],right-left,bounds[j]-bounds[j-1]);
          else x.fillRect(bounds[j-1],top,bounds[j]-bounds[j-1],bottom-top);}
      }
      for(const edge of g.edges)line(...edge,base);
      if(style.angles){line([left,top],[right,bottom],base,55);line([right,top],[left,bottom],base,55);}
      for(const {row,y} of price){const c=unified?base:row.color;line([left,y],[right,y],c,row.opacity);
        if(style.left)label(row,left+3,y-3,c,'left');if(style.right)label(row,right-3,y-3,c,'right');}
      for(const {row,x:px} of time){const c=unified?base:row.color;line([px,top],[px,bottom],c,row.opacity);
        if(style.top)label(row,px,top+12,c,'center');if(style.bottom)label(row,px,bottom-3,c,'center');}
      x.restore();return;
    }
    if(d.type==='gannfan'||d.type==='pitchfan'){
      const pitch=d.type==='pitchfan', s={...BT().CATALOG_DEFAULTS,...d.shapeStyle},rays=(pitch?g.fanRays:g.gannRays)||[];
      const trace=(points,move)=>points.forEach(([px,py],i)=>i||!move?x.lineTo(px,py):x.moveTo(px,py));
      x.save();
      if(s.fill)for(let i=1;i<rays.length;i++){
        const a=rays[i-1],b=rays[i];x.fillStyle=(s.oneColor?s.lineColor:s.fillColor||s.lineColor)||col;x.globalAlpha=s.fillOpacity/100;
        x.beginPath();trace(a.points,true);trace([...b.points].reverse(),false);x.closePath();x.fill();
      }
      for(const {label,row,points} of rays){
        const color=(s.oneColor?s.lineColor:row.color||s.lineColor)||col;
        x.strokeStyle=color;x.lineWidth=row.width||s.width;x.globalAlpha=s.opacity/100;x.setLineDash(catalogDash(row.line||s.line));
        x.beginPath();trace(points,true);x.stroke();
        if(pitch?s.showPrices:!s.gannHideLabels){
          const q=points.filter(([px,py])=>px>=4&&px<=W-30&&py>=10&&py<=H-5).at(-1);
          if(q){x.fillStyle=color;x.font='600 11px system-ui';x.fillText(label,q[0]+2,q[1]-4);}
        }
      }
      x.restore();return;
    }
    const s={...BT().CATALOG_DEFAULTS,width:d.w||1,line:d.ls||'solid',...d.shapeStyle};
    const edgeColor=s.lineColor||(markArrow(d.type)&&!d.cc&&!d.col?(d.type==='arrowup'?'#21bb83':'#ef5350'):col);
    const poly=points=>{x.beginPath();points.forEach(([px,py],i)=>i?x.lineTo(px,py):x.moveTo(px,py));x.closePath();};
    function edge(ab,color=edgeColor,width=s.width,line=s.line){
      x.strokeStyle=color;x.lineWidth=width;x.setLineDash(catalogDash(line));
      x.beginPath();x.moveTo(...ab[0]);x.lineTo(...ab[1]);x.stroke();
    }
    x.save();x.fillStyle=s.oneColor?edgeColor:(s.fillColor||fcol);
    if(markArrow(d.type)&&g.polygon){x.globalAlpha=s.opacity/100;x.fillStyle=edgeColor;poly(g.polygon);x.fill();}
    if(!markArrow(d.type)&&s.fill&&(g.polygon||g.circle?.radius>0)){
      x.globalAlpha=s.fillOpacity/100;
      if(g.circle){x.beginPath();x.arc(g.circle.x,g.circle.y,g.circle.radius,0,Math.PI*2);}
      else poly(g.polygon);
      x.fill();
    }
    x.globalAlpha=s.opacity/100;
    if(g.circle?.radius>0){
      x.strokeStyle=edgeColor;x.lineWidth=s.width;x.setLineDash(catalogDash(s.line));
      x.beginPath();x.arc(g.circle.x,g.circle.y,g.circle.radius,0,Math.PI*2);x.stroke();
    }
    if(g.curvedPath){
      x.strokeStyle=edgeColor;x.lineWidth=s.width;x.setLineDash(catalogDash(s.line));
      x.beginPath();g.curvedPath.forEach((point,i)=>i?x.lineTo(...point):x.moveTo(...point));x.stroke();
      for(const ab of g.extensions||[])edge(ab);
      if(d.type==='path'){
        const arrow=(tip,from)=>{const a=Math.atan2(tip[1]-from[1],tip[0]-from[0]);x.setLineDash([]);x.beginPath();for(const delta of [-.55,.55]){x.moveTo(...tip);x.lineTo(tip[0]-10*Math.cos(a+delta),tip[1]-10*Math.sin(a+delta));}x.stroke();};
        const points=g.curvedPath;
        if(s.markerStart)arrow(points[0],points[1]);
        if(d.shapeStyle?.markerEnd!==false)arrow(points.at(-1),points.at(-2));
      }
    }else if(!markArrow(d.type)) for(const ab of g.edges||[])edge(ab);
    if(g.median){
      edge(g.median);edge(g.forkJoin,edgeColor,1,'dash');
      for(const {level,edge:ab} of g.levelRays)
        edge(ab,s.oneColor?edgeColor:(level.color||edgeColor),level.width||s.width,level.line||s.line);
    }
    x.setLineDash([]);x.fillStyle=edgeColor;
    for(const row of g.markers||[])for(const [i,[px,py]] of row.entries())if(i?s.markerEnd:s.markerStart){x.beginPath();x.arc(px,py,3,0,Math.PI*2);x.fill();}
    x.globalAlpha=1;
    if(s.showPrices&&g.labels?.length){
      x.font=(s.priceItalic?'italic ':'')+(s.priceBold?'700 ':'500 ')+s.priceFont+'px system-ui';
      for(const [[px,py],price] of g.labels){
        if(!fin(price)||py<0||py>H)continue;
        const text=cx.fmt(price),w=x.measureText(text).width+8,tx=Math.max(2,Math.min(W-w-2,px+5)),ty=Math.max(s.priceFont+3,py-4);
        if(s.priceBg){x.fillStyle=s.priceBg;x.fillRect(tx,ty-s.priceFont,w,s.priceFont+3);}
        x.fillStyle=s.priceColor||edgeColor;x.fillText(text,tx+4,ty);
      }
    }
    if(s.text&&g.arrowLabel){
      const [px,py,side]=g.arrowLabel;
      x.font=(s.textItalic?'italic ':'')+(s.textBold?'700 ':'500 ')+s.textFont+'px system-ui';
      x.fillStyle=s.textColor||edgeColor;x.textBaseline='middle';x.textAlign='left';
      const ty=Math.max(s.textFont,Math.min(H-s.textFont,py+side*(markArrow(d.type)?31:14)));
      const tx=Math.max(3,Math.min(W-20,px+8));x.fillText(s.text,tx,ty,Math.max(8,W-tx-3));
    }else if(s.text&&g.polygon?.length){
      x.font=(s.textItalic?'italic ':'')+(s.textBold?'700 ':'500 ')+s.textFont+'px system-ui';
      const left=Math.max(3,Math.min(...g.polygon.map(p=>p[0]))),right=Math.min(W-3,Math.max(...g.polygon.map(p=>p[0])));
      const midY=g.polygon.reduce((n,p)=>n+p[1],0)/g.polygon.length,w=right-left;
      if(w>12&&midY>=0&&midY<=H){
        x.fillStyle=s.textColor||edgeColor;x.textAlign=s.textAlign;x.textBaseline='middle';
        x.fillText(s.text,s.textAlign==='left'?left+4:s.textAlign==='right'?right-4:(left+right)/2,midY,w-8);
      }
    }
    x.restore();
  }
  // Canvas text is painted rather than a DOM element. Retain its clipped hit
  // region on this chart only; do not turn the entire Fib line into a text target.
  const fibTextHits=new WeakMap();
  let fibTextEditing=false;
  function fibTextHit(cx,px,py){
    if(HIDE||!cx.visible()||FIB_EDIT||POS_EDIT)return null;
    const mk=mkOf(cx),list=load(mk);
    return (fibTextHits.get(cx)||[]).findLast(h=>h.mk===mk&&list[h.i]===h.d&&!h.d.lock&&onInterval(cx,h.d)&&
      px>=h.left&&px<=h.right&&py>=h.top&&py<=h.bottom)||null;
  }
  async function editFibText(cx,h){
    if(fibTextEditing||!window.msAsk)return;
    const row=BT().fibRows(h.d).find(v=>v.r===h.r&&v.on);
    if(!row)return;
    const before=JSON.stringify(h.d),interval=cx.interval?.();
    fibTextEditing=true;
    try{
      const value=await window.msAsk('Level '+h.r+' text',row.label||'',{title:'Edit Fibonacci level text',ok:'Save',max:60});
      if(value===null||load(h.mk)[h.i]!==h.d||JSON.stringify(h.d)!==before||h.d.lock||!cx.visible()||mkOf(cx)!==h.mk||
        cx.interval?.()!==interval||!onInterval(cx,h.d))return;
      const label=BT().fibLabel(value);
      if(label===(row.label||''))return;
      h.d.fib=BT().fibRows({type:'f',fib:BT().fibRows(h.d).map(v=>v.r===h.r?{...v,label}:v)});
      h.d.editedAt=Math.floor(Date.now()/1000);save(h.mk);bar();paintAll();
    } finally {fibTextEditing=false;}
  }
  function paint(cx) { const textHits=[];fibTextHits.set(cx,textHits);if (!BT() || !cx.el.isConnected) return; const c = canvasOf(cx), dpr = devicePixelRatio || 1, w = cx.el.clientWidth, h = cx.el.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); c.style.width = w + 'px'; c.style.height = h + 'px'; }
    const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h); if (!cx.visible()) return;
    const mk = mkOf(cx), L = load(mk), { W, H } = size(cx); x.save(); x.beginPath(); x.rect(0, 0, W, H); x.clip();
    window.CPSmart?.prepare(cx,HIDE?[]:L,alertToast);
    const axis=[]; const edit=FIB_EDIT||POS_EDIT; const list = HIDE ? [] : L.map((d, i) => [edit?.original===d&&edit.mk===mk&&edit.i===i?edit.draft:d, i]); if (DRAFT && DRAFT.mk === mk) list.push([DRAFT.d, -1]);
    for (const [d, i] of list) { const g = geo(cx, d); if (!g) continue; const sel = (SEL && SEL.mk === mk && SEL.i === i) || (MULTI && MULTI.mk === mk && MULTI.s.has(d)), hov = HOV && HOV.mk === mk && HOV.i === i, col = colOf(d), fcol = HEX.test(d.fc || '') ? d.fc : col;
      const smart=window.CPSmart?.get(cx,d);
      if(smart?.unavailable||smart?.hidden&&!sel)continue;
      if(smart?.dead){x.save();x.globalAlpha=.4;}
      x.strokeStyle = col; x.lineWidth = (d.w || 1) + (hov && !sel ? 0.5 : 0); x.setLineDash(smart?.broken || d.ls === 'dash' ? [6, 4] : []);
      if(special(g.type))paintCatalog(x,cx,d,g,col,fcol,W,H);
      else if(g.type==='fbt'){
        x.save();
        const levels=g.fibTimeLevels, fill=d.fibOpacity??.12;
        if(!d.fibNoFill&&fill>0)for(let k=0;k+1<levels.length;k++){
          const a=Math.max(0,levels[k].x),b=Math.min(W,levels[k+1].x);
          if(a>=b)continue;
          x.globalAlpha=fill; x.fillStyle=d.fibMono||levels[k].row.color||fcol; x.fillRect(a,0,b-a,H);
        }
        x.font='600 '+fibFont(d)+'px Inter, system-ui, sans-serif';
        x.textBaseline=d.fibLabelV==='bottom'?'bottom':d.fibLabelV==='middle'?'middle':'top';
        const labelY=d.fibLabelV==='bottom'?H-5:d.fibLabelV==='middle'?H/2:5;
        for(const {row,x:px} of levels){
          if(px<0||px>W)continue;
          x.strokeStyle=d.fibMono||row.color||d.fibLevels?.color||col;
          x.lineWidth=row.width||d.fibLevels?.width||1;
          x.setLineDash(catalogDash(row.style||d.fibLevels?.style||d.ls));
          x.globalAlpha=(row.opacity??d.fibLevels?.opacity??100)/100;
          x.beginPath();x.moveTo(px,0);x.lineTo(px,H);x.stroke();
          if(!d.fibNoRatio){
            const ratio=String(parseFloat((row.r*(d.fibPercent?100:1)).toFixed(8)))+(d.fibPercent?'%':'');
            const label=row.label||ratio, align=d.fibAlign||'left', width=x.measureText(label).width;
            x.textAlign=align;x.globalAlpha=1;x.fillStyle=x.strokeStyle;
            const offset=align==='left'?4:align==='right'?-4:0;
            const before=align==='center'?width/2:align==='right'?width:0,after=width-before;
            x.fillText(label,Math.max(3+before,Math.min(W-3-after,px+offset)),labelY);
          }
        }
        if(g.fibTimeTrend){
          const style=d.fibTrend||{};x.strokeStyle=style.color||col;x.globalAlpha=(style.opacity??100)/100;
          x.lineWidth=style.width||1;x.setLineDash(catalogDash(style.style||'dash'));
          x.beginPath();x.moveTo(g.x1,g.y1);x.lineTo(g.x2,g.y2);x.stroke();
        }
        x.restore();
      }
      else if(g.type==='call'){
        x.setLineDash([]);x.beginPath();x.moveTo(g.x2,g.y2);x.lineTo(g.x1,g.y1);x.stroke();x.fillStyle=col;x.beginPath();x.arc(g.x1,g.y1,2.5,0,7);x.fill();
        x.beginPath();if(x.roundRect)x.roundRect(g.bx,g.by,g.bw,g.bh,6);else x.rect(g.bx,g.by,g.bw,g.bh);x.fillStyle=css('--panel')||'#fff';x.fill();x.fillStyle=fcol+'1f';x.fill();x.stroke();
        x.fillStyle=css('--ink')||col;x.font='600 '+g.fs+'px Inter, system-ui, sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(d.text||'Text',g.bx+g.bw/2,g.by+g.bh/2+1);x.textAlign='left';x.textBaseline='alphabetic';
      }
      else if(g.type==='img'){
        const rx=Math.min(g.x1,g.x2),ry=Math.min(g.y1,g.y2),rw=Math.abs(g.x2-g.x1),rh=Math.abs(g.y2-g.y1),im=picture(d.src);
        if(im)x.drawImage(im,rx,ry,rw,rh);if(!im||sel||hov)x.strokeRect(rx,ry,rw,rh);
      }
      else if(g.type==='ft'||g.type==='cyc'){
        x.beginPath();for(const [,px] of g.timeLevels){x.moveTo(px,0);x.lineTo(px,H);}x.stroke();
        x.fillStyle=col;x.font='600 12px Inter, system-ui, sans-serif';
        const few=g.type==='ft'||g.timeLevels.length<2||Math.abs(g.timeLevels[1][1]-g.timeLevels[0][1])>=26;   // numbers only while they have room
        if(few)for(const [step,px] of g.timeLevels)x.fillText(String(step),Math.max(3,Math.min(W-36,px+4)),16);
      }
      else if(g.type==='reg'){
        if(g.regUnavailable){
          x.beginPath();for(const px of [g.x1,g.x2]){x.moveTo(px,g.y1-14);x.lineTo(px,g.y1+14);}x.stroke();
          x.fillStyle=col;x.font='600 12px Inter, system-ui, sans-serif';
          x.fillText('Regression needs 3–5,000 loaded bars',Math.max(4,Math.min(W-210,Math.min(g.x1,g.x2)+6)),Math.max(15,g.y1-19));
        }else{
          const a=g.regPath;
          if(a.every(row=>row.every(fin))){
            x.globalAlpha=.11;x.fillStyle=fcol;x.beginPath();a.forEach(([px,,top],i)=>i?x.lineTo(px,top):x.moveTo(px,top));
            for(let i=a.length-1;i>=0;i--)x.lineTo(a[i][0],a[i][3]);
            x.closePath();x.fill();x.globalAlpha=1;
          }
          for(const k of [1,2,3]){
            let previous=false;x.beginPath();
            for(const row of a){if(!fin(row[0])||!fin(row[k])){previous=false;continue;}
              if(previous)x.lineTo(row[0],row[k]);else x.moveTo(row[0],row[k]);previous=true;}
            x.stroke();
          }
        }
      }
      else if (g.type === 'c') { const ex = g.xe != null ? g.xe : g.x2, ey = g.ye != null ? g.ye : g.y2, eyo = g.yeo != null ? g.yeo : g.y2o;
        x.fillStyle = fcol + '18'; x.beginPath(); x.moveTo(g.x1, g.y1); x.lineTo(ex, ey); x.lineTo(ex, eyo); x.lineTo(g.x1, g.y1o); x.closePath(); x.fill();
        x.beginPath(); x.moveTo(g.x1, g.y1); x.lineTo(ex, ey); x.moveTo(g.x1, g.y1o); x.lineTo(ex, eyo); x.stroke();
        x.setLineDash([4, 4]); x.lineWidth = 1; x.beginPath(); x.moveTo(g.x1, (g.y1 + g.y1o) / 2); x.lineTo(ex, (ey + eyo) / 2); x.stroke(); }
      else if(isPosition(d.type))positionPaint(x,cx,d,g,W,H,col,!!sel,!!hov,axis);
      else if (['pr','dr','m'].includes(g.type)) { const rx = Math.min(g.x1, g.x2), ry = Math.min(g.y1, g.y2), rw = Math.abs(g.x2 - g.x1), rh = Math.abs(g.y2 - g.y1), up = d.p2 >= d.p1, mc = g.type === 'dr' ? col : css(up ? '--buy' : '--sell') || col;
        x.fillStyle = mc + '22'; x.fillRect(rx, ry, rw, rh); x.strokeStyle = mc; x.lineWidth = 1; x.beginPath(); x.moveTo(g.x2, g.y1); x.lineTo(g.x2, g.y2); x.moveTo(g.x1, g.y2); x.lineTo(g.x2, g.y2); if (g.type==='dr') { x.moveTo(g.x1,g.y1); x.lineTo(g.x1,g.y2); x.moveTo(g.x1,g.y1); x.lineTo(g.x2,g.y1); } x.stroke();
        const v = view(cx), dd = toChart(d, cx.TZ), nb = BT().barsBetween(v.bars, v.n, v.sec, dd.t1, dd.t2), span = Math.abs(d.t2 - d.t1), dur = span >= 86400 ? `${(span / 86400).toFixed(1)} d` : span >= 3600 ? `${Math.floor(span / 3600)} h ${Math.round(span % 3600 / 60)} m` : `${Math.round(span / 60)} m`;
        const value = BT().drawInfo(d, nb, null, cx.dec()), s = g.type==='m' ? `${value} · ${dur}` : value;
        x.font = '600 12px Inter, system-ui, sans-serif'; const tw = x.measureText(s).width + 10, lx = Math.max(1,Math.min(W-tw-1,rx+rw/2-tw/2)), ly = g.type==='dr'||up ? Math.max(14,ry-6) : Math.min(H-6,ry+rh+20);
        x.fillStyle = mc; x.fillRect(lx, ly - 14, tw, 18); x.fillStyle = '#fff'; x.fillText(s, lx + 5, ly); }
      else if (isVolumeProfile(g.type)) paintAVP(x,cx,d,g,W,H,axis,!!sel);
      else if (g.type === 'w') {
        const result=BT().anchoredVWAP(cx.bars()||[],d.t1+cx.TZ);
        let last=null, previous=-2;
        x.beginPath();
        for(const [i,value] of result.points){
          const px=l2x(cx,i),py=Y(cx,value);
          if(!fin(px)||!fin(py)){previous=-2;continue;}
          if(i===previous+1)x.lineTo(px,py);else x.moveTo(px,py);
          last=[px,py,value];previous=i;
        }
        if(last){
          x.stroke();x.fillStyle=col;x.beginPath();x.arc(last[0],last[1],2,0,Math.PI*2);x.fill();
        }
        const noLine={'no-volume':'no positive volume','before-history':'anchor precedes loaded bars','after-history':'waiting for anchor candle','no-history':'no loaded bars'};
        const title=last?'AVWAP '+cx.fmt(last[2])+' · '+(cx.volumeKind?.()||'feed volume'):'AVWAP unavailable: '+(noLine[result.reason]||'no visible samples');
        const warning=result.skipped&&last?result.skipped+' bar'+(result.skipped===1?'':'s')+' skipped: zero/invalid volume or price':'';
        x.font='600 12px Inter, system-ui, sans-serif';x.fillStyle=col;
        const py=Math.max(warning?28:14,Math.min(H-4,(last?.[1]??g.y1)-7));
        const row=(label,yp)=>{const width=Math.min(W-8,x.measureText(label).width);if(width>0)x.fillText(label,Math.max(4,Math.min(W-width-4,(last?.[0]??g.x1)+6)),yp,width);};
        row(title,warning?py-14:py);if(warning)row(warning,py);
        x.beginPath();x.arc(g.x1,g.y1,3,0,Math.PI*2);x.fill();
      }
      else if (g.type === 'p') { const mm = BT().measuredMove(d), xc = X(cx, mm.t + cx.TZ), y1c = Y(cx, mm.one), y2c = Y(cx, mm.ext); x.beginPath(); x.moveTo(g.x1, g.y1); x.lineTo(g.x2, g.y2); x.stroke();
        if (xc != null && y1c != null) { x.setLineDash([5, 4]); x.beginPath(); x.moveTo(g.x2, g.y2); x.lineTo(xc, y1c); x.stroke(); x.setLineDash([]); x.font = '600 12px Inter, system-ui, sans-serif';
          for (const [yy, pr, nm] of [[y1c, mm.one, '1:1'], [y2c, mm.ext, '1.618']]) { if (yy == null) continue; x.lineWidth = 1; x.beginPath(); x.moveTo(xc - 30, yy); x.lineTo(xc + 30, yy); x.stroke(); x.fillStyle = col; x.fillText(`${nm} ${cx.fmt(pr)}`, xc + 34, yy + 4); } } }
      else if (g.type === 'b') { x.fillStyle = col + '18'; x.fillRect(0, Math.min(g.yt, g.yb), W, Math.abs(g.yb - g.yt)); x.beginPath(); x.moveTo(0, g.y1); x.lineTo(W, g.y1); x.stroke();
        x.setLineDash([4, 4]); x.lineWidth = 1; x.beginPath(); x.moveTo(0, g.yt); x.lineTo(W, g.yt); x.moveTo(0, g.yb); x.lineTo(W, g.yb); x.stroke(); x.setLineDash([]);
        x.font = '600 12px Inter, system-ui, sans-serif'; x.fillStyle = col; x.fillText(`+1 ATR ${cx.fmt(d.price + d.hw)}`, 8, g.yt - 4); x.fillText(`−1 ATR ${cx.fmt(d.price - d.hw)}`, 8, g.yb + 14); x.fillText(`ATR ${cx.fmt(d.hw)}`, 8, g.y1 - 4); }
      else if (g.type === 'x') { x.setLineDash([]); x.font = `600 ${g.fs}px Inter, system-ui, sans-serif`; x.fillStyle = col; x.textBaseline = 'alphabetic'; x.fillText(d.text, g.x1 + 4, g.y1 - 5);
        if (sel || hov) { x.lineWidth = 1; x.strokeRect(g.x1 + 0.5, g.y2 + 0.5, g.x2 - g.x1, g.y1 - g.y2); } }
      else if(g.type==='fibchannel'){
        x.save();x.font='600 '+fibFont(d)+'px system-ui';
        const rows=[...(g.fibChannel||[])].sort((u,v)=>u.a[1]-v.a[1]);
        if(!d.fibNoFill)for(let j=1;j<rows.length;j++){
          const p=rows[j-1],q=rows[j];x.globalAlpha=d.fibOpacity??.12;x.fillStyle=d.fibMono||q.row.color||fcol;
          x.beginPath();x.moveTo(...p.a);x.lineTo(...p.b);x.lineTo(...q.b);x.lineTo(...q.a);x.closePath();x.fill();
        }
        for(const {row,a,b} of rows){
          x.globalAlpha=(row.opacity??d.fibLevels?.opacity??100)/100;x.strokeStyle=d.fibMono||row.color||d.fibLevels?.color||col;
          x.lineWidth=row.width||d.fibLevels?.width||1;x.setLineDash(catalogDash(row.style||d.fibLevels?.style||d.ls));
          x.beginPath();x.moveTo(...a);x.lineTo(...b);x.stroke();
          if(!d.fibNoRatio){
            const label=row.label||String(+(row.r*(d.fibPercent?100:1)).toFixed(8))+(d.fibPercent?'%':''),align=d.fibAlign||(d.fibRight?'right':'left');
            const y=align==='right'?b[1]:align==='center'?(a[1]+b[1])/2:a[1];
            x.globalAlpha=1;x.fillStyle=x.strokeStyle;x.textAlign=align;x.fillText(label,align==='right'?b[0]-4:align==='center'?(a[0]+b[0])/2:a[0]+4,y-4);
          }
        }
        x.restore();
      }
      else if (isFib(g.type)) { const lw = d.fibLevels?.width||x.lineWidth, dash = catalogDash(d.fibLevels?.style||d.ls); x.font = `600 ${fibFont(d)}px Inter, system-ui, sans-serif`;
        if(!d.fibNoFill)for (let k = 0; k + 1 < g.lv.length; k++) { x.globalAlpha = (d.fibOpacity==null?.12:d.fibOpacity)*(k%2?.6:1); x.fillStyle = d.fibMono||g.lv[k][2]||fcol; x.fillRect(g.fx1, Math.min(g.lv[k][1], g.lv[k + 1][1]), g.fx2 - g.fx1, Math.abs(g.lv[k + 1][1] - g.lv[k][1])); }
        x.globalAlpha = 1; for (const [r, yy, lc, style] of g.lv) { x.strokeStyle=d.fibMono||lc||col; x.globalAlpha=(style?.opacity??d.fibLevels?.opacity??100)/100; x.lineWidth = style?.width||lw; x.setLineDash(style?.style==='dot'?[1,3]:style?.style==='dash'?[6,4]:style?.style==='solid'?[]:dash); x.beginPath(); x.moveTo(g.fx1, yy); x.lineTo(g.fx2, yy); x.stroke();
          const pr=BT().fibPrice(d,r),ratio=String(parseFloat((r*(d.fibPercent?100:1)).toFixed(8)))+(d.fibPercent?'%':'');
          const align=d.fibAlign||(d.fibRight?'right':'left'), labelV=d.fibLabelV||'top';
          const separate=d.type==='f'&&(d.fibTextH||d.fibTextV||d.fibNoText);
          const label=[d.fibNoRatio?'':separate?ratio:(style?.label||ratio),d.fibNoPrice?'':(d.fibNoRatio?cx.fmt(pr):'('+cx.fmt(pr)+')')].filter(Boolean).join(' ');
          const lineText=separate&&!d.fibNoText?style?.label:'';
          const textH=d.fibTextH||align,textV=d.fibTextV||labelV;
          const paintLabel=(value,horizontal,vertical,avoid,target)=>{
            if(!value)return;
            const measurement=x.measureText(value), left=Math.max(0,g.fx1)+4,right=Math.max(left,Math.min(W,g.fx2)-measurement.width-4);
            const y=vertical==='middle'?yy+fibFont(d)*.34:vertical==='bottom'?yy+fibFont(d)+2:yy-4;
            const px=horizontal==='right'?right:horizontal==='center'?(left+right)/2:left,py=avoid?y+fibFont(d)+2:y;
            x.fillText(value,px,py);
            if(target&&d.type==='f'&&!d.fibNoText&&!d.lock&&!edit&&i>=0&&document.body.classList.contains('cp')){
              const hit={mk,i,d,r,left:Math.max(0,px-2),right:Math.min(W,px+measurement.width+2),
                top:Math.max(0,py-fibFont(d)-2),bottom:Math.min(H,py+3)};
              if(hit.right>hit.left&&hit.bottom>hit.top)textHits.push(hit);
            }
          };
          x.globalAlpha=1;x.fillStyle=d.fibMono||lc||col;
          paintLabel(label,align,labelV,false,!lineText);paintLabel(lineText,textH,textV,!!label&&textH===align&&textV===labelV,true);
        }
        if(!d.fibNoTrend){x.strokeStyle=d.fibTrend?.color||col;x.globalAlpha=(d.fibTrend?.opacity??100)/100;x.setLineDash(d.fibTrend?.style?catalogDash(d.fibTrend.style):[4,4]); x.lineWidth = d.fibTrend?.width||1; x.beginPath(); x.moveTo(g.x1, g.y1); x.lineTo(g.x2, g.y2); if(g.type==='fe')x.lineTo(g.x3,g.y3); x.stroke();x.globalAlpha=1;} }
      else if (g.type === 'info') {
        x.beginPath();x.moveTo(g.x1,g.y1);x.lineTo(g.x2,g.y2);x.stroke();
        const v=view(cx),dd=toChart(d,cx.TZ),rows=BT().infoLine(d,v.bars,v.n,v.sec,dd.t1,dd.t2,g.angle,cx.dec());
        if(rows.length){
          x.font='600 11px Inter, system-ui, sans-serif';
          const h=rows.length*15+10,w=Math.min(W-8,Math.max(...rows.map(row=>x.measureText(row).width))+16);
          if(w>10&&H>h+8){
            const left=Math.max(4,Math.min(W-w-4,(g.x1+g.x2-w)/2));
            const mid=(g.y1+g.y2)/2,top=Math.max(4,Math.min(H-h-4,mid-h-9>=4?mid-h-9:mid+9));
            x.fillStyle='#151a24';x.fillRect(left,top,w,h);x.lineWidth=1;x.setLineDash([]);x.strokeRect(left+.5,top+.5,w-1,h-1);
            x.fillStyle='#f5f7fd';rows.forEach((row,i)=>x.fillText(row,left+8,top+16+i*15,w-16));
          }
        }
      }
      else if (g.type === 'angle') {
        x.beginPath();x.moveTo(g.x1,g.y1);x.lineTo(g.x2,g.y2);x.stroke();
        if(fin(g.angle)){
          const a=-g.angle*Math.PI/180;
          x.setLineDash([3,3]);x.beginPath();x.moveTo(g.x1,g.y1);x.lineTo(g.x1+42,g.y1);x.stroke();x.setLineDash([]);
          x.beginPath();x.arc(g.x1,g.y1,27,0,a,a<0);x.stroke();
          const label=`${g.angle.toFixed(1)}° on screen`;x.font='600 12px Inter, system-ui, sans-serif';
          const lx=Math.max(4,Math.min(W-x.measureText(label).width-4,g.x1+32)), ly=Math.max(14,Math.min(H-4,g.y1+(g.angle>=0?-10:19)));
          x.fillStyle=col;x.fillText(label,lx,ly);
        } }
      else if (g.type === 'a') { x.beginPath(); x.moveTo(g.x1, g.y1); x.lineTo(g.x2, g.y2); x.stroke(); const an = Math.atan2(g.y2 - g.y1, g.x2 - g.x1), hl = 10 + (d.w || 1) * 2;
        x.setLineDash([]); x.beginPath(); x.moveTo(g.x2, g.y2); x.lineTo(g.x2 - hl * Math.cos(an - 0.45), g.y2 - hl * Math.sin(an - 0.45)); x.lineTo(g.x2 - hl * Math.cos(an + 0.45), g.y2 - hl * Math.sin(an + 0.45)); x.closePath(); x.fillStyle = col; x.fill(); }
      else if (g.type === 'cl') { x.beginPath(); x.moveTo(0, g.y1); x.lineTo(W, g.y1); x.moveTo(g.x1, 0); x.lineTo(g.x1, H); x.stroke(); x.beginPath(); x.arc(g.x1, g.y1, 3, 0, Math.PI * 2); x.fillStyle = col; x.fill(); }
      else if (g.type === 'tri') { x.beginPath(); x.moveTo(g.x1, g.y1); x.lineTo(g.x2, g.y2); x.lineTo(g.x3, g.y3); x.closePath(); x.save(); x.globalAlpha = 0.14; x.fillStyle = fcol; x.fill(); x.restore(); x.stroke(); }
      else if (g.type === 'pf') { const mx = (g.x2 + g.x3) / 2, my = (g.y2 + g.y3) / 2, dx = mx - g.x1, dy = my - g.y1, k = Math.max(W, 1200) / (Math.hypot(dx, dy) || 1);
        x.save(); x.globalAlpha = 0.09; x.fillStyle = fcol; x.beginPath(); x.moveTo(g.x2, g.y2); x.lineTo(g.x2 + dx * k, g.y2 + dy * k); x.lineTo(g.x3 + dx * k, g.y3 + dy * k); x.lineTo(g.x3, g.y3); x.closePath(); x.fill(); x.restore();
        const ray = (px, py) => { x.beginPath(); x.moveTo(px, py); x.lineTo(px + dx * k, py + dy * k); x.stroke(); };
        x.lineWidth = (d.w || 1) + 0.5; ray(g.x1, g.y1); x.lineWidth = d.w || 1; ray(g.x2, g.y2); ray(g.x3, g.y3);
        x.setLineDash([4, 4]); x.lineWidth = 1; x.beginPath(); x.moveTo(g.x2, g.y2); x.lineTo(g.x3, g.y3); x.stroke(); }
      else if (g.type === 'pl') { const lab = cx.fmt(d.p1); x.font = '600 12px Inter, system-ui, sans-serif'; const tw = x.measureText(lab).width + 12; x.setLineDash([]); x.fillStyle = col; x.beginPath(); x.moveTo(g.x1, g.y1); x.lineTo(g.x1 + 6, g.y1 - 6); x.lineTo(g.x1 + 6, g.y1 - 10); x.lineTo(g.x1 + 6 + tw, g.y1 - 10); x.lineTo(g.x1 + 6 + tw, g.y1 - 28); x.lineTo(g.x1 + 6, g.y1 - 28); x.lineTo(g.x1 + 6, g.y1 - 14); x.closePath(); x.fill();
        x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.fillText(lab, g.x1 + 12, g.y1 - 19); x.textBaseline = 'alphabetic'; }
      else if (g.type === 'o') { const rx = Math.min(g.x1, g.x2), ry = Math.min(g.y1, g.y2), rw = Math.abs(g.x2 - g.x1), rh = Math.abs(g.y2 - g.y1); x.fillStyle = fcol + '22'; x.beginPath(); x.ellipse(rx + rw / 2, ry + rh / 2, Math.max(1, rw / 2), Math.max(1, rh / 2), 0, 0, Math.PI * 2); x.fill(); x.stroke(); }
      else if (g.type === 'r') { x.fillStyle = fcol + '22'; const rx = Math.min(g.x1, g.x2), ry = Math.min(g.y1, g.y2), rw = Math.abs(g.x2 - g.x1), rh = Math.abs(g.y2 - g.y1); x.fillRect(rx, ry, rw, rh); x.strokeRect(rx, ry, rw, rh); }
      else { x.beginPath(); x.moveTo(g.xs ?? g.x1, g.ys ?? g.y1); x.lineTo(g.xe ?? g.x2, g.ye ?? g.y2); x.stroke(); }
      x.setLineDash([]);
      if (d.type === 'h' || d.type === 'hr') { const lab = cx.fmt(d.type === 'h' ? d.price : d.p1); const z = upZ(); x.font = `600 ${12 * z}px Inter, system-ui, sans-serif`; const tw = x.measureText(lab).width + 10; x.fillStyle = col; x.fillRect(W - tw - 2, g.y1 - 9 * z, tw, 18 * z); x.fillStyle = '#fff'; x.fillText(lab, W - tw + 3, g.y1 + 4 * z); }
      if (d.alert && (d.type === 'h' || d.type === 'hr' || d.type === 't')) { const z = upZ(); x.font = `600 ${12 * z}px Inter, system-ui, sans-serif`; const s = 'Alert', aw = x.measureText(s).width + 10, pw = d.type === 't' ? 0 : x.measureText(cx.fmt(d.type === 'h' ? d.price : d.p1)).width + 10;
        const ax = d.type === 't' ? Math.min(W - aw - 2, Math.max(g.x1, g.x2) + 6) : W - pw - aw - 6, ay = d.type === 't' ? (g.x2 >= g.x1 ? g.y2 : g.y1) : g.y1;
        x.fillStyle = css('--panel') || '#fff'; x.fillRect(ax, ay - 9 * z, aw, 18 * z); x.strokeStyle = col; x.lineWidth = 1; x.strokeRect(ax + 0.5, ay - 9 * z + .5, aw - 1, 18 * z - 1); x.fillStyle = col; x.textBaseline = 'middle'; x.fillText(s, ax + 5, ay); x.textBaseline = 'alphabetic'; }
      if ((d.lbl || i === -1) && (d.type === 't' || d.type === 'r' || (i === -1 && (d.type === 'a' || d.type === 'f' || d.type === 'c' || d.type === 'p')))) { const v = view(cx), dd = toChart(d, cx.TZ), nb = BT().barsBetween(v.bars, v.n, v.sec, dd.t1, dd.t2), ang = d.type === 't' && i !== -1 ? Math.atan2(-(g.y2 - g.y1), g.x2 - g.x1) * 180 / Math.PI : null, s = BT().drawInfo(d, nb, ang, cx.dec());
        x.font = '600 12px Inter, system-ui, sans-serif'; const tw = x.measureText(s).width + 10, lx = Math.max(g.x1, g.x2) + 6, ly = Math.min(g.y1, g.y2) - 6; x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(lx, ly - 14, tw, 18); x.fillStyle = '#fff'; x.fillText(s, lx + 5, ly); }
      if(smart){if(smart.dead)x.restore();window.CPSmart.paint(x,g,smart,W,d,cx);}
      if (sel || hov) for (const [, px, py] of g.pts) { x.beginPath(); x.arc(px, py, (sel ? 5 : 4) * upZ(), 0, Math.PI * 2); x.fillStyle = sel ? col : css('--panel') || '#fff'; x.fill(); x.strokeStyle = col; x.lineWidth = 1.5; x.stroke(); }
      if (d.lock && sel) { x.font = '12px system-ui'; x.fillStyle = col; x.fillText('🔒', g.x1 + 6, g.y1 - 6); } }
    window.XRZones?.paint(cx,x,d=>geo(cx,d),W,H);
    if (TOOL && cx.ring) { x.beginPath(); x.arc(cx.ring.x, cx.ring.y, 4, 0, Math.PI * 2); x.strokeStyle = css('--accent') || '#2962ff'; x.lineWidth = 1.5; x.stroke(); }
    x.restore(); positionAxis(x,cx,w,H,axis); }
  const paintAll = () => CX.forEach(paint);
  // repaint when a chart's scales move (scroll, zoom, a new candle that rescales, a resize): a cheap key per chart each frame
  (function watch() { let on = false; for (const cx of CX) { if (!cx.visible()) { cx.k = ''; continue; } on = true; let k = ''; const interval=cx.interval?.(); if(cx.drawInterval!==interval){cx.drawInterval=interval;if(LISTCX===cx)listDraw();} try { const r = cx.chart.timeScale().getVisibleLogicalRange(), B = cx.bars() || [], ref = B.length ? B[B.length - 1].close : 0;
        k = [r && r.from.toFixed(3), r && r.to.toFixed(3), Y(cx, ref), Y(cx, ref * 1.01), cx.el.clientWidth, cx.el.clientHeight, B.length, B.at(-1)?.time, B.at(-1)?.open, B.at(-1)?.high, B.at(-1)?.low, B.at(-1)?.volume, cx.sec(), cx.volumeKind?.(), interval].join('|'); } catch (e) {}
      const source=cx.profileSource?.().bars;
      if (k !== cx.k || source!==cx.profilePaintSource) { cx.profilePaintSource=source; cx.k = k; paint(cx); favs(); } } if (on) requestAnimationFrame(watch); else setTimeout(watch, 250); })();   // no chart on screen: four looks a second, not sixty (25 Dec 2026)

  // ---- what is under the pointer ----
  // X Charts on an upright phone draws the page at about half size (html[data-pup], charts-pro.html): a finger's reach and the prices written on lines grow to match
  const upZ = () => (document.documentElement.dataset.pup === '1' ? 1.6 : 1);
  function hitAt(cx, xp, yp) { const mk = mkOf(cx), L = load(mk), touch = matchMedia('(pointer: coarse)').matches, hT = touch ? 22 * upZ() : 9, tol = touch ? 12 * upZ() : 8;
    if (HIDE) return null; const order = L.map((d, i) => i).reverse(); if (SEL && SEL.mk === mk) order.unshift(SEL.i);
    for (const i of order) { const d = L[i]; if (!d||window.CPSmart?.get(cx,d)?.hidden) continue; const part = BT().drawHit(geo(cx, d), xp, yp, tol, hT); if (part) return { mk, i, part }; } return null; }

  // ---- gestures ----
  function place(cx, a) { const mk = mkOf(cx);
    if(window.CPSmart&&Object.hasOwn(window.CPSmart.studyNames,TOOL)){
      const bar=avpBar(cx,a.x),kind=TOOL;
      if(!bar){note('Choose a loaded candle.');return;}
      window.CPSmart.pickStudy(cx,kind,bar.time-cx.TZ,a.p,z=>{LASTCX=cx;commit(mk,z);},note);
      return;
    }
    if(TOOL==='ob'||TOOL==='fvg'){
      const bar=avpBar(cx,a.x),zone=bar&&window.CPSmart?.create(cx,TOOL,bar.time-cx.TZ);
      if(!zone){note(TOOL==='ob'?'Pick a closed impulse with a body of at least 1 ATR that closes beyond the prior opposite candle.':'Pick the first or third candle of a closed three-candle gap.');return;}
      return commit(mk,zone);
    }
    if(TOOL==='avp'){
      const bar=avpBar(cx,a.x);
      if(!bar){note('Select a loaded candle to anchor the volume profile.');return;}
      return commit(mk,{type:'avp',t1:bar.time-cx.TZ});
    } if (TOOL === 'h') return commit(mk, { type: 'h', price: a.p });
    if (TOOL === 'hr') return commit(mk, { type: 'hr', t1: a.t - cx.TZ, p1: a.p }); if (TOOL === 'v') return commit(mk, { type: 'v', t1: a.t - cx.TZ });
    if (TOOL === 'w') return commit(mk, { type: 'w', t1: a.t - cx.TZ, p1: a.p });
    if (TOOL === 'b') { const hw = atrOf(cx); if (!(hw > 0)) { note('Not enough candles for an ATR yet.'); return; } return commit(mk, { type: 'b', price: a.p, hw }); }
    if (TOOL === 'lp' || TOOL === 'sp') { const at = atrOf(cx); if (!(at > 0)) { note('Not enough candles for an ATR yet.'); return; } const sg = TOOL === 'lp' ? 1 : -1;
      return commit(mk, { type: TOOL, t1: a.t - cx.TZ, p1: a.p, t2: a.t - cx.TZ + 24 * (cx.sec() || 3600), p2: a.p + sg * 2 * at, sl: a.p - sg * at }); }
    if (TOOL === 'img') return placePicture(cx, mk, a);
    if (markArrow(TOOL)) return commit(mk,{type:TOOL,t1:a.t-cx.TZ,p1:a.p});
    if (TOOL === 'pl') return commit(mk, { type: 'pl', t1: a.t - cx.TZ, p1: a.p });
    if (TOOL === 'cl') return commit(mk, { type: 'cl', t1: a.t - cx.TZ, p1: a.p });
    if (P3(TOOL)) { const t = a.t - cx.TZ; DRAFT = { mk, d: { type: TOOL, t1: t, p1: a.p, t2: t, p2: a.p, t3: t, p3: a.p, ...(TOOL==='doublecurve'?{t4:t,p4:a.p}:{}) }, cx, stage: 1 }; hint(); return; }
    if (TOOL === 'x') { const t1 = a.t - cx.TZ, p1 = a.p, st = STAY; setTool(null); STAY = st; askText('').then((s) => { if (s) commit(mk, { type: 'x', t1, p1, text: s }); }); return; }
    DRAFT = { mk, d: { type: TOOL, t1: a.t - cx.TZ, p1: a.p, t2: a.t - cx.TZ, p2: a.p }, cx }; hint(); }
  // ATR(14) of the chart's closed candles (Wilder): the ATR band's half width, and the parallel channel's first width
  function atrOf(cx) { const B = cx.bars() || [], n = 14; if (B.length < n + 2) return null; let a = null;
    for (let i = 1; i < B.length - 1; i++) { const b = B[i], tr = Math.max(b.high - b.low, Math.abs(b.high - B[i - 1].close), Math.abs(b.low - B[i - 1].close)); a = a == null ? tr : i <= n ? a + (tr - a) / i : (a * (n - 1) + tr) / n; } return a; }
  async function askText(v) { const s = window.msAsk ? await window.msAsk('Text on the chart', v, { title: v ? 'Edit text' : 'Add text', ok: v ? 'Save' : 'Add', max: 120 }) : prompt('Text on the chart', v);
    return s == null ? null : BT().drawNorm([{ type: 'x', t1: 0, p1: 0, text: s }]).map((o) => o.text)[0] || null; }
  // a callout's words are asked for once its place is known; no words, no callout
  async function commitCall(mk, d) { const cx = LASTCX, st = STAY; DRAFT = null; GES = null; if (cx) lock(cx, false); setTool(null); const s = await askText(''); if (!s) return; LASTCX = cx; d.text = s; commit(mk, d); if (st) setTool('call', true); }
  // ---- a picture on the chart (24 Dec 2026): the file is chosen first, made small on this device (at most 560 px and 60,000
  // characters), then a click places it. It is stored in the drawing, so it goes nowhere the drawings do not go.
  const PICS = new Map(); let PIC = null;
  function picture(src) { let im = PICS.get(src); if (!im) { if (PICS.size > 40) PICS.clear(); im = new Image(); PICS.set(src, im); im.onload = () => paintAll(); im.src = src; } return im.complete && im.naturalWidth ? im : null; }
  async function shrink(file) { const url = URL.createObjectURL(file); try { const im = new Image(); im.src = url; await im.decode(); const w0 = im.naturalWidth, h0 = im.naturalHeight; if (!(w0 > 0 && h0 > 0)) return null;
      for (const side of [560, 400, 280, 180]) { const k = Math.min(1, side / Math.max(w0, h0)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w0 * k)); c.height = Math.max(1, Math.round(h0 * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        for (const q of [0.86, 0.7, 0.5]) { const src = c.toDataURL('image/webp', q); if (BT().picOf(src)) return { src, w: c.width, h: c.height }; } } return null; } catch (e) { return null; } finally { URL.revokeObjectURL(url); } }
  function pickPicture() { const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/png,image/jpeg,image/webp,image/gif'; f.hidden = true; f.id = 'ms-dr-pic'; document.getElementById('ms-dr-pic')?.remove(); document.body.appendChild(f);
    f.addEventListener('cancel', () => { f.remove(); if (TOOL === 'img') setTool(null); });
    f.addEventListener('change', async () => { const file = f.files[0]; f.remove(); PIC = file ? await shrink(file) : null; if (!PIC) { note('That file could not be read as a picture.'); if (TOOL === 'img') setTool(null); return; } if (TOOL === 'img') hint(); });
    f.click(); }
  function placePicture(cx, mk, a) { if (!PIC) { pickPicture(); return; } if (load(mk).filter((d) => d.type === 'img').length >= 3) { note('Three pictures at most on one market. Delete one first.'); setTool(null); return; }
    const { W, H } = size(cx), k = Math.min(1, W * 0.4 / PIC.w, H * 0.4 / PIC.h), x2 = a.x + PIC.w * k, y2 = a.y + PIC.h * k, t1 = T(cx, a.x), p1 = P(cx, a.y), t2 = T(cx, x2), p2 = P(cx, y2); if (![t1, p1, t2, p2].every(fin)) return;
    const src = PIC.src; STAY = false; commit(mk, { type: 'img', t1: t1 - cx.TZ, p1, t2: t2 - cx.TZ, p2, src }); PIC = null; }
  function commit(mk, d, saturn = false) { if (d.type === 'call' && !d.text) { commitCall(mk, d); return; } if (d.type === 'c' && !d.off) { const cx = LASTCX, w2 = cx && atrOf(cx); d.off = w2 > 0 ? -2 * w2 : -(Math.abs(d.p2 - d.p1) || 1) / 2; }
    if(LASTCX&&d.type==='fbt'){const g=geo(LASTCX,d);if(!g||g.fibTimeInvalid){note('Choose different candle times for the start and end of the move.');return;}}
    if(LASTCX&&d.type==='fibchannel'&&!geo(LASTCX,d)?.fibChannel){note('Choose two different candle times and a third point off the base line.');return;}
    if (LASTCX && (d.type==='ft'||d.type==='cyc'||d.type==='reg')) {
      const g=geo(LASTCX,d);
      if(!g||((d.type==='ft'||d.type==='cyc')&&g.x1===g.x2)||(d.type==='reg'&&g.regUnavailable)){
        note(d.type!=='reg'?'Choose two different candle times.':'Choose an interval of 3 to 5,000 loaded candles.');return;
      }
    }
    if(special(d.type)&&LASTCX){
      const g=geo(LASTCX,d), bad=!g||(g.circle?!(g.circle.radius>=2):
        (['flat','disjoint','rotbox','arc','curve','doublecurve','arrowmarker','arrowup','arrowdown','gannfan','gannbox','pitchfan'].includes(d.type)||BT().vertexTool(d.type))?!g.edges:g.median==null);
      if(bad){note('Choose distinct, valid drawing anchors.');return;}
    }
    if(d.type==='info'&&d.t1===d.t2&&d.p1===d.p2){note('Choose a different endpoint for the Info line.');return;}
    const L = load(mk), at = Math.floor(Date.now() / 1000); applySty(d); L.push(Object.assign(d, { at })); if (saturn) rememberSaturn(d); save(mk); DRAFT = null; if (STAY && TOOL) { SEL = null; hint(); } else { SEL = { mk, i: L.length - 1 }; SELC = LASTCX; setTool(null); } paintAll(); bar(); }
  function lock(cx, on) { try { cx.chart.applyOptions({ handleScroll: !on, handleScale: !on }); } catch (e) {} }
  let LASTCX = null, CLIP = null, CLIP_MK = null;
  function finishVertices(closed=false){
    const d=DRAFT;
    if(!d||!BT().vertexTool(d.d.type)||BT().strokeTool(d.d.type)||d.d.vertices.length<2||BT().patternPivots(d.d.type)&&d.d.vertices.length!==BT().patternPivots(d.d.type).length)return false;
    const shape={...d.d};if(closed)shape.closed=true;
    commit(d.mk,shape);return true;
  }
  function freePoint(cx,ev){
    const r=cx.el.getBoundingClientRect(), sz=size(cx), x=Math.max(0,Math.min(sz.W,ev.clientX-r.left)), y=Math.max(0,Math.min(sz.H,ev.clientY-r.top));
    return {x,y};
  }
  function strokeSample(g,ev){
    const a=freePoint(g.cx,ev);
    if(Math.hypot(a.x-g.last.x,a.y-g.last.y)<3)return false;
    const t=T(g.cx,a.x),p=P(g.cx,a.y);
    if(!fin(t)||!fin(p))return false;
    const points=DRAFT.d.vertices, last=points.at(-1), utc=t-g.cx.TZ;
    if(last[0]===utc&&last[1]===p)return false;
    if(points.length>=BT().STROKE_LIMIT)DRAFT.d.vertices=points.filter((_,i)=>i%2===0||i===points.length-1);
    DRAFT.d.vertices.push([utc,p]);g.last=a;return true;
  }
  function endStroke(g,cancelled,ev){
    if(!cancelled&&ev)strokeSample(g,ev);
    const draft=DRAFT;
    GES=null;DRAFT=null;lock(g.cx,false);
    try{if(g.cx.el.hasPointerCapture(g.id))g.cx.el.releasePointerCapture(g.id);}catch(e){}
    if(!cancelled&&draft?.d.vertices.length>=2)commit(draft.mk,draft.d);else {hint();paint(g.cx);}
  }
  // ---- several drawings at once (25 Dec 2026): Ctrl and a click on the chart, or "Select" in the list. They move, take a colour, hide, lock and go together, as one undo step
  const picked = () => (MULTI ? load(MULTI.mk).filter((d) => MULTI.s.has(d)) : []);
  function pick(cx, mk, d) { if (!d) return; if (!MULTI || MULTI.mk !== mk) { const one = SEL && SEL.mk === mk ? load(mk)[SEL.i] : null; MULTI = { mk, cx, s: new Set(one ? [one] : []) }; }
    SEL = null; MULTI.cx = cx; if (MULTI.s.has(d)) MULTI.s.delete(d); else MULTI.s.add(d); if (!MULTI.s.size) MULTI = null; bar(); paintAll(); listDraw(); }
  // one drawing moved by so many pixels; a volume profile stands on candles, so its times go to the nearest one
  function slid(cx, d0, dx, dy) {
    if (d0.type === 'frvp' || d0.type === 'avp') { const at = (t) => { const x = X(cx, t + cx.TZ), b = fin(x) ? avpBar(cx, x + dx) : null; return b ? b.time - cx.TZ : null; }, t1 = at(d0.t1), t2 = d0.type === 'frvp' ? at(d0.t2) : 0; return t1 == null || t2 == null ? null : { ...d0, t1, ...(d0.type === 'frvp' ? { t2 } : {}) }; }
    const fT = (t) => { const x = X(cx, t), r = x == null ? null : T(cx, x + dx); return r == null ? t : r; }, fP = (p) => { const y = Y(cx, p), r = y == null ? null : P(cx, y + dy); return r == null ? p : r; };
    return toUTC(BT().drawMove(toChart(d0, cx.TZ), fT, fP), cx.TZ); }
  function manyBar() { let el = document.getElementById('ms-many'); const L = picked(); if (!L.length || (LPICK && LIST && !LIST.hidden)) { if (el) el.hidden = true; return; }   // the open list has its own buttons
    if (!el) { el = document.createElement('div'); el.id = 'ms-many'; el.className = 'ms-dsel ms-many'; el.setAttribute('role', 'toolbar'); el.setAttribute('aria-label', 'Selected drawings'); el.addEventListener('pointerdown', (e) => e.stopPropagation()); el.addEventListener('click', manyAct); el.addEventListener('change', (e) => { if (e.target.matches('[data-mcc]') && HEX.test(e.target.value)) manyDo((d) => { if (BT().strokeTool(d.type)) delete d.shapeStyle?.lineColor; delete d.col; d.cc = e.target.value.toLowerCase(); }); }); }
    if (el.parentNode !== fsHost()) fsHost().appendChild(el);
    const f = el.contains(document.activeElement) ? [...document.activeElement.attributes].find((q) => /^data-m/.test(q.name)) : null, free = L.some((d) => !d.lock), dis = free ? '' : ' disabled', NM = { draw: 'Accent', up: 'Green', dn: 'Red', gold: 'Gold', ink: 'Ink' };
    el.innerHTML = `<b role="status">${L.length} selected</b><span class="sep"></span>` + CHIP.map((c) => `<button type="button" class="dc" data-mcol="${c}" title="${NM[c]}" aria-label="${NM[c]}" style="--c:${COLS[c].startsWith('--') ? `var(${COLS[c]})` : COLS[c]}"${dis}><i></i></button>`).join('')
      + `<label class="dc dcc" title="Choose any colour"><input type="color" data-mcc aria-label="Choose any colour" value="#2962ff"${dis}></label><span class="sep"></span>`
      + `<button type="button" data-mls${dis}>Dashed</button><button type="button" data-mhd>Hide</button><button type="button" data-mlk>${free ? 'Lock' : 'Unlock'}</button><button type="button" class="del" data-mdel${dis}>Delete</button><button type="button" data-mx>Done</button>`;
    el.hidden = false; const r = MULTI.cx && MULTI.cx.el.getBoundingClientRect(); const ys = L.flatMap((d) => { const g = geo(MULTI.cx, d); return g ? [g.y1, g.y2, g.yt, g.yb, g.ys] : []; }).filter(fin); placeBar(el, MULTI.cx, ys.length ? { y1: Math.min(...ys), y2: Math.max(...ys) } : null, r); if (f) { const b = el.querySelector(`[${f.name}="${f.value}"]`); if (b) b.focus({ preventScroll: true }); } }
  function manyDo(fn, locked) { const L = picked().filter((d) => locked || !d.lock); if (!L.length) return; for (const d of L) { fn(d); d.editedAt = Math.floor(Date.now() / 1000); } save(MULTI.mk); bar(); paintAll(); listDraw(); }
  function manyGone() { if (!MULTI) return; const mk = MULTI.mk, L = load(mk), out = L.filter((d) => MULTI.s.has(d) && !d.lock), stay = MULTI.s.size - out.length; if (!out.length) { note('Locked: unlock them first.'); return; }
    ST[mk] = L.filter((d) => !out.includes(d)); MULTI = null; HOV = null; save(mk); bar(); paintAll(); listDraw(); note(`${out.length} drawing${out.length === 1 ? '' : 's'} deleted${stay ? `, ${stay} locked and kept` : ''}. Undo brings ${out.length === 1 ? 'it' : 'them'} back.`); }
  function manyAct(e) { const b = e.target.closest('button'); if (!b || !MULTI) return; const L = picked();
    if (b.dataset.mcol) manyDo((d) => { if (BT().strokeTool(d.type)) delete d.shapeStyle?.lineColor; delete d.cc; if (b.dataset.mcol === 'draw') delete d.col; else d.col = b.dataset.mcol; });
    else if (b.hasAttribute('data-mls')) { const dash = (d) => (BT().strokeTool(d.type) ? d.shapeStyle?.line || d.ls : d.ls) === 'dash', on = !L.filter((d) => !d.lock).every(dash); manyDo((d) => { if (BT().strokeTool(d.type)) d.shapeStyle = { ...d.shapeStyle, line: on ? 'dash' : 'solid' }; else if (on) d.ls = 'dash'; else delete d.ls; }); }
    else if (b.hasAttribute('data-mhd')) { const n = L.length; for (const d of L) d.hid = true; const mk = MULTI.mk; MULTI = null; HOV = null; save(mk); bar(); paintAll(); listDraw(); note(`${n} hidden. The list "On this chart" shows them again.`); }
    else if (b.hasAttribute('data-mlk')) { const on = L.some((d) => !d.lock); manyDo((d) => { if (on) d.lock = true; else delete d.lock; }, true); }
    else if (b.hasAttribute('data-mdel')) manyGone();
    else if (b.hasAttribute('data-mx')) { MULTI = null; LPICK = false; bar(); paintAll(); listDraw(); } }

  function down(cx, ev) { if(FIB_EDIT||POS_EDIT)return; if (LASTCX !== cx) { LASTCX = cx; if (TOOL) hint(); } if (!BT() || ev.button === 2 || (ev.shiftKey && !(TOOL && DRAFT)) || (ev.ctrlKey && /Mac/.test(navigator.platform || '')) || !cx.visible()) return; let a = pt(cx, ev); if (a.t == null || a.p == null) return;
    { const sz = size(cx); if (a.x > sz.W || a.y > sz.H) return; }   // 17 Dec 2026: a press on the price or time scale is the chart's (rescale), never a drawing's
    if(TOOL==='frvp'){
      const b=avpBar(cx,a.x);
      if(!b){note('Choose a loaded candle for each endpoint.');return;}
      ev.preventDefault();ev.stopPropagation();
      const t=b.time-cx.TZ,mk=mkOf(cx);
      if(DRAFT?.cx===cx&&DRAFT.d.type==='frvp')return commit(mk,{...DRAFT.d,t2:t});
      DRAFT={cx,mk,d:{type:'frvp',t1:t,t2:t}};hint();paint(cx);return;
    }
    if(TOOL&&BT().strokeTool(TOOL)){
      if(GES||ev.button!==0||ev.isPrimary===false)return;
      const p=P(cx,a.y);if(!fin(p))return; // do not magnet-snap freehand prices
      ev.preventDefault();ev.stopPropagation();
      DRAFT={mk:mkOf(cx),cx,d:applySty({type:TOOL,vertices:[[a.t-cx.TZ,p]]})};
      GES={cx,kind:'stroke',id:ev.pointerId,last:{x:a.x,y:a.y}};
      lock(cx,true);try{cx.el.setPointerCapture(ev.pointerId);}catch(e){}hint();return;
    }
    if (TOOL&&BT().vertexTool(TOOL)){
      ev.preventDefault();ev.stopPropagation();
      const p=[a.t-cx.TZ,a.p];
      if(!DRAFT||DRAFT.cx!==cx){DRAFT={mk:mkOf(cx),cx,d:{type:TOOL,vertices:[p]}};hint();paint(cx);return;}
      const vertices=DRAFT.d.vertices,first=vertices[0],last=vertices.at(-1);
      if(TOOL==='polyline'&&vertices.length>=3&&Math.hypot(X(cx,first[0]+cx.TZ)-a.x,Y(cx,first[1])-a.y)<=10){finishVertices(true);return;}
      if(last[0]!==p[0]||last[1]!==p[1])vertices.push(p);
      const pattern=BT().patternPivots(TOOL);
      if(pattern){if(vertices.length===pattern.length)finishVertices();else{hint();paint(cx);}return;}

      if(ev.detail>=2||vertices.length>=BT().VERTEX_LIMIT)finishVertices();else{hint();paint(cx);}
      return;
    }
    if (TOOL) { ev.preventDefault(); ev.stopPropagation(); if (DRAFT && DRAFT.cx === cx) { const dd = DRAFT.d; if (!P3(dd.type)||(special(dd.type)&&DRAFT.stage===1)) a = aligned(cx, dd, a, ev);
        if(dd.type==='doublecurve'){
          const t=a.t-cx.TZ;
          if(DRAFT.stage===1){dd.t2=dd.t3=dd.t4=t;dd.p2=dd.p3=dd.p4=a.p;}
          else if(DRAFT.stage===2){dd.t3=t;dd.p3=a.p;dd.t4=dd.t2;dd.p4=dd.p2;}
          else{dd.t4=t;dd.p4=a.p;return commit(DRAFT.mk,dd);}
          DRAFT.stage++;hint();paint(cx);return;
        }
        if (P3(dd.type) && DRAFT.stage === 1) { dd.t2 = dd.t3 = a.t - cx.TZ; dd.p2 = dd.p3 = a.p; DRAFT.stage = 2; hint(); return; }
        if (P3(dd.type)) { dd.t3 = a.t - cx.TZ; dd.p3 = a.p; return commit(DRAFT.mk, dd); }
        dd.t2 = a.t - cx.TZ; dd.p2 = a.p; return commit(DRAFT.mk, dd); }
      place(cx, a); if (DRAFT && !P3(DRAFT.d.type)) { GES = { cx, kind: 'draft', x0: a.x, y0: a.y }; lock(cx, true); } return; }
    const h = hitAt(cx, a.x, a.y); if (!h) { if (SEL || MULTI) { SEL = null; MULTI = null; bar(); paintAll(); listDraw(); } return; }
    if (ev.ctrlKey || ev.metaKey) { ev.preventDefault(); ev.stopPropagation(); pick(cx, h.mk, load(h.mk)[h.i]); return; }   // Ctrl (or Cmd) and a click: one more drawing in hand, or one fewer
    if (MULTI && MULTI.mk === h.mk && MULTI.s.has(load(h.mk)[h.i])) { ev.preventDefault(); ev.stopPropagation(); const L = load(h.mk); GES = { cx, kind: 'many', a, was: L.map((d, i) => [i, d]).filter(([, d]) => MULTI.s.has(d) && !d.lock).map(([i, d]) => [i, { ...d }]) }; lock(cx, true); return; }
    MULTI = null;
    ev.preventDefault(); ev.stopPropagation(); SEL = { mk: h.mk, i: h.i }; SELC = cx; bar(); const d = load(h.mk)[h.i];
    if (!d.lock) { GES = { cx, kind: h.part === 'body' ? 'move' : 'size', part: h.part, d0: { ...d }, a }; lock(cx, true); } paintAll(); }
  function move(cx, ev) { if (!BT()) return;
    if(GES?.kind==='stroke'){
      if(GES.cx!==cx||GES.id!==ev.pointerId)return;
      if(ev.pointerType==='mouse'&&ev.buttons===0){endStroke(GES,false,ev);return;}
      ev.preventDefault();ev.stopPropagation();if(strokeSample(GES,ev))paint(cx);return;
    }
    if(TOOL==='frvp'&&DRAFT?.cx===cx){
      const r=cx.el.getBoundingClientRect(),b=avpBar(cx,ev.clientX-r.left);
      if(b){DRAFT.d.t2=b.time-cx.TZ;paint(cx);}return;
    }
    if(TOOL&&BT().strokeTool(TOOL))return;
    // a mouse that comes back with no button down let go somewhere else (outside the window: no pointerup reaches the page)
    if (GES && ev.pointerType === 'mouse' && ev.buttons === 0) up(GES.cx);
    let a = pt(cx, ev);
    if (TOOL) { if (HINTCX !== cx && !DRAFT) { LASTCX = cx; hint(); } cx.ring = a.t != null && a.p != null ? { x: X(cx, a.t), y: Y(cx, a.p) } : null; if (DRAFT && DRAFT.cx === cx && a.t != null) { const dd = DRAFT.d; if(dd.type==='info'&&GES&&GES.kind==='draft'&&Math.hypot(a.x-GES.x0,a.y-GES.y0)>6)GES.dragged=true; if (!P3(dd.type)||(special(dd.type)&&DRAFT.stage===1)) a = aligned(cx, dd, a, ev); if(dd.type==='doublecurve'){const stage=DRAFT.stage;dd['t'+(stage+1)]=a.t-cx.TZ;dd['p'+(stage+1)]=a.p;if(stage===1){dd.t3=dd.t4=dd.t2;dd.p3=dd.p4=dd.p2;}} else if (P3(dd.type)) { if (DRAFT.stage === 1) { dd.t2 = a.t - cx.TZ; dd.p2 = a.p; } dd.t3 = a.t - cx.TZ; dd.p3 = a.p; } else { dd.t2 = a.t - cx.TZ; dd.p2 = a.p; } } paint(cx); return; }
    if (GES && GES.cx === cx && GES.kind === 'many') { ev.preventDefault(); if (!MULTI || a.t == null) return; const L = load(MULTI.mk), dx = a.x - GES.a.x, dy = a.y - GES.a.y; if (!GES.moved && Math.hypot(dx, dy) < 3) return; GES.moved = true;
      for (const [i, d0] of GES.was) { const d = slid(cx, d0, dx, dy); if (!d || !L[i]) continue; d.editedAt = Math.floor(Date.now() / 1000); delete d.fired; MULTI.s.delete(L[i]); L[i] = d; MULTI.s.add(d); } paintAll(); return; }
    if (GES && GES.cx === cx) { ev.preventDefault(); const L = load(mkOf(cx)), i = SEL && SEL.i; if (i == null || !L[i] || a.t == null) return;
      const beforeMove=L[i];
      if(GES.d0.type==='frvp'){
        const d=GES.d0;
        if(GES.kind==='size'){
          const b=avpBar(cx,a.x);if(!b)return;
          L[i]=BT().drawResize(d,GES.part,b.time-cx.TZ);
        }else{
          const dx=a.x-GES.a.x,aa=X(cx,d.t1+cx.TZ),bb=X(cx,d.t2+cx.TZ);
          const first=fin(aa)?avpBar(cx,aa+dx):null,last=fin(bb)?avpBar(cx,bb+dx):null;
          if(!first||!last)return;L[i]={...d,t1:first.time-cx.TZ,t2:last.time-cx.TZ};
        }
      }
      else if(GES.d0.type==='avp'){
        const x=GES.kind==='size'?a.x:X(cx,GES.d0.t1+cx.TZ)+a.x-GES.a.x;
        const b=avpBar(cx,x);if(!b)return;
        L[i]={...GES.d0,t1:b.time-cx.TZ};
      }
      else if (GES.kind === 'size') L[i] = BT().drawResize(GES.d0, GES.part, a.t - cx.TZ, a.p);
      else { const dx = a.x - GES.a.x, dy = a.y - GES.a.y, d0 = toChart(GES.d0, cx.TZ);
        const fT = (t) => { const xx = X(cx, t); const r = xx == null ? null : T(cx, xx + dx); return r == null ? t : r; }, fP = (p) => { const yy = Y(cx, p), r = yy == null ? null : P(cx, yy + dy); return r == null ? p : r; };
        let m = BT().drawMove(d0, fT, fP); if (MAG && fin(m.t1)) { const k = fin(m.p1) ? 'p1' : 'price', sp = fin(m[k]) ? snap(cx, m.t1, m[k]) : null; if (sp != null && fin(m[k])) { const dp = sp - m[k]; for (const kk of ['p1', 'p2', 'p3', 'p4', 'price', 'sl']) if (fin(m[kk])) m[kk] += dp; } }
        L[i] = toUTC(m, cx.TZ); }
      window.XRZones?.changed(mkOf(cx),L[i],true,beforeMove); L[i].editedAt = Math.floor(Date.now() / 1000); paintAll(); return; }
    const h = hitAt(cx, a.x, a.y), was = HOV ? HOV.mk + ':' + HOV.i : ''; HOV = h ? { mk: h.mk, i: h.i } : null; cx.el.dataset.dcur = h ? (load(h.mk)[h.i].lock ? 'lock' : h.part === 'body' ? 'move' : 'size') : '';
    if ((HOV ? HOV.mk + ':' + HOV.i : '') !== was) paintAll(); }
  function up(cx) { if (!GES || GES.cx !== cx) return; const g = GES; GES = null; lock(cx, false);
    if (g.kind === 'many') { if (g.moved && MULTI) save(MULTI.mk); bar(); return; }
    if (g.kind === 'draft') { const d = DRAFT && DRAFT.d; if (d && (d.type==='info'?g.dragged:(Math.abs(X(cx, d.t2 + cx.TZ) - g.x0) > 6 || Math.abs(Y(cx, d.p2) - g.y0) > 6))) commit(DRAFT.mk, d); return; }   // press and drag = done; a click waits for the second click
    if(SEL)window.XRZones?.changed(mkOf(cx),load(mkOf(cx))[SEL.i],false);save(mkOf(cx)); bar(); }

  // ---- the strip of tools (in the charts toolbar) and the style bar ----
  const ICON = { cyc:'<path d="M3 4v16M9 4v16M15 4v16M21 4v16"/><path d="M3 12a3 3 0 0 1 6 0a3 3 0 0 0 6 0a3 3 0 0 1 6 0"/>', call:'<path d="M9 3h11v9h-6l-9 8 5-8H9z"/>', img:'<path d="M3 5h18v14H3z"/><path d="M3 16l5-5 4 4 3-3 6 5"/><circle cx="15.5" cy="9" r="1.4"/>', fbt:'<path d="M3 19L10 8M12 3V21M17 3V21M22 3V21"/><circle cx="3" cy="19" r="1"/><circle cx="10" cy="8" r="1"/><circle cx="12" cy="14" r="1"/>', frvp:'<path d="M3 3V21M21 3V21M5 7H16M5 12H19M5 17H13"/>', avp:'<path d="M4 3v18m3-15h10M7 10h13M7 14h8M7 18h5"/>',  fibchannel:'<path d="M3 17L21 5M3 21L21 9M3 13L21 1"/>', info:'<path d="M4 19L20 5M9 8h6M9 12h3"/><circle cx="4" cy="19" r="1.4"/><circle cx="20" cy="5" r="1.4"/>', ft:'<path d="M4 5v14M8 5v14M12 5v14M16 5v14M21 5v14"/><path d="M3 12h19" stroke-dasharray="1.3 2.5"/>', reg:'<path d="M3 17L21 7M3 12L21 2M3 22L21 12"/><circle cx="8" cy="14" r="1.2"/>', fe:'<path d="M4 17l6-10 5 7m3-9h3m-3 5h3m-3 5h3"/><circle cx="4" cy="17" r="1.25"/><circle cx="10" cy="7" r="1.25"/><circle cx="15" cy="14" r="1.25"/>', angle:'<path d="M4 18h16M4 18L19 5M12 18a8 8 0 0 0-2-5"/>', ray:'<path d="M5 18L21 6"/><circle cx="5" cy="18" r="1.6"/><path d="M16 6h5v5"/>', extended:'<path d="M2 20L22 4"/><circle cx="8" cy="15" r="1.4"/><circle cx="16" cy="9" r="1.4"/>', pr:'<path d="M4 6h16M4 18h16M12 7v10m-3-7 3-3 3 3m-6 4 3 3 3-3"/>', dr:'<path d="M5 4v16M19 4v16M6 12h12m-9-3-3 3 3 3m6-6 3 3-3 3"/>', '': '<path d="M6 3l12 9-5.5 1.2L10 19z"/>', t: '<path d="M4.5 18.5L19.5 5.5"/><circle cx="4.5" cy="18.5" r="1.6"/><circle cx="19.5" cy="5.5" r="1.6"/>', h: '<path d="M3 12h18"/>', hr: '<path d="M6 12h15"/><circle cx="5" cy="12" r="1.8"/>', v: '<path d="M12 3v18"/>', r: '<rect x="4" y="6" width="16" height="12" rx="1"/>', o: '<ellipse cx="12" cy="12" rx="8" ry="6"/>', mag: '<path d="M6 4v7a6 6 0 0 0 12 0V4"/><path d="M6 8h3M15 8h3"/>',
    f: '<path d="M3 5h18M3 10h18M3 14h18M3 19h18"/><path d="M5 19L19 5" stroke-dasharray="2 2"/>', a: '<path d="M5 19L18 6"/><path d="M11 6h7v7"/>', x: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
    c: '<path d="M3 15L15 5M9 19L21 9"/>', m: '<rect x="4" y="5" width="16" height="14" rx="1"/><path d="M12 8v8M9 13l3 3 3-3"/>', w: '<path d="M4 18c4-1 5-8 9-9s5 3 7 1"/><circle cx="4" cy="18" r="1.8"/>',
    p: '<path d="M4 18L11 9M11 9l7 4" /><path d="M14 5h6M14 9h6" stroke-dasharray="2 2"/>', b: '<path d="M3 12h18"/><path d="M3 7h18M3 17h18" stroke-dasharray="3 3"/>',
    pf: '<path d="M4 18L20 6M4 10l16-6M10 20L20 12" /><circle cx="4" cy="18" r="1.4"/><circle cx="4" cy="10" r="1.4"/><circle cx="10" cy="20" r="1.4"/>', pl: '<path d="M5 19l4-4h10V5H9v6" /><path d="M9 15l-4 4"/>', cl: '<path d="M3 12h18M12 3v18"/><circle cx="12" cy="12" r="1.6"/>', tri: '<path d="M5 18L12 5l7 13z"/><circle cx="5" cy="18" r="1.4"/><circle cx="12" cy="5" r="1.4"/><circle cx="19" cy="18" r="1.4"/>',
    lp: '<rect x="4" y="4" width="16" height="8" rx="1" opacity=".5"/><rect x="4" y="12" width="16" height="6" rx="1"/>', sp: '<rect x="4" y="6" width="16" height="6" rx="1"/><rect x="4" y="12" width="16" height="8" rx="1" opacity=".5"/>' };
  // the rail's order is its grouping (15 Dec 2026): cursor | lines | shapes | fibonacci, pitchfork, channel, measured move | notes | measuring | positions
  const NAME = {fbt:'Trend-Based Fib Time',frvp:'Fixed Range Volume Profile',fibchannel:'Fib Channel', avp:'Anchored Volume Profile', '': 'Cursor (Esc)', t: 'Trend line (Alt+T)', angle:'Trend angle', info:'Info line', ray:'Trend ray', extended:'Extended line', h: 'Horizontal line (Alt+H)', hr: 'Horizontal ray (Alt+J)', v: 'Vertical line (Alt+V)', cl: 'Cross line: a level and a time in one (Alt+K)', r: 'Box (Alt+R)', tri: 'Triangle (Alt+N)', o: 'Ellipse (Alt+O)', f: 'Fibonacci retracement (Alt+F)', fe:'Trend-based Fibonacci extension', ft:'Fibonacci time zones', reg:'Regression trend', pf: 'Pitchfork: a median line and two parallels (Alt+Y)', c: 'Parallel channel (Alt+C)', p: 'Measured move: 1:1 and 1.618 targets (Alt+P)', a: 'Arrow (Alt+A)', x: 'Text (Alt+X)', pl: 'Price label: a flag that names the price (Alt+Z)', m: 'Price and date range (Alt+G)', pr:'Price range', dr:'Date range', w: 'Anchored VWAP (Alt+W)', b: 'ATR band: the typical move around a price (Alt+B)', lp: 'Long position: entry, stop, target and reward-to-risk (Alt+U)', sp: 'Short position: entry, stop, target and reward-to-risk (Alt+S)' };
  Object.assign(NAME,{cyc:'Time cycles',call:'Callout',img:'Picture'});
  Object.assign(NAME,Object.fromEntries(Object.entries(CATALOG).map(([k,[name]])=>[k,name])));
  if(window.CPSmart){
    Object.assign(NAME,window.CPSmart.studyNames);
    const paths={liq:'M3 6h18M4 19l4-13 5 10 4-10 4 12',session:'M4 4h16v16H4zM4 9h16M9 9v11',prev:'M4 5h16M4 19h16M12 9v6m-3-3 3 3 3-3',opening:'M3 5h18M3 19h18M6 17l4-6 4 2 6-11',breaker:'M2 9h20v6H2zM5 4l9 16 6-10',sd:'M3 3h18v4H3zM3 17h18v4H3zM7 16l9-8'};
    for(const [k,path] of Object.entries(paths))ICON[k]='<path d="'+path+'"/>';
    Object.assign(NAME,{ob:'Order block',fvg:'Fair value gap'});
    ICON.ob='<path d="M3 11h18v8H3zM7 11V5m0 14v3M13 8l6-6m-5 0h5v5"/>';
    ICON.fvg='<path d="M3 15h5v6H3zM16 3h5v6h-5zM3 12h3m3 0h3m3 0h6M5 13v2m13-6v2"/>';
  }
  const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${CATALOG[k]?`<path d="${CATALOG[k][1]}"/>`:ICON[k]}</svg>`;
  function strip() { const host = document.getElementById('ms-dr-bar'); if (!host || host.dataset.done) return; host.dataset.done = '1';
    host.innerHTML = Object.keys(NAME).filter((k)=>(!special(k)&&!['ray','extended','pr','dr','fe','angle','ft','fbt','reg','info','avp','frvp','cyc','call','img'].includes(k))||document.body.classList.contains('cp')).map((k) => `<button type="button" data-dt="${k}" aria-pressed="${k === ''}" title="${NAME[k]}" aria-label="${NAME[k].replace(/ \(.*/, '')}">${svg(k)}</button>`).join('') + `<button type="button" class="dr-mag" data-mag aria-pressed="false" title="Magnet: off (Alt+M)" aria-label="Magnet">${svg('mag')}<small></small></button>`
      + `<button type="button" data-dl title="On this chart: indicators and drawings (Alt+L)" aria-label="On this chart"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/></svg></button>`
      + `<button type="button" data-dh aria-pressed="false" title="Hide all drawings (Alt+Shift+H)" aria-label="Hide all drawings"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path class="dh-x" d="M4 4l16 16"/></svg></button>`
      + `<button type="button" data-ud title="Undo the last change to a drawing or an indicator (Ctrl+Z)" aria-label="Undo" disabled><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg></button>`
      + `<button type="button" data-rd title="Redo (Ctrl+Y)" aria-label="Redo" disabled><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/></svg></button>`;
    host.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || b.hasAttribute('data-draw-family')) return; if (b.dataset.held) { delete b.dataset.held; return; } if (b.hasAttribute('data-mag')) { setMag((MAG + 1) % 3); return; } if (b.hasAttribute('data-dl')) { if (LIST && !LIST.hidden) LIST.hidden = true; else openList(); return; } if (b.hasAttribute('data-dh')) { setHide(!HIDE); return; } if (b.hasAttribute('data-ud')) { back(UNDO, REDO); return; } if (b.hasAttribute('data-rd')) { back(REDO, UNDO); return; } const t = b.dataset.dt; setTool(t && TOOL !== t ? t : null); });
    host.addEventListener('dblclick', (e) => { const b = e.target.closest('button[data-dt]'); if (b && b.dataset.dt) setTool(b.dataset.dt, true); });
    host.addEventListener('contextmenu', (e) => { const b = e.target.closest('button[data-dt]'); if (b && b.dataset.dt) { e.preventDefault(); toggleFav(b.dataset.dt); } });
    let lp = null; host.addEventListener('pointerdown', (e) => { const b = e.target.closest('button[data-dt]'); if (!b || !b.dataset.dt || e.pointerType === 'mouse') return; lp = setTimeout(() => { lp = null; b.dataset.held = '1'; toggleFav(b.dataset.dt); }, 650); });
    const lpx = () => { if (lp) { clearTimeout(lp); lp = null; } }; host.addEventListener('pointerup', lpx); host.addEventListener('pointercancel', lpx); host.addEventListener('pointerleave', lpx);
    setMag(MAG); setTool(null); favMark(); udState(); }
  function setTool(t, stay) { if(GES?.kind==='stroke')endStroke(GES,true); if (t && HIDE) setHide(false); TOOL = t || null; STAY = !!(TOOL && stay); DRAFT = null; if (TOOL) SEL = null; document.documentElement.toggleAttribute('data-drawing', !!TOOL); if (TOOL === 'img') { PIC = null; pickPicture(); }
    document.querySelectorAll('#ms-dr-bar [data-dt]').forEach((b) => { b.setAttribute('aria-pressed', String((b.dataset.dt || null) === TOOL)); b.toggleAttribute('data-stay', STAY && b.dataset.dt === TOOL); });
    CX.forEach((cx) => { cx.ring = null; }); bar(); paintAll(); hint(); favs(); }
  // ---- what to do next (1 Dec 2026, "make the drawing tools easy to use"): while a tool is on, a small bar at the top of the chart
  // names the tool and the next step, with "Keep on" (draw several without picking the tool again; a double-click on the tool does
  // the same) and Cancel (a phone has no Esc). Display only.
  const STEPS = { ...Object.fromEntries(Object.keys(globalThis.CPSmart?.studyNames||{}).map(k=>[k,['a candle to see confirmed levels up to that time']])),ob:['the impulse or its prior opposite candle · 1 ATR body required'],fvg:['the first or third candle of a three-candle gap'],cyc:['the first candle','where the next cycle starts'],call:['the point to talk about','where the words go'],img:['where its top left corner goes'],fbt:['the start of the move (A)','the end of the move (B)','the time projection origin (C)'],frvp:['the first loaded candle','the other loaded candle'],fibchannel:['the start of the base line','the end of the base line','the parallel width point'],avp:['a loaded candle to anchor the profile'],info:['the starting candle and price','the end candle and price'],ft:['the first candle time (0)','the second candle time (1)'],reg:['the start of the candle sample','the end of the candle sample'],fe:['the start of the move (A)','the end of the move (B)','the end of the pullback (C)'],angle:['the first point','the second point to measure the on-screen angle'],ray:['the ray’s starting point','a point in its direction'],extended:['the first line anchor','the second line anchor'],pr:['the first price','the second price'],dr:['the starting date','the ending date'], t: ['where the line starts', 'where it ends'], h: ['a price'], hr: ['where the ray starts'], v: ['a time'], r: ['one corner', 'the opposite corner'], o: ['one corner', 'the opposite corner'], f: ['the start of the move', 'the end of the move'], a: ['the tail', 'where it points'], x: ['where the text goes'],
    c: ['the start of the channel', 'its end (then drag the middle handle for the width)'], m: ['where to measure from', 'where to measure to'], w: ['the candle to start from'], p: ['the start of the move', 'the end of the move'], b: ['a price'], lp: ['your entry price'], sp: ['your entry price'], pf: ['the handle (point 1)', 'the end of the first tine (point 2)', 'the end of the second tine (point 3)'], pl: ['the candle and price to name'], cl: ['the price and time to cross'], tri: ['the first corner', 'the second corner', 'the third corner'] };
  let STAY = false, HINTCX = null;
  function hintText() { if (TOOL === 'img' && !PIC) return 'Choose a picture from this device.'; const st = CATALOG[TOOL]?.[2] || STEPS[TOOL] || [''], two = st.length === 2, touch = matchMedia('(pointer: coarse)').matches, v = touch ? 'Tap' : 'Click';
    if(BT().strokeTool(TOOL))return DRAFT?'Release to finish this stroke.':'Press and drag directly on the chart.';
    const pattern=BT().patternPivots(TOOL);
    if(pattern)return v+' the '+pattern[DRAFT?.d.vertices?.length||0]+' pivot';
    if(DRAFT&&BT().vertexTool(TOOL))return DRAFT.d.vertices.length+' points · '+(TOOL==='polyline'?'tap the start to close or finish open':'add points, then finish');
    return DRAFT ? `${v} ${st[DRAFT.stage] || st[1]}` : `${v} ${st[0]}` + (two ? (touch ? ', or press and drag' : ', or press and drag to the end') : ''); }
  // Short, tool-specific instructions shared by the inline coach and the Tutorial.
  const lesson={
    h:'Mark a price across the whole chart. Drag the line to adjust it.',
    hr:'Start at a candle and extend a price to the right.',
    t:'Join two swing highs or two swing lows to see the slope.',
    ray:'Set the starting point, then aim the line through a second point.',
    extended:'Place two points to extend a line in both directions.',
    angle:'Connect two points. The angle changes when you zoom.',
    info:'Connect two points to read the price change and elapsed time.',
    v:'Mark the time of a candle or an event.',
    cl:'Place a cross at one price and time.',
    c:'Draw the first edge, then drag the centre handle to set the width.',
    reg:'Choose the start and end of a sample to fit a trend and its bands.',
    flat:'Set the sloping edge, then position the flat boundary.',
    disjoint:'Place the reference line, then set the opposite edge.',
    f:'Mark a swing from start to finish to see pullback levels.',
    fe:'Mark the move, then its pullback. Targets project from point three.',
    fibchannel:'Set the baseline, then place the third point to space the levels.',
    ft:'Pick two candles to define the first interval for future time lines.',
    fbt:'Measure the move with two points. Start the projection at the third.',
    gannfan:'Start at a swing and aim the main ray through a second point.',
    gannbox:'Mark opposite corners to divide price and time into a grid.',
    pitchfan:'Mark a pivot, then two turns to spread the projected rays.',
    pf:'Mark three alternating pivots to project the median line.',
    pfi:'Place three turns to draw an inside pitchfork.',
    pfs:'Choose three swings to see a shifted median line.',
    pfm:'Mark three pivots to draw a modified Schiff fork.',
    liq:'Choose a candle, then pick two matching highs or lows from the list.',
    session:'Pick a candle to see completed sessions. Use 15m for half-hour opens.',
    opening:'Choose a candle, then select a high or low from the first trading hour.',
    prev:'Pick a candle to mark a prior day, week or month high or low in UTC.',
    breaker:'Choose a candle to see blocks that broke and switched sides.',
    sd:'Select a candle to find a tight base followed by a strong move.',
    ob:'Select the impulse or the previous opposite candle. The move must close beyond it.',
    fvg:'Choose the first or third closed candle of a three-candle gap.',
    p:'Measure a move between two points to project its size.',
    w:'Start at an important candle to follow its volume-weighted average price.',
    avp:'Start on a candle to see volume by price up to the latest bar.',
    frvp:'Select a start and end candle to measure volume by price in that range.',
    b:'Set a centre price for a band based on the average candle range.',
    cyc:'Choose the first candle and the next cycle start to repeat that spacing.',
    m:'Drag between points for the price change and number of candles.',
    pr:'Choose two prices to measure the vertical move.',
    dr:'Select two dates to measure elapsed time and bars.',
    lp:'Place the entry, then drag the target above and stop below. This draws a plan only.',
    sp:'Place the entry, then drag the target below and stop above. This draws a plan only.',
    r:'Drag between opposite corners to mark a price zone.',
    rotbox:'Set the first edge, then adjust the depth of the rotated box.',
    o:'Drag across the candles you want to circle.',
    circle:'Start at the centre, then set the radius.',
    tri:'Choose three corners to outline a triangle.',
    arc:'Set the endpoints, then the bend of the arc.',
    curve:'Set the endpoints, then pull the curve into shape.',
    doublecurve:'Choose the endpoints and adjust both bends.',
    path:'Add turning points in sequence, then choose Finish.',
    polyline:'Add corners, then return to the start to close the shape.',
    brush:'Hold and drag to sketch. Release to finish.',
    highlighter:'Drag over an area to highlight it without hiding the candles.',
    a:'Start at the tail and finish where the arrow should point.',
    arrowmarker:'Drag from the base to the point of the arrow.',
    arrowup:'Place the arrow below the candle you want to mark.',
    arrowdown:'Place the arrow above the candle you want to mark.',
    xabcd:'Mark five alternating swings from X through A, B, C and D.',
    abcd:'Choose four successive swings to compare two legs.',
    ell5:'Start at wave zero and follow the five swings of an impulse.',
    ellabc:'Start at the correction origin, then mark A, B and C.',
    elltri:'Mark the origin and alternating turns of the triangle.',
    x:'Choose a spot, type a note and confirm.',
    call:'Place the pointer, position the text box, then enter your note.',
    pl:'Place the label at the price you want to display.',
    img:'Choose an image and position its top left corner on the chart.'
  };
  function lessonSteps(k){
    if(BT().strokeTool(k))return ['Hold and drag','Release to finish'];
    const pivots=BT().patternPivots(k);
    if(pivots)return Array.from(pivots).map(p=>'Mark pivot '+p);
    return CATALOG[k]?.[2]||STEPS[k]||[];
  }
  api.lessons=()=>Object.entries(lesson).map(([k,tip])=>({k,tip,name:(NAME[k]||NAMES[k]||k).split(' (')[0],steps:lessonSteps(k)}));
  function coach(el){
    const steps=lessonSteps(TOOL),points=DRAFT?.d.vertices?.length;
    const idx=points||(DRAFT?(DRAFT.stage||1):0);
    const step=Math.min(steps.length,(idx||0)+1);
    el.classList.add('cp-coach');
    el.firstChild.textContent=(NAME[TOOL]||NAMES[TOOL]||TOOL).split(' (')[0];
    const how=el.children[1],tip=document.createElement('small'),next=document.createElement('strong');
    next.textContent=(steps.length>1&&!BT().strokeTool(TOOL)?step+'/'+steps.length+'  ·  ':'')+hintText();
    tip.textContent=lesson[TOOL]||'';
    how.replaceChildren(next,tip);
    let icon=el.querySelector('.cp-coach-icon');
    if(!icon){icon=document.createElement('i');icon.className='cp-coach-icon';el.append(icon);}
    icon.innerHTML=svg(TOOL);
  }

  function hint() { let el = document.getElementById('ms-dhint'); if (!TOOL) { HINTCX = null; if (el) el.hidden = true; return; }
    if (!el) { el = document.createElement('div'); el.id = 'ms-dhint'; el.className = 'ms-dhint'; el.setAttribute('role', 'status'); el.innerHTML = '<b></b><span></span><button type="button" data-k aria-pressed="false" title="Keep this tool on after each drawing">Keep on</button><button type="button" data-x title="Stop drawing (Esc)">Cancel</button><button type="button" data-finish-path hidden>Finish</button>';
      el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if(b.hasAttribute('data-finish-path'))finishVertices(); else if (b.hasAttribute('data-x')) setTool(null); else { STAY = !STAY; setTool(TOOL, STAY); } }); }
    const host = fsHost(); if (el.parentNode !== host) host.appendChild(el);
    const cx = (DRAFT && DRAFT.cx) || (LASTCX && LASTCX.visible() ? LASTCX : CX.find((c) => c.visible())); HINTCX = cx || null; if (!cx) { el.hidden = true; return; }
    el.firstChild.textContent = NAMES[TOOL] || ''; el.children[1].textContent = hintText(); el.children[2].setAttribute('aria-pressed', String(STAY));el.querySelector('[data-finish-path]').hidden=!(DRAFT&&BT().vertexTool(TOOL)&&!BT().strokeTool(TOOL)&&!BT().patternPivots(TOOL)&&DRAFT.d.vertices.length>=2); el.hidden = false;
    if(document.body.classList.contains("cp"))coach(el);
    const r = cx.el.getBoundingClientRect(), w = el.offsetWidth || 260, h = el.offsetHeight || 48;
    const x = Math.max(8, Math.min(innerWidth - w - 8, POS_EDIT ? r.right - w - 8 : r.left + (r.width - w) / 2));
    let y = innerWidth <= 640 ? Math.max(8, r.bottom - h - 40) : Math.max(8, r.top + 8);
    if(document.body.classList.contains('cp')){
      const phone=document.documentElement.dataset.pview==='phone'||innerWidth<=700;
      y=phone?Math.max(58,innerHeight-h-80):Math.max(64,r.top+8);
    }
    // Keep the drawing instruction from obscuring the favourite buttons, including after a drag.
    const fav = document.body.classList.contains('cp') && document.getElementById('ms-favbar');
    if (fav && !fav.hidden) {
      const f = fav.getBoundingClientRect();
      if (x < f.right && x + w > f.left && y < f.bottom + 8 && y + h > f.top - 8) {
        if (f.top - h - 8 >= 8) y = f.top - h - 8;
        else if (f.bottom + h + 8 <= innerHeight) y = f.bottom + 8;
      }
    }
    el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`; }
  addEventListener('resize', () => { if (TOOL) hint(); });
  function setMag(m) { MAG = m; ls.set(MAGK, String(m)); const b = document.querySelector('#ms-dr-bar [data-mag]'); if (!b) return; const w = ['off', 'weak', 'strong'][m];
    b.setAttribute('aria-pressed', String(m > 0)); b.title = `Magnet: ${w} (Alt+M)`; b.querySelector('small').textContent = m ? (m === 1 ? 'W' : 'S') : ''; }
  // where a floating part goes: inside the full-screen element while there is one (it hides everything outside it). The style bar
  // and the menu are MADE on first use, so made in full screen they went to <body> and were never seen (20 Nov 2026).
  // The page's own full screen (a phone without element full screen: #v-charts.ch-fake-fs, fixed over the page) counts too.
  // X Charts's full screen is the whole document: what floats goes into the body, never beside it, or the page's own styles (`body.cp …`) miss it
  const fsHost = () => (document.fullscreenElement !== document.documentElement && document.fullscreenElement) || document.querySelector('#v-charts.ch-fake-fs') || document.body;
  window.msFsHost = fsHost;
  const CHIP = ['draw', 'up', 'dn', 'gold', 'ink'];
  const FILLT = { ...Object.fromEntries(Object.keys(CATALOG).filter(k=>k!=='brush'&&k!=='highlighter'&&!/^ell/.test(k)).map(k=>[k,1])), r: 1, o: 1, call: 1, f: 1, fe: 1, reg: 1, c: 1, pf: 1, tri: 1 };   // the drawings that have a fill of their own colour (d.fc)
  // a tool remembers its last style (15 Dec 2026, owner: "drawing tools must remember their previous settings like colour and width"):
  // the colour, width and dash a member last gave a kind of drawing are the start of the next one of that kind. Kept in this browser.
  const STYK = 'ms-dr-sty'; let STY = {}; try { STY = JSON.parse(ls.get(STYK) || '{}') || {}; } catch (e) { STY = {}; }
  const isPosition=(type)=>type==='lp'||type==='sp';
  const POS_MARKET_KEYS=['posFx','posTick','posPointValue','posLot'];
  const clearPositionContract=(d)=>{if(isPosition(d.type))for(const k of POS_MARKET_KEYS)delete d[k];return d;};
  const positionContract=(cx)=> {
    const spec=cx?.positionContract?.()||{}, dec=cx?.dec?.();
    return spec.tick||!Number.isInteger(dec)?spec:{...spec,tick:10**-dec};
  };
  const fibTransaction=type=>type==='f'||type==='fbt';
  const isFib=type=>fibTransaction(type)||type==='fe'||type==='fibchannel';
  const INFO_LABELS = ['Price change','Percent change','Loaded bars','Elapsed time','On-screen angle'];
  const REG_KEYS=['regSource','regUp','regDn','regHideUp','regHideDn','regLeft','regRight'];
  const FIB_KEYS=['fibTrend','fibLevels','fibMono','fibReverse','fibLog','fibLeft','fibNoPrice','fibNoRatio','fibPercent','fibRight','fibNoFill','fibNoTrend','fibOpacity','fibAlign','fibLabelV','fibTextH','fibTextV','fibNoText','fibFont','fib','ext','fx'];
  const POS_VIS_KEYS=['visibility','visibilityBounds','visibilitySpecial'];
  const removePosVisibility=(style)=>{for(const key of POS_VIS_KEYS)delete style[key];return style;};
  const styOf = (d) => { const o = {}; if(special(d.type)&&d.shapeStyle){o.shapeStyle=BT().catalogStyle(d.shapeStyle);delete o.shapeStyle.text;} if(isFib(d.type))for(const k of FIB_KEYS)if(d[k]!=null)o[k]=k==='fib'?BT().fibRows(d):d[k]; if(d.type==='reg')for(const k of REG_KEYS)if(d[k]!=null)o[k]=d[k]; if(d.type==='info')for(const k of BT().INFO_METRICS)if(d[k]===true)o[k]=true; if(isPosition(d.type)){Object.assign(o,BT().positionInputs(d));if(d.posStyle){o.posStyle=removePosVisibility(BT().positionStyle(d.posStyle));}} if (d.col) o.col = d.col; if (HEX.test(d.cc || '')) o.cc = d.cc; if (HEX.test(d.fc || '')) o.fc = d.fc; if (d.w) o.w = d.w; if (d.ls) o.ls = d.ls; return o; };
  const remember = (d) => { if (!d || !d.type) return; STY[d.type] = styOf(d); if(isPosition(d.type))for(const key of POS_MARKET_KEYS)delete STY[d.type][key]; ls.set(STYK, JSON.stringify(STY)); };
  const applySty = (d) => { const st = STY[d.type]; if (!st || typeof st !== 'object') return d; if (d.col == null && d.cc == null && /^(draw|up|dn|gold|ink)$/.test(st.col || '') && st.col !== 'draw') d.col = st.col; if (d.col == null && d.cc == null && HEX.test(st.cc || '')) d.cc = st.cc; if (d.fc == null && FILLT[d.type] && HEX.test(st.fc || '')) d.fc = st.fc; if (d.w == null && [2, 3].includes(st.w)) d.w = st.w; if (d.ls == null && st.ls === 'dash') d.ls = 'dash'; if(special(d.type)&&st.shapeStyle){d.shapeStyle=BT().catalogStyle(st.shapeStyle);delete d.shapeStyle.text;} if(isFib(d.type))for(const k of FIB_KEYS)if(d[k]==null&&st[k]!=null)d[k]=k==='fib'?BT().fibRows({...st,type:d.type}):k==='fibFont'?fibFont(st):k==='fibAlign'&&!['left','center','right'].includes(st[k])?undefined:st[k]; if(d.type==='reg'){
    if(BT().REG_SOURCES.includes(st.regSource))d.regSource=st.regSource;
    for(const k of ['regUp','regDn'])if(fin(st[k])&&st[k]>=0&&st[k]<=20)d[k]=st[k];
    for(const k of ['regHideUp','regHideDn','regLeft','regRight'])if(st[k]===true)d[k]=true;
  } if(d.type==='info')for(const k of BT().INFO_METRICS)if(st[k]===true)d[k]=true; if ((d.type === 'lp' || d.type === 'sp') && st) { if(d.posStyle==null&&st.posStyle){d.posStyle=removePosVisibility(BT().positionStyle(st.posStyle));} if (d.acc == null && st.acc > 0) d.acc = st.acc; if (d.rp == null && st.rp > 0) d.rp = st.rp; for(const [key,value] of Object.entries(BT().positionInputs(st))) if(d[key]==null&&!POS_MARKET_KEYS.includes(key))d[key]=value; } return d; };
  // favourite tools (15 Dec 2026, owner: "a favourites option for drawing tools"): a right-click (or a long press) on a tool in the rail
  // stars it; the starred tools also stand in a small bar at the foot of the chart, one tap from any chart. Kept in this browser.
  const FAVK = 'ms-dr-fav'; let FAV = []; try { FAV = (JSON.parse(ls.get(FAVK) || '[]') || []).filter((k) => typeof k === 'string' && NAME[k]); } catch (e) { FAV = []; }
  const favMark = () => { document.querySelectorAll('#ms-dr-bar [data-dt]').forEach((b) => { const k = b.dataset.dt, on = !!k && FAV.includes(k); b.toggleAttribute('data-fav', on); const nm = NAME[k] || ''; b.title = k ? nm + (on ? ' · favourite (right-click removes)' : ' · right-click to favourite') : nm; }); };

  api.favourite=(k)=>FAV.includes(k);
  api.toggleFavourite=(k)=>{if(k&&Object.prototype.hasOwnProperty.call(NAME,k))toggleFav(k);return FAV.includes(k);};

  // X Charts keeps a compact cursor at rest. Hover reveals the tray on desktop; the same
  // labelled button is an explicit toggle for keyboard and touch. The shared Desk stays unchanged.
  const favCursor = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path fill="currentColor" d="M6 3v15l4-4 3 6 2-1-3-6 6-1Z"/></svg>';
  function favMotion(el) {
    const cursor = () => el.querySelector('[data-fav-cursor]');
    const tray = () => el.querySelector('.fav-tray');
    const selected = () => tray().querySelector('[aria-pressed="true"]') || cursor();
    const glide = (button = selected()) => {
      const l = el.getBoundingClientRect(), r = button.getBoundingClientRect();
      // Scrollable rows on small screens can hide the active drawing tool; keep the bubble inside.
      const b = r.left < l.left || r.right > l.right ? cursor().getBoundingClientRect() : r;
      el.style.setProperty('--fav-x', Math.round(b.left - l.left - el.clientLeft) + 'px');
      el.style.setProperty('--fav-y', Math.round(b.top - l.top - el.clientTop) + 'px');
      el.style.setProperty('--fav-w', Math.round(b.width) + 'px');
      el.style.setProperty('--fav-h', Math.round(b.height) + 'px');
      el.classList.add('has-glide');
    };
    let hover = false, pinned = false, dismissed = false, dragging = false;
    const sync = (focus = document.activeElement) => {
      const row = tray(), toggle = cursor();
      const open = pinned || dragging || (!dismissed && (hover || row.contains(focus)));
      el.classList.toggle('fav-open', open);
      row.inert = !open;
      toggle.setAttribute('aria-expanded', String(open));
      const focused = open && row.contains(focus) && focus.matches('button[data-dt]:focus-visible') ? focus : null;
      glide(open ? focused || (hover && row.querySelector('button[data-dt]:hover')) || selected() : toggle);
    };
    el.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') { hover = true; dismissed = false; sync(); } });
    el.addEventListener('pointerover', (e) => {
      const b = e.target.closest('button[data-dt], [data-fav-cursor]');
      if (e.pointerType !== 'touch' && b && el.classList.contains('fav-open')) glide(b);
    });
    el.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') { hover = false; dismissed = false; sync(); } });
    el.addEventListener('focusin', (e) => sync(e.target));
    el.addEventListener('focusout', (e) => sync(e.relatedTarget));
    // The rail binds pointer capture in the document's capture phase; leaving its bounds must
    // not collapse the tray during that gesture.
    el.addEventListener('fav-drag', (e) => { dragging = e.detail; sync(); });
    el.addEventListener('scroll', () => sync(), true);
    const close = () => {
      pinned = false; dismissed = true;
      if (tray().contains(document.activeElement)) cursor().focus({ preventScroll: true });
      sync();
    };
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && el.classList.contains('fav-open')) { e.preventDefault(); e.stopPropagation(); close(); }
    });
    el.addEventListener('click', (e) => {
      if (!e.target.closest('[data-fav-cursor]')) return;
      if (pinned || (hover && el.classList.contains('fav-open') && e.detail)) close();
      else { pinned = true; dismissed = false; sync(); }
    });
    document.addEventListener('pointerdown', (e) => { if (pinned && !el.contains(e.target)) close(); }, true);
    return sync;
  }
  function favs() { let el = document.getElementById('ms-favbar');
    if (!FAV.length) { if (el) el.hidden = true; return; }
    if (!el) { el = document.createElement('div'); el.id = 'ms-favbar'; el.className = 'ms-favbar'; el.setAttribute('role', 'toolbar'); el.setAttribute('aria-label', 'Favourite drawing tools'); el.addEventListener('pointerdown', (e) => e.stopPropagation()); el.addEventListener('click', (e) => { const b = e.target.closest('button[data-dt]'); if (b) setTool(TOOL === b.dataset.dt ? null : b.dataset.dt); }); }
    const host = fsHost(); if (el.parentNode !== host) host.appendChild(el);
    const cp = document.body.classList.contains('cp'), signature = JSON.stringify(FAV);
    if (!cp || el.dataset.signature !== signature) {
      el.dataset.signature = signature;
      const tools = `<span class="grip" data-fgrip role="button" tabindex="0" title="Drag to move your favourite tools (double-click: back to the foot of the chart)" aria-label="Move the favourite tools: drag, or use the arrow keys">⋮⋮</span>` + FAV.map((k) => `<button type="button" data-dt="${k}" aria-pressed="${TOOL === k}" title="${NAME[k]}" aria-label="${NAME[k].replace(/ \(.*/, '')}">${svg(k)}</button>`).join('');
      el.innerHTML = cp ? '<span class="fav-glide" aria-hidden="true"></span><button type="button" data-fav-cursor aria-label="Favourite tools" aria-expanded="false" aria-controls="ms-fav-tray" title="Show or hide favourite tools">' + favCursor + '</button><div class="fav-tray" id="ms-fav-tray" inert>' + tools + '</div>' : tools;
      if (cp && !el.favMotion) el.favMotion = favMotion(el);
    }
    el.querySelectorAll('button[data-dt]').forEach(b => b.setAttribute('aria-pressed', String(TOOL === b.dataset.dt)));
    const cx = (LASTCX && LASTCX.visible() ? LASTCX : CX.find((c) => c.visible())); if (!cx || HIDE) { el.hidden = true; return; }
    el.hidden = false;
    // Centre the full tray once and keep its cursor anchored as the pill opens/closes.
    const tray = cp && el.querySelector('.fav-tray'), cursor = cp && el.querySelector('[data-fav-cursor]');
    if (cp) {
      el.style.setProperty('--fav-tray-w', tray.scrollWidth + 'px');
      el.favMotion();
    }
    const r = cx.el.getBoundingClientRect(), h = el.offsetHeight || 40;
    const w = cp ? Math.min(innerWidth - 16, cursor.offsetWidth + tray.scrollWidth + 10) : el.offsetWidth || 120;
    let fx = r.left + (r.width - w) / 2, fy = r.bottom - h - 44; if (FPOS) { fx = r.left + FPOS.px; fy = r.top + FPOS.py; }
    fx = Math.max(8, Math.min(innerWidth - w - 8, fx)); fy = Math.max(8, Math.min(innerHeight - h - 8, fy)); el.style.transform = `translate(${Math.round(fx)}px, ${Math.round(fy)}px)`; el.dataset.x = Math.round(fx); el.dataset.y = Math.round(fy); }
  // the favourites bar can be dragged by its handle (15 Dec 2026, owner: "add the drag feature for fav tools"); kept as an offset inside the chart
  const FPK = 'ms-favbar-pos'; let FPOS = null; try { FPOS = JSON.parse(ls.get(FPK) || 'null'); if (!FPOS || !fin(FPOS.px) || !fin(FPOS.py)) FPOS = null; } catch (e) { FPOS = null; }
  document.addEventListener('pointerdown', (e) => { const gr = e.target.closest && e.target.closest('#ms-favbar [data-fgrip]'); if (!gr) return; const el0 = document.getElementById('ms-favbar'), el = el0; e.preventDefault(); e.stopPropagation();
    if (el.favMotion) el.dispatchEvent(new CustomEvent('fav-drag', { detail: true }));
    const x0 = e.clientX, y0 = e.clientY, ox = +el.dataset.x || 0, oy = +el.dataset.y || 0; try { gr.setPointerCapture(e.pointerId); } catch (x) {}
    const mv = (m) => { const el = document.getElementById('ms-favbar') || el0; if (!el) return; const nx = Math.max(0, Math.min(innerWidth - el.offsetWidth, ox + m.clientX - x0)), ny = Math.max(0, Math.min(innerHeight - el.offsetHeight, oy + m.clientY - y0)); el.style.transform = `translate(${Math.round(nx)}px, ${Math.round(ny)}px)`; el.dataset.x = Math.round(nx); el.dataset.y = Math.round(ny); };
    const up = () => { document.removeEventListener('pointermove', mv, true); document.removeEventListener('pointerup', up, true); document.removeEventListener('pointercancel', up, true); const el = document.getElementById('ms-favbar') || el0; const cx = LASTCX && LASTCX.visible() ? LASTCX : CX.find((c) => c.visible()), r = cx && cx.el.getBoundingClientRect(); if (r) { FPOS = { px: Math.round(+el.dataset.x - r.left), py: Math.round(+el.dataset.y - r.top) }; ls.set(FPK, JSON.stringify(FPOS)); } if (el.favMotion) { el.dispatchEvent(new CustomEvent('fav-drag', { detail: false })); favs(); if (TOOL) hint(); } };
    document.addEventListener('pointermove', mv, true); document.addEventListener('pointerup', up, true); document.addEventListener('pointercancel', up, true); }, true);
  document.addEventListener('dblclick', (e) => { if (e.target.closest && e.target.closest('#ms-favbar [data-fgrip]')) { FPOS = null; ls.set(FPK, 'null'); favs(); } });
  document.addEventListener('keydown', (e) => { if (!(e.target.matches && e.target.matches('#ms-favbar [data-fgrip]')) || !/^Arrow/.test(e.key)) return; e.preventDefault(); const el = document.getElementById('ms-favbar'), cx = LASTCX && LASTCX.visible() ? LASTCX : CX.find((c) => c.visible()), r = cx && cx.el.getBoundingClientRect(); if (!r) return; const st = e.shiftKey ? 40 : 10, dx = e.key === 'ArrowLeft' ? -st : e.key === 'ArrowRight' ? st : 0, dy = e.key === 'ArrowUp' ? -st : e.key === 'ArrowDown' ? st : 0;
    FPOS = { px: Math.round(+el.dataset.x - r.left + dx), py: Math.round(+el.dataset.y - r.top + dy) }; ls.set(FPK, JSON.stringify(FPOS)); favs(); const g = document.querySelector('#ms-favbar [data-fgrip]'); if (g) g.focus({ preventScroll: true }); });
  function toggleFav(k) { if (!k || !NAME[k]) return; const i = FAV.indexOf(k); if (i >= 0) FAV.splice(i, 1); else FAV.push(k); ls.set(FAVK, JSON.stringify(FAV)); favMark(); favs(); note(i >= 0 ? `${NAMES[k]} removed from your favourites.` : `${NAMES[k]} added to your favourites: it stands at the foot of the chart.`); }
  addEventListener('resize', () => favs()); addEventListener('scroll', () => favs(), { passive: true });
  // the exact price of a one-price drawing (horizontal line, ray, ATR band), typed in the style bar (15 Dec 2026)
  const PRICEF = (d) => (d.type === 'h' || d.type === 'b' ? [['price', 'Price']] : d.type === 'hr' || d.type === 'pl' ? [['p1', 'Price']] : d.type === 'lp' || d.type === 'sp' ? [['p1', 'Entry'], ['sl', 'Stop'], ['p2', 'Target']] : []);
  const decOf = () => { const cx = SELC || CX.find((c) => c.visible()); try { const n = cx && cx.dec ? cx.dec() : 2; return n >= 0 && n <= 8 ? n : 2; } catch (e) { return 2; } };
  const priceStr = (d, k) => (k && fin(d[k]) ? (+d[k]).toFixed(decOf()) : '');
  const parsePrice = (v, near) => { const n = window.msNum(v, near); return Number.isFinite(n) && n > 0 ? n : null; };
  let BOPEN = null, BOPENFOR = '';   // which colour palette the style bar has open (line or fill)
  function bar() { if (MULTI && (SEL || TOOL || !picked().length)) MULTI = null; manyBar(); let el = document.getElementById('ms-dsel'); if (!SEL) { if (el) el.hidden = true; return; } const L = load(SEL.mk), d = L[SEL.i]; if (!d) { SEL = null; if (el) el.hidden = true; return; }
    if (!el) { el = document.createElement('div'); el.id = 'ms-dsel'; el.className = 'ms-dsel'; el.setAttribute('role', 'toolbar'); el.setAttribute('aria-label', 'Selected drawing'); fsHost().appendChild(el); el.addEventListener('click', selAct); el.addEventListener('pointerdown', (e) => e.stopPropagation()); el.addEventListener('input', selIn); el.addEventListener('change', selIn); el.addEventListener('keydown', (e) => { if (e.target.matches && e.target.matches('input[data-px]')) { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } else if (e.key === 'Escape') { e.target.value = priceStr(load(SEL.mk)[SEL.i] || {}, e.target.dataset.px); e.target.blur(); } } }); }
    const on = (b) => (b ? ' aria-pressed="true"' : ' aria-pressed="false"');
    const bkey = SEL.mk + ':' + SEL.i; if (BOPENFOR !== bkey) { BOPEN = null; BOPENFOR = bkey; }
    const free=BT().strokeTool(d.type), swidth=free?BT().strokeAppearance(d).width/(d.type==='highlighter'?4:1):(d.w||1);
    const lineC = (free&&BT().strokeAppearance(d).color) || (HEX.test(d.cc || '') ? d.cc : (COLS[d.col || 'draw'].startsWith('--') ? `var(${COLS[d.col || 'draw']})` : COLS[d.col || 'draw'])), fillable = !!FILLT[d.type];
    const sw = (slot, lab, c, auto) => `<button type="button" class="cs" data-slot="${slot}" title="${lab} colour" aria-label="${lab} colour" aria-expanded="${BOPEN === slot}"${d.lock ? ' disabled' : ''}><i${auto ? ' class="auto"' : ''} style="--c:${c}"></i><span>${lab}</span></button>`;
    const preset = (attr) => CHIP.map((c) => `<button type="button" class="dc" ${attr}="${c}" title="${c === 'draw' ? 'Accent' : c === 'up' ? 'Green' : c === 'dn' ? 'Red' : c === 'gold' ? 'Gold' : 'Ink'}" aria-label="${c === 'draw' ? 'Accent' : c === 'up' ? 'Green' : c === 'dn' ? 'Red' : c === 'gold' ? 'Gold' : 'Ink'}" style="--c:${COLS[c].startsWith('--') ? `var(${COLS[c]})` : COLS[c]}"><i></i></button>`).join('');
    const pal = BOPEN === 'line' ? `<div class="pal" role="group" aria-label="Line colour">${preset('data-col')}<label class="dc dcc" title="Choose any colour"><input type="color" data-cc aria-label="Choose any colour" value="${HEX.test(d.cc || '') ? d.cc : '#2962ff'}"></label></div>`
      : BOPEN === 'fill' ? `<div class="pal" role="group" aria-label="Fill colour"><button type="button" class="dc auto" data-fcol="" title="Same as the line" aria-label="Fill: same as the line"><i></i></button>${preset('data-fcol')}<label class="dc dcc" title="Choose any colour"><input type="color" data-fc aria-label="Choose any fill colour" value="${HEX.test(d.fc || '') ? d.fc : '#2962ff'}"></label></div>` : '';
    const ic = (b) => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${b}</svg>`;
    el.innerHTML = `<span class="grip" data-grip role="button" tabindex="0" title="Drag to move this bar (double-click: back to its place)" aria-label="Move the style bar: drag, or use the arrow keys">⋮⋮</span>`
      + (window.CPSmart?.supported(d)&&!d.lock?`<button type="button" data-smart title="Smart drawing"${on(!!d.smart)}>✦ Smart</button>`:'')
      + `<span class="cgrp">${sw('line', 'Line', lineC)}${fillable ? sw('fill', 'Fill', HEX.test(d.fc || '') ? d.fc : 'transparent', !HEX.test(d.fc || '')) : ''}${pal}</span>`
      + `<span class="sep"></span><span class="seg" role="group" aria-label="${d.type === 'x' ? 'Text size' : 'Line width'}">` + (free?[1,2,3,4,5]:[1,2,3]).map((w) => d.type === 'x' ? `<button type="button" data-w="${w}" title="Text size"${on((d.w || 1) === w)}>${['S', 'M', 'L'][w - 1]}</button>` : `<button type="button" data-w="${w}" title="Width ${d.type==='highlighter'?w*4:w} px"${on(swidth === w)}>${w}</button>`).join('') + `</span>`
      + `<button type="button" class="ib" data-ls title="Dashed" aria-label="Dashed"${on((free?d.shapeStyle?.line||d.ls:d.ls) === 'dash')}>${ic('<path d="M3 12h4M10 12h4M17 12h4"/>')}</button>`
      + (d.type === 'f' ? `<button type="button" data-fx title="Add the levels past the second point: -0.272, -0.618, -1 (targets)"${on(d.fx)}>Targets</button>` : '') + (isFib(d.type) ? '<button type="button" data-set title="Edit every Fibonacci level and display setting">Levels</button>' : '') + (['t', 'f', 'fe', 'c'].includes(d.type) ? `<button type="button" class="ib" data-ext title="Extend to the right" aria-label="Extend to the right"${on(d.ext)}>${ic('<path d="M4 12h15M14 7l5 5-5 5"/>')}</button>` : '')
      + (d.type === 'x' || d.type === 'call' ? `<button type="button" data-txt title="Change the words">Edit text</button>` : '')
      + (d.type === 't' || d.type === 'r' ? `<button type="button" data-lbl title="Label: price change, %, bars"${on(d.lbl)}>Label</button>` : '')
      + (PRICEF(d).length ? `<span class="sep"></span>` + PRICEF(d).map(([k, lab]) => `<label class="dpx" title="Type the exact price, then Enter. Arrow keys nudge it (Shift: ten ticks)">${lab} <input type="text" inputmode="decimal" data-px="${k}" aria-label="${lab} price" autocomplete="off" spellcheck="false" value="${priceStr(d, k)}"${d.lock ? ' disabled' : ''}></label>`).join('') : '')
      + (['h', 'hr', 't'].includes(d.type) ? `<button type="button" class="ib" data-alert title="Tell me when price crosses this line (while this page is open)" aria-label="${d.alert ? 'Alert on' : 'Alert'}"${on(d.alert)}>${ic('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0"/>')}</button>` : '')
      + `<span class="sep"></span><span class="acts">`
      + `<button type="button" class="ib" data-set title="Settings: the exact date, time and price of each point, colour, width and dash" aria-label="Settings">${ic('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h0a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5h0a1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v0a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>')}</button>`
      + `<button type="button" class="ib" data-lock title="${d.lock ? 'Unlock' : 'Lock'}" aria-label="${d.lock ? 'Unlock' : 'Lock'}"${on(d.lock)}>${ic(d.lock ? '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>' : '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>')}</button>`
      + (d.type==='r'&&window.XRZones?.ready()?'<button type="button" data-room-share>Share with room</button>':'')
      + `<button type="button" class="ib" data-clone title="Clone" aria-label="Clone">${ic('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>')}</button>`
      + `<button type="button" class="ib del" data-del title="Delete (Del)" aria-label="Delete">${ic('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>')}</button></span>`
      + `<button type="button" class="tpb" data-tpl title="Templates: save this style, or save the drawings of this market and use them later" aria-haspopup="dialog">${ic('<path d="M5 4h14v16l-7-4-7 4z"/>')}<span>Templates</span></button>`;
    el.hidden = false; const cx = SELC && SELC.visible() && mkOf(SELC) === SEL.mk ? SELC : CX.find((c) => c.visible() && mkOf(c) === SEL.mk), g = cx && geo(cx, d), r = cx && cx.el.getBoundingClientRect();
    placeBar(el, cx, g, r); }
  // where the style bar stands (15 Dec 2026, owner: "the bar ... is very annoying, make it a bit far away from the drawing and we should be
  // allowed to move it"): it no longer sits on the drawing. By default it docks in the chart's top strip, or the bottom one when the
  // drawing is there; a drag on its grip puts it anywhere (kept, as an offset inside the chart, in this browser); a double-click on the
  // grip sends it back.
  const POSK = 'ms-dsel-pos'; let BPOS = null; try { BPOS = JSON.parse(ls.get(POSK) || 'null'); if (!BPOS || !fin(BPOS.px) || !fin(BPOS.py)) BPOS = null; } catch (e) { BPOS = null; }
  function placeBar(el, cx, g, r) { const bw = el.offsetWidth || 360, bh = el.offsetHeight || 40; let lx, ty;
    if (!r) { lx = 16; ty = 80; }
    else if (BPOS) { lx = r.left + BPOS.px; ty = r.top + BPOS.py; }
    else { const ys = g ? [g.y1, g.y2, g.yt, g.yb, g.ys, g.y1o, g.y2o].filter(fin) : [], lo = ys.length ? Math.min(...ys) : -1e9, hi = ys.length ? Math.max(...ys) : -1e9, top = 54, bot = r.height - bh - 70;
      lx = r.left + Math.max(8, (r.width - bw) / 2 - 20); ty = r.top + (hi + 28 < top || lo > top + bh + 28 ? top : bot); }
    lx = Math.max(8, Math.min(innerWidth - bw - 8, lx)); ty = Math.max(8, Math.min(innerHeight - bh - 8, ty)); el.style.transform = `translate(${Math.round(lx)}px, ${Math.round(ty)}px)`; el.dataset.x = Math.round(lx); el.dataset.y = Math.round(ty); }
  (function gripWire() { document.addEventListener('pointerdown', (e) => { const gr = e.target.closest && e.target.closest('#ms-dsel [data-grip]'); if (!gr) return; const el0 = document.getElementById('ms-dsel'), el = el0; e.preventDefault(); e.stopPropagation();
      const x0 = e.clientX, y0 = e.clientY, ox = +el.dataset.x || 0, oy = +el.dataset.y || 0; try { gr.setPointerCapture(e.pointerId); } catch (x) {}
      const mv = (m) => { const el = document.getElementById('ms-dsel') || el0; if (!el) return; const bw = el.offsetWidth, bh = el.offsetHeight, nx = Math.max(0, Math.min(innerWidth - bw, ox + m.clientX - x0)), ny = Math.max(0, Math.min(innerHeight - bh, oy + m.clientY - y0)); el.style.transform = `translate(${Math.round(nx)}px, ${Math.round(ny)}px)`; el.dataset.x = Math.round(nx); el.dataset.y = Math.round(ny); };
      const up = () => { document.removeEventListener('pointermove', mv, true); document.removeEventListener('pointerup', up, true); document.removeEventListener('pointercancel', up, true); const el = document.getElementById('ms-dsel') || el0; const cx = SELC && SELC.visible() ? SELC : CX.find((c) => c.visible()), r = cx && cx.el.getBoundingClientRect(); if (r) { BPOS = { px: Math.round((+el.dataset.x) - r.left), py: Math.round((+el.dataset.y) - r.top) }; ls.set(POSK, JSON.stringify(BPOS)); } };
      document.addEventListener('pointermove', mv, true); document.addEventListener('pointerup', up, true); document.addEventListener('pointercancel', up, true); }, true);
    document.addEventListener('dblclick', (e) => { if (e.target.closest && e.target.closest('#ms-dsel [data-grip]')) { BPOS = null; ls.set(POSK, 'null'); bar(); } });
    document.addEventListener('keydown', (e) => { if (!(e.target.matches && e.target.matches('#ms-dsel [data-grip]')) || !/^Arrow/.test(e.key)) return; e.preventDefault(); const el = document.getElementById('ms-dsel'), cx = SELC && SELC.visible() ? SELC : CX.find((c) => c.visible()), r = cx && cx.el.getBoundingClientRect(); if (!r) return; const st = e.shiftKey ? 40 : 10, dx = e.key === 'ArrowLeft' ? -st : e.key === 'ArrowRight' ? st : 0, dy = e.key === 'ArrowUp' ? -st : e.key === 'ArrowDown' ? st : 0;
      BPOS = { px: Math.round((+el.dataset.x) - r.left + dx), py: Math.round((+el.dataset.y) - r.top + dy) }; ls.set(POSK, JSON.stringify(BPOS)); bar(); const gr = document.querySelector('#ms-dsel [data-grip]'); if (gr) gr.focus({ preventScroll: true }); }); })();
  // the colour picker and the price box (15 Dec 2026, owner: "I can't change its colour or manually edit the price"): the colour
  // follows the picker as it moves and is saved when it closes; a price is read on Enter or when the box loses focus
  function selIn(e) { const t = e.target; if (!SEL || !t.matches) return; const mk = SEL.mk, d = load(mk)[SEL.i]; if (!d || d.lock) return;
    if (t.matches('input[data-cc]')) { if (!HEX.test(t.value)) return; d.cc = t.value.toLowerCase(); delete d.col; if(BT().strokeTool(d.type))delete d.shapeStyle?.lineColor; d.editedAt = Math.floor(Date.now() / 1000); paintAll(); if (e.type === 'change') { remember(d); save(mk); BOPEN = null; bar(); } return; }
    if (t.matches('input[data-fc]')) { if (!HEX.test(t.value)) return; d.fc = t.value.toLowerCase(); d.editedAt = Math.floor(Date.now() / 1000); paintAll(); if (e.type === 'change') { remember(d); save(mk); BOPEN = null; bar(); } return; }
    if (t.matches('input[data-px]') && e.type === 'change') { const k = t.dataset.px, v = parsePrice(t.value, window.msNum(priceStr(d, k))); if (!PRICEF(d).some((f) => f[0] === k)) return; if (v == null) { note('Type a price above zero, for example ' + priceStr(d, k) + '.'); t.value = priceStr(d, k); return; }
      if (v !== d[k]) { d[k] = v; delete d.fired; d.editedAt = Math.floor(Date.now() / 1000); save(mk); } bar(); paintAll(); } }
  api.nearby=id=>{
    const cx=CX.find(x=>x.id===id&&x.visible());
    if(!cx||!window.CPSmart)return [];
    const mk=mkOf(cx),rows=[];
    for(const d of load(mk)){
      if(!d.smart||d.hid)continue;
      const s=window.CPSmart.get(cx,d);
      if(!s||s.hidden||s.secondary||s.dead)continue;
      const name=s.mix?s.mix.names.join(' + '):s.prefix||NAMES[d.type]||d.type;
      const detail=s.distance<.01?'At price':s.distance.toFixed(1)+' ATR '+(s.lo>cx.smartBars().at(-1)?.close?'above':'below');
      rows.push({name,detail:cx.fmt(s.lo)+' · '+detail,distance:s.distance,open:()=>smartOpen(cx,mk,d)});
    }
    return rows.sort((a,b)=>a.distance-b.distance);
  };
  function smartOpen(cx,mk,d){
    if(!cx||!d||d.lock||!window.CPSmart?.supported(d))return;
    window.CPSmart.open(cx,d,load(mk),BT().positionMetrics(d,positionContract(cx)),value=>{
      if(!load(mk).includes(d)||d.lock||mkOf(cx)!==mk)return;
      if(value)d.smart=value;else delete d.smart;
      save(mk);paintAll();bar();
    });
  }
  function selAct(e) { const b = e.target.closest('button'); if (!b || !SEL) return; const mk = SEL.mk, L = load(mk), d = L[SEL.i]; if (!d) return; if(b.hasAttribute('data-room-share')){window.XRZones?.share(mk,d);return;}
    if(b.hasAttribute('data-smart'))return smartOpen(SELC?.visible()&&mkOf(SELC)===mk?SELC:CX.find(c=>c.visible()&&mkOf(c)===mk),mk,d);
    if (b.dataset.slot) { BOPEN = BOPEN === b.dataset.slot ? null : b.dataset.slot; bar(); return; }
    if (b.hasAttribute('data-tpl')) { openTpl(b); return; }
    if (b.hasAttribute('data-fcol')) { const c = b.dataset.fcol; if (!c) delete d.fc; else { const v = COLS[c] && (COLS[c].startsWith('--') ? css(COLS[c]) : COLS[c]); if (HEX.test(v || '')) d.fc = v.toLowerCase(); } BOPEN = null; }
    else if (b.dataset.col) { if(BT().strokeTool(d.type))delete d.shapeStyle?.lineColor; delete d.cc; if (b.dataset.col === 'draw') delete d.col; else d.col = b.dataset.col; BOPEN = null; }
    else if (b.dataset.w) { if(BT().strokeTool(d.type)) d.shapeStyle={...d.shapeStyle,width:+b.dataset.w}; else if (+b.dataset.w === 1) delete d.w; else d.w = +b.dataset.w; }
    else if (b.hasAttribute('data-ls')) { if(BT().strokeTool(d.type)) d.shapeStyle={...d.shapeStyle,line:(d.shapeStyle?.line||d.ls)==='dash'?'solid':'dash'}; else if (d.ls) delete d.ls; else d.ls = 'dash'; }
    else if (b.hasAttribute('data-fx')) { if(Array.isArray(d.fib)){openSettings(mk,SEL.i);return;} if (d.fx) delete d.fx; else d.fx = true; remember(d); }
    else if (b.hasAttribute('data-ext')) { if (d.ext) delete d.ext; else d.ext = true; }
    else if (b.hasAttribute('data-lbl')) { if (d.lbl) delete d.lbl; else d.lbl = true; }
    else if (b.hasAttribute('data-set')) { openSettings(mk, SEL.i); return; }
    else if (b.hasAttribute('data-lock')) { if (d.lock) delete d.lock; else d.lock = true; }
    else if (b.hasAttribute('data-alert')) { if (d.alert) { delete d.alert; note('Alert off.'); } else { d.alert = true; delete d.fired; note('Alert on: you are told when price crosses this line while this page is open. A level line also reaches your phone when notifications are on (Profile).'); try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {}); } catch (x) {} } }
    else if (b.hasAttribute('data-clone')) { const c = { ...d }; delete c.lock; for (const k of ['p1', 'p2', 'p3', 'price', 'sl']) if (fin(c[k])) c[k] *= 1.002; c.at = Math.floor(Date.now() / 1000); L.push(c); SEL = { mk, i: L.length - 1 }; }
    else if (b.hasAttribute('data-del')) { remove(mk, SEL.i); return; }
    else if (b.hasAttribute('data-txt')) { const i = SEL.i; askText(d.text).then((s) => { if (s && L[i] === d) { d.text = s; d.editedAt = Math.floor(Date.now() / 1000); save(mk); bar(); paintAll(); } }); return; }
    if (b.dataset.col || b.dataset.w || b.hasAttribute('data-ls') || b.hasAttribute('data-fcol')) remember(d);
    save(mk); bar(); paintAll(); }
  function remove(mk, i) { const L = load(mk), d = L[i]; if (!d) return false; if (d.lock) { note('Locked: unlock it first.'); return false; } L.splice(i, 1); save(mk); SEL = null; HOV = null; bar(); paintAll(); return true; }
  const note = (s) => { if (window.msToast) try { window.msToast(s); return; } catch (e) {} const n = document.getElementById('ms-dr-note'); if (n) { n.textContent = s; clearTimeout(n._t); n._t = setTimeout(() => { n.textContent = ''; }, 2500); } };

  // ---- templates and drawing sets (15 Dec 2026, owner: "we can save the drawings and use the template later like TradingView").
  // A template is a drawing's style (colour, fill, width, dash; a position's account and risk) kept under a name, applied to any drawing
  // later. A drawing set is every drawing of a market kept under a name, added back to any chart later. Both stay in this browser.
  const TPK = 'ms-tpl', SETK = 'ms-sets', jlist = (k) => { try { const a = JSON.parse(ls.get(k) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  let TPLS = [], SETS = [];
  function readTpl() { TPLS = jlist(TPK).filter((t) => t && typeof t.n === 'string' && t.s && typeof t.s === 'object').slice(0, 40); SETS = jlist(SETK).filter((t) => t && typeof t.n === 'string' && Array.isArray(t.s)).slice(0, 30); }
  readTpl();
  const tpSave = () => { ls.set(TPK, JSON.stringify(TPLS)); ls.set(SETK, JSON.stringify(SETS)); };
  const tpName = async (label, v, ok) => { const s = window.msAsk ? await window.msAsk(label, v, { title: label, ok, max: 40 }) : prompt(label, v); const n = String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, 40); return n || null; };
  function applyTpl(d, s, type) { delete d.col; delete d.cc; delete d.fc; delete d.w; delete d.ls;
    if (/^(up|dn|gold|ink)$/.test(s.col || '')) d.col = s.col; if (HEX.test(s.cc || '')) d.cc = s.cc.toLowerCase(); if (FILLT[d.type] && HEX.test(s.fc || '')) d.fc = s.fc.toLowerCase();
    if ([2, 3].includes(s.w)) d.w = s.w; if (s.ls === 'dash') d.ls = 'dash';
    if (isPosition(d.type)) {
      for(const key of ['acc','rp','posMode','posCash','posLot','posLeverage','posPointValue','posPrecision','posCurrency','posFx','posTick'])if(type===d.type)delete d[key];
      const next=BT().positionInputs(s);for(const key of POS_MARKET_KEYS)delete next[key];Object.assign(d,next);
      if(isPosition(type)){
        const prior=BT().positionStyle(d.posStyle);
        const style=removePosVisibility(BT().positionStyle(s.posStyle));
        for(const key of POS_VIS_KEYS)if(Object.hasOwn(prior,key))style[key]=prior[key];
        if(Object.keys(style).length)d.posStyle=style;else delete d.posStyle;
      }
    }
    if(type===d.type){
      if(special(type)){const previousText=d.shapeStyle?.text;delete d.shapeStyle;const v=BT().catalogStyle(s.shapeStyle);delete v.text;if(previousText)v.text=previousText;if(Object.keys(v).length)d.shapeStyle=v;}
      const keys=isFib(type)?FIB_KEYS:type==='reg'?REG_KEYS:type==='info'?BT().INFO_METRICS:[];
      const shape=BT().drawNorm([{...s,type,t1:0,t2:1,t3:2,p1:1,p2:2,p3:3}])[0]||{};
      for(const key of keys){delete d[key]; if(shape[key]!=null)d[key]=shape[key];}
    }
    d.editedAt = Math.floor(Date.now() / 1000); }
  let TPL = null, TPLA = null;
  const tpSwatch = (s) => { const c = HEX.test(s.cc || '') ? s.cc : (s.col && COLS[s.col] ? (COLS[s.col].startsWith('--') ? `var(${COLS[s.col]})` : COLS[s.col]) : 'var(--accent)'); return `<i style="--c:${c}"></i>`; };
  const tpNote = (t) => [NAMES[t.ty] || '', t.s.w ? t.s.w + ' px' : '', t.s.ls === 'dash' ? 'dashed' : '', HEX.test(t.s.fc || '') ? 'filled' : ''].filter(Boolean).join(' · ');
  function tpDraw() { if (!TPL || TPL.hidden) return; const cx = LASTCX || CX.find((c) => c.visible()), mk = cx ? mkOf(cx) : null, n = mk ? load(mk).length : 0, d = SEL ? load(SEL.mk)[SEL.i] : null;
    TPL.innerHTML = `<div class="dl-h"><b>Templates</b><span>kept with your charts</span><button type="button" class="dl-ic" data-x aria-label="Close">✕</button></div>`
      + `<h4>Style</h4>` + (d ? `<button type="button" class="tp-add" data-tp="savestyle">Save this ${esc((NAMES[d.type] || 'drawing').toLowerCase())}'s style…</button>` : `<p class="dl-e">Select a drawing to save its style or to apply a template to it.</p>`)
      + (TPLS.length ? `<ul class="tp-l">${TPLS.map((t, i) => `<li><button type="button" class="tp-go" data-tp="apply" data-i="${i}"${d && !d.lock ? '' : ' disabled'} title="${d ? 'Apply to the selected drawing' : 'Select a drawing first'}"><span class="tp-sw">${tpSwatch(t.s)}</span><b>${esc(t.n)}</b><small>${esc(tpNote(t))}</small></button><button type="button" class="tp-rm" data-tp="rmtpl" data-i="${i}" aria-label="Delete the template ${esc(t.n)}">✕</button></li>`).join('')}</ul>` : `<p class="dl-e">No templates yet.</p>`)
      + `<h4>Drawing sets</h4><button type="button" class="tp-add" data-tp="saveset"${n ? '' : ' disabled'}>Save the ${n} drawing${n === 1 ? '' : 's'} on ${esc(String(mk || '').toUpperCase())}…</button>`
      + (SETS.length ? `<ul class="tp-l">${SETS.map((t, i) => `<li><button type="button" class="tp-go" data-tp="addset" data-i="${i}"${mk ? '' : ' disabled'} title="Add these drawings to this chart"><b>${esc(t.n)}</b><small>${t.s.length} drawing${t.s.length === 1 ? '' : 's'} · ${esc(String(t.mk || '').toUpperCase())}</small></button><button type="button" class="tp-rm" data-tp="rmset" data-i="${i}" aria-label="Delete the set ${esc(t.n)}">✕</button></li>`).join('')}</ul>` : `<p class="dl-e">No sets yet. A set keeps every drawing of a market so you can bring them back on any chart.</p>`); }
  function openTpl(anchor) { if (!TPL) { TPL = document.createElement('div'); TPL.id = 'ms-tpl'; TPL.className = 'ms-tpl'; TPL.setAttribute('role', 'dialog'); TPL.setAttribute('aria-label', 'Drawing templates');
      TPL.addEventListener('pointerdown', (e) => e.stopPropagation());
      TPL.addEventListener('click', async (e) => { const b = e.target.closest('button'); if (!b) return; if (b.hasAttribute('data-x')) { TPL.hidden = true; return; }
        const k = b.dataset.tp, i = +b.dataset.i, cx = LASTCX || CX.find((c) => c.visible()), mk = cx ? mkOf(cx) : null;
        if (k === 'savestyle') { const d = SEL && load(SEL.mk)[SEL.i]; if (!d) return; const n = await tpName('Template name', (NAMES[d.type] || 'Style'), 'Save'); if (!n) return; TPLS = TPLS.filter((t) => t.n !== n); TPLS.unshift({ n, ty: d.type, s: clearPositionContract({type:d.type,...styOf(d)}) }); TPLS = TPLS.slice(0, 40); tpSave(); note('Template saved: ' + n); }
        else if (k === 'apply') { const t = TPLS[i], d = SEL && load(SEL.mk)[SEL.i]; if (!t || !d || d.lock) return; applyTpl(d, t.s, t.ty); remember(d); save(SEL.mk); bar(); paintAll(); note('Applied: ' + t.n); }
        else if (k === 'rmtpl') { TPLS.splice(i, 1); tpSave(); }
        else if (k === 'saveset') { if (!mk) return; const L = load(mk).slice(0, 300); if (!L.length) return; const n = await tpName('Name this set of drawings', String(mk).toUpperCase() + ' drawings', 'Save'); if (!n) return; SETS = SETS.filter((t) => t.n !== n); SETS.unshift({ n, mk, at: Math.floor(Date.now() / 1000), s: L.map((d) => { const c = { ...d }; delete c.alert; delete c.fired; delete c.lock; return c; }) }); SETS = SETS.slice(0, 30); tpSave(); note('Saved ' + L.length + ' drawing' + (L.length === 1 ? '' : 's') + ': ' + n); }
        else if (k === 'addset') { const t = SETS[i]; if (!t || !mk) return; const L = load(mk), add = BT().drawNorm(t.s), at = Math.floor(Date.now() / 1000); if (L.length + add.length > 400) { note('That would pass 400 drawings on this market: delete some first.'); return; } for (const d of add) L.push(Object.assign(mk===t.mk?d:clearPositionContract(d), { at })); save(mk); paintAll(); bar(); note('Added ' + add.length + ' drawing' + (add.length === 1 ? '' : 's') + ' from ' + t.n + '.'); }
        else if (k === 'rmset') { SETS.splice(i, 1); tpSave(); }
        tpDraw(); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && TPL && !TPL.hidden) { TPL.hidden = true; e.stopPropagation(); } }, true); }
    if (TPL.parentNode !== fsHost()) fsHost().appendChild(TPL); TPLA = anchor || null; TPL.hidden = false; tpDraw();
    const r = anchor && anchor.getBoundingClientRect(), w = TPL.offsetWidth || 320, h = TPL.offsetHeight || 300;
    let x = r ? r.right - w : (innerWidth - w) / 2, y = r ? r.bottom + 8 : 80; if (r && y + h > innerHeight - 8) y = Math.max(8, r.top - h - 8);
    x = Math.max(8, Math.min(innerWidth - w - 8, x)); y = Math.max(8, Math.min(innerHeight - h - 8, y)); TPL.style.left = Math.round(x) + 'px'; TPL.style.top = Math.round(y) + 'px'; }
  window.msDrawTemplates = () => openTpl(null);

  // ---- the settings dialog of a drawing (15 Dec 2026, from the audit against TradingView): the exact date, time and price of every point, colour, width and dash.
  // It changes the drawing as each field is left; times are UTC (what is stored), prices are the chart's own.
  const SETF = (d) => { const T = d.type;
    if(T==='frvp')return [{l:'First endpoint',t:'t1'},{l:'Second endpoint',t:'t2'}];
    if (T === 'h' || T === 'b') return [{ l: 'Price', p: 'price' }]; if (T === 'v'||T==='avp') return [{ l: T==='avp'?'Anchor':'Time', t: 't1' }];
    if (T === 'hr' || T === 'w' || T === 'pl' || T === 'cl' || T === 'x') return [{ l: 'Point', t: 't1', p: 'p1' }];
    if(T==='call')return [{l:'Point',t:'t1',p:'p1'},{l:'Words',t:'t2',p:'p2'}];
    if(T==='ft'||T==='cyc'||T==='reg')return [{l:'First candle',t:'t1'},{l:'Second candle',t:'t2'}];
    if(T==='fibchannel')return [{l:'Base start (A)',t:'t1',p:'p1'},{l:'Base end (B)',t:'t2',p:'p2'},{l:'Width point (C)',t:'t3',p:'p3'}];
    if(T==='fbt')return [{l:'Move start (A)',t:'t1',p:'p1'},{l:'Move end (B)',t:'t2',p:'p2'},{l:'Projection origin (C)',t:'t3',p:'p3'}];
    if (T === 'fe') return [{ l: 'Move start (A)', t: 't1', p: 'p1' }, { l: 'Move end (B)', t: 't2', p: 'p2' }, { l: 'Pullback end (C)', t: 't3', p: 'p3' }];
    if (T === 'dr') return [{ l: 'From date', t: 't1', p: 'p1' }, { l: 'To date', t: 't2' }];
    if (T === 'tri') return [{ l: 'Corner 1', t: 't1', p: 'p1' }, { l: 'Corner 2', t: 't2', p: 'p2' }, { l: 'Corner 3', t: 't3', p: 'p3' }];
    if(T==='flat')return [{l:'Sloped edge start',t:'t1',p:'p1'},{l:'Sloped edge end',t:'t2',p:'p2'},{l:'Flat boundary',p:'p3'}];
    if(markArrow(T))return [{l:'Anchor',t:'t1',p:'p1'}];
    if(T==='disjoint'||T==='rotbox')return [{l:'Point 1',t:'t1',p:'p1'},{l:'Point 2',t:'t2',p:'p2'},{l:T==='rotbox'?'Width anchor':'Second line start',t:'t3',p:'p3'}];
    if(BT().strokeTool(T))return [0,d.vertices.length-1].map(i=>({l:i?'End':'Start',t:'vertexT'+i,p:'vertexP'+i}));
    if(BT().vertexTool(T))return d.vertices.map((_,i)=>({l:BT().patternPivots(T)[i]||'Point '+(i+1),t:'vertexT'+i,p:'vertexP'+i}));
    if(T==='doublecurve')return [{l:'Start',t:'t1',p:'p1'},{l:'End',t:'t2',p:'p2'},{l:'First bend control',t:'t3',p:'p3'},{l:'Second bend control',t:'t4',p:'p4'}];
    if(T==='arc'||T==='curve')return [{l:'Start',t:'t1',p:'p1'},{l:'End',t:'t2',p:'p2'},{l:T==='arc'?'Arc point':'Bend control',t:'t3',p:'p3'}];
    if(T==='circle')return [{l:'Centre',t:'t1',p:'p1'},{l:'Radius anchor',t:'t2',p:'p2'}];
    if(T==='pitchfan')return [{l:'Trend origin',t:'t1',p:'p1'},{l:'Trend extreme',t:'t2',p:'p2'},{l:'Correction extreme',t:'t3',p:'p3'}];
    if (BT().FORK_TYPES.includes(T)) return [{ l: 'Handle', t: 't1', p: 'p1' }, { l: 'Tine 1', t: 't2', p: 'p2' }, { l: 'Tine 2', t: 't3', p: 'p3' }];
    if (T === 'lp' || T === 'sp') return [{ l: 'Entry', t: 't1', p: 'p1' }, { l: 'Target', p: 'p2' }, { l: 'Stop', p: 'sl' }, { l: 'Right edge', t: 't2' }];
    return [{ l: 'Start', t: 't1', p: 'p1' }, { l: 'End', t: 't2', p: 'p2' }]; };
  function coord(d,key,value){
    const match=/^vertex([TP])(\d+)$/.exec(key);
    if(!match){if(value!==undefined)d[key]=value;return d[key];}
    const row=d.vertices[+match[2]],index=match[1]==='T'?0:1;
    if(value!==undefined)d.vertices=d.vertices.map((q,i)=>i===+match[2]?q.map((v,k)=>k===index?value:v):q);
    return value===undefined?row[index]:value;
  }
  const fmtUTC = t => {const iso=new Date(t*1000).toISOString();return iso.slice(0,iso.slice(17,19)==='00'?16:19).replace('T',' ');};
  const parseT = v => {
    const m=/^\s*(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?\s*$/.exec(String(v||''));
    if(!m)return null;
    const raw=m[1]+'-'+m[2]+'-'+m[3]+'T'+m[4]+':'+m[5]+':'+(m[6]||'00'),t=Date.parse(raw+'Z');
    return Number.isFinite(t)&&new Date(t).toISOString().slice(0,19)===raw?t/1000:null;
  };
  let SETD = null, SETBARS = null, FIB_EDIT = null, POS_EDIT = null;
  const FIB_OPTIONS=[['fibReverse','Reverse'],['fibLog','Logarithmic levels'],['fibLeft','Extend left'],['fibNoPrice','Hide prices'],['fibNoRatio','Hide ratios'],['fibPercent','Percent labels'],['fibNoFill','No background'],['fibNoTrend','Hide trend line']];
  function infoPanel(d,locked){
    const controls=BT().INFO_METRICS.map((key,i)=>'<label><input type="checkbox" data-info="'+key+'"'+(d[key]?'':' checked')+locked+'> '+INFO_LABELS[i]+'</label>').join('');
    return '<section class="fib-config"><h3>Info line metrics</h3><div class="fib-options">'+controls+'</div><p class="fine">The angle depends on chart zoom and scale. Bar counts require both points to be inside loaded history.</p></section>';
  }
  const POS_COLOR=[['lineColor','Lines colour'],['targetColor','Target colour'],['stopColor','Stop colour'],['textColor','Text colour']];
  const POS_NUMBER=[['targetOpacity','Target opacity (%)',0,100],['stopOpacity','Stop opacity (%)',0,100],['fontSize','Stats text size',8,24]];
  const POS_CHECKS=[['compact','Compact stats'],['hideRisk','Hide stop stats'],['hideReward','Hide target stats'],['hideSize','Hide quantity'],['hideRatio','Hide reward/risk'],['hideOutcome','Hide simulated price result']];
  const POS_INFO_LABELS=['Target price','Target percent','Target ticks','Target amount','Stop price','Stop percent','Stop ticks','Stop amount','Simulated open P/L','Simulated closed P/L','Quantity','Reward/risk'];
  const POS_MODES=[['priceLabels','Price-axis labels'],['stats','Stats labels']];
  function posStylePanel(d,locked,visibility=false){
    const st={...BT().POSSTYLE_DEFAULTS,...d.posStyle};
    const sel=(key,label)=>'<label>'+label+' <select data-posstyle="'+key+'"'+locked+'>'+[['always','Always'],['active',key==='stats'?'Only when selected':'When selected or hovered'],['off','Off']].map(([val,name])=>'<option value="'+val+'"'+(st[key]===val?' selected':'')+'>'+name+'</option>').join('')+'</select></label>';
    if(visibility){
      const title=key=>key[0].toUpperCase()+key.slice(1);
      const bounds=BT().POS_VISIBILITY.map(key=>{
        const cap=BT().POS_VISIBILITY_MAX[key], range=st.visibilityBounds?.[key]||[1,cap],label=title(key);
        const on=!st.visibility||st.visibility.includes(key), dim=on?'':' disabled';
        return '<div class="pos-vrow" data-pos-vis-row="'+key+'"><label><input type="checkbox" data-pos-vis="'+key+'"'+(on?' checked':'')+locked+'> '+label+'</label>'+
          '<div><input type="number" aria-label="'+label+' minimum" inputmode="numeric" step="1" min="1" max="'+cap+'" data-pos-vis-bound="min" value="'+range[0]+'"'+(locked||dim)+'>'+
          '<span aria-hidden="true">–</span><input type="number" aria-label="'+label+' maximum" inputmode="numeric" step="1" min="1" max="'+cap+'" data-pos-vis-bound="max" value="'+range[1]+'"'+(locked||dim)+'></div></div>';
      }).join('');
      const special=key=>'<div class="pos-vrow"><label><input type="checkbox" data-pos-vis-special="'+key+'"'+(!st.visibilitySpecial||st.visibilitySpecial.includes(key)?' checked':'')+locked+'> '+title(key)+'</label></div>';
      return '<section class="fib-config pos-settings pos-visibility"><div class="pos-vis-table">'+special('ticks')+bounds+special('ranges')+
        '</div><p class="fine">Bounds are inclusive. Annual charts count as 12 months. Tick and range preferences are saved, but X Charts does not offer these chart types. Hidden drawings remain editable in the list On this chart.</p></section>';
    }
    return '<section class="fib-config pos-settings"><h3>Style</h3><div class="fib-options">'+
      POS_COLOR.map(([key,label])=>'<label>'+label+' <input type="color" data-posstyle="'+key+'" value="'+(st[key]||(HEX.test(colOf(d))?colOf(d):'#2962ff'))+'"'+locked+'></label>').join('')+
      POS_NUMBER.map(([key,label,min,max])=>'<label>'+label+' <input type="number" min="'+min+'" max="'+max+'" step="1" data-posstyle="'+key+'" value="'+st[key]+'"'+locked+'></label>').join('')+
      POS_MODES.map(([key,label])=>sel(key,label)).join('')+
      POS_CHECKS.map(([key,label])=>'<label><input type="checkbox" data-posstyle="'+key+'"'+(st[key]?' checked':'')+locked+'> '+label+'</label>').join('')+
      '</div><fieldset class="fib-config"><legend>Info stats</legend><div class="fib-options">'+
      BT().POS_STAT_FIELDS.map((key,i)=>'<label><input type="checkbox" data-posstyle="info:'+key+'"'+
        ((st.info?.[key]??(!st.compact||!/(Tick|Amount)$/.test(key)))?' checked':'')+locked+'> '+POS_INFO_LABELS[i]+'</label>').join('')+
      '</div></fieldset></section>';
  }
  function fibPanel(d,locked){
    const rows=BT().fibRows(d);
    const options=(values,current)=>values.map(([value,label])=>`<option value="${value}"${current===value?' selected':''}>${label}</option>`).join('');
    return `<section class="fib-config"><h3>Fibonacci levels</h3>
      ${d.type==='fe'?'<p class="fine">Levels project the move from A to B from pullback end C. Logarithmic levels project price ratios and require all three prices above zero.</p>':''}
      <div class="fib-options">${(d.type==='fibchannel'?[...FIB_OPTIONS,['ext','Extend right']]:FIB_OPTIONS).filter(([k])=>d.type!=='fibchannel'||!['fibLog','fibNoPrice','fibNoTrend'].includes(k)).map(([k,label])=>`<label><input type="checkbox" data-fopt="${k}"${d[k]?' checked':''}${locked}> ${label}</label>`).join('')}</div>
      <div class="fib-options"><label>Background opacity (%) <input type="number" min="0" max="100" data-fopt="fibOpacity" value="${Math.round(100*(d.fibOpacity??.12))}"${locked}></label>
        <label>Label size <input type="number" min="8" max="24" data-fopt="fibFont" value="${fibFont(d)}"${locked}></label>
        <label>Label alignment <select data-fopt="fibAlign"${locked}>${options([['left','Left'],['center','Center'],['right','Right']],d.fibAlign||(d.fibRight?'right':'left'))}</select></label></div>
      <div class="fib-rows">${rows.map((v,i)=>`<div class="fib-row">
        <input type="checkbox" data-frow="on" data-fi="${i}" aria-label="Enable level ${i}"${v.on?' checked':''}${locked}>
        <input type="number" step="any" min="-1000" max="1000" data-frow="r" data-fi="${i}" aria-label="Level ${i}" value="${v.r}"${locked}>
        <input type="color" data-frow="color" data-fi="${i}" aria-label="Level ${i} colour" value="${v.color||(HEX.test(colOf(d))?colOf(d):'#2962ff')}"${locked}>
        <input type="text" maxlength="60" placeholder="Auto label" data-frow="label" data-fi="${i}" aria-label="Level ${i} label" value="${esc(v.label)}"${locked}>
        <select data-frow="width" data-fi="${i}" aria-label="Level ${i} width"${locked}>${options([['','Auto width'],...Array.from({length:5},(_,i)=>[String(i+1),(i+1)+' px'])],v.width?String(v.width):'')}</select>
        <select data-frow="style" data-fi="${i}" aria-label="Level ${i} style"${locked}>${options([['','Auto line'],['solid','Solid'],['dash','Dashed'],['dot','Dotted']],v.style||'')}</select>
        <button type="button" data-fremove="${i}" aria-label="Remove level ${i}"${locked}>×</button></div>`).join('')}</div>
      <div class="fib-actions"><button type="button" data-fadd${locked}>+ Add level</button><button type="button" data-freset${locked}>Reset defaults</button><button type="button" data-fremember${locked}>Save as default</button></div></section>`;
  }

  function regressionPanel(d,locked){
    const source=d.regSource||'close', options=BT().REG_SOURCES.map(key=>`<option value="${key}"${source===key?' selected':''}>${key.toUpperCase()}</option>`).join('');
    const toggle=(key,label)=>`<label><input type="checkbox" data-reg="${key}"${d[key]?' checked':''}${locked}> ${label}</label>`;
    return `<section class="fib-config"><h3>Regression channel</h3>
      <p class="fine">Least squares on selected loaded candles. Bands show multiples of residual standard deviation.</p>
      <div class="fib-options"><label>Price source <select data-reg="regSource"${locked}>${options}</select></label>
      <label>Upper deviations <input type="number" step="0.1" min="0" max="20" data-reg="regUp" value="${d.regUp??2}"${locked}></label>
      <label>Lower deviations <input type="number" step="0.1" min="0" max="20" data-reg="regDn" value="${d.regDn??2}"${locked}></label></div>
      <div class="fib-options">${toggle('regHideUp','Hide upper band')}${toggle('regHideDn','Hide lower band')}${toggle('regLeft','Extend left')}${toggle('regRight','Extend right')}</div></section>`;
  }

  function positionInputsPanel(d,locked,cx){
    const escv=(v)=>esc(String(v)), contract=positionContract(cx), m=BT().positionMetrics(d,contract), quote=contract.quoteCurrency;
    const input=(key,value,extra='')=>`<input type="number" step="any" data-pos-input="${key}" value="${escv(value??'')}" ${extra}${locked}>`;
    const box=(key,label,value,extra='')=>`<label>${label}${input(key,value,extra)}</label>`;
    const currencies=[...new Set([d.posCurrency,quote,'USD','EUR','GBP','JPY','CHF','CAD','AUD','NZD'].filter(Boolean))];
    const currency=`<select aria-label="Account currency" data-pos-input="posCurrency"${locked}><option value="">Default${quote?' ('+escv(quote)+')':''}</option>${currencies.map(code=>`<option value="${escv(code)}"${code===d.posCurrency?' selected':''}>${escv(code)}</option>`).join('')}</select>`;
    const precision=`<label>Qty precision<select data-pos-input="posPrecision"${locked}><option value="">Default</option>${Array.from({length:9},(_,i)=>`<option value="${i}"${d.posPrecision===i?' selected':''}>${i}</option>`).join('')}</select></label>`;
    const tick=(d.posTick??contract.tick)?'min="1"':'disabled title="Instrument tick size is unavailable"';
    return `<section class="fib-config pos-settings" data-position-inputs>
      <div class="position-fields">
      <div class="position-pair"><label>Account size<input type="text" inputmode="decimal" data-ss="acc" value="${d.acc??10000}" aria-label="Account size, for the position size"${locked}></label>${currency}</div>
      ${box('posLot','Lot size',d.posLot??1,'min="0.000001"')}
      <div class="position-pair">${d.posMode==='cash'?box('posCash','Risk',d.posCash??100,'min="0.000001"'):`<label>Risk<input type="text" inputmode="decimal" data-ss="rp" value="${d.rp??1}" aria-label="Share of the account risked"${locked}></label>`}<select aria-label="Risk type" data-pos-input="posMode"${locked}><option value="percent">%</option><option value="cash"${d.posMode==='cash'?' selected':''}>Amount</option></select></div>
      ${box('p1','Entry price',d.p1,'min="0.000000001"')}
      ${box('posLeverage','Leverage',d.posLeverage,'min="0.01" placeholder="No limit"')}
      <h3>Profit level</h3>${box('targetTicks','Profit ticks',m?.targetTicks,tick)}${box('p2','Profit price',d.p2,'min="0.000000001"')}
      <h3>Stop level</h3>${box('stopTicks','Stop ticks',m?.stopTicks,tick)}${box('sl','Stop price',d.sl,'min="0.000000001"')}
      ${precision}
      </div><details><summary>Contract and currency details</summary><div class="position-fields">
      ${box('posPointValue','Point value',d.posPointValue??1,'min="0.000001"')}
      ${box('posTick','Tick size override',d.posTick,`min="0.000000001" placeholder="${contract.tick??''}"`)}
      ${box('posFx','Quote → account rate',d.posFx,`min="0.000000001" placeholder="${contract.rateTo&&d.posCurrency&&d.posCurrency!==quote?'Latest rate':'Same currency'}"`)}
      </div><p class="fine">Check your broker's contract size. When the account currency differs, ${contract.rateTo?'the latest market rate is used unless you type your own':'enter the conversion rate'}. This drawing never sends an order.</p></details>
      <p class="fine" data-pos-preview aria-live="polite">${esc(positionSummary(d,cx))}</p></section>`;
  }
  function positionDialog(d,locked,coords,cx){
    const panels=[['inputs','Inputs',positionInputsPanel(d,locked,cx)+'<details><summary>Chart anchors</summary>'+coords+'</details>'],['style','Style',posStylePanel(d,locked)],['visibility','Visibility',posStylePanel(d,locked,true)]];
    const templates=TPLS.map((t,i)=>isPosition(t.ty)?'<option value="'+i+'">'+esc(t.n)+'</option>':'').join('');
    return '<div class="catalog-tabs" role="tablist" aria-label="Position settings sections">'+panels.map(([key,label],i)=>
      '<button type="button" id="drawing-tab-'+key+'" data-catalog-tab="'+key+'" role="tab" aria-controls="drawing-panel-'+key+'" aria-selected="'+(i===0)+'" tabindex="'+(i?-1:0)+'">'+label+'</button>').join('')+
      '</div>'+panels.map(([key,,body],i)=>'<div id="drawing-panel-'+key+'" data-catalog-panel="'+key+'" role="tabpanel" aria-labelledby="drawing-tab-'+key+'"'+(i?' hidden':'')+'>'+body+'</div>').join('')+
      '<div class="pos-footer"><label>Template <select data-pos-template'+locked+(templates?'':' disabled')+'><option value="">'+(templates?'Choose…':'No saved templates')+'</option>'+templates+'</select></label><div><button type="button" data-x>Cancel</button><button type="button" data-pos-ok'+locked+'>OK</button></div></div>';
  }
  function closePositionSettings(){
    POS_EDIT=null;SETD.hidden=true;paintAll();
  }
  function savePositionSettings(){
    const x=POS_EDIT;if(!x)return;
    const list=load(x.mk);
    if(list[x.i]!==x.original||JSON.stringify(x.original)!==x.snapshot||x.original.lock||!x.cx?.visible()||mkOf(x.cx)!==x.mk||x.cx.sec()!==x.seconds){
      closePositionSettings();note('The drawing or chart changed. Open its settings again.');return;
    }
    if(!BT().positionMetrics(x.draft,positionContract(x.cx))){note('Place target and stop on the correct sides of entry.');return;}
    if(JSON.stringify(x.draft)!==x.snapshot){x.draft.editedAt=Math.floor(Date.now()/1000);list[x.i]=x.draft;remember(x.draft);save(x.mk);}
    closePositionSettings();bar();
  }
  function positionSummary(d,cx){
    const m=BT().positionMetrics(d,positionContract(cx));
    if(!m)return 'Place target and stop on the correct sides of entry.';
    if(m.qty==null)return (positionContract(cx).rateTo?'The conversion rate is loading. ':'')+'Enter a quote-to-account conversion rate to show size and balances.';
    const money=(v)=>v.toLocaleString(undefined,{maximumFractionDigits:2})+(m.currency?' '+m.currency:'');
    const TL=window.TradeLab,mk=cx?.market?.(),c=TL&&mk?TL.cost({mk,side:d.type==='sp'?'sell':'buy',entry:d.p1,stop:d.sl,risk:m.loss}):null,real=c?' · '+TL.costLine(c,!m.currency||m.currency==='USD'?'$':m.currency+' '):'';
    return `Qty ${m.qty.toFixed(m.precision)} · Reward/risk ${m.rr.toFixed(2)} · At target ${money(m.targetBalance)} · At stop ${money(m.stopBalance)}`+(m.capped?` · Leverage ${d.posLeverage} limits the size: ${money(m.loss)} at risk, not ${money(m.riskBudget)}`:'')+real;
  }
  function drawingVisibilityPanel(d,cx,locked){
    const options=cx?.intervals?.()||[];
    if(!options.length)return '';
    const hidden=new Set(d.hideOnIntervals||[]), groups=[...new Set(options.map(t=>t.g))], count=options.filter(t=>hidden.has(t.id)).length;
    const rows=groups.map(group=>'<fieldset><legend>'+esc(group)+'</legend><div>'+
      options.filter(t=>t.g===group).map(t=>'<label><input type="checkbox" data-draw-interval="'+esc(t.id)+'"'+(hidden.has(t.id)?'':' checked')+locked+'> '+esc(t.id)+'</label>').join('')+'</div></fieldset>').join('');
    return '<details class="fib-config draw-visibility"'+(hidden.has(cx.interval?.())?' open':'')+'><summary>Visibility <span data-visibility-count>'+count+' hidden</span></summary><p class="fine">Uncheck a timeframe to hide only this drawing. You can reopen it from the drawings list.</p>'+rows+'</details>';
  }

  function catalogPanel(d,locked){
    const st={...BT().CATALOG_DEFAULTS,width:d.w||1,line:d.ls||'solid',...(d.type==='path'?{markerEnd:true}:{}),...d.shapeStyle};
    const channel=BT().CHANNEL_TYPES.includes(d.type),fork=BT().FORK_TYPES.includes(d.type),free=BT().strokeTool(d.type);
    if(free){const app=BT().strokeAppearance(d);st.width=app.width/(d.type==='highlighter'?4:1);st.opacity=app.opacity*100;st.lineColor=app.color||st.lineColor||d.cc;}
    const color=(key,label,value)=>'<label>'+label+' <input type="color" aria-label="'+label+'" data-catalog="'+key+'" value="'+(HEX.test(value||'')?value:'#2962ff')+'"'+locked+'></label>';
    const num=(key,label,min,max)=>'<label>'+label+' <input type="number" aria-label="'+label+'" data-catalog="'+key+'" min="'+min+'" max="'+max+'" value="'+st[key]+'"'+locked+'></label>';
    const check=(key,label)=>'<label><input type="checkbox" data-catalog="'+key+'"'+(st[key]?' checked':'')+locked+'> '+label+'</label>';
    const opts=(pairs,value)=>pairs.map(([v,label])=>'<option value="'+v+'"'+(v===value?' selected':'')+'>'+label+'</option>').join('');
    const select=(key,label,pairs,value=st[key])=>'<label>'+label+' <select data-catalog="'+key+'"'+locked+'>'+opts(pairs,value)+'</select></label>';
    const lines=[['solid','Solid'],['dash','Dashed'],['dot','Dotted']];
    const stroke=color('lineColor',fork?'Median colour':'Line colour',st.lineColor||d.cc)+num('width',d.type==='highlighter'?'Marker width (1–5)':'Width',1,5)+
      num('opacity','Line opacity (%)',0,100)+select('line','Line style',lines);
    const fill=check('fill','Background')+color('fillColor','Fill colour',st.fillColor||d.fc)+num('fillOpacity','Fill opacity (%)',0,100);
    const prices=channel?'<section class="fib-config"><h3>Prices</h3><div class="fib-options">'+check('showPrices','Show prices')+
      color('priceColor','Price text colour',st.priceColor)+color('priceBg','Price label background',st.priceBg||'#151a24')+
      num('priceFont','Price text size',8,24)+check('priceBold','Bold prices')+check('priceItalic','Italic prices')+'</div></section>':'';
    const text=(channel||markArrow(d.type)||d.type==='arrowmarker')?'<section class="fib-config"><h3>Text</h3><div class="fib-options"><label>Label <input data-catalog="text" maxlength="120" value="'+esc(st.text)+'"'+locked+'></label>'+
      color('textColor','Text colour',st.textColor)+num('textFont','Text size',8,24)+(channel?select('textAlign','Alignment',[['left','Left'],['center','Centre'],['right','Right']]):'')+check('textBold','Bold text')+
      check('textItalic','Italic text')+'</div></section>':'';
    if(d.type==='gannbox'){
      const box=BT().gannBoxStyle(d.shapeStyle?.gannBox);
      const checkBox=(k,label)=>'<label><input type="checkbox" data-gann-box="'+k+'"'+(box[k]?' checked':'')+locked+'> '+label+'</label>';
      const field=(type,k,name,value,index,range='')=>'<input type="'+type+'" aria-label="'+name+'" data-gann-box="'+k+'"'+(index==null?'':' data-gann-index="'+index+'"')+(type==='checkbox'?(value?' checked':''):' value="'+value+'"')+range+locked+'>';
      const levels=axis=>'<fieldset class="fib-config"><legend>'+axis[0].toUpperCase()+axis.slice(1)+' levels</legend><table class="dp"><thead><tr><th>Show</th><th>Ratio</th><th>Colour</th><th>Opacity</th></tr></thead><tbody>'+box[axis].map((v,i)=>{
        const name=axis+' level '+(i+1);
        return '<tr><td>'+field('checkbox',axis+':on','Show '+name,v.on,i)+'</td><td>'+field('number',axis+':ratio','Ratio for '+name,v.ratio,i,' min=".001" max=".999" step="any"')+'</td><td>'+field('color',axis+':color','Colour for '+name,v.color,i)+'</td><td>'+field('number',axis+':opacity','Opacity for '+name,v.opacity,i,' min="0" max="100" step="1"')+'</td></tr>';
      }).join('')+'</tbody></table></fieldset>';
      return {style:'<section class="fib-config"><p class="fine">Two opposite corners set independent time and price ranges. Time levels divide displayed candle spacing; price levels divide the actual price range. Reverse reflects level fractions around the box centre.</p><div class="fib-options">'+color('lineColor','Outline colour',st.lineColor)+check('oneColor','Use one colour')+
        [['left','Left labels'],['right','Right labels'],['top','Top labels'],['bottom','Bottom labels'],['angles','Corner diagonals'],['reverse','Reverse levels']].map(([k,label])=>checkBox(k,label)).join('')+
        ['price','time'].map(axis=>'<label>'+axis[0].toUpperCase()+axis.slice(1)+' background (%) '+field('number',axis+'Fill',axis+' background opacity',box[axis+'Fill'],null,' min="0" max="100" step="1"')+'</label>').join('')+
        '</div>'+levels('price')+levels('time')+'</section>',text:''};
    }
    if(BT().patternPivots(d.type)){
      return {style:'<section class="fib-config"><p class="fine">'+(/^ell/.test(d.type)?'Your own wave count. Nothing checks it and it gives no signal.':'Manual pivot annotation. Ratio labels compare absolute price distances, not pixel lengths. A missing label means its denominator is zero. No pattern detection or trade signals.')+'</p><div class="fib-options">'+stroke+fill+
        color('textColor','Pivot & ratio label colour',st.textColor)+num('textFont','Label size',8,24)+check('textBold','Bold labels')+check('textItalic','Italic labels')+(/^ell/.test(d.type)?'':check('patternHideRatios','Hide ratios'))+'</div></section>',text:''};
    }
    if(d.type==='gannfan'){
      const labels=['1/8','1/4','1/3','1/2','1/1','2/1','3/1','4/1','8/1'];
      const rays=BT().catalogLevels(d).map((v,i)=>'<tr><th>'+labels[i]+'</th><td><input type="checkbox" aria-label="Show '+labels[i]+'" data-fork-level="on" data-fi="'+i+'"'+(v.on?' checked':'')+locked+'></td>'+
        '<td><input type="color" aria-label="'+labels[i]+' colour" data-fork-level="color" data-fi="'+i+'" value="'+(v.color||st.lineColor||'#2962ff')+'"'+locked+'></td>'+
        '<td><select aria-label="'+labels[i]+' width" data-fork-level="width" data-fi="'+i+'"'+locked+'>'+opts(['1','2','3','4','5'].map(w=>[w,w]),String(v.width||st.width))+'</select></td>'+
        '<td><select aria-label="'+labels[i]+' style" data-fork-level="line" data-fi="'+i+'"'+locked+'>'+opts(lines,v.line||st.line)+'</select></td></tr>').join('');
      return {style:'<section class="fib-config"><p class="fine">A sets the origin. B sets the signed price change per displayed candle for 1/1. Changing timeframe recalibrates against that chart’s bars. On a log scale, arithmetic price rays can curve.</p><div class="fib-options">'+stroke+fill+check('oneColor','Use one colour')+check('gannHideLabels','Hide labels')+
       '</div><table class="dp"><thead><tr><th>Ratio</th><th>Show</th><th>Colour</th><th>Width</th><th>Line</th></tr></thead><tbody>'+rays+'</tbody></table></section>',text:''};
    }
    if(d.type==='pitchfan'){
      const rays=BT().catalogLevels(d).flatMap((r,i)=>{
        if(r.ratio===0)return [];
        const name='Level '+r.ratio;
        return ['<tr><th>'+r.ratio+'</th><td><input type="checkbox" aria-label="Show '+name+'" data-fork-level="on" data-fi="'+i+'"'+(r.on?' checked':'')+locked+'></td>'+
          '<td><input type="color" aria-label="'+name+' colour" data-fork-level="color" data-fi="'+i+'" value="'+(r.color||st.lineColor||'#2962ff')+'"'+locked+'></td>'+
          '<td><select aria-label="'+name+' width" data-fork-level="width" data-fi="'+i+'"'+locked+'>'+opts(['1','2','3','4','5'].map(w=>[w,w]),String(r.width||st.width))+'</select></td>'+
          '<td><select aria-label="'+name+' style" data-fork-level="line" data-fi="'+i+'"'+locked+'>'+opts(lines,r.line||st.line)+'</select></td></tr>'];
      }).join('');
      return {style:'<section class="fib-config"><p class="fine">The origin faces both extremes. The median passes through their midpoint in candle and price space. Arithmetic price rays may curve in log view.</p><h3>Median</h3><div class="fib-options">'+stroke+fill+check('oneColor','Use one colour')+check('showPrices','Show ratio labels')+
        '</div><table class="dp"><thead><tr><th>Ratio</th><th>Show</th><th>Colour</th><th>Width</th><th>Line</th></tr></thead><tbody>'+rays+'</tbody></table></section>',text:''};
    }
    const levels=fork?'<details class="fib-config"><summary>Pitchfork levels</summary><table class="dp"><thead><tr><th>Show</th><th>Ratio</th><th>Colour</th><th>Width</th><th>Line style</th></tr></thead><tbody>'+
      BT().catalogLevels(d).map((l,i)=>'<tr><td><input type="checkbox" aria-label="Show level '+(i+1)+'" data-fork-level="on" data-fi="'+i+'"'+(l.on?' checked':'')+locked+'></td>'+
        '<td><input type="number" aria-label="Level '+(i+1)+' ratio" data-fork-level="ratio" data-fi="'+i+'" min=".001" max="20" step=".001" value="'+l.ratio+'"'+locked+'></td>'+
        '<td><input type="color" aria-label="Level '+(i+1)+' colour" data-fork-level="color" data-fi="'+i+'" value="'+(l.color||st.lineColor||'#2962ff')+'"'+locked+'></td>'+
        '<td><select aria-label="Level '+(i+1)+' width" data-fork-level="width" data-fi="'+i+'"'+locked+'>'+opts(['1','2','3','4','5'].map(x=>[x,x]),String(l.width||st.width))+'</select></td>'+
        '<td><select aria-label="Level '+(i+1)+' line style" data-fork-level="line" data-fi="'+i+'"'+locked+'>'+opts(lines,l.line||st.line)+'</select></td></tr>').join('')+
      '</tbody></table></details>':'';
    return {style:'<section class="fib-config"><div class="fib-options">'+(markArrow(d.type)?color('lineColor','Arrow colour',st.lineColor||d.cc||(d.col?colOf(d):null)||(d.type==='arrowup'?'#21bb83':'#ef5350'))+num('opacity','Arrow opacity (%)',0,100):stroke)+(d.type==='arrowmarker'||markArrow(d.type)?'':d.type==='path'?check('markerStart','Start arrow')+check('markerEnd','End arrow'):free?'':fill)+
      ((channel||d.type==='curve'||d.type==='doublecurve')?check('markerStart','Start marker')+check('markerEnd','End marker')+select('extend','Extend',[['none','None'],['left','Left'],['right','Right'],['both','Both']]):'')+
      (fork?check('forkExtend','Extend right')+check('oneColor','Use one colour')+select('variant','Pitchfork type',
        [['pfi','Inside'],['pfs','Schiff'],['pfm','Modified Schiff']],d.type):'')+'</div></section>'+prices+levels,text};
  }
  const RETRACE_EXTRA=[.146,.886,1.272,1.414,1.618,2,2.272,2.618,3,3.618,4.236,4.618,-.236,-.382,-.618,-1,-1.618,-2.618];
  function retraceRows(d){
    const rows=BT().fibRows(d), has=new Set(rows.map(r=>r.r));
    for(const r of RETRACE_EXTRA)if(rows.length<24&&!has.has(r)){has.add(r);rows.push({r,on:false});}
    // Legacy custom layouts keep every stored level. Fill only genuinely unused slots.
    for(let i=5;rows.length<24;i++)if(!has.has(i))rows.push({r:i,on:false});
    return rows;
  }
  function fibRetracementPanel(d,locked){
    const isTime=d.type==='fbt', rows=FIB_EDIT.rows, color=d.fibMono|| (HEX.test(d.cc||'')?d.cc:'#2962ff');
    const options=(items,current)=>items.map(([v,label])=>'<option value="'+v+'"'+(String(v)===String(current)?' selected':'')+'>'+label+'</option>').join('');
    const line=(scope, data)=>'<select aria-label="'+scope+' style" data-fib-line="'+scope+':style"'+locked+'>'+options([['solid','Solid'],['dash','Dashed'],['dot','Dotted']],data.style)+'</select>'+
      '<select aria-label="'+scope+' width" data-fib-line="'+scope+':width"'+locked+'>'+options([1,2,3,4,5].map(n=>[n,n+' px']),data.width)+'</select>'+
      '<input type="number" aria-label="'+scope+' opacity (%)" min="0" max="100" value="'+data.opacity+'" data-fib-line="'+scope+':opacity"'+locked+'>';
    const toggle=(key,label,on)=>'<label><input type="checkbox" data-fib-view="'+key+'"'+(on?' checked':'')+locked+'> '+label+'</label>';
    const n=FIB_EDIT.detail||0,detailed=rows[n];
    const controls='<div class="ret-fib-tools"><div class="ret-fib-tools-row">'+toggle('trend','Trendline',!d.fibNoTrend)+
      '<div><input type="color" aria-label="Trendline colour" data-fib-line="Trendline:color" value="'+(d.fibTrend?.color||color)+'"'+locked+'>'+
      line('Trendline',{width:1,opacity:100,style:'dash',...d.fibTrend})+'</div></div><div class="ret-fib-tools-row"><span>Levels line</span><div>'+
      line('Levels line',{width:d.w||1,opacity:100,style:d.ls||'solid',...d.fibLevels})+'</div></div>'+
      (isTime?'<p class="fine">Vertical levels project the number of bars from A to B, starting at C. Future bars are projected in chart space.</p>':
      '<label class="ret-fib-tools-row">Extend <select data-fib-view="extend"'+locked+'>'+options([['none',"Don’t extend"],['left','Extend left'],['right','Extend right'],['both','Extend both']],d.ext?(d.fibLeft?'both':'right'):d.fibLeft?'left':'none')+'</select></label>')+'</div>';
    const grid='<div class="ret-fib-levels">'+rows.map((r,i)=>'<div class="ret-fib-level'+(r.on?'':' is-off')+'"><input type="checkbox" aria-label="Enable level '+(i+1)+'" data-fib-cell="on" data-fi="'+i+'"'+(r.on?' checked':'')+locked+'>'+
      '<input type="number" step="any" min="-1000" max="1000" aria-label="Ratio '+(i+1)+'" data-fib-cell="r" data-fi="'+i+'" value="'+r.r+'"'+locked+'>'+
      '<input type="color" aria-label="Colour '+(i+1)+'" data-fib-cell="color" data-fi="'+i+'" value="'+(r.color||color)+'"'+locked+'></div>').join('')+'</div>';
    const extra='<details class="ret-fib-more"'+(FIB_EDIT.more?' open':'')+'><summary>Level details</summary><div class="fib-options"><label>Level <select data-fib-detail>'+options(rows.map((r,i)=>[i,esc(r.r)]),n)+'</select></label>'+
      '<label>Opacity (%) <input aria-label="Level opacity (%)" data-fib-cell="opacity" data-fi="'+n+'" type="number" min="0" max="100" value="'+(detailed.opacity??d.fibLevels?.opacity??100)+'"'+locked+'></label>'+
      '<label>Width <select aria-label="Level width" data-fib-cell="width" data-fi="'+n+'"'+locked+'>'+options([['','Inherit'],...[1,2,3,4,5].map(v=>[v,v+' px'])],detailed.width??'')+'</select></label>'+
      '<label>Style <select aria-label="Level style" data-fib-cell="style" data-fi="'+n+'"'+locked+'>'+options([['','Inherit'],['solid','Solid'],['dash','Dashed'],['dot','Dotted']],detailed.style??'')+'</select></label>'+
      '<label>Label <input aria-label="Level label" maxlength="60" data-fib-cell="label" data-fi="'+n+'" value="'+esc(detailed.label||'')+'"'+locked+'></label></div></details>';
    return controls+grid+'<div class="ret-fib-tools-row">'+toggle('mono','Use one colour',!!d.fibMono)+'<input type="color" aria-label="One colour" data-fib-view="monoColor" value="'+color+'"'+locked+'></div>'+
      '<div class="fib-options ret-fib-display">'+toggle('background','Background',!d.fibNoFill)+'<label>Background opacity (%) <input type="number" min="0" max="100" data-fib-view="fillOpacity" value="'+Math.round(100*(d.fibOpacity??.12))+'"'+locked+'></label>'+
      toggle('fibReverse','Reverse',!!d.fibReverse)+(isTime?'':toggle('prices','Prices',!d.fibNoPrice))+toggle('levels','Levels',!d.fibNoRatio)+
      '<label>Level format <select data-fib-view="format"'+locked+'>'+options([['values','Values'],['percent','Percent']],d.fibPercent?'percent':'values')+'</select></label>'+
      (isTime?'':toggle('fibLog','Levels based on log scale',!!d.fibLog))+'</div>'+
      '<div class="ret-fib-tools"><div class="ret-fib-tools-row"><span>Labels</span><div>'+
      '<select aria-label="Labels horizontal" data-fib-view="align"'+locked+'>'+options([['left','Left'],['center','Center'],['right','Right']],d.fibAlign||(d.fibRight?'right':'left'))+'</select>'+
      '<select aria-label="Labels vertical" data-fib-view="labelV"'+locked+'>'+options([['top','Top'],['middle','Middle'],['bottom','Bottom']],d.fibLabelV||'top')+'</select></div></div>'+
      (isTime?'':'<div class="ret-fib-tools-row">'+toggle('text','Text',!d.fibNoText)+'<div>'+
      '<select aria-label="Text horizontal" data-fib-view="textH"'+locked+'>'+options([['left','Left'],['center','Center'],['right','Right']],d.fibTextH||d.fibAlign||(d.fibRight?'right':'left'))+'</select>'+
      '<select aria-label="Text vertical" data-fib-view="textV"'+locked+'>'+options([['top','Top'],['middle','Middle'],['bottom','Bottom']],d.fibTextV||d.fibLabelV||'top')+'</select></div></div>')+
      '<label>Label size <input type="number" min="8" max="24" data-fib-view="font" value="'+fibFont(d)+'"'+locked+'></label></div>'+extra;
  }
  function fibFooter(locked,type){
    const templates=TPLS.filter(t=>t.ty===type);
    return '<div class="ret-fib-footer"><details><summary>Template</summary><div>'+templates.map((t,i)=>'<button type="button" data-fib-tpl="'+i+'"'+locked+'>'+esc(t.n)+'</button>').join('')+
      '<button type="button" data-fib-save-template'+locked+'>Save as template</button><button type="button" data-fib-reset'+locked+'>Apply defaults</button></div></details>'+
      '<button type="button" data-fib-cancel>Cancel</button><button type="button" data-fib-ok>OK</button></div>';
  }
  function finishFibSettings(keep){
    const transaction=FIB_EDIT;FIB_EDIT=null;SETD.hidden=true;
    if(transaction&&keep&&!transaction.original.lock&&load(transaction.mk)[transaction.i]===transaction.original&&JSON.stringify(transaction.draft)!==JSON.stringify(transaction.original)){
      transaction.draft.editedAt=Math.floor(Date.now()/1000);
      load(transaction.mk)[transaction.i]=transaction.draft;save(transaction.mk);remember(transaction.draft);
    }
    if(transaction){bar();paintAll();}
  }
  function changeFibSetting(d,t){
    const view=t.dataset.fibView, field=t.dataset.fibCell, line=t.dataset.fibLine;
    const bit=(key,enabled)=>{if(enabled)d[key]=true;else delete d[key];};
    const asInt=(min,max)=>t.value.trim()!==''&&Number.isInteger(+t.value)&&+t.value>=min&&+t.value<=max?+t.value:null;
    if(field){
      const rows=FIB_EDIT.rows, row=rows[+t.dataset.fi];if(!row)return;
      if(field==='on'){row.on=t.checked;t.closest('.ret-fib-level').classList.toggle('is-off',!row.on);}
      else if(field==='r'){
        const r=+t.value;if(!t.value.trim()||!fin(r)||Math.abs(r)>1000||rows.some(o=>o!==row&&o.r===r)){t.value=row.r;note('Choose a unique ratio between −1000 and 1000.');return;}
        row.r=r;const pick=SETD.querySelector('[data-fib-detail]');if(pick?.options[+t.dataset.fi])pick.options[+t.dataset.fi].textContent=String(r);
      } else if(field==='label'){row.label=BT().fibLabel(t.value);t.value=row.label;}
      else if(field==='width'||field==='style'){if(t.value)row[field]=field==='width'?+t.value:t.value;else delete row[field];}
      else {const v=field==='opacity'?asInt(0,100):HEX.test(t.value)?t.value:null;if(v==null){t.value=row[field]??t.defaultValue;return;}row[field]=v;}
      d.fib=BT().fibRows({type:d.type,fib:rows});
    }else if(line){
      const [scope,key]=line.split(':'), prop=scope==='Trendline'?'fibTrend':'fibLevels',v=t.type==='number'?asInt(0,100):key==='width'?+t.value:t.value;
      const next=BT().fibLineStyle({[key]:v});if(!Object.hasOwn(next,key)){t.value=d[prop]?.[key]??t.defaultValue;return;}
      d[prop]={...d[prop],...next};
    }else if(view==='extend'){bit('ext',['right','both'].includes(t.value));bit('fibLeft',['left','both'].includes(t.value));}
    else if(view==='mono'||view==='monoColor'){const input=SETD.querySelector('[data-fib-view="monoColor"]');if(view==='monoColor')SETD.querySelector('[data-fib-view="mono"]').checked=true;if(view==='monoColor'||t.checked)d.fibMono=input.value;else delete d.fibMono;}
    else if(view==='fillOpacity'||view==='font'){
      const max=view==='font'?24:100,min=view==='font'?8:0;const v=asInt(min,max);if(v==null){t.value=t.defaultValue;return;}
      if(view==='font')d.fibFont=v;else d.fibOpacity=v/100;
    }else if(view==='align'){if(!['left','center','right'].includes(t.value))return;d.fibAlign=t.value;delete d.fibRight;}
    else if(view==='labelV'||view==='textV'){if(!['top','middle','bottom'].includes(t.value))return;d[view==='labelV'?'fibLabelV':'fibTextV']=t.value;}
    else if(view==='textH'){if(!['left','center','right'].includes(t.value))return;d.fibTextH=t.value;}
    else if(view==='text'){bit('fibNoText',!t.checked);}
    else if(view==='format'){if(!['values','percent'].includes(t.value))return;bit('fibPercent',t.value==='percent');}
    else if(['trend','background','prices','levels'].includes(view))bit({trend:'fibNoTrend',background:'fibNoFill',prices:'fibNoPrice',levels:'fibNoRatio'}[view],!t.checked);
    else if(['fibReverse','fibPercent','fibLog'].includes(view))bit(view,t.checked);
    paintAll();
  }
  function avpPanel(d,locked){
    const s=BT().anchoredStyle(d.avpSettings);
    const num=(k,name,max)=>'<label>'+name+'<input type="number" data-avp="'+k+'" min="1" max="'+max+'" value="'+s[k]+'"'+locked+'></label>';
    const select=(k,name,options)=>'<label>'+name+'<select data-avp="'+k+'"'+locked+'>'+options.map(([v,n])=>'<option value="'+v+'"'+(v===s[k]?' selected':'')+'>'+n+'</option>').join('')+'</select></label>';
    const check=(k,name)=>'<label class="ck"><input type="checkbox" data-avp="'+k+'"'+(s[k]?' checked':'')+locked+'> '+name+'</label>';
    const color=(k,name)=>'<label>'+name+'<input type="color" data-avp="'+k+'" value="'+s[k]+'"'+locked+'></label>';
    return {inputs:'<p class="fine">Chart-candle approximation. No independent lower-timeframe or trade-at-price data is fetched.'+(d.type==='frvp'?' Both endpoints must be loaded on this timeframe. Maximum: 5,000 candles; endpoints are inclusive.':'')+'</p><div class="ds">'+
      num('rows','Number of rows',200)+select('mode','Volume',[['split','Up / Down'],['total','Total'],['delta','Delta']])+num('area','Value area %',100)+'</div>',
      style:'<div class="ds">'+check('histogram','Volume profile')+check('values','Values')+num('width','Width %',100)+
      select('side','Placement',[['right','Right'],['left','Left']])+color('up','Up volume')+color('down','Down volume')+color('areaUp','Value area up')+color('areaDown','Value area down')+color('line','Level colour')+
      check('poc','POC')+check('vah','VAH')+check('val','VAL')+check('labels','Price scale labels')+'</div>'};
  }
  function catalogTabs(d,locked,coordinates,cx){
    if(d.type==='fibchannel')return drawingPanelTabs([['style','Style',fibPanel(d,locked)],['coordinates','Coordinates',coordinates],['visibility','Visibility',drawingVisibilityPanel(d,cx,locked)]]);
    const panels=isVolumeProfile(d.type)?avpPanel(d,locked):fibTransaction(d.type)?{style:fibRetracementPanel(d,locked)}:catalogPanel(d,locked),rows=[];
    if(panels.inputs)rows.push(['inputs','Inputs',panels.inputs]);
    rows.push(['style','Style',panels.style]);
    if(panels.text)rows.push(['text','Text',panels.text]);
    rows.push(['coordinates','Coordinates',coordinates],['visibility','Visibility',drawingVisibilityPanel(d,cx,locked)]);
    return drawingPanelTabs(rows);
  }
  function drawingPanelTabs(rows){
    return '<div class="catalog-tabs" role="tablist" aria-label="Drawing settings sections">'+rows.map(([key,label],i)=>
      '<button type="button" id="drawing-tab-'+key+'" data-catalog-tab="'+key+'" role="tab" aria-controls="drawing-panel-'+key+'" aria-selected="'+(i===0)+'" tabindex="'+(i?-1:0)+'">'+label+'</button>').join('')+
      '</div>'+rows.map(([key,,body],i)=>'<div id="drawing-panel-'+key+'" data-catalog-panel="'+key+'" role="tabpanel" aria-labelledby="drawing-tab-'+key+'"'+(i?' hidden':'')+'>'+body+'</div>').join('');
  }
  function showCatalogTab(tab,focus=false){
    for(const b of SETD.querySelectorAll('[data-catalog-tab]')){const active=b===tab;b.tabIndex=active?0:-1;b.setAttribute('aria-selected',String(active));}
    for(const p of SETD.querySelectorAll('[data-catalog-panel]'))p.hidden=p.dataset.catalogPanel!==tab.dataset.catalogTab;
    if(focus)tab.focus();
  }
  function openSettings(mk, i) { const original = load(mk)[i]; if (!original) return;
    if(FIB_EDIT&&(FIB_EDIT.original!==original||FIB_EDIT.mk!==mk||FIB_EDIT.i!==i))finishFibSettings(false);
    if(fibTransaction(original.type)&&!FIB_EDIT){const draft=structuredClone(original);FIB_EDIT={mk,i,original,draft,rows:retraceRows(draft)};}
    if(POS_EDIT&&(POS_EDIT.original!==original||POS_EDIT.mk!==mk||POS_EDIT.i!==i))closePositionSettings();
    const selected=SELC&&SELC.visible()?SELC:CX.find(c=>c.visible()&&mkOf(c)===mk);
    if(isPosition(original.type)&&!POS_EDIT)POS_EDIT={mk,i,original,cx:selected,seconds:selected?.sec(),snapshot:JSON.stringify(original),draft:structuredClone(original)};
    const d=FIB_EDIT?.draft||POS_EDIT?.draft||original; const cx=POS_EDIT?.cx||selected, dec = (() => { try { const n = cx && cx.dec ? cx.dec() : 2; return n >= 0 && n <= 8 ? n : 2; } catch (e) { return 2; } })();
    if (!SETD) { SETD = document.createElement('div'); SETD.id = 'ms-dset'; SETD.className = 'ms-dset'; SETD.setAttribute('role', 'dialog'); SETD.setAttribute('aria-label', 'Drawing settings'); SETD.addEventListener('pointerdown', (e) => e.stopPropagation());
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && SETD && !SETD.hidden) { if(FIB_EDIT)finishFibSettings(false);else if(POS_EDIT)closePositionSettings();else SETD.hidden=true; e.stopPropagation(); } }, true); }
    if (SETD.parentNode !== fsHost()) fsHost().appendChild(SETD); SETD.dataset.mk = mk; SETD.dataset.i = i; SETD.toggleAttribute('data-fib-retrace',!!FIB_EDIT);SETD.toggleAttribute('data-position-dialog',!!POS_EDIT);
    const locked = d.lock ? ' disabled' : '', F = SETF(d), nm = NAMES[d.type] || d.type;
    const times=(special(d.type)||fibTransaction(d.type)||isVolumeProfile(d.type)||d.type==='fibchannel')&&cx&&mkOf(cx)===mk?barWindow(view(cx).bars,cx.TZ):[];
    SETBARS=times.length?{times,cx,d,mk,interval:cx.interval?.(),seconds:cx.sec()}:null;
    const barField=(f,k)=>SETBARS?`<label class="bar-coordinate">Loaded bar <input type="text" inputmode="numeric" data-sf="bar" data-k="${k}" value="${barNumber(times,coord(d,f.t))??''}" placeholder="1–${times.length}" aria-label="${f.l} loaded bar number" autocomplete="off"${locked}></label>`:'';
    const rows = F.map((f, k) => `<tr><th scope="row">${f.l}</th><td>${f.t ? `<input type="text" data-sf="t" data-k="${k}" value="${fmtUTC(coord(d,f.t))}" placeholder="YYYY-MM-DD HH:MM[:SS]" aria-label="${f.l} date and time, UTC" autocomplete="off" spellcheck="false"${locked}>${barField(f,k)}` : ''}</td>${isVolumeProfile(d.type)?'':'<td>'}${f.p ? `<input type="text" inputmode="decimal" data-sf="p" data-k="${k}" value="${(+coord(d,f.p)).toFixed(dec)}" aria-label="${f.l} price" autocomplete="off" spellcheck="false"${locked}>` : ''}${isVolumeProfile(d.type)?'':'</td>'}</tr>`).join('');
    const coords=`${SETBARS?'<p class="fine">Loaded bar 1 is the oldest candle in this settings session. Only loaded candles count; use UTC for other times.</p>':''}<table class="dp"><thead><tr><th></th><th>Date and time (UTC)</th>${isVolumeProfile(d.type)?'':'<th>Price</th>'}</tr></thead><tbody>${rows}</tbody></table>`;
    SETD.innerHTML = `<div class="dh"><b>${esc(nm)}</b><button type="button" data-x aria-label="Close">✕</button></div>
      ${POS_EDIT?positionDialog(d,locked,coords,cx):special(d.type)||fibTransaction(d.type)||isVolumeProfile(d.type)||d.type==='fibchannel'?catalogTabs(d,locked,coords,cx):`<div class="ds"><label>Colour<input type="color" data-ss="cc" value="${HEX.test(d.cc || '') ? d.cc : '#2962ff'}"${locked}></label><label>Width<select data-ss="w"${locked}><option value="">1 px</option><option value="2"${d.w === 2 ? ' selected' : ''}>2 px</option><option value="3"${d.w === 3 ? ' selected' : ''}>3 px</option></select></label><label class="ck"><input type="checkbox" data-ss="ls"${d.ls === 'dash' ? ' checked' : ''}${locked}> Dashed</label>${['t', 'f', 'fe', 'c'].includes(d.type) ? `<label class="ck"><input type="checkbox" data-ss="ext"${d.ext ? ' checked' : ''}${locked}> Extend right</label>` : ''}</div>${coords}`}${d.type === 'c' ? `<label class="dco">Channel width (price)<input type="text" inputmode="decimal" data-ss="off" value="${(+d.off).toFixed(dec)}" aria-label="Channel width, in price"${locked}></label>` : ''}
      ${d.type==='fe' ? fibPanel(d,locked) : d.type==='reg' ? regressionPanel(d,locked) : d.type==='info' ? infoPanel(d,locked) : ''}${!special(d.type)&&!isPosition(d.type)&&!fibTransaction(d.type)&&!isVolumeProfile(d.type)&&d.type!=='fibchannel'?drawingVisibilityPanel(d,cx,locked):''}${POS_EDIT?'':FIB_EDIT?fibFooter(locked,d.type):'<p class="fine">'+(d.lock?'Locked: unlock it in the style bar to change it.':'A field changes the drawing when you leave it.')+'</p>'}`;
    SETD.hidden = false; const r = cx ? cx.el.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight }, w = Math.min(SETD.offsetWidth || 400, innerWidth - 16), h = SETD.offsetHeight || 300;
    SETD.style.transform = `translate(${Math.round(Math.max(8, Math.min(innerWidth - w - 8, POS_EDIT ? r.right - w - 8 : r.left + (r.width - w) / 2)))}px, ${POS_EDIT||FIB_EDIT?8:Math.round(Math.max(8, Math.min(innerHeight - h - 8, r.top + 70)))}px)`;
    if(FIB_EDIT&&cx&&!onInterval(cx,d))showCatalogTab(SETD.querySelector('[data-catalog-tab=visibility]'));
    const first = SETD.querySelector(POS_EDIT||special(d.type)||fibTransaction(d.type)||isVolumeProfile(d.type)||d.type==='fibchannel'?'[data-catalog-tab][aria-selected=true]':'input[data-sf]:not([disabled])'); if (first) first.focus({ preventScroll: true }); }
  document.addEventListener('click', async (e) => {
    if(!SETD||SETD.hidden||!e.target.closest||!e.target.closest('#ms-dset'))return;
    if(e.target.closest('[data-x],[data-fib-cancel]')){if(FIB_EDIT)finishFibSettings(false);else if(POS_EDIT)closePositionSettings();else SETD.hidden=true;return;}
    if(POS_EDIT&&e.target.closest('[data-pos-ok]')){savePositionSettings();return;}
    if(FIB_EDIT&&e.target.closest('[data-fib-ok]')){finishFibSettings(true);return;}
    const fibButton=FIB_EDIT&&e.target.closest('[data-fib-tpl],[data-fib-save-template],[data-fib-reset]');
    if(fibButton){
      const edit=FIB_EDIT, d=edit.draft;if(d.lock)return;
      if(fibButton.hasAttribute('data-fib-save-template')){
        const name=await tpName('Fibonacci template name',NAMES[d.type]||'Fibonacci','Save');if(!name||FIB_EDIT!==edit)return;
        if(TPLS.some(t=>t.n===name&&t.ty===d.type)){note('A Fib template with that name already exists. Enter a new name.');return;}
        if(TPLS.length>=40){note('Template storage is full. Remove an old template first.');return;}
        TPLS.push({n:name,ty:d.type,s:styOf(d)});tpSave();
      }else{
        const tpl=TPLS.filter(t=>t.ty===d.type)[+fibButton.dataset.fibTpl];
        if(tpl)applyTpl(d,tpl.s,d.type);
        else for(const key of [...FIB_KEYS,'cc','col','fc','w','ls'])delete d[key];
        edit.rows=retraceRows(d);edit.detail=0;
      }
      openSettings(edit.mk,edit.i);paintAll();return;
    }
    const tab=e.target.closest('[data-catalog-tab]');if(tab){showCatalogTab(tab,true);return;}
    const b=e.target.closest('[data-fadd],[data-fremove],[data-freset],[data-fremember]');if(!b)return;
    const mk=SETD.dataset.mk,i=+SETD.dataset.i,d=load(mk)[i];if(!d||d.lock||!isFib(d.type))return;
    if(b.hasAttribute('data-fremember')){remember(d);note('Fibonacci defaults saved.');return;}
    if(b.hasAttribute('data-freset')){for(const k of FIB_KEYS)delete d[k];}
    else {let rows=BT().fibRows(d);if(b.hasAttribute('data-fremove'))rows.splice(+b.dataset.fremove,1);else{if(rows.length>=64){note('Maximum 64 levels.');return;}let n=1.272;while(rows.some(v=>v.r===n))n=+(n+.1).toFixed(3);rows.push({r:n,on:true});}d.fib=rows;}
    d.editedAt=Math.floor(Date.now()/1000);save(mk);remember(d);bar();paintAll();openSettings(mk,i);
  });
  document.addEventListener('keydown',e=>{
    if(!SETD||SETD.hidden||!e.target.matches?.('[data-catalog-tab]')||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    const tabs=[...SETD.querySelectorAll('[data-catalog-tab]')],i=tabs.indexOf(e.target),last=tabs.length-1;
    if(i<0)return;
    e.preventDefault();e.stopPropagation();
    showCatalogTab(tabs[e.key==='Home'?0:e.key==='End'?last:e.key==='ArrowRight'?(i+1)%tabs.length:(i+last)%tabs.length],true);
  },true);
  document.addEventListener('change', (e) => { const t = e.target; if (!SETD || SETD.hidden || !t.closest || !t.closest('#ms-dset')) return; const mk = SETD.dataset.mk, d = FIB_EDIT?.draft||POS_EDIT?.draft||load(mk)[+SETD.dataset.i]; if (!d || d.lock) return; const F = SETF(d);
    const cx=POS_EDIT?.cx||(SELC&&SELC.visible()?SELC:CX.find(c=>c.visible()));
    if(POS_EDIT&&t.hasAttribute('data-pos-template')){
      const tpl=t.value===''?null:TPLS[+t.value];if(!tpl||!isPosition(tpl.ty))return;
      applyTpl(d,tpl.s,tpl.ty);openSettings(mk,POS_EDIT.i);paintAll();return;
    }
    if(FIB_EDIT&&t.hasAttribute('data-fib-detail')){FIB_EDIT.detail=+t.value;FIB_EDIT.more=true;openSettings(mk,FIB_EDIT.i);return;}
    if(FIB_EDIT&&(t.dataset.fibView||t.dataset.fibCell||t.dataset.fibLine)){changeFibSetting(d,t);return;}
    if(isVolumeProfile(d.type)&&t.dataset.avp){
      const k=t.dataset.avp, old=BT().anchoredStyle(d.avpSettings);
      if(!Object.hasOwn(old,k))return;
      const value=t.type==='checkbox'?t.checked:t.type==='number'?(t.value?+t.value:NaN):t.value;
      const next=BT().anchoredStyle({...old,[k]:value});
      if(next[k]!==value){t.value=old[k];return;}
      d.avpSettings=next;
    }else if(d.type==='gannbox'&&t.dataset.gannBox){
      const style=BT().catalogStyle(d.shapeStyle),box=BT().gannBoxStyle(style.gannBox);
      const [key,field]=t.dataset.gannBox.split(':'),idx=+t.dataset.gannIndex;
      const v=t.type==='checkbox'?t.checked:t.type==='number'?(t.value.trim()?Number(t.value):NaN):t.value;
      if(field&&['price','time'].includes(key)&&Number.isInteger(idx)&&box[key][idx]&&Object.hasOwn(box[key][idx],field)){
        const next=BT().gannBoxStyle({...box,[key]:box[key].map((row,i)=>i===idx?{...row,[field]:v}:row)});
        if(next[key][idx][field]!==v){t.value=box[key][idx][field];return;}
        style.gannBox=next;
      }else if(!field&&Object.hasOwn(box,key)&&!['price','time'].includes(key)){
        const next=BT().gannBoxStyle({...box,[key]:v});if(next[key]!==v){t.value=box[key];return;}style.gannBox=next;
      }else return;
      d.shapeStyle=style;remember(d);
    }else if(special(d.type)&&(t.dataset.catalog||t.dataset.forkLevel)){
      const style=BT().catalogStyle(d.shapeStyle);
      if(t.dataset.forkLevel){
        if(d.type!=='gannfan'&&d.type!=='pitchfan'&&!BT().FORK_TYPES.includes(d.type))return;
        const level=t.dataset.forkLevel,rows=BT().catalogLevels(d),row=rows[+t.dataset.fi];if(!row)return;
        if(level==='ratio'&&(!t.value.trim()||Number(t.value)<.001||Number(t.value)>20||!fin(Number(t.value)))){t.value=row.ratio;return;}
        row[level]=level==='on'?t.checked:['width','ratio'].includes(level)?Number(t.value):t.value;style.levels=rows;
      }else if(t.dataset.catalog==='variant'){
        if(!BT().FORK_TYPES.includes(d.type)||!special(t.value)||!BT().FORK_TYPES.includes(t.value))return;
        d.type=t.value;d.editedAt=Math.floor(Date.now()/1000);save(mk);bar();paintAll();openSettings(mk,+SETD.dataset.i);return;
      }else{
        const k=t.dataset.catalog, raw=t.type==='checkbox'?t.checked:t.type==='number'?(t.value.trim()?Number(t.value):NaN):t.value;
        const next=BT().catalogStyle({[k]:raw});
        if(!Object.hasOwn(next,k)){t.value=style[k]??(BT().strokeTool(d.type)?t.defaultValue:BT().CATALOG_DEFAULTS[k]??t.defaultValue);return;}
        style[k]=next[k];
        if(k==='text')t.value=next[k];
      }
      d.shapeStyle=BT().catalogStyle(style);remember(d);
    }else if(!isPosition(d.type)&&t.dataset.drawInterval){
      const options=cx?.intervals?.()||[],key=t.dataset.drawInterval;
      if(!options.some(row=>row.id===key))return;
      const hidden=new Set(BT().drawingIntervals(d.hideOnIntervals));
      if(t.checked)hidden.delete(key);else hidden.add(key);
      if(hidden.size)d.hideOnIntervals=[...hidden];else delete d.hideOnIntervals;
      const count=SETD.querySelector('[data-visibility-count]');
      if(count)count.textContent=options.filter(row=>hidden.has(row.id)).length+' hidden';
    } else if(isPosition(d.type)&&t.dataset.posInput){
      const k=t.dataset.posInput, raw=t.value.trim(), value=Number(raw);
      if(k==='targetTicks'||k==='stopTicks'){
        const key=k==='targetTicks'?'p2':'sl', price=BT().positionTickPrice(d,key,value,d.posTick??positionContract(cx).tick);
        if(price==null){note('Enter a positive whole number of ticks within the chart price range.');t.value=BT().positionMetrics(d,positionContract(cx))?.[k]??'';return;}
        d[key]=price;
        const f=F.findIndex(row=>row.p===key), field=SETD.querySelector(`[data-sf="p"][data-k="${f}"]`);
        if(field)field.value=String(price);
      }else if(['p1','p2','sl'].includes(k)){
        const price=parsePrice(raw,d.p1);
        if(price==null){note('Type a price above zero.');t.value=d[k];return;}
        d[k]=price;delete d.fired;
        const f=F.findIndex(row=>row.p===k),field=SETD.querySelector(`[data-sf="p"][data-k="${f}"]`);if(field)field.value=String(price);
      }else if(k==='posMode'){
        if(raw==='cash')d.posMode='cash';else delete d.posMode;
      }else if(k==='posCurrency'){
        const c=raw.toUpperCase();
        if(c&&!BT().positionInputs({posCurrency:c}).posCurrency){note('Use a three-letter currency code.');t.value=d.posCurrency||'';return;}
        if(c!==(d.posCurrency||'')){delete d.posFx;const fx=SETD.querySelector('[data-pos-input="posFx"]');if(fx){fx.value='';fx.placeholder=c&&c!==positionContract(cx).quoteCurrency&&positionContract(cx).rateTo?'Latest rate':'Same currency';}}
        if(c)d.posCurrency=c;else delete d.posCurrency;
        t.value=c;
      }else{
        if(!raw&&['posFx','posTick','posPrecision','posLeverage'].includes(k))delete d[k];
        else if(raw&&Object.hasOwn(BT().positionInputs({[k]:value}),k))d[k]=value;
        else {note('Enter a valid value for this position setting.');t.value=d[k]??t.defaultValue;return;}
      }
      if(!POS_EDIT)remember(d);
    }else if(isPosition(d.type)&&(t.dataset.posstyle||t.dataset.posVis||t.dataset.posVisSpecial||t.dataset.posVisBound)){
      const style=BT().positionStyle(d.posStyle),key=t.dataset.posstyle;
      if(t.dataset.posVis){
        const category=t.dataset.posVis;if(!BT().POS_VISIBILITY.includes(category))return;
        const next=new Set(style.visibility||BT().POS_VISIBILITY);if(t.checked)next.add(category);else next.delete(category);
        // Visibility is per drawing; changing it never alters new position defaults.
        style.visibility=BT().POS_VISIBILITY.filter(c=>next.has(c));
        for(const bound of t.closest('[data-pos-vis-row]')?.querySelectorAll('[data-pos-vis-bound]')||[])bound.disabled=!t.checked;
      }else if(t.dataset.posVisSpecial){
        const key=t.dataset.posVisSpecial;if(!BT().POS_VISIBILITY_SPECIAL.includes(key))return;
        const next=new Set(style.visibilitySpecial||BT().POS_VISIBILITY_SPECIAL);if(t.checked)next.add(key);else next.delete(key);
        style.visibilitySpecial=BT().POS_VISIBILITY_SPECIAL.filter(c=>next.has(c));
      }else if(t.dataset.posVisBound){
        const key=t.closest('[data-pos-vis-row]')?.dataset.posVisRow;
        const cap=BT().POS_VISIBILITY_MAX[key];if(!Number.isInteger(cap))return;
        const index=t.dataset.posVisBound==='min'?0:1, old=style.visibilityBounds?.[key]||[1,cap], next=old.slice();
        next[index]=Number(t.value);
        if(!t.value.trim()||!next.every(Number.isInteger)||next[0]<1||next[1]>cap||next[0]>next[1]){
          t.value=old[index];note('Enter whole numbers from 1 to '+cap+' with minimum no greater than maximum.');return;
        }
        style.visibilityBounds={...style.visibilityBounds,[key]:next};
      } else {
        const bounds=POS_NUMBER.find(([name])=>name===key);
        if(bounds){
          if(t.value.trim()===''||!Number.isInteger(Number(t.value))||Number(t.value)<bounds[2]||Number(t.value)>bounds[3]){t.value=style[key]??BT().POSSTYLE_DEFAULTS[key];return;}
          style[key]=Number(t.value);
        } else if(key?.startsWith('info:')&&BT().POS_STAT_FIELDS.includes(key.slice(5))){style.info={...style.info,[key.slice(5)]:t.checked};}
        else if(POS_CHECKS.some(([name])=>name===key)){if(t.checked)style[key]=true;else delete style[key];}
        else if(POS_COLOR.some(([name])=>name===key)&&HEX.test(t.value))style[key]=t.value;
        else if(POS_MODES.some(([name])=>name===key)&&['always','active','off'].includes(t.value))style[key]=t.value;
        else return;
      }
      d.posStyle=BT().positionStyle(style);if(!POS_EDIT&&t.dataset.posstyle)remember(d);
    }else if(d.type==='info'&&BT().INFO_METRICS.includes(t.dataset.info)){
      if(t.checked)delete d[t.dataset.info];else d[t.dataset.info]=true;remember(d);
    } else if(d.type==='reg'&&REG_KEYS.includes(t.dataset.reg)){
      const key=t.dataset.reg;
      if(key==='regSource'){if(!BT().REG_SOURCES.includes(t.value))return;d[key]=t.value;}
      else if(key==='regUp'||key==='regDn'){const value=Number(t.value);if(!t.value.trim()||!fin(value)||value<0||value>20){t.value=d[key]??2;return;}d[key]=value;}
      else if(t.checked)d[key]=true;else delete d[key];
      remember(d);
    } else if(isFib(d.type)&&t.dataset.fopt){const k=t.dataset.fopt;if(k==='fibOpacity'){const v=Number(t.value);if(!Number.isFinite(v)||v<0||v>100){t.value=Math.round(100*(d.fibOpacity==null?.12:d.fibOpacity));return;}d[k]=v/100;}else if(k==='fibFont'){const v=Number(t.value);if(!Number.isInteger(v)||v<8||v>24){t.value=fibFont(d);return;}d.fibFont=v;}else if(k==='fibAlign'){if(!['left','center','right'].includes(t.value))return;d.fibAlign=t.value;delete d.fibRight;}else if((d.type==='fibchannel'&&k==='ext')||FIB_OPTIONS.some(x=>x[0]===k)){if(t.checked)d[k]=true;else delete d[k];}remember(d);}
    else if(isFib(d.type)&&t.dataset.frow){const rows=BT().fibRows(d),row=rows[+t.dataset.fi];if(!row)return;const k=t.dataset.frow;if(k==='r'){const v=Number(t.value);if(!t.value.trim()||!Number.isFinite(v)||Math.abs(v)>1000||rows.some(x=>x!==row&&x.r===v)){t.value=row.r;note('Use a unique valid ratio between -1000 and 1000.');return;}row.r=v;}else if(k==='on')row.on=t.checked;else if(k==='color'&&HEX.test(t.value))row.color=t.value;else if(k==='label'){const label=BT().fibLabel(t.value);if(label)row.label=label;else delete row.label;t.value=label;}else if(k==='width'){if(/^[1-5]$/.test(t.value))row.width=+t.value;else delete row.width;}else if(k==='style'){if(['solid','dash','dot'].includes(t.value))row.style=t.value;else delete row.style;}d.fib=rows;remember(d);}
    else if(t.dataset.sf){
      const f=F[+t.dataset.k],field=t.dataset.sf;
      if(!f)return;
      if(field==='t'||field==='bar'){
        if(!f.t)return;
        let v;
        if(field==='bar'){
          const snap=SETBARS;
          v=snap?barTime(snap.times,t.value):null;
          const valid=snap&&snap.d===d&&snap.cx.visible()&&mkOf(snap.cx)===snap.mk&&
            snap.cx.interval?.()===snap.interval&&snap.cx.sec()===snap.seconds&&
            v!==null&&barNumber(barWindow(view(snap.cx).bars,snap.cx.TZ),v)!==null;
          if(!valid){t.value=snap?barNumber(snap.times,coord(d,f.t))??'':'';note('Choose a loaded bar from the current settings session. Reopen settings after changing charts or replay.');return;}
        }else{
          v=parseT(t.value);
          if(v==null){note('Write a valid UTC time as YYYY-MM-DD HH:MM or HH:MM:SS.');t.value=fmtUTC(coord(d,f.t));return;}
        }
        if(isVolumeProfile(d.type)&&(!SETBARS||barNumber(SETBARS.times,v)===null)){t.value=fmtUTC(coord(d,f.t));note('Choose the time of a loaded candle.');return;}
        if(d.type==='fbt'&&((f.t==='t1'&&v===d.t2)||(f.t==='t2'&&v===d.t1))){t.value=field==='bar'?(barNumber(SETBARS.times,d[f.t])??''):fmtUTC(d[f.t]);note('Use different candle times for the move start and end.');return;}
        coord(d,f.t,v);
        const row=t.closest('tr'),utc=row.querySelector('[data-sf="t"]'),bar=row.querySelector('[data-sf="bar"]');
        if(utc)utc.value=fmtUTC(v);
        if(bar&&SETBARS)bar.value=barNumber(SETBARS.times,v)??'';
      }else{
        const v=parsePrice(t.value,+coord(d,f.p));
        if(v==null){note('Type a price above zero.');t.value=String(+coord(d,f.p));return;}
        coord(d,f.p,v);delete d.fired;
      }
    }
    else if (t.dataset.ss === 'cc') { d.cc = t.value.toLowerCase(); delete d.col; remember(d); }
    else if (t.dataset.ss === 'w') { if (t.value) d.w = +t.value; else delete d.w; remember(d); }
    else if (t.dataset.ss === 'ls') { if (t.checked) d.ls = 'dash'; else delete d.ls; remember(d); }
    else if (t.dataset.ss === 'ext') { if (t.checked) d.ext = true; else delete d.ext; }
    else if (t.dataset.ss === 'acc') { const v = window.msNum(t.value); if (!Number.isFinite(v) || v < 1 || v > 1e9) { note('Type an account size of at least 1.'); t.value = d.acc > 0 ? d.acc : 10000; return; } d.acc = v; if(!POS_EDIT)remember(d); }
    else if (t.dataset.ss === 'rp') { const v = window.msNum(t.value, 1); if (!Number.isFinite(v) || v <= 0 || v > 100) { note('Type a risk between 0 and 100 per cent.'); t.value = d.rp > 0 ? d.rp : 1; return; } d.rp = v; if(!POS_EDIT)remember(d); }
    else if (t.dataset.ss === 'off') { const v = window.msNum(t.value, Math.abs(+d.off)); if (!Number.isFinite(v) || v === 0) { note('Type a width in price, not zero.'); t.value = (+d.off).toFixed(2); return; } d.off = v; }
    if(FIB_EDIT){paintAll();return;}
    if(POS_EDIT){
      if(['posMode','posTick'].includes(t.dataset.posInput)){openSettings(mk,POS_EDIT.i);paintAll();return;}
      const preview=SETD.querySelector('[data-pos-preview]'),m=BT().positionMetrics(d,positionContract(cx));
      if(preview)preview.textContent=positionSummary(d,cx);
      for(const k of ['p1','p2','sl','targetTicks','stopTicks']){
        const field=SETD.querySelector(`[data-pos-input="${k}"]`);if(field&&field!==t)field.value=d[k]??m?.[k]??'';
      }
      paintAll();return;
    }
    d.editedAt = Math.floor(Date.now() / 1000); save(mk); bar(); paintAll();
    if(t.dataset.frow==='r'||t.dataset.posInput==='posMode')openSettings(mk,+SETD.dataset.i);
    else if(isPosition(d.type)){
      const preview=SETD.querySelector('[data-pos-preview]'), m=BT().positionMetrics(d,positionContract(cx));
      if(preview)preview.textContent=positionSummary(d,cx);
      for(const k of ['targetTicks','stopTicks']){
        const field=SETD.querySelector(`[data-pos-input="${k}"]`);if(field)field.value=m?.[k]??'';
      }
    }
  });
  // ---- right-click menu ----
  function menu(cx, ev) { if (!BT()) return; ev.preventDefault(); if (TOOL) { setTool(null); return; } const r = cx.el.getBoundingClientRect(), xp = ev.clientX - r.left, yp = ev.clientY - r.top, h = hitAt(cx, xp, yp), mk = mkOf(cx), L = load(mk);
    if (h) { SEL = { mk: h.mk, i: h.i }; SELC = cx; bar(); paintAll(); }
    let m = document.getElementById('ms-cmenu'); if (!m) { m = document.createElement('div'); m.id = 'ms-cmenu'; m.className = 'ms-cmenu'; m.setAttribute('role', 'menu'); fsHost().appendChild(m); document.addEventListener('pointerdown', (e) => { if (!m.contains(e.target)) m.hidden = true; }, true); document.addEventListener('keydown', (e) => { if (e.key === 'Escape') m.hidden = true; }); }
    const last = [...L.keys()].reverse().find((i) => !L[i].lock);
    let candle = null; try { const t = cx.chart.timeScale().coordinateToTime(xp); candle = t == null || !cx.bars ? null : cx.bars().find((b) => b.time === t) || null; } catch (x) {}   // the candle under the pointer (25 Dec 2026)
    m.innerHTML = `<button type="button" role="menuitem" data-m="reset">Reset chart view</button>` + (h ? `<button type="button" role="menuitem" data-m="del">Delete this drawing</button>` : '')
      + `<button type="button" role="menuitem" data-m="last"${last == null ? ' disabled' : ''}>Remove the last drawing</button><button type="button" role="menuitem" data-m="all"${L.length ? '' : ' disabled'}>Delete all drawings</button>`
      + `<button type="button" role="menuitem" data-m="dup"${SEL ? '' : ' disabled'}>Duplicate the selected drawing</button><button type="button" role="menuitem" data-m="hide">${HIDE ? 'Show drawings' : 'Hide drawings'} <kbd>Alt+Shift+H</kbd></button><button type="button" role="menuitem" data-m="list">On this chart <kbd>Alt+L</kbd></button>${L.length > 1 ? '<button type="button" role="menuitem" data-m="many">Select several drawings</button>' : ''}<button type="button" role="menuitem" data-m="tpl">Templates and sets…</button><button type="button" role="menuitem" data-m="undo"${UNDO.length ? '' : ' disabled'}>Undo <kbd>Ctrl+Z</kbd></button><button type="button" role="menuitem" data-m="redo"${REDO.length ? '' : ' disabled'}>Redo <kbd>Ctrl+Y</kbd></button>`
      + (() => { let p = null; try { p = cx.series.coordinateToPrice(yp); } catch (x) {} if (!(p > 0)) return ''; menu.lv = p; const t = cx.fmt ? cx.fmt(p) : p.toFixed(2);   // a level from the menu (27 Nov 2026)
        return `<hr class="cm-sep"><button type="button" role="menuitem" data-m="hl">Horizontal line at ${t}</button><button type="button" role="menuitem" data-m="al">Alert at ${t}</button><button type="button" role="menuitem" data-m="cpp">Copy ${t}</button>${candle ? '<button type="button" role="menuitem" data-m="cpc">Copy this candle</button>' : ''}`; })()
      + (() => { let p = null; try { p = cx.series.coordinateToPrice(yp); } catch (x) {} if (!(p > 0) || !window.msPaperDraftAt || !window.msPaperMarket || window.msPaperMarket() !== mk) return '';   // paper orders from the chart (19 Nov 2026)
        menu.px = p; const t = cx.fmt ? cx.fmt(p) : p.toFixed(2); return `<hr class="cm-sep"><button type="button" role="menuitem" data-m="pbuy">Paper buy at ${t}</button><button type="button" role="menuitem" data-m="psell">Paper sell at ${t}</button>`; })();
    m.hidden = false; const bw = m.offsetWidth || 220, bh = m.offsetHeight || 160; m.style.transform = `translate(${Math.min(ev.clientX, innerWidth - bw - 8)}px, ${Math.min(ev.clientY, innerHeight - bh - 8)}px)`;
    m.onclick = async (e) => { const b = e.target.closest('button[data-m]'); if (!b) return; m.hidden = true; const k = b.dataset.m;
      if (k === 'reset') { try { cx.chart.priceScale('right').applyOptions({ autoScale: true }); cx.chart.timeScale().resetTimeScale(); cx.chart.timeScale().scrollToRealTime(); } catch (x) {} }
      if (k === 'del' && h) remove(h.mk, h.i);
      if ((k === 'pbuy' || k === 'psell') && window.msPaperDraftAt) window.msPaperDraftAt(k === 'pbuy' ? 'buy' : 'sell', menu.px);
      if (k === 'last' && last != null) remove(mk, last);
      if ((k === 'hl' || k === 'al') && menu.lv > 0) { LASTCX = cx; const d = { type: 'h', price: menu.lv }; if (k === 'al') d.alert = true; commit(mk, d);
        if (k === 'al') { note('Alert on: you are told when price crosses this line while this page is open. A level line also reaches your phone when notifications are on (Profile).'); try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch (e) {} } }
      if (k === 'cpp' || k === 'cpc') { const f = cx.fmt || ((v) => String(v)), text = k === 'cpp' ? String(f(menu.lv)).replace(/,/g, '') : [new Date(candle.time * 1000).toISOString().slice(0, 16).replace('T', ' '), ...['open', 'high', 'low', 'close'].map((q) => q + ' ' + String(f(candle[q])).replace(/,/g, ''))].join(', '); try { await navigator.clipboard.writeText(text); note(`Copied: ${text}`); } catch (x) { note('The browser did not allow the copy.'); } return; }
      if (k === 'dup') dupSel(); if (k === 'list') openList(cx); if (k === 'many') { openList(cx); LPICK = true; listDraw(); } if (k === 'tpl') { LASTCX = cx; openTpl(null); } if (k === 'hide') setHide(!HIDE);
      if (k === 'undo') back(UNDO, REDO); if (k === 'redo') back(REDO, UNDO);
      if (k === 'all') { const ok = window.msConfirm ? await window.msConfirm(`Delete all ${L.filter((d) => !d.lock).length} drawings on this market? Locked ones stay.`, { title: 'Delete all drawings', ok: 'Delete all', danger: true }) : confirm('Delete all drawings?');
        if (ok) { ST[mk] = L.filter((d) => d.lock); save(mk); SEL = null; bar(); paintAll(); } } };
    m.querySelector('button:not([disabled])').focus({ preventScroll: true }); }

  // ---- keys ----
  document.addEventListener('keydown', (e) => { if (/INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '') || document.querySelector('dialog[open]') || !CX.some((c) => c.visible())) return;
    if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyH') { e.preventDefault(); setHide(!HIDE); return; }
    if (e.altKey && !e.ctrlKey && !e.metaKey) { const t = { KeyT: 't', KeyH: 'h', KeyJ: 'hr', KeyV: 'v', KeyR: 'r', KeyO: 'o', KeyF: 'f', KeyA: 'a', KeyX: 'x', KeyC: 'c', KeyG: 'm', KeyW: 'w', KeyP: 'p', KeyB: 'b', KeyU: 'lp', KeyS: 'sp', KeyY: 'pf', KeyZ: 'pl', KeyK: 'cl', KeyN: 'tri' }[e.code]; if (t) { e.preventDefault(); setTool(TOOL === t ? null : t); return; } if (e.code === 'KeyM') { e.preventDefault(); setMag((MAG + 1) % 3); return; } if (e.code === 'KeyL') { e.preventDefault(); if (LIST && !LIST.hidden) LIST.hidden = true; else openList(); return; } }
    if ((e.key==='Escape'||e.key==='Enter')&&finishVertices()){e.preventDefault();return;}
    if (e.key === 'Escape' && MULTI) { if (GES && GES.kind === 'many') { const L = load(MULTI.mk); for (const [i, d] of GES.was) L[i] = d; lock(GES.cx, false); GES = null; } MULTI = null; bar(); paintAll(); listDraw(); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && MULTI && !e.ctrlKey && !e.metaKey) { e.preventDefault(); manyGone(); return; }
    if (e.key === 'Escape' && (TOOL || SEL || GES)) { if (GES) { if (SEL && GES.d0) load(SEL.mk)[SEL.i] = GES.d0; GES.cx && lock(GES.cx, false); GES = null; } setTool(null); SEL = null; bar(); paintAll(); }
    if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && SEL && !TOOL && !e.ctrlKey && !e.metaKey && !e.altKey) { const L = load(SEL.mk), d = L[SEL.i]; if (d && !d.lock && PRICEF(d).length) { e.preventDefault(); const st = Math.pow(10, -decOf()) * (e.shiftKey ? 10 : 1) * (e.key === 'ArrowUp' ? 1 : -1);
      for (const [k] of PRICEF(d)) if (fin(d[k]) && d[k] + st > 0) d[k] = +(d[k] + st).toFixed(decOf() + 2); d.editedAt = Math.floor(Date.now() / 1000); delete d.fired; save(SEL.mk); bar(); paintAll(); return; } }   // arrow keys nudge a level by one tick, Shift by ten (15 Dec 2026)
    // (Ctrl+D is the browser's bookmark key: duplicating is in the right-click menu, 16 Dec 2026)
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.code === 'KeyC' && SEL) { const d = load(SEL.mk)[SEL.i]; if (d) { CLIP = { ...d }; CLIP_MK=SEL.mk; note('Drawing copied: Ctrl+V pastes it.'); } return; }   // copy and paste, as on TradingView (15 Dec 2026)
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.code === 'KeyV' && CLIP) { e.preventDefault(); const cx = LASTCX || CX.find((c) => c.visible()); if (!cx) return; const mk = mkOf(cx), L = load(mk), c = { ...CLIP }; if(CLIP_MK!==mk)clearPositionContract(c); delete c.lock; delete c.alert; delete c.fired; for (const k of ['p1', 'p2', 'p3', 'price', 'sl']) if (fin(c[k])) c[k] *= 1.002; c.at = Math.floor(Date.now() / 1000); delete c.editedAt; L.push(c); SEL = { mk, i: L.length - 1 }; SELC = cx; save(mk); bar(); paintAll(); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && SEL && !e.ctrlKey && !e.metaKey) { e.preventDefault(); remove(SEL.mk, SEL.i); }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.code === 'KeyZ' || e.code === 'KeyY')) { e.preventDefault(); back(e.code === 'KeyY' || e.shiftKey ? REDO : UNDO, e.code === 'KeyY' || e.shiftKey ? UNDO : REDO); } });
  // ---- the drawings list (27 Nov 2026): every drawing of the market on the chart, newest first; a row selects it and brings it into
  // view, with its eye, one place up, lock and delete. Since 24 Dec 2026 the page's indicators stand above them (window.msChartItems). Opened from the right-click menu or Alt+L. Nothing new is stored.
  const NAMES = {fbt:'Trend-Based Fib Time',frvp:'Fixed Range Volume Profile',fibchannel:'Fib Channel',avp:'Anchored Volume Profile',cyc:'Time cycles',call:'Callout',img:'Picture',...Object.fromEntries(Object.entries(CATALOG).map(([k,[name]])=>[k,name])),info:'Info line',ft:'Fibonacci time zones',reg:'Regression trend',fe:'Trend-based Fibonacci extension',angle:'Trend angle',ray:'Trend ray',extended:'Extended line',pr:'Price range',dr:'Date range', cl: 'Cross line', tri: 'Triangle', h: 'Horizontal line', hr: 'Horizontal ray', v: 'Vertical line', t: 'Trend line', r: 'Box', o: 'Ellipse', f: 'Fibonacci', a: 'Arrow', x: 'Text', c: 'Channel', m: 'Price range', w: 'Anchored VWAP', p: 'Measured move', b: 'ATR band', lp: 'Long position', sp: 'Short position', pf: 'Pitchfork', pl: 'Price label' };
  let LIST = null, LISTCX = null, LPICK = false;   // LPICK: the list's rows are ticked, not opened
  const fmtP = (cx, p) => (p > 0 ? (cx && cx.fmt ? cx.fmt(p) : (+p).toFixed(2)) : '');
  const fmtT = (t) => { if (!(t > 0)) return ''; const d = new Date(t * 1000); return d.getUTCDate() + ' ' + 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[d.getUTCMonth()] + ', ' + d.toISOString().slice(11, 16) + ' UTC'; };
  // Security pass (10 Dec 2026): a text drawing's words are the member's own typing: escaped before they go into the list's markup
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LI = { eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', off: '<path d="M4 4l16 16M9.5 5.4A9 9 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3 3.6M6 7a16 16 0 0 0-4 5s4 7 10 7a9 9 0 0 0 4-1"/>', up: '<path d="M12 19V5M6 11l6-6 6 6"/>', lock: '<path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>', open: '<path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 6.6-1.6"/>', rm: '<path d="M6 6l12 12M18 6L6 18"/>' };
  const lic = (k) => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LI[k]}</svg>`;
  const lb = (attr, i, icon, label, more = '') => `<button type="button" class="dl-ic" ${attr}="${i}" title="${label}" aria-label="${label}"${more}>${lic(icon)}</button>`;
  function rowsOf(cx) { const mk = mkOf(cx), L = load(mk);
    return L.map((d, i) => ({ i, d })).reverse().map(({ i, d }) => { const filtered = !d.hid && !onInterval(cx,d), nm = esc(NAME[d.zone?.kind] || NAMES[d.type] || d.type), pr = d.type === 'h' || d.type === 'b' ? d.price : d.p1 ?? d.vertices?.[0]?.[1], t = d.t1 ?? d.vertices?.[0]?.[0], what = d.type === 'x' || d.type === 'call' ? '“' + esc(String(d.text || '').slice(0, 24)) + '”' : fmtP(cx, pr);
      const sub = [what, t ? fmtT(t) : '', d.alert ? 'alert' : '', d.hid ? 'hidden' : filtered ? 'Hidden on this timeframe' : ''].filter(Boolean).join(' · ');
      if (LPICK) { const on = !!(MULTI && MULTI.mk === mk && MULTI.s.has(d)); return `<li class="pk${on ? ' on' : ''}${d.hid ? ' off' : ''}"><label><input type="checkbox" data-pk="${i}"${on ? ' checked' : ''}><span class="dl-go"><b>${nm}</b><span>${sub}</span></span></label></li>`; }
      return `<li class="${SEL && SEL.mk === mk && SEL.i === i ? 'on' : ''}${d.hid ? ' off' : ''}"><button type="button" class="dl-go" data-i="${i}"><b>${nm}</b><span>${sub}</span></button>`
        + lb('data-hd', i, d.hid ? 'off' : 'eye', (d.hid ? 'Show ' : 'Hide ') + nm, ` aria-pressed="${!!d.hid}"`)
        + (window.CPSmart&&d.smart&&!d.lock?`<button type="button" class="dl-ic" data-smart-list="${i}" title="Smart settings">✦</button>`:'')
        + lb('data-up', i, 'up', 'Bring forward: ' + nm, i === L.length - 1 ? ' disabled' : '')
        + lb('data-lk', i, d.lock ? 'lock' : 'open', (d.lock ? 'Unlock ' : 'Lock ') + nm, ` aria-pressed="${!!d.lock}"`)
        + `<button type="button" class="dl-ic" data-rm="${i}" title="Delete ${nm}" aria-label="Delete ${nm}"${d.lock ? ' disabled' : ''}>${lic('rm')}</button></li>`; }).join(''); }
  const itemsOf = () => { try { return (window.msChartItems && window.msChartItems.list(LISTCX)) || null; } catch (e) { return null; } };
  function indRows(I) { return I.map((x) => { const nm = esc(x.name); return `<li class="${x.off ? 'off' : ''}"><button type="button" class="dl-go" data-n="${x.i}" title="Settings of ${nm}"><b>${nm}</b><span>${esc(x.where)}${x.off ? ' · hidden' : ''}</span></button>`
    + lb('data-ne', x.i, x.off ? 'off' : 'eye', (x.off ? 'Show ' : 'Hide ') + nm, ` aria-pressed="${!!x.off}"`) + lb('data-nu', x.i, 'up', 'Move up: ' + nm, x.i ? '' : ' disabled') + lb('data-nr', x.i, 'rm', 'Remove ' + nm) + '</li>'; }).join(''); }
  function listDraw() { if (!LIST || LIST.hidden || !LISTCX) return; const n = load(mkOf(LISTCX)).length, I = itemsOf(), at = LIST.scrollTop, f = LIST.contains(document.activeElement) ? document.activeElement : null, key = f && [...f.attributes].find((q) => /^data-/.test(q.name));
    LIST.innerHTML = `<div class="dl-h"><b>On this chart</b><span>${String(mkOf(LISTCX)).toUpperCase()}</span><button type="button" class="dl-ic" data-x title="Close" aria-label="Close">${lic('rm')}</button></div>`
      + (I ? `<h4>Indicators <small>${I.length}</small></h4>` + (I.length ? `<ul>${indRows(I)}</ul>` : '<p class="dl-e">No indicators yet.</p>') + `<div class="dl-hh"><h4>Drawings <small>${n}</small></h4>${n > 1 ? `<span class="dl-m">${LPICK ? '<button type="button" data-pall>All</button>' : ''}<button type="button" data-psel aria-pressed="${LPICK}">${LPICK ? 'Done' : 'Select'}</button></span>` : ''}</div>` : '')
      + (n ? `<ul>${rowsOf(LISTCX)}</ul>` : '<p class="dl-e">No drawings on this market yet. Pick a tool on the left (or Alt+T, Alt+H, …) and draw.</p>')
      + (LPICK && n ? `<div class="dl-f"><b>${picked().length} selected</b><button type="button" data-pstyle${picked().length ? '' : ' disabled'}>Move or recolour</button><button type="button" class="del" data-pdel${picked().length ? '' : ' disabled'}>Delete</button></div>` : '');
    LIST.scrollTop = at; if (key) { const b = LIST.querySelector(`[${key.name}="${key.value}"]`); if (b && !b.disabled) b.focus({ preventScroll: true }); else (LIST.querySelector('[data-x]')).focus({ preventScroll: true }); } }
  function focusOn(cx, d) { const c = toChart(d, cx.TZ), t = c.t1 ?? c.vertices?.[0]?.[0] ?? null; if (!t) return; const v = view(cx), lg = BT().tfLogical(v.bars, v.n, v.sec, t); if (lg == null) return;
    const ts = cx.chart.timeScale(), r = ts.getVisibleLogicalRange(); if (!r || (lg > r.from + 2 && lg < r.to - 2)) return; const w = r.to - r.from; ts.setVisibleLogicalRange({ from: lg - w / 2, to: lg + w / 2 }); }
  function openList(cx) { if (!cx) cx = LASTCX || CX.find((c) => c.visible()); if (!cx) return; LISTCX = cx;
    if (!LIST) { LIST = document.createElement('div'); LIST.id = 'ms-dlist'; LIST.className = 'ms-dlist'; LIST.setAttribute('role', 'dialog'); LIST.setAttribute('aria-label', 'On this chart: indicators and drawings');
      LIST.addEventListener('pointerdown', (e) => e.stopPropagation());
      LIST.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const mk = mkOf(LISTCX), L = load(mk);
        if(b.hasAttribute('data-smart-list'))return smartOpen(LISTCX,mk,L[+b.dataset.smartList]);
        if (b.hasAttribute('data-x')) { LIST.hidden = true; LPICK = false; bar(); return; }
        if (b.hasAttribute('data-psel')) { LPICK = !LPICK; SEL = null; if (!LPICK) MULTI = null; bar(); paintAll(); listDraw(); return; }
        if (b.hasAttribute('data-pall')) { const all = L.filter((d) => !d.hid); MULTI = MULTI && MULTI.s.size >= all.length ? null : { mk, cx: LISTCX, s: new Set(all) }; SEL = null; bar(); paintAll(); listDraw(); return; }
        if (b.hasAttribute('data-pstyle')) { LIST.hidden = true; LPICK = false; bar(); note('Drag one of them and they all move. The bar changes their colour.'); return; }
        if (b.hasAttribute('data-pdel')) { manyGone(); return; }
        const I = window.msChartItems; for (const [k, act] of [['ne', 'eye'], ['nu', 'up'], ['nr', 'remove'], ['n', 'open']]) if (b.dataset[k] != null) { if (act === 'open') LIST.hidden = true; if (I) I.act(LISTCX, act, +b.dataset[k]); listDraw(); return; }
        if (b.dataset.hd != null) { const i = +b.dataset.hd, d = L[i]; if (d) { if (d.hid) delete d.hid; else { d.hid = true; if (SEL && SEL.mk === mk && SEL.i === i) SEL = null; HOV = null; } save(mk); bar(); paintAll(); } listDraw(); return; }
        if (b.dataset.up != null) { const i = +b.dataset.up; if (L[i] && L[i + 1]) { [L[i], L[i + 1]] = [L[i + 1], L[i]]; if (SEL && SEL.mk === mk) SEL.i = SEL.i === i ? i + 1 : SEL.i === i + 1 ? i : SEL.i; HOV = null; save(mk); bar(); paintAll(); } listDraw(); return; }
        if (b.dataset.rm != null) { remove(mk, +b.dataset.rm); listDraw(); return; }
        if (b.dataset.lk != null) { const d = L[+b.dataset.lk]; if (d) { if (d.lock) delete d.lock; else d.lock = true; save(mk); bar(); paintAll(); } listDraw(); return; }
        if (b.dataset.i != null) { const i = +b.dataset.i; if (!L[i]) return; if (L[i].hid) { delete L[i].hid; save(mk); } SEL = { mk, i }; SELC = LISTCX; if(!onInterval(LISTCX,L[i])){LIST.hidden=true;bar();openSettings(mk,i);return;} focusOn(LISTCX, L[i]); paintAll(); bar(); listDraw(); } });
      LIST.addEventListener('change', (e) => { if (e.target.dataset.pk != null) pick(LISTCX, mkOf(LISTCX), load(mkOf(LISTCX))[+e.target.dataset.pk]); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && LIST && !LIST.hidden) { LIST.hidden = true; LPICK = false; bar(); } }); }
    if (LIST.parentNode !== fsHost()) fsHost().appendChild(LIST); LIST.hidden = false; LPICK = false; listDraw(); }
  // a level from the price scale's menu (X Charts): a horizontal line, with an alert when asked
  window.msDrawLevel = (cx, price, alert) => drawLevel(cx, price, alert, false);
  api.saturnLevel = (cx, price) => drawLevel(cx, price, false, true);
  const drawLevel = (cx, price, alert, saturn) => { if (!BT() || !(price > 0)) return; LASTCX = cx; const d = { type: 'h', price }; if (alert) d.alert = true; commit(mkOf(cx), d, saturn);
    if (alert) { note('Alert on: you are told when price crosses this line while this page is open. A level line also reaches your phone when notifications are on (Profile).'); try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch (e) {} } };
  // the alerts of every market, for the page's alerts list (15 Dec 2026): a line, ray or trend line marked "Alert" (on) or one that has fired
  window.msAlerts = () => { const out = []; try { for (let q = 0; q < localStorage.length; q++) { const key = localStorage.key(q); if (!key || key.indexOf('ms-dr-') !== 0) continue; const mk = key.slice(6); if (/^(mag|fav|sty)$/.test(mk)) continue;
        load(mk).forEach((d, i) => { if (!d.alert && !d.fired) return; const now = Math.floor(Date.now() / 1000); out.push({ mk, i, type: d.type, price: d.type === 'h' ? d.price : d.type === 'hr' ? d.p1 : (d.type === 't' ? levelNow(d, now) : null), on: !!d.alert, fired: d.fired || 0, lock: !!d.lock }); }); } } catch (e) {} return out; };
  window.msAlertSet = (mk, i, on) => { const d = load(mk)[i]; if (!d) return false; if (on) { d.alert = true; delete d.fired; } else delete d.alert; save(mk); bar(); paintAll(); return true; };
  window.msAlertRemove = (mk, i) => remove(mk, i);
  window.msDrawList = openList; window.msDrawListed = () => listDraw(); window.msDrawHide = (on) => setHide(on == null ? !HIDE : on);
  window.msDrawUndo = () => back(UNDO, REDO); window.msDrawRedo = () => back(REDO, UNDO);
  addEventListener('scroll', () => { if (SEL) bar(); }, { passive: true });

  // ---- charts: the page registers each one ----
  function attach(cx) { if (CX.includes(cx)) return; CX.push(cx); strip(); favs();
    const el = cx.el; el.addEventListener('lostpointercapture', (e) => { if (GES?.kind === 'stroke' && GES.cx === cx && GES.id === e.pointerId) endStroke(GES, true); });   // a brush stroke the browser took away ends; it does not stay on the pointer
    el.addEventListener('pointerdown', (e) => down(cx, e), true); el.addEventListener('pointermove', (e) => move(cx, e), true);
    el.addEventListener('pointerleave', () => { cx.ring = null; if (HOV) { HOV = null; paintAll(); } });
    el.addEventListener('dblclick', e=>{if(DRAFT?.cx===cx&&finishVertices()){e.preventDefault();e.stopPropagation();}},true);
    el.addEventListener('contextmenu', (e) => {if(TOOL==='polyline'&&DRAFT?.cx===cx&&finishVertices()){e.preventDefault();return;}menu(cx,e);});
    el.addEventListener('dblclick', (e) => { if (!BT() || TOOL) return; const r = el.getBoundingClientRect(), px=e.clientX-r.left, py=e.clientY-r.top;
      const text=fibTextHit(cx,px,py);
      if(text){e.preventDefault();e.stopPropagation();void editFibText(cx,text);return;}
      const h = hitAt(cx,px,py); if (!h) return; const L = load(h.mk), d = L[h.i];
      if (d && d.type !== 'x' && PRICEF(d).length && !d.lock) { e.preventDefault(); e.stopPropagation(); SEL = { mk: h.mk, i: h.i }; SELC = cx; bar(); paintAll(); const f = document.querySelector('#ms-dsel input[data-px]'); if (f) { f.focus({ preventScroll: true }); f.select(); } return; }   // a double-click on a level goes straight to its price box (15 Dec 2026)
      if (d && d.type !== 'x' && !d.lock && !PRICEF(d).length) { e.preventDefault(); e.stopPropagation(); SEL = { mk: h.mk, i: h.i }; SELC = cx; bar(); paintAll(); openSettings(h.mk, h.i); return; }   // a double-click on any other drawing opens its settings
      if (!d || d.type !== 'x' || d.lock) return; e.preventDefault(); e.stopPropagation(); askText(d.text).then((s) => { if (s && L[h.i] === d) { d.text = s; d.editedAt = Math.floor(Date.now() / 1000); save(h.mk); bar(); paintAll(); } }); }, true);
    paint(cx); }
  // a gesture ends wherever the pointer is let go (20 Nov 2026): the listeners were on each chart, so a drawing dragged off its
  // chart and released there stayed "held" and followed the mouse with no button down, and the chart stayed locked
  const endGes = (ev) => {
    if(GES?.kind==='stroke'){if(ev.type==='blur'||ev.pointerId===GES.id)endStroke(GES,ev.type!=='pointerup',ev);return;}
    if(GES)up(GES.cx);
  };
  addEventListener('pointerup', endGes, true); addEventListener('pointercancel', endGes, true); addEventListener('blur', endGes);
  const reg = window.msCharts = window.msCharts || { list: [], add(cx) { this.list.push(cx); document.dispatchEvent(new CustomEvent('ms:chart', { detail: cx })); } };
  reg.list.forEach(attach); document.addEventListener('ms:chart', (e) => attach(e.detail));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', strip); else strip();
  // a full-screen element hides everything outside it: the style bar and the menu move into it, and back (18 Nov 2026)
  // 20 Nov 2026: each chart's timeframe menu and the page's toasts (a line alert) move with them
  const fsMove = () => { const host = fsHost(); for (const id of ['ms-dsel', 'ms-many', 'ms-tpl', 'ms-cmenu', 'ms-ph-menu', 'ms-toasts', 'ms-dlist', 'ms-favbar', 'ms-dset']) { const el = document.getElementById(id); if (el && el.parentNode !== host) host.appendChild(el); } hint(); favs(); setTimeout(paintAll, 120); };
  document.addEventListener('fullscreenchange', fsMove); document.addEventListener('ms:fs', fsMove);
  // ---- line alerts (19 Nov 2026): a horizontal line, ray or trend line marked "Alert" tells you once when the live price crosses
  // it while the page is open (a note on the page, and a browser notification when allowed); then the alert switches itself off.
  // Display only: nothing is sent anywhere and no order is placed.
  const LASTPX = {};
  function levelNow(d, t) { if (d.type === 'h') return d.price; if (d.type === 'hr') return t >= d.t1 ? d.p1 : null;
    if (d.type === 't') { const a = Math.min(d.t1, d.t2), b = Math.max(d.t1, d.t2); if (t < a || (t > b && !d.ext) || d.t1 === d.t2) return null; return BT().lineAt(d, t); } return null; }
  // duplicate the selected drawing (one place for the menu and any future key): no lock, no alert, a little further along
  function dupSel() { if (!SEL) return; const mk = SEL.mk, L = load(mk), d = L[SEL.i]; if (!d) return; const c = { ...d }; delete c.lock; delete c.alert; delete c.fired; for (const k of ['p1', 'p2', 'p3', 'price', 'sl']) if (fin(c[k])) c[k] *= 1.002; c.at = Math.floor(Date.now() / 1000); L.push(c); SEL = { mk, i: L.length - 1 }; save(mk); bar(); paintAll(); note('Drawing duplicated.'); }
  function alertCheck() { if (!BT()) return; if (!Object.values(ST).some((L) => L && L.some((d) => d.alert))) { for (const k of Object.keys(LASTPX)) delete LASTPX[k]; return; } const t = Math.floor(Date.now() / 1000), done = new Set();
    for (const cx of CX) { const mk = mkOf(cx); if (done.has(mk) || (cx.replay && cx.replay())) continue; const B = (cx.raw || cx.bars)() || [];   // a chart in replay shows old prices
      if (!B.length) continue; done.add(mk);
      const z = B[B.length - 1], px = z.close, sec = cx.sec(), was = LASTPX[mk]; if (!fin(px)) continue; LASTPX[mk] = { px, t: z.time, hi: z.high, lo: z.low, sec }; if (!was) continue; const prev = was.px, [lo, hi] = swept(was, B, sec); if (lo === hi) continue; let ch = false;
      for (const d of load(mk)) { if (!d.alert) continue; const lv = levelNow(d, t); if (!fin(lv) || lv < lo || lv > hi) continue;
        delete d.alert; d.fired = t; ch = true; const I = window.msPaperHost && window.msPaperHost.insts && window.msPaperHost.insts[mk], name = (I && I.label) || mk.toUpperCase();
        const what = d.type === 'h' ? 'line' : d.type === 'hr' ? 'ray' : 'trend line', msg = `${name} ${lv > prev || (lv === prev && px > prev) ? 'rose through' : 'fell through'} your ${what} at ${cx.fmt(lv)}.`; alertToast(msg); alertCue(msg);
        try { if ('Notification' in window && Notification.permission === 'granted') new Notification('Line alert', { body: msg, tag: 'ms-line-' + mk + '-' + t, icon: '/icons/icon-192.png' }); } catch (e) {} }
      if (ch) { save(mk); bar(); paintAll(); } } }
  // an alert you cannot miss (16 Dec 2026, "critical stuff that changes the user experience"): besides the toast and the system notice, a soft two-note chime
  // (off with the switch in the Alerts panel) and, when the tab is in the background, the tab's title flashes the message until you come back
  function alertCue(msg) {
    const on = window.msAlertSnd !== false;   // X Charts keeps the switch in its own saved state and sets this
    if (on) try { const A = window.AudioContext || window.webkitAudioContext; if (A) { const ctx = (alertCue.c = alertCue.c || new A()); if (ctx.state === 'suspended') ctx.resume(); const t0 = ctx.currentTime;
      [[880, 0], [1175, 0.16]].forEach(([f, dt]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t0 + dt); g.gain.exponentialRampToValueAtTime(0.22, t0 + dt + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.32); o.connect(g); g.connect(ctx.destination); o.start(t0 + dt); o.stop(t0 + dt + 0.34); }); } } catch (e) {}
    if (document.hidden) { clearInterval(alertCue.t); const base = document.title.replace(/^🔔 /, ''); window.msAlertFlash = '🔔 ' + msg; let flip = true; document.title = window.msAlertFlash;
      alertCue.t = setInterval(() => { document.title = flip ? base : window.msAlertFlash; flip = !flip; }, 1000);
      const stop = () => { if (document.hidden) return; clearInterval(alertCue.t); window.msAlertFlash = null; document.title = base; document.removeEventListener('visibilitychange', stop); }; document.addEventListener('visibilitychange', stop); } }
  function alertToast(msg, head) { const box = document.getElementById('ms-toasts'); if (!box) { note(msg); return; } const el = document.createElement('div'); el.className = 'ms-toast'; el.setAttribute('role', 'status');
    el.innerHTML = '<b></b><span></span>'; el.querySelector('b').textContent = head || 'Line alert'; el.querySelector('span').textContent = msg; box.appendChild(el); setTimeout(() => el.remove(), 12000); }
  window.msAlertSay = (msg, head) => { alertCue(msg); alertToast(msg, head); try { if (document.hidden && 'Notification' in window && Notification.permission === 'granted') new Notification('Aureum Desk', { body: msg }); } catch (e) {} };   // X Charts's condition alerts
  setInterval(alertCheck, 1500);
  window.msLineAlerts = () => Object.fromEntries(Object.entries(ST).map(([k, v]) => [k, { on: v.filter((d) => d.alert).length, fired: v.filter((d) => d.fired).length }]));
  // read-only view for the audit
  window.msDrawSettings = (mk, i) => openSettings(mk, i);
  window.msDrawState = () => ({ tool: TOOL, mag: MAG, sel: SEL, charts: CX.length, shapes: Object.fromEntries(Object.entries(ST).map(([k, v]) => [k, v.length])), geo: CX.filter((c) => c.visible()).map((c) => ({ id: c.id, mk: mkOf(c), g: load(mkOf(c)).map((d) => geo(c, d)) })) });
  window.msDrawRepaint = paintAll;
  window.msChartX = (cx, t) => X(cx, t);   // a time (chart time) to x on that chart, between candles too: used by the paper account (19 Nov 2026)
})();
