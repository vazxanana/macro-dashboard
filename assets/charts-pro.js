/* X Charts, the page (1 Dec 2026, owner: "Do a separate app that is only charts like tradingview but better").
   A page of its own (charts-pro.html at /pro): 1-4 charts side by side, each its own market and timeframe, every market of the
   candle service, seconds to months, live ticks, indicators, the Desk's drawing tools (assets/ms-draw.js through
   window.msCharts), a watchlist, bar replay, a picture of the chart. Signed-in members only.
   DISPLAY ONLY: no order, no broker, no council file; it reads /api/me, /md/bars and /md/stream and nothing else.
   Browser storage: one display preference, cp-state (layout, markets, timeframes, indicators, watchlist); drawings are the
   drawing layer's own ms-dr-<market>. window.cpState() is a read-only view for the audit. */
(function () {
  'use strict';
  const bootAt = performance.now();
  const C = window.CPC, LW = window.LightweightCharts, $ = (s, r) => (r || document).querySelector(s);
  // the replay dock's icons (15 Dec 2026): drawn, not text glyphs
  const _ic = (b) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">${b}</svg>`;
  const RP_IC = { pick: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v16M9 8l-4 4 4 4M5 12h4M16 6h3M16 12h3M16 18h3"/></svg>', back: _ic('<path d="M7 5h2v14H7zM20 5v14L10 12z"/>'), fwd: _ic('<path d="M15 5h2v14h-2zM4 5v14l10-7z"/>'), play: _ic('<path d="M7 4.5v15l12-7.5z"/>'), pause: _ic('<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/>') };
  const MD = '/md/';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  let S; try { S = C.normState(JSON.parse(ls.get('cp-state') || 'null')); } catch (e) { S = C.normState(null); }
  // the charts' clock (22 Dec 2026, a member: "add timezone settings"): S.tz is a zone of C.ZONES, '' the device's own. The library draws
  // times as UTC, so every time handed to it is moved by one offset; a daily or longer candle is a date, not a moment, and is not moved
  let TZ = C.zoneOffset(S.tz, Date.now() / 1000);
  const tzOf = (c) => (tfOf(c).sec >= 86400 ? 0 : TZ);
  // a candle from the other half of the year sits an hour off that one offset: its words are read at its own moment
  const trueT = (c, t) => { const z = tzOf(c); return tfOf(c).sec >= 86400 ? t : t + C.zoneOffset(S.tz, t - z) - z; };
  // a window opened with ?s=<market>&tf=<timeframe> (a pop-out for a second screen) shows that one chart and never writes the saved layout
  const QS = new URLSearchParams(location.search), POP = !!(QS.get('s') && C.BY[QS.get('s')]);
  if (POP) { S.n = 1; S.act = 0; S.cells[0].k = QS.get('s'); if (C.TF[QS.get('tf')]) S.cells[0].tf = QS.get('tf'); S.wl = false; }
  // /pro?v=<token> (22 Dec 2026): a view someone shared. It is drawn from the link and nothing here is written over the reader's own charts
  const LIVE = QS.has('live'), VT = QS.get('v') || (LIVE ? 'live' : ''); let VIEW = null;   // ?live=1 (23 Dec 2026): the desk's live room, watched like a shared view
  // the open watchlist is S.watch; with several lists its copy in S.wls is kept the same here, in one place. A change to the indicators becomes a step of the drawing
  // tools' Undo (25 Dec 2026): one list of steps for the page, so Ctrl+Z and the rail's button take back whichever came last
  let INDWAS = JSON.stringify(S.ind);
  const save = () => { if (S.wls) S.wls.l[S.wls.a].k = S.watch.slice(); indStep(); store(); };
  const indStep = () => { const now = JSON.stringify(S.ind); if (now === INDWAS) return; if (window.MSDraw && window.MSDraw.step) window.MSDraw.step('#ind', INDWAS); INDWAS = now; };
  const store = () => { if (!POP && !VT) { ls.set('cp-state', JSON.stringify(S)); if (window.CPSYNC) window.CPSYNC.touch(); } if (window.msDrawListed) setTimeout(window.msDrawListed, 0); };
  const applyTheme = () => { if (S.theme) document.documentElement.dataset.theme = S.theme; };
  applyTheme(); if (POP) document.documentElement.dataset.pop = '1';
  const CELLS = [], Q = Object.create(null), DAYS = Object.create(null), ES = Object.create(null);
  let lead = 0, syncing = false, palFor = null;

  // ---- colours: every token handed to a canvas is made solid first (a see-through token paints black on a canvas) ----
  function auSolid(v, bg) {
    const m = /^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+))?\s*\)$/.exec(String(v).trim()); if (!m) return String(v).trim();
    const a = m[4] == null ? 1 : +m[4]; if (a >= 1 || a < 0.4) return a >= 1 ? `rgb(${m[1]}, ${m[2]}, ${m[3]})` : String(v).trim();
    const b = /^#?([0-9a-f]{6})$/i.exec(String(bg).trim()), B = b ? [0, 2, 4].map((i) => parseInt(b[1].slice(i, i + 2), 16)) : [18, 19, 21];
    return '#' + [1, 2, 3].map((i) => Math.round(+m[i] * a + B[i - 1] * (1 - a)).toString(16).padStart(2, '0')).join('');
  }
  const hexOfRgb = (c) => { const m = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(c); return m ? '#' + [1, 2, 3].map((i) => (+m[i]).toString(16).padStart(2, '0')).join('') : c; };
  const handset=document.documentElement.dataset.pview==='phone';
  const narrowQuery=handset?'all':'(max-width: 700px)';
  const PHONE=matchMedia(narrowQuery);
  const phoneCanvas=()=>matchMedia(narrowQuery).matches&&!document.documentElement.hasAttribute('data-pup')&&ls.get('cp-phone-canvas')!=='theme';
  if(phoneCanvas()&&!ls.get('cp-state')){
    S.cells[0].tf='4h';
    Object.assign(S,{vol:false,lvl:false,brk:false,wm:false,ind:[]});
  }
  function look() {
    const cs = getComputedStyle(document.documentElement), raw = (n, d) => (cs.getPropertyValue(n) || '').trim() || d;
    const page = raw('--au-bg', '#121315'), bg = hexOfRgb(auSolid(raw('--au-surface', page), page)), t = (n, d) => auSolid(raw(n, d), bg);   // the chart sits on the panel's own surface (crystal look), solid
    // the indicator lines' own palette from the theme (21 Dec 2026, the design packs: a restrained set, no rainbow); none set = the old list
    const ind = [1, 2, 3, 4, 5, 6, 7, 8].map((k) => raw('--cp-ind-' + k, '')); 
    const L = { ind: ind.every(Boolean) ? ind : null, bg, ink: t('--au-ink-2', '#b8bcc4'), faint: t('--au-ink-3', '#8e939b'), line: raw('--au-line', 'rgba(255,255,255,.08)'), up: t('--au-gain', raw('--buy', '#26a69a')), dn: t('--au-loss', raw('--sell', '#ef5350')),   // the candles keep the theme's own gain / loss colours (21 Dec 2026, owner: "not the candles but the rest"): the design packs' green and red are for the page, not the candles
      accent: t('--au-accent', '#9db4d3') };
    // the member's own colours on top of the theme (1 Dec 2026): body, border and wick a side, the chart's background, the grid
    try { document.documentElement.style.setProperty('--cp-panel', bg); } catch (e) {}
    const K = S.col || {}; L.themeUp = L.up; L.themeDn = L.dn; L.themeBg = bg;
    if (K.up) L.up = K.up; if (K.dn) L.dn = K.dn; L.bUp = K.bUp || L.up; L.bDn = K.bDn || L.dn; L.wUp = K.wUp || L.up; L.wDn = K.wDn || L.dn;
    L.own = !!K.bg; if (K.bg) { L.bg = K.bg; L.light = C.lum(K.bg) > 0.4; L.ink = L.light ? '#454b55' : '#b8bcc4'; L.faint = L.light ? '#5b616a' : '#a4a9b1'; L.line = L.light ? 'rgba(16,24,40,.12)' : 'rgba(255,255,255,.10)'; }
    L.grid = K.grid ? (K.bg ? (L.light ? 'rgba(16,24,40,.07)' : 'rgba(255,255,255,.06)') : auSolid(L.line, bg)) : null;
    // Keep explicit colours and the desk palette. New phone charts use the Lagoon palette.
    if(phoneCanvas()&&!K.bg){
      const p=C.PRESETS.find(x=>x.id==='lagoon').col;
      Object.assign(L,{own:true,light:true,bg:p.bg,ink:'#263144',faint:'#56657b',line:'#e7ecf2',grid:K.grid?'#e5eaf0':null,
        up:K.up||p.up,dn:K.dn||p.dn,bUp:K.bUp||K.up||p.bUp,bDn:K.bDn||K.dn||p.bDn,
        wUp:K.wUp||K.up||p.wUp,wDn:K.wDn||K.dn||p.wDn});
    }else if(!K.bg&&!K.up&&!K.dn&&L.up===L.themeUp){
      const p=C.PRESETS.find(x=>x.id===(C.lum(bg)>.4?'lagoon':'eclipse')).col;
      if(!L.ind&&!PHONE.matches&&!K.bUp&&!K.bDn&&!K.wUp&&!K.wDn)Object.assign(L,{up:p.up,dn:p.dn,bUp:K.bUp||p.bUp,bDn:K.bDn||p.bDn,wUp:K.wUp||p.wUp,wDn:K.wDn||p.wDn});
    }
    if(L.own&&L.light)L.ind=['#3068b0','#a86126','#7851aa','#087969','#b24363','#618023','#94630d','#5c6993'];
    if(L.own&&L.bg==='#14171f')L.ind=['#79beb7','#d7a2c6','#a7a5eb','#6bb6df','#ef977d','#b7cf99','#b1bfd7','#cca8ec'];
    return L;
  }
  // a chart with its own background carries its own ink (legend, buttons on the chart), whatever the page theme is
  function skin(c) { if (LK.own) { c.el.style.setProperty('--cp-bg', LK.bg); c.el.dataset.chart = LK.light ? 'light' : 'dark'; } else { c.el.style.removeProperty('--cp-bg'); delete c.el.dataset.chart; } }
  let LK = look();
  // ---- the Desk's chart markups (assets/cp-markup.js, window.CPM; 4 Dec 2026, owner: "the charts and chart pro should be one"):
  //      the Meridian markup, the market cycle and the Mosha layer, read on closed candles. A reading of structure, not a tested rule ----
  const MK = window.CPM || null;
  // the page's indicators for the list "On this chart" (24 Dec 2026, assets/ms-draw.js openList): they are shared by every chart of the page
  window.msChartItems = {
    list: () => S.ind.map((x, i) => ({ x, i })).filter((o) => C.IND[o.x.t]).map(({ x, i }) => ({ i, name: indName(x), off: !!x.off, where: C.IND[x.t].on === 'osc' ? 'Own pane' : 'On the price' })),
    act: (cx, what, i) => { const x = S.ind[i]; if (!x) return; if (what === 'open') { const el = CELLS[S.act] && CELLS[S.act].el; if (el) openInd($('.cp-ch', el), i); return; }
      if (what === 'eye') { if (x.off) delete x.off; else x.off = true; } else if (what === 'remove') S.ind.splice(i, 1); else if (what === 'up' && i > 0) [S.ind[i - 1], S.ind[i]] = [S.ind[i], S.ind[i - 1]]; else return;
      S.ind = C.cleanInd(S.ind); save(); indsAgain(); }
  };
  const indsAgain = () => { CELLS.forEach((c) => { if (c.i < S.n && c.bars.length) { inds(c); legend(c, null); sessSoon(c); } }); if (window.msVprofRepaint) window.msVprofRepaint(); };
  if (window.MSDraw && window.MSDraw.own) window.MSDraw.own['#ind'] = { get: () => JSON.stringify(S.ind), set: (t) => { const n = S.ind.length; try { S.ind = C.cleanInd(JSON.parse(t)); } catch (e) { return; } INDWAS = JSON.stringify(S.ind); closePop(); save(); indsAgain(); note(S.ind.length > n ? 'The indicator is back.' : S.ind.length < n ? 'The indicator is off again.' : 'The indicator\'s settings are as they were.'); } };
  window.msInd = { list: () => S.ind.filter((x) => x.t === 'vprof' && !x.off).slice(0, 1).map((x) => ({ type: 'vprof', rows: x.p.rows, va: x.p.va, color: (x.c && x.c[0]) || '#f29900' })) };
  const indName = (x) => { const d = C.IND[x.t]; if (d && d.mine && window.CPS) { const q = window.CPS.get(x.sid); return q ? q.name : 'My indicator (deleted)'; } return d ? d.name : x.t; };
  const isLight = () => (LK.own ? !!LK.light : document.documentElement.dataset.theme === 'light' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: light)').matches));
  function mku(c) {
    if (!MK || !c || !c.bars) return; const k = S.cells[c.i].k, on = !!S.mk.on && mkFree(k) && c.i < S.n && !built(c);   // the markup reads time candles
    let r = null; try { r = MK.paint({ on, k, tf: S.cells[c.i].tf, sec: tfOf(c).sec, dec: mk(c).dec, bars: shown(c), show: mkShow(), series: c.series, tz: tzOf(c), replay: !!c.replay }); } catch (e) { r = null; }
    const tag = $('.cp-cy', c.el), s = r && r.stage; if (tag) { tag.hidden = !s; if (s) { tag.textContent = s.w; tag.className = 'cp-cy ' + s.cls; tag.title = s.tip + ' A reading of structure, not a tested rule.'; } }
    if (c.i === S.act) cyStrip(on ? r : null, c);
    if (on) MK.want(k, mkShow());
  }
  function cyStrip(r, c) {
    const el = $('#cp-cycle'); if (!el) return; const T = r && MK.cycleText(r.cycle, MK.fmtOf(mk(c).dec)); el.hidden = !T; if (!T) { el.innerHTML = ''; return; }
    el.innerHTML = `<span class="cy-h">Market cycle</span>${T.chips.map((x) => `<span class="cy-c ${esc(x.cls)}" title="${esc(x.tip)}">${esc(x.text)}</span>`).join('')}${T.say ? `<span class="cy-say">${esc(T.say)} <small>A reading of structure, not a tested rule.</small></span>` : ''}`;
  }
  const mkAll = () => CELLS.forEach((c) => { if (c.bars.length) mku(c); });
  if (MK) MK.init({ bars: (k, tf, q) => bars(k, tf, q), light: isLight, bg: () => LK.bg, ink: () => LK.ink, redraw: (k) => CELLS.forEach((c) => { if (c.i < S.n && (k == null || S.cells[c.i].k === k) && c.bars.length) mku(c); }) });
  const IND_COL0 = ['#e0a84a', '#6aa5ff', '#c78bff', '#4fd1b5', '#ff8fa3', '#9ad36a', '#f2c94c', '#8fa3ff'];
  const IND_COL = new Proxy(IND_COL0, { get: (t, k) => ((LK && LK.ind) || t)[k] });   // the theme's palette when it has one
  const alpha = (hex, a) => { const m = /^#?([0-9a-f]{6})$/i.exec(hex); if (!m) return hex; const n = parseInt(m[1], 16); return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${a})`; };
  const hexOf = (c) => { const m = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(c); return m ? '#' + [1, 2, 3].map((i) => (+m[i]).toString(16).padStart(2, '0')).join('') : c; };

  // ---- data ----
  const CR=window.CPResearch, FEED=new Map();
  function recordFeed(k,tf,json) {
    const source=CR.feedSource(json?.src);
    FEED.set(k+'|'+tf,source);
    return C.clean(json?.bars);
  }
  // a timeframe of the member's own (24 Dec 2026): read as the candles it is built from, 5,000 at most a request, and folded (cp-core ownBars).
  // (lead: a month is dated the day before it starts; sun: a Sunday evening belongs to Monday). Only whole candles are handed on: a read by dates starts and ends on a candle's edge, a read of the newest ones drops the first, part one
  async function ownRead(k, tf, q) {
    const t = C.TF[tf], base = C.baseTf(tf, k), bs = C.TF[base].sec, get = (x) => bars(k, base, x), N = /\bn=(\d+)/.exec(q), F = /\bfrom=(\d+)/.exec(q), T = /\bto=(\d+)/.exec(q), PAGE = 4800, MOST = 6, lead = t.u === 'M' ? 2 * 86400 : 0, sun = t.u === 'd' ? 86400 : 0, now = Math.floor(Date.now() / 1000);
    if (C.CRYPTO.has(k)) return C.ownBars(await get('n=720'), tf, k).slice(1);   // the exchange gives its newest 720, whatever is asked
    const span = async (from, to) => { const W = []; for (let z = to; z > from && W.length < MOST; z -= PAGE * bs) W.unshift([Math.max(from, z - PAGE * bs), z]);
      const P = await Promise.all(W.map(([a, z]) => get(`from=${Math.max(1, a - lead - sun)}&to=${z === now ? z : z - lead}`))), whole = !W.length || W[0][0] <= from; return { whole, B: P.reduce((o, x) => C.merge(o, x), []) }; };
    if (F) { const to = Math.min(now, T ? +T[1] : now), a = C.ownSpan(t, +F[1], k)[0], z = Math.min(now, C.ownSpan(t, Math.max(+F[1], to - 1), k)[1]), R = await span(a, z), B = C.ownBars(R.B.filter((b) => b.time < z || z === now), tf, k).filter((b) => b.time >= a); return R.whole ? B : B.slice(1); }
    const need = Math.ceil((+(N ? N[1] : 500) + 1) * t.sec / bs * (t.u === 'd' ? 1.25 : 1)); let B = await get('n=' + Math.min(5000, need));
    if (need > 5000 && B.length) { const first = B[0].time, more = Math.min(PAGE * 3, need - 5000); B = C.merge((await span(first - Math.ceil(more * bs * 1.4), first)).B, B); }
    return C.ownBars(B, tf, k).slice(1);
  }
  const pendingBars=new Map();
  async function bars(k, tf, q) {
    if (tf === '1Y') return C.yearOf(await bars(k, '1M', String(q).replace(/\bn=(\d+)/, (m, n) => 'n=' + Math.min(5000, Math.max(24, +n * 12 + 12)))));
    if (!C.tfOk(k, tf)) return [];   // a crypto market on a timeframe Kraken does not have
    if (C.TF[tf] && C.TF[tf].own) return ownRead(k, tf, String(q));
    const src = C.CRYPTO.has(k) ? 'src=kraken&' : '';   // crypto: Kraken's candles through the same service (720 a read)
    const key=JSON.stringify([src,k,tf,q]);
    let request=pendingBars.get(key);
    if(!request){
      request=fetch(`${MD}bars?${src}sym=${k}&tf=${encodeURIComponent(tf)}&${q}`).then(r=>{if(!r.ok)throw new Error('candles '+r.status);return r.json();})
        .then(json=>recordFeed(k,tf,json)).finally(()=>pendingBars.delete(key));
      pendingBars.set(key,request);
      return request;
    }
    // Other panes may update their forming candle independently.
    const shared=await request;
    return Object.assign(shared.map(row=>({...row})),shared.past?{past:shared.past}:{});
  }
  // Published TradingView chart-interval bands (time-based only, descending). A
  // shared interval does not establish parity or imply the feed has full history.
  const MAGNIFIER_REFERENCE = 'https://www.tradingview.com/support/solutions/43000669285-what-is-bar-magnifier-backtesting-mode/';
  const MAGNIFIER_BANDS = [[604800,'1d'],[259200,'4h'],[86400,'1h'],[14400,'30m'],[3600,'10m'],[1800,'5m'],[900,'2m'],[600,'1m'],[300,'30s'],[60,'10s'],[30,'5s'],[1,'1s']];
  function magnifierFrames(market,base){
    return base<=86400?C.TFS.filter(x=>['5s','10s','30s','1m','2m','5m','10m','15m','30m','1h','2h','4h'].includes(x.id)&&x.sec<base&&base%x.sec===0&&86400%base===0&&C.tfOk(market,x.id)):[];
  }
  function magnifierPicker(market, chart, current){
    const base=chart.sec, frames=magnifierFrames(market,base);
    const ref=MAGNIFIER_BANDS.find(([min])=>base>=min)?.[1], frame=C.TF[ref], supported=frames.some(x=>x.id===ref);
    const why=supported?'Same interval only; matching TradingView fills is not verified.':
      !frame||!C.tfOk(market,ref)?'That lower interval is not available on this chart feed.':
      base%frame.sec?'Not supported here: a lower candle can cross a chart candle boundary.':
      'That lower interval is not supported for this chart timeframe.';
    return `<select data-u="magnifier" aria-label="Bar Magnifier lower timeframe" aria-describedby="cp-magnifier-reference"><option value="">Off (chart candles)</option>${frames.map(f=>`<option value="${f.id}"${f.id===current?' selected':''}>${f.l}${f.id===ref?' (TradingView interval)':''}</option>`).join('')}</select>
      <small id="cp-magnifier-reference"><a href="${MAGNIFIER_REFERENCE}" target="_blank" rel="noopener noreferrer">TradingView reference</a>: ${chart.id} → ${ref}. ${why} Missing or conflicting lower data stops the test.</small>`;
  }
  async function chartMagnifier(market,frame,base,B,current){
    if(!B.length)throw Error('Bar Magnifier needs closed chart candles. Load historical data first.');
    const ratio=base/frame.sec,from=B[0].time,to=B[B.length-1].time+base;
    if(B.length*ratio>50000||(to-from)/frame.sec>50000)throw Error('Bar Magnifier needs more than 50,000 lower candles across this range. Reduce chart history or choose a larger lower interval.');
    const windows=[];for(let i=from;i<to;i+=frame.sec*500)windows.push([i,Math.min(to,i+frame.sec*500)]);
    const rows=[];let next=0,failed=null;
    async function fetchWindow(){
      while(!failed&&next<windows.length){
        if(!current())return;
        const [start,end]=windows[next++];
        try{
          const values=await bars(market,frame.id,'from='+start+'&to='+(end-1));
          rows.push(...values.filter(x=>x.time>=start&&x.time<end));
        }catch(e){failed=e;}
      }
    }
    await Promise.all(Array.from({length:Math.min(4,windows.length)},fetchWindow));
    if(failed)throw Error('Bar Magnifier lower candles could not be loaded. No chart-OHLC fallback was used.');
    return rows.sort((a,b)=>a.time-b.time);
  }
  const DAYQ = {};
  async function days(k) {
    const d = DAYS[k]; if (d && Date.now() - d.at < 300e3) return d.v;
    if (DAYQ[k]) return DAYQ[k];   // the status bar, the chart and the watchlist ask at the same moment: one read answers all
    return (DAYQ[k] = (async () => { try { const v = C.dayRange(await bars(k, '1d', 'n=24'), 14, C.CRYPTO.has(k)); DAYS[k] = { at: Date.now(), v }; return v; } catch (e) { return d ? d.v : null; } finally { delete DAYQ[k]; } })());
  }
  // candles a Pine script asks for with request.security: pages of 1,000 from the same service as the charts
  if (window.CPS) { window.CPS.onChart = (id) => S.ind.some((x) => x.sid === id && !x.off); window.CPS.redraw = () => { CELLS.forEach((c) => { c.indSig = null; }); redrawAll(); }; }   // for the editor's Save
  if(window.CPS){window.CPS.loadRows=async(k,tf,sec,from,to)=>{
    const starts=[],parts=[];for(let at=from;at<to;at+=sec*1000)starts.push(at);
    const work=async()=>{while(starts.length){const at=starts.shift();parts.push(...await bars(k,tf,'from='+at+'&to='+(Math.min(to,at+sec*1000)-1)));}};
    await Promise.all([work(),work()]);const seen=new Set();return parts.sort((a,b)=>a.time-b.time).filter(b=>!seen.has(b.time)&&seen.add(b.time));};
    window.CPS.loadRows.frames=(market,symbol)=>Object.fromEntries(C.TFS.filter(x=>x.sec&&x.sec<=604800&&C.tfOk(symbol==='self'?market:symbol,x.id)).map(x=>[x.id,x.sec]));}
  const raw = (c) => (c.replay ? c.replay.bars.slice(0, c.replay.at + 1) : c.bars);
  // what the chart draws: the candles, or what Renko, range bars, line break, Kagi and point and figure make of them (cp-types.js). The box is
  // measured once a market, timeframe and replay, so more history or a new price never redraws the bricks in another size
  const built = (c) => !!window.CPT && window.CPT.IDS.includes(ty(c));
  function boxOf(c) { const k = `${S.cells[c.i].k}|${S.cells[c.i].tf}|${c.replay ? 'r' + c.replay.start : ''}|${S.bx || 1}`; if (!c.box || c.box.k !== k) { const B = c.replay ? c.replay.bars.slice(0, c.replay.start + 1) : c.bars; if (!B.length) return 1; c.box = { k, v: window.CPT.boxOf(B, mk(c).dec, S.bx || 1) }; } return c.box.v; }
  const shown = (c) => { const B = raw(c); if (!B.length || !built(c)) return B; const l = B[B.length - 1], box = boxOf(c), id = [ty(c), box, B.length, B[0].time, l.time, l.open, l.high, l.low, l.close].join(); if (!c.pb || c.pb.id !== id) c.pb = { id, B: window.CPT.build(ty(c), B, box) }; return c.pb.B; };
  // a tool that reads time (the strategy tester, similar moves…) puts the chart back on candles
  function onCandles(c) { if (!c || !built(c)) return; (S.syn.type ? S : S.cells[c.i]).type = 'candles'; save(); redrawAll(); CELLS.forEach((x) => { if (x.i < S.n) cmpLoad(x); }); bar(); note('This tool reads time, so the chart is back on candles.'); }
  const mk = (c) => C.BY[S.cells[c.i].k], tfOf = (c) => C.TF[S.cells[c.i].tf];
  const tl = (c) => { const z = tzOf(c); return (b) => ({ ...b, time: b.time + z }); };
  const ty = (c) => (!S.syn.type && S.cells[c.i].type) || S.type;   // the chart type: one for every chart, or each its own (Sync: Chart type off)
  // Contract values are manually verified in the Strategy Tester for
  // this market; quote display precision is not evidence of a tick size.
  const chartPinePoints=Object.create(null),chartPineTicks=Object.create(null);
  const chartPineContext=c=>c?{market:mk(c).k,pointValue:chartPinePoints[mk(c).k],mintick:chartPineTicks[mk(c).k],indicatorDisplayDecimals:mk(c).dec}:undefined;

  // ---- one chart cell ----
  // a phone held upright in the full view (html[data-pup], set in charts-pro.html): the page is drawn small, so what is read or touched is sized up
  const UP = () => document.documentElement.dataset.pup === '1';
  function chartOpts(c) {
    return { layout: { background: { color: 'transparent' }, textColor: LK.faint, fontFamily: 'Arial, sans-serif', fontSize: UP() ? 19 : 12, attributionLogo: false, panes: { separatorColor: LK.line, separatorHoverColor: alpha(hexOf(LK.accent), 0.25), enableResize: true } }, grid: { vertLines: { visible: !!LK.grid, color: LK.grid || LK.line }, horzLines: { visible: !!LK.grid || (phoneCanvas()&&!S.col?.bg), color: LK.grid || LK.line } },
      crosshair: { mode: 0, vertLine: { color: alpha(hexOf(LK.faint), 0.75), width: 1, style: 2, labelBackgroundColor: xhLabel() }, horzLine: { color: alpha(hexOf(LK.faint), 0.75), width: 1, style: 2, labelBackgroundColor: xhLabel() } },
      rightPriceScale: { borderColor: LK.line, mode: S.log ? 1 : 0, invertScale: !!S.inv }, timeScale: { borderColor: LK.line, timeVisible: true, secondsVisible: false, rightOffset: 8, minBarSpacing: 0.5, tickMarkFormatter: (t, type) => C.tickLabel(c && type > 2 ? trueT(c, t) : t, type), tickMarkMaxCharacterLength: C.TICK_CHARS },
      handleScale: { axisPressedMouseMove: { time: true, price: true } }, kineticScroll: { touch: true, mouse: true }, autoSize: true };
  }
  // 5 Dec 2026 (crystal finish): the crosshair's price and time tags on the page's deep ink in a light theme, a raised graphite in a dark one
  const xhLabel = () => (isLight() ? '#1f2a44' : '#353b47');
  const OVER = new Set(['line', 'area', 'bars', 'step', 'baseline', 'volc', 'hilo', 'kagi', 'pnf']);   // chart types drawn by a series of their own over the (hidden) candles
  const CUSTOM = new Set(['volc', 'hilo', 'kagi', 'pnf']);
  const overData = (c) => { const z = tzOf(c), bars = ty(c) === 'bars'; const own = CUSTOM.has(ty(c)); return (b) => (own ? { ...b, time: b.time + z, color: LK.accent } : bars ? { time: b.time + z, open: b.open, high: b.high, low: b.low, close: b.close } : { time: b.time + z, value: b.close }); };
  function candleOpts(c) {
    const hollow = ty(c) === 'hollow', hide = OVER.has(ty(c)), X = 'rgba(0,0,0,0)';
    return { upColor: hide ? X : hollow ? X : LK.up, downColor: hide ? X : LK.dn, borderUpColor: hide ? X : LK.bUp, borderDownColor: hide ? X : LK.bDn, wickUpColor: hide ? X : LK.wUp, wickDownColor: hide ? X : LK.wDn,
      priceLineVisible: !hide, priceLineWidth:1, priceLineStyle:2, priceLineColor:alpha(hexOf(LK.faint),.62), lastValueVisible: !hide };
  }
  // "Latest" (16 Dec 2026, "critical stuff missing"): scrolled back in history, a button on the chart brings you to the newest candle (as End does)
  function nowBtn(c, r) { const b = $('.cp-now', c.el); if (!b) return; const n = shown(c).length; b.hidden = !(r && n > 0 && r.to < n - 3); }
  function mkCell(i) {
    const el = document.createElement('section'); el.className = 'cp-cell'; el.dataset.i = i; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Chart ' + (i + 1)); el.tabIndex = 0;
    el.addEventListener('focus', () => { if (S.act !== i && i < S.n) setAct(i); ariaCell(CELLS[i]); });
    el.innerHTML = `<header class="cp-ch"><button type="button" class="cp-sym" title="Change the market (or just type its name)"></button><button type="button" class="cp-tf" title="Change the timeframe (or type 15, 4h, d)"></button><span class="cp-favs" role="group" aria-label="Favourite timeframes" hidden></span><span class="cp-cy" hidden></span>
      <span class="cp-cd" title="Time until this candle closes"></span><button type="button" class="cp-solo" title="Show only this chart (back to one chart)" aria-label="Show only this chart"><svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5h4.5V8M8 16.5H3.5V12M16.5 3.5 11 9M3.5 16.5 9 11"/></svg><span>Only this chart</span></button><span class="cp-lg" aria-live="off"></span><div class="cp-il"></div></header><div class="cp-ol" aria-hidden="true"></div>
      <canvas class="cp-sess" aria-hidden="true"></canvas><div class="cp-host ms-chart"></div><div class="cp-lvt" aria-hidden="true"></div><div class="cp-rps" aria-hidden="true" hidden><i></i><span></span></div><div class="cp-msg" role="status"></div><button type="button" class="cp-now" hidden aria-label="Jump to the latest candle" title="Jump to the latest candle (End)"><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5l5 5-5 5M11 5l5 5-5 5"/></svg><span>Latest</span></button>
      <div class="cp-rp" hidden><button type="button" class="rpi" data-rp="back" title="One candle back (←)" aria-label="One candle back">${RP_IC.back}</button><button type="button" class="rpi rpp" data-rp="play" title="Play / pause (Space)" aria-label="Play">${RP_IC.play}</button><button type="button" class="rpi" data-rp="fwd" title="One candle forward (→)" aria-label="One candle forward">${RP_IC.fwd}</button>
      <button type="button" data-rp="speed" title="Speed">1×</button><button type="button" class="rpi" data-rp="pick" title="Go back: choose an earlier candle on the chart" aria-label="Choose an earlier candle">${RP_IC.pick}</button><button type="button" data-rp="restart">Restart</button><span class="cp-rpt"></span><button type="button" data-rp="exit" aria-label="Exit replay"><i aria-hidden="true">✕</i><span>Exit replay</span></button></div>`;
    const area = C.layOf(S.lay)?.a?.[i];
    if (area) el.style.setProperty('--ga', area);
    $('#cp-grid').appendChild(el);
    const host = $('.cp-host', el), chart = LW.createChart(host, chartOpts({ i })), series = chart.addSeries(LW.CandlestickSeries, candleOpts({ i }));
    const vol = chart.addSeries(LW.HistogramSeries, { priceScaleId: 'vol', priceFormat: { type: 'volume' }, priceLineVisible: false, lastValueVisible: false });
    chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.88, bottom: 0 } });
    const c = { i, el, host, chart, series, vol, sessCv: $('.cp-sess', el), rps: $('.cp-rps', el), pickT: null, lvTEl: $('.cp-lvt', el), lvT: null, over: null, inds: [], lines: [], bars: [], rows: [], replay: null, token: 0, noOld: false, busyOld: false, key: '' };
    CELLS[i] = c; skin(c);
    // Keep controls clear of the actual price scale as the instrument or zoom changes.
    if(i===0)chart.timeScale().subscribeSizeChange(()=>{
      const width=chart.priceScale('right').width();
      if(width>0&&width!==c.axisSpace){
        c.axisSpace=width;
        $('#cp-app').style.setProperty('--axis-space',width+'px');
      }
    });
    try { c.wm = LW.createTextWatermark(chart.panes()[0], { horzAlign: 'center', vertAlign: 'center', lines: [] }); } catch (e) { c.wm = null; }
    for (const ev of ['pointermove', 'wheel', 'pointerup']) host.addEventListener(ev, () => { if (c.plus || c.idea || c.fills || c.lvT || c.lpOwn || c.tpo) sessSoon(c); }, { passive: true });   // a background follows the price scale
    for (const ev of ['pointermove', 'pointerdown']) host.addEventListener(ev, (e) => { if (!c.pick) return; const t = chart.timeScale().coordinateToTime(e.clientX - host.getBoundingClientRect().left); if (t != null) { c.pickT = t - tzOf(c); shadePaint(c); } }, { passive: true });
    host.addEventListener('contextmenu', (e) => { let pw = 0; try { pw = chart.priceScale('right').width(); } catch (x) {} const r = host.getBoundingClientRect(); if (pw > 0 && e.clientX >= r.right - pw) { e.preventDefault(); e.stopImmediatePropagation(); scaleMenu(c, e); } }, true);
    $('.cp-sym', el).addEventListener('click', () => openPal('sym', i));
    $('.cp-tf', el).addEventListener('click', (e) => openTf(i, e.currentTarget));
    const openLg = (e) => { const eye = e.target.closest('[data-lgeye]'); if (eye) { e.stopPropagation(); const x = S.ind[+eye.dataset.lgeye]; if (!x) return; if (x.off) delete x.off; else x.off = true;
        save(); CELLS.forEach((cc) => { if (cc.i < S.n && cc.bars.length) { inds(cc); legend(cc, null); } }); return; }   // the eye hides or shows the line, and nothing else
      const bad = e.target.closest('[data-lgbad]'), br = bad && c.rows.find((q) => S.ind.indexOf(q.x) === +bad.dataset.lgbad); if (br) { e.stopPropagation(); setAct(i); openInd($('#cp-b-pine'), null, { sid: br.x.sid, stopped: br.bad }); return; }
      const r = e.target.closest('[data-ind]'); if (r && !GUEST_NO_IND) { setAct(i); openInd($('.cp-ch', el), +r.dataset.ind); } };   // one click or tap on an indicator's line in the legend opens its settings (a double-click was the only way, and a touch screen has none)
    const studies=document.createElement('details');
    studies.className='cp-studies';
    studies.hidden=true;
    studies.innerHTML='<summary title="Indicator values"><svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M1 14Q5 1 10 10T19 6"/></svg><span></span><svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m2 4 4 4 4-4"/></svg></summary>';
    el.append(studies);
    c.studies=studies;
    const summary=studies.querySelector('summary');
    document.addEventListener('pointerdown',e=>{if(studies.open&&!studies.contains(e.target))studies.open=false;},true);
    studies.addEventListener('keydown',e=>{
      if(e.key==='Escape'){studies.open=false;summary.focus();e.stopPropagation();}
      const name=e.target.closest('[data-ind] > span');
      if(name&&(e.key==='Enter'||e.key===' ')){e.preventDefault();name.click();}
    });
    studies.addEventListener('focusout',e=>{if(e.relatedTarget&&!studies.contains(e.relatedTarget))studies.open=false;});
    studies.addEventListener('click',e=>{
      if(e.target.closest('[data-ind]')&&!e.target.closest('[data-lgeye]'))studies.open=false;
    });
    $('.cp-il', el).addEventListener('click', openLg); $('.cp-ol', el).addEventListener('click', openLg);   // a double-click on an indicator's legend line opens its settings (15 Dec 2026)
    $('.cp-favs', el).addEventListener('click', (e) => { const b = e.target.closest('[data-ftf]'); if (b) setTf(i, b.dataset.ftf); });
    $('.cp-solo', el).addEventListener('click', () => solo(i));
    el.addEventListener('pointerdown', () => { lead = i; setAct(i); }, true);
    el.addEventListener('pointerenter', () => { lead = i; }); el.addEventListener('wheel', () => { lead = i; rngOff(i); }, { passive: true, capture: true });
    // the range in use (round 17 / 18, 6 Dec 2026) is let go once the chart is dragged or pinched past a few pixels
    { let x0 = null, y0 = 0; el.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; }, true); el.addEventListener('pointerup', () => { x0 = null; }, true);
      el.addEventListener('pointermove', (e) => { if (x0 != null && e.buttons && Math.hypot(e.clientX - x0, e.clientY - y0) > 6) { x0 = null; rngOff(i); } }, true); }
    chart.subscribeCrosshairMove((p) => { const t = p && p.time != null ? p.time : null; if (t !== c.lgT) legend(c, t); if (S.syn.cross && lead === i && !syncing) crossSync(c, p); });
    chart.subscribeCrosshairMove((q) => pineTip(c, q));
    chart.subscribeCrosshairMove((q) => { c.dtY = q && q.point && !(q.paneIndex > 0) ? q.point.y : null; dataSoon(); });
    chart.subscribeCrosshairMove((q) => { if (!c.lpOwn) return; const y = q && q.point ? Math.round(q.point.y) : null; if (y !== c.chY) { c.chY = y; tagPaint(c); } });   // the page's scale numbers step aside for the crosshair's price
    chart.timeScale().subscribeVisibleLogicalRangeChange((r) => { sessSoon(c); nowBtn(c, r); if (r && r.from < Math.max(150, r.to - r.from) && !(built(c) && c.bars.length >= 10000)) older(c); if (r) scriptFollow(c); if (S.syn.time && lead === i && !syncing) rangeSync(c); });
    chart.subscribeClick((p) => { if (c.pick && !c.xPick && p && p.time != null) pickAt(c, p.time - tzOf(c)); });
    $('.cp-rp', el).addEventListener('click', (e) => { const b = e.target.closest('[data-rp]'); if (b) rp(c, b.dataset.rp); });
    $('.cp-now', el).addEventListener('click', () => { chart.timeScale().scrollToRealTime(); });
    window.msCharts.add({ id: 'cp' + i, el: host, chart, series, bars: () => shown(c).map(tl(c)), raw: () => raw(c).map(tl(c)), smartBars: () => raw(c), replay: () => !!c.replay, sec: () => tfOf(c).sec, interval: () => S.cells[i].tf, intervals: () => [...C.TFS, ...S.myTf.map((t) => C.TF[t])].filter(t=>C.tfOk(S.cells[i].k,t.id)), market: () => S.cells[i].k, get TZ() { return tzOf(c); }, dec: () => mk(c).dec,
      volumeKind: () => {
        const {k,tf}=S.cells[i], source=FEED.get(k+'|'+C.baseTf(tf,k));
        if(source==='CNBC')return 'CNBC delayed futures volume';
        if(source==='Kraken')return 'Kraken trade volume';
        if(source==='OANDA')return k==='xaucnh'?'XAU-leg tick-volume proxy':'OANDA tick volume';
        return 'feed volume';
      },
      profileSource: () => c.replay ? {bars:c.replay.bars, count:c.replay.at+1} : {bars:c.bars, count:c.bars.length},
      positionContract: () => {
        const market = mk(c), k = market.k;
        const quote = C.quoteOf(k);
        const F=C.FUT[k]; return {quoteCurrency:quote, tick:F?F[4]:10 ** -market.dec, ...(F?{pointValue:F[3]}:{}), rateTo:(ccy)=>rateOf(quote,ccy)};
      }, fmt: (v) => C.fmtPx(v, mk(c).dec), paneH: () => paneH(c), visible: () => i < S.n && !!host.offsetParent });
    return c;
  }
  // an empty chart says what it waits for in a card (6 Dec 2026): the market, a bar that fills once, after 4 s that the feed is slow; a failed read
  // offers "Try now" beside the automatic retry. kind: 'wait' | 'err' | 'none'; no kind = a plain line (the replay's own words)
  const say = (c, t, kind) => { const m = $('.cp-msg', c.el); clearTimeout(c.slowT);
    if (!t || !kind) { m.className = 'cp-msg'; m.textContent = t || ''; return; }
    m.className = 'cp-msg mcard ' + kind;
    m.innerHTML = `<div class="cp-mc">${kind === 'wait' ? '<i class="cp-prog" aria-hidden="true"><b></b></i>' : ''}<b>${esc(t)}</b><span class="sub">${kind === 'err' ? 'Trying again every 5 seconds.' : ''}</span>${kind === 'err' ? '<button type="button" class="cp-retry">Try now</button>' : ''}</div>`;
    if (kind === 'err') $('.cp-retry', m).onclick = () => { clearTimeout(c.retryT); load(c); };
    if (kind === 'wait') c.slowT = setTimeout(() => { const x = $('.sub', m); if (x) x.textContent = 'Still waiting for the price feed. A slow connection can take a few seconds.'; }, 4000); };
  // favourite timeframes (15 Dec 2026): starred in the timeframe list, shown as buttons beside the chart's timeframe (and as the phone's row)
  // a phone in the full view with none starred: the six used most, one tap away (24 Dec 2026)
  const FULL_TF = ['1m', '5m', '15m', '1h', '4h', '1d'], PVIEW = document.documentElement.dataset.pview, WIDE = matchMedia(handset?'not all':'(min-width: 1101px) and (pointer: fine)'), FULLV = () => PVIEW === 'full' && !matchMedia(narrowQuery).matches;
  const favPaint = (c) => { const h = $('.cp-favs', c.el); if (!h) return; const cur = S.cells[c.i].tf; h.innerHTML = (S.favTf.length || !(FULLV() || WIDE.matches && S.n === 1) ? S.favTf : FULL_TF).filter((t) => C.tfOk(S.cells[c.i].k, t)).map((t) => `<button type="button" data-ftf="${t}" aria-pressed="${t === cur}" title="${S.favTf.length ? 'Favourite timeframe' : 'Timeframe'} ${C.TF[t].l}">${C.TF[t].l}</button>`).join(''); h.hidden = !h.innerHTML; };
  const favAll = () => { CELLS.forEach((c) => { if (c) favPaint(c); }); const r = $('#cp-tfs'); if (r && r.dataset.done) tfRow(); };
  const clean = () => { const g = $('#cp-grid'); if (g) g.toggleAttribute('data-nolg', S.lg === false); CELLS.forEach((c) => { if (c && c.wm) try { mark(c); } catch (e) {} }); };   // hide the OHLC readout / the watermark
  function head(c) {
    const m = mk(c), t = tfOf(c); $('.cp-sym', c.el).innerHTML = `<b>${esc(m.label)}</b><span>${esc(m.name)}</span>`; $('.cp-tf', c.el).textContent = t.l; favPaint(c); clean();
    c.series.applyOptions({ priceFormat: pxFmt(c) });
    c.chart.applyOptions({ timeScale: { secondsVisible: t.sec < 60, timeVisible: t.sec < 86400 }, localization: { timeFormatter: (x) => C.crossLabel(trueT(c, x), t.sec) } });   // the crosshair's time in the axis's day style (6 Dec 2026)
    mark(c); ariaCell(c);
  }
  // a screen reader (6 Dec 2026, round 19): each chart is a region named by its market, timeframe and last price, kept current every
  // few seconds (a name is read when the chart is reached, never announced by itself). The price is spoken only when the member asks
  // for it (More: "Read the price aloud each minute"), through one polite live region
  function ariaCell(c) {
    if (!c || !c.el) return; const m = mk(c), t = tfOf(c), B = c.bars && c.bars.length ? c.bars : null;
    const v = `${m.name} (${m.label}), ${t.l} chart${B ? ', last price ' + C.fmtPx(B[B.length - 1].close, m.dec) : ', loading'}${c.replay ? ', in replay' : ''}`;
    if (c.el.getAttribute('aria-label') !== v) c.el.setAttribute('aria-label', v);
  }
  // the tab's title carries the price (16 Dec 2026): glanced at from another tab, like TradingView's; an alert flashing the title wins while it flashes
  let TPX = null;
  function titleTick() { if (window.msAlertFlash) return; const c = act(); if (!c || !c.bars || !c.bars.length) return; const B = shown(c), last = B[B.length - 1], m = mk(c); if (!last || !m) return;
    const arrow = TPX == null || last.close === TPX.v ? (TPX ? TPX.a : '') : last.close > TPX.v ? '▲ ' : '▼ '; TPX = { v: last.close, a: arrow };
    const title = `${arrow}${C.fmtPx(last.close, m.dec)} ${m.label} · X Charts`; if (document.title !== title) document.title = title; }
  function sayPrice() { const el = $('#cp-say'), c = act(); if (!el || !S.say || !c || !c.bars || !c.bars.length || document.hidden) return; const m = mk(c);
    el.textContent = `${m.label} ${C.fmtPx(c.bars[c.bars.length - 1].close, m.dec)}`; }
  // the market and timeframe written large and faint behind the candles (5 Dec 2026, crystal finish), so a chart in a grid of four
  // says which it is at a glance; off in a cell narrower than 480 px (a phone, a grid of four on a laptop), where it would sit on the candles
  function mark(c) {
    if (!c.wm) return; const m = mk(c), t = tfOf(c), w = c.host.clientWidth || 0, ink = alpha(hexOf(LK.faint), isLight() ? 0.07 : 0.075);
    c.wm.applyOptions({ visible: w >= 480 && S.wm !== false, lines: [{ text: m.label, color: ink, fontSize: Math.round(Math.min(72, Math.max(36, w / 12))), fontFamily: 'Inter, system-ui, sans-serif', fontStyle: '600' },
      { text: m.name + ' · ' + t.l, color: ink, fontSize: 16, fontFamily: 'Inter, system-ui, sans-serif', fontStyle: '500' }] });
  }
  // speed: the first candles are asked for by the page head before any script runs (window.CP_EARLY), a market or timeframe seen
  // this visit is drawn at once from memory and then refreshed, and a watchlist row is read ahead while the pointer rests on it
  // Bound the warm cache separately from active chart history and saved disk data.
  const CACHE = new Map(), barBudget = matchMedia(narrowQuery).matches ? 36000 : 96000;
  function keep(key,B){
    if (!B || !B.length || B.past) return;
    CACHE.delete(key);
    CACHE.set(key,B.slice(-12000));
    let size=0;
    for (const rows of CACHE.values()) size+=rows.length;
    while (CACHE.size > 60 || size > barBudget) {
      const oldest=CACHE.keys().next().value;
      size-=CACHE.get(oldest).length;
      CACHE.delete(oldest);
    }
  }
  function first(k, tf) {
    const E = window.CP_EARLY, key = k + '|' + tf, p = E && E.bars && E.bars[key]; if (!p) return bars(k, tf, 'n=500');
    delete E.bars[key]; return p.then((j) => (j ? recordFeed(k,tf,j) : bars(k, tf, 'n=500')));
  }
  async function load(c) {
    clearStudy(c);
    const k = S.cells[c.i].k, tf = S.cells[c.i].tf, token = ++c.token; c.key = k + '|' + tf; c.past = null; c.noOld = tf === '1Y' || C.CRYPTO.has(k);   /* the first yearly read already holds all the monthly history */ pauseReplay(c); c.replay = null; c.pick=false; c.pickT=null; c.el.removeAttribute('data-pick'); c.rps.hidden = true; $('.cp-rp', c.el).hidden = true;
    const hit = CACHE.get(c.key), key = c.key; c.studyKey=hit?c.key:null; head(c); c.stale = !!hit; c.fresh = false; streams();   // the live prices are asked for with the candles, not after them
    if (hit) { c.bars = hit.slice(); say(c, ''); draw(c); fit(c); levels(c); } else say(c, c.bars.length ? '' : `Loading ${mk(c).label} ${tfOf(c).l}…`, 'wait');
    // the candles this device kept from the last visit, until the newest arrive (22 Dec 2026)
    if (!hit && window.CPDisk && tf !== '1Y') window.CPDisk.get(key).then((D) => { if (!D || token !== c.token || c.fresh) return; c.bars = D; c.stale = c.kept = true; say(c, ''); draw(c); fit(c); });
    c.kept = false;
    try {
      const B = await first(k, tf); if (token !== c.token) return; c.okAt = Date.now(); const kept = c.kept && B.length && B[0].time <= c.bars[c.bars.length - 1].time; c.fresh = true; c.stale = c.kept = false;
      if (!B.length) { if (!hit) { c.bars = []; draw(c); say(c, `No candles for ${mk(c).label} on ${tfOf(c).l}. The market may be closed, or this timeframe has no history.`, 'none'); } return; }
      c.studyKey=c.key;
      if (hit && B[0].time <= c.bars[c.bars.length - 1].time) { const n0 = c.bars.length; c.bars = C.merge(c.bars, B); if (c.bars.length !== n0) draw(c); else paint(c); }
      else { c.bars = kept ? C.merge(c.bars, B) : B; say(c, ''); draw(c); fit(c); levels(c); }
      ariaCell(c); keep(c.key, c.bars); if (window.CPDisk && tf !== '1Y') window.CPDisk.put(key, c.bars); nearby(c);
    } catch (e) { if (hit) { c.stale = false; c.okAt = hit[hit.length - 1].time * 1000; } if (token === c.token && !hit) { say(c, `The ${mk(c).label} candles could not be read.`, 'err'); clearTimeout(c.retryT); c.retryT = setTimeout(() => { if (token === c.token) load(c); }, 5000); } }
    streams(); stat(); if (token === c.token) { cmpLoad(c); baLines(c); }
  }
  // the timeframes beside this one (one up, one down) are read while nothing else happens, so a change of timeframe is drawn at once
  let nearT = 0;
  function nearby(c) { clearTimeout(nearT); if (c.i !== S.act || (navigator.connection && navigator.connection.saveData)) return; nearT = setTimeout(async () => { const { k, tf } = S.cells[c.i], L = S.favTf.length > 1 ? S.favTf : QUICK, j = L.indexOf(tf), T = j < 0 ? [] : [L[j + 1], L[j - 1]];
    for (const t of T) { if (document.hidden || S.cells[c.i].k !== k) return; await readAhead(k, t); } }, 1200); }
  async function readAhead(k, t) { const key = k + '|' + t; if (!t || t === '1Y' || CACHE.has(key) || !C.tfOk(k, t)) return; try { const B = await bars(k, t, 'n=500'); keep(key, B); if (window.CPDisk) window.CPDisk.put(key, B); } catch (e) { /* read when it is opened */ } }
  document.addEventListener('pointerover', (e) => { const b = e.target.closest && e.target.closest('[data-tf], [data-ftf]'); if (b && !b.disabled && CELLS.length) { const cell = b.closest('.cp-cell'), t = b.dataset.tf || b.dataset.ftf; if (C.TF[t]) readAhead(S.cells[cell ? +cell.dataset.i : S.act].k, t); } }, { passive: true });
  function fit(c) { const n = shown(c).length, w = c.host.clientWidth || 800, see = phoneCanvas()&&!built(c)?Math.max(18,Math.round(w/18)):Math.max(built(c) ? Math.min(50, n + 2) : 50, Math.min(built(c) ? Math.max(20, n + 2) : 260, Math.round(w / 10))); c.chart.timeScale().setVisibleLogicalRange({ from: n - see, to: n + (phoneCanvas()&&!built(c)?Math.round(see*.21):Math.max(4, Math.round(see / 12))) }); }
  // how far a chart scrolls back (23 Dec 2026, owner: "Let's increase that numbers"; it was 12,000). The more is on the chart, the more one
  // read brings, so a long way back is a few reads; the service gives 5,000 candles of time at most. Measured on a
  // computer: a redraw takes about half a second at 100,000. Several charts share the room; a phone, and a chart with a member's own script
  // gets a stretch of them (scriptBars)
  const MAX_OLD = 100000, TOUCH = matchMedia('(pointer: coarse)');
  const deepest = (c) => (TOUCH.matches ? 12000 : S.n > 2 ? MAX_OLD / 4 : S.n > 1 ? MAX_OLD / 2 : MAX_OLD);
  async function older(c) {
    if (c.busyOld || c.noOld || c.replay || !c.bars.length || c.bars.length >= deepest(c)) return; c.busyOld = true; const key=c.key,token=c.token,sec=tfOf(c).sec,first=c.bars[0].time;
    try {
      const k = S.cells[c.i].k, tf = S.cells[c.i].tf, n = Math.min(4900, Math.max(1000, c.bars.length)), read = async (to) => (await bars(k, tf, `from=${Math.max(1, Math.floor(to - n * sec * (sec >= 86400 ? 1.5 : 1)))}&to=${to}`)).filter((b) => b.time < first);
      let add = await read(first); if(key!==c.key||token!==c.token||c.replay)return;
      // nothing there on a short timeframe is a weekend or a holiday, not the end: the hourly candles say when the market last traded
      if (!add.length && sec < 3600) { const H = (await bars(k, '1h', `from=${first - 14 * 86400}&to=${first}`)).filter((b) => b.time < first), l = H[H.length - 1]; if(key!==c.key||token!==c.token||c.replay)return; if (l) add = await read(Math.min(first, l.time + 3600)); if(key!==c.key||token!==c.token||c.replay)return; }
      if (!add.length) { c.noOld = true; return; }
      const r = c.chart.timeScale().getVisibleLogicalRange(), had = shown(c).length; c.bars = C.merge(add, c.bars); c.adding = true; try { draw(c); } finally { c.adding = false; } const up = shown(c).length - had;
      if (r) c.chart.timeScale().setVisibleLogicalRange({ from: r.from + up, to: r.to + up });
      scriptFollow(c);
    } catch (e) { /* tried again on the next scroll */ } finally { c.busyOld = false; }
  }
  // ---- drawing a cell: candles in the chosen style, volume, sessions, indicators ----
  // the price axis shows what a trader reads: two decimals from 1,000 up (gold), one from 10,000 (indices), the market's own below
  // one price format a market (6 Dec 2026, round 13): the price scale, its crosshair and last-price labels, the page-drawn tags, the
  // legend and the header all write a price as C.fmtPx does, with the instrument table's decimals and a comma for thousands. The scale
  // dropped decimals above 1,000 and wrote no comma, so gold read 3810.00 on the scale and 3,794.590 in the header
  // The axis keeps every decimal. Grouping is still used in the quote and menus.
  const scalePrice = (v,d) => C.fmtPx(v,d).replace(/,/g,'');
  function pxFmt(c) { const d = mk(c).dec; return { type: 'custom', minMove: +Math.pow(10, -d).toFixed(d), formatter: (v) => scalePrice(v, d) }; }
  const paneH = (c) => { try { const P = c.chart.panes(); return P.length > 1 ? P[0].getHeight() : c.host.clientHeight - c.chart.timeScale().height(); } catch (e) { return c.host.clientHeight - 26; } };
  function candleData(c, B) { const z = tzOf(c); return (ty(c) === 'heikin' ? C.heikin(B) : B).map((b) => ({ time: b.time + z, open: b.open, high: b.high, low: b.low, close: b.close })); }
  function clearStudy(c){clearTimeout(c.studyTimer);c.studyRemove?.();}
  // The drawing library schedules its canvas update in setData. Release the
  // launch screen on that frame, retaining the timed fallback for empty/error states.
  let awaitingChart = true;
  function revealChart() {
    const splash = document.getElementById('pl-launch');
    if (splash && !splash.hidden) splash.hidden = true;
    const early = window.CP_EARLY;
    if (early) {
      const frameAt = performance.now();
      // Local, opt-in measurement. No account data or timing is sent anywhere.
      if (['1', 'trace', 'frames'].includes(QS.get('startup'))) requestAnimationFrame(() => {
        const output = document.createElement('output');
        output.style.cssText = 'position:fixed;bottom:44px;left:50%;transform:translateX(-50%);z-index:2147483646;padding:6px 12px;border-radius:12px;background:#131821;color:white;font:13px system-ui;pointer-events:none';
        output.textContent = (ACCT_U ? 'Signed in' : 'Guest') + ' · Chart visible in ' + Math.round(performance.now()) + ' ms';
        const finished = path => Math.round(performance.getEntriesByType('resource').find(r => r.name.startsWith(location.origin + path))?.responseEnd || 0);
        output.textContent += ' · Page ' + Math.round(performance.getEntriesByType('navigation')[0]?.responseStart || 0)
          + ' · Script ' + finished('/assets/charts-pro.js') + ' · Account ' + finished('/api/me') + ' · Start ' + Math.round(early.started || 0);
        if (QS.get('startup') !== '1') {
          const ms = n => Math.round(n || 0);
          const nav = performance.getEntriesByType('navigation')[0];
          output.style.whiteSpace = 'pre-line';
          const visibleAt = performance.now();
          output.textContent = [
            'X Charts · ' + (ACCT_U ? 'Signed in' : 'Guest') + ' · times in ms',
            'Frame report · ' + document.visibilityState,
            'First byte ' + ms(nav?.responseStart) + ' · Scripts ready ' + ms(bootAt),
            'Account ready ' + finished('/api/me') + ' · Sync ' + (early.syncPath || 'none') + ' · Wait ' + ms(early.syncWait),
            'Start ' + ms(early.started) + ' · Data ' + ms(early.firstData) + ' · Frame ' + ms(frameAt) + ' · Visible ' + ms(visibleAt)
          ].join('\n');
          // Only read browser timings on the opt-in page. Report a script's
          // public asset name, never query strings, account details or URLs.
          setTimeout(() => {
            if (!PerformanceObserver.supportedEntryTypes?.includes('long-animation-frame')) return;
            const frames = performance.getEntriesByType('long-animation-frame')
              .filter(f => f.startTime <= visibleAt && f.startTime + f.duration >= early.started)
              .sort((a,b) => b.duration-a.duration);
            const peak = frames[0];
            const top = frames.flatMap(f => f.scripts || []).sort((a,b) => b.duration-a.duration).slice(0,3);
            const report = peak ? 'Longest frame ' + ms(peak.duration) + ' · Rendering ' + ms(peak.renderStart ? peak.startTime + peak.duration - peak.renderStart : 0)
              : 'No long frames reported';
            const details = top.map(t => {
              const name = t.sourceURL?.startsWith(location.origin+'/assets/') && t.sourceURL.match(/\/assets\/([\w.-]+\.m?js)\b/);
              return (name ? name[1] : 'inline') + ' ' + ms(t.duration) + ' ms';
            });
            output.textContent += '\n' + report + '\n' + details.join(' · ') + '\n' +
              'Studies ' + ms(act()?.indMs) + ' · ' + document.visibilityState;
          }, 600);
        }
        document.body.append(output);
        setTimeout(() => output.remove(), 60000);
      });
      // Give the chart a paint opportunity before loading companion modules.
      requestAnimationFrame(() => {
        early.painted = true;
        if (early.resumeSync) setTimeout(early.resumeSync, 0);
        if (early.startPanels) setTimeout(early.startPanels, 0);
        if (early.onPaint) setTimeout(early.onPaint, 0);
      });
    }
  }
  // The initial cache read and the fresh quote can land together. Render the
  // series immediately, then compute studies once from the latest visible bars.
  function finishLayers(c) {
    const rows = shown(c);
    c.indN = rows.length;
    c.t1 = rows.length ? rows[rows.length - 1].time : 0;
    inds(c); legend(c, null); sessSoon(c); mku(c);
    requestAnimationFrame(() => { margins(c, true); legend(c); });
  }
  function queueLayers(c) {
    if (c.opening) return;
    c.opening = true;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      c.opening = false;
      if (c.i >= S.n || CELLS[c.i] !== c || !c.bars.length) return;
      const before = performance.now();
      finishLayers(c);
      c.indAt = performance.now();
      c.indMs = c.indAt - before;
    }));
  }
  function draw(c) {
    clearStudy(c);
    if (c.cmpS) c.cmpS.applyOptions({ visible: !c.replay });   // the replay never shows the other market's later closes
    const B = shown(c), t = tfOf(c); c.series.applyOptions({ ...candleOpts(c), priceFormat: pxFmt(c) }); c.series.setData(candleData(c, B));
    if (c.over) { c.chart.removeSeries(c.over); c.over = null; }
    const T0 = ty(c), z = tzOf(c);
    if (OVER.has(T0)) {
      const pf = pxFmt(c), ac = hexOf(LK.accent);
      c.over = CUSTOM.has(T0) ? c.chart.addCustomSeries(window.CPT.series(T0, () => ({ up: LK.up, dn: LK.dn, ink: LK.faint, fmt: (v) => C.fmtPx(v, mk(c).dec), box: T0 === 'volc' || T0 === 'hilo' ? 1 : boxOf(c) })), { priceFormat: pf, color: LK.accent, lastValueVisible: true, priceLineVisible: true })
        : T0 === 'line' ? c.chart.addSeries(LW.LineSeries, { color: LK.accent, lineWidth: 2, priceLineVisible: true, lastValueVisible: true, priceFormat: pf })
        : T0 === 'step' ? c.chart.addSeries(LW.LineSeries, { color: LK.accent, lineWidth: 2, lineType: LW.LineType ? LW.LineType.WithSteps : 1, priceLineVisible: true, lastValueVisible: true, priceFormat: pf })
        : T0 === 'bars' ? c.chart.addSeries(LW.BarSeries, { upColor: LK.up, downColor: LK.dn, thinBars: false, priceLineVisible: true, lastValueVisible: true, priceFormat: pf })
        : T0 === 'baseline' ? c.chart.addSeries(LW.BaselineSeries, { baseValue: { type: 'price', price: B.length ? B[Math.max(0, B.length - 200)].close : 0 }, topLineColor: LK.up, bottomLineColor: LK.dn, topFillColor1: alpha(hexOf(LK.up), 0.28), topFillColor2: alpha(hexOf(LK.up), 0.04), bottomFillColor1: alpha(hexOf(LK.dn), 0.04), bottomFillColor2: alpha(hexOf(LK.dn), 0.28), lineWidth: 2, priceLineVisible: true, lastValueVisible: true, priceFormat: pf })
        : c.chart.addSeries(LW.AreaSeries, { priceFormat: pf, lineColor: LK.accent, lineWidth: 2, topColor: alpha(ac, 0.28), bottomColor: alpha(ac, 0.02) });
      c.over.setData(B.map(overData(c)));
    }
    c.vol.setData(S.vol ? B.map((b) => ({ time: b.time + z, value: b.volume, color: alpha(hexOf(b.close >= b.open ? LK.up : LK.dn), 0.35) })) : []);
    if (awaitingChart && B.length && c.i === S.act) {
      awaitingChart = false;
      if (window.CP_EARLY) window.CP_EARLY.firstData = performance.now();
      requestAnimationFrame(revealChart);
    }
    if (B.length && !c.hasDrawn && !c.replay && !c.shooting) {
      queueLayers(c);
      c.hasDrawn = true;
    }
    if (c.opening && B.length) {
      c.indN = B.length;
      c.t1 = B[B.length - 1].time;
      margins(c, true);
      legend(c, null);
      return;
    }
    finishLayers(c);
  }
  // room above the candles for the names and numbers written there, so the highest candle is never behind them (22 Dec 2026); set only when it changes
  function margins(c, look) {
    if (look) { const e = $('.cp-ch', c.el), a = e && e.getBoundingClientRect(), b = c.host.getBoundingClientRect(), h = paneH(c); c.mBot = a && a.height ? a.bottom - b.top : 0; c.mTop = a && a.height && h > 120 ? Math.min(0.26, Math.max(0.08, (a.bottom - b.top + 6) / h)) : 0.08; }
    const phoneRoom=phoneCanvas()&&S.n===1&&c.host.clientHeight>400&&!c.shooting;
    const top = c.shooting ? 0.06 : floating()&&S.n===1&&!document.body.hasAttribute('data-focus')?Math.max(.09,Math.min(.32,($('#cp-app').hasAttribute('data-readout')?130:101)/Math.max(1,c.host.clientHeight))): phoneRoom ? .16 : PHONE.matches && S.n===1 ? .19 : c.mTop || 0.08, bottom = S.vol ? 0.14 : phoneRoom ? .15 : 0.06, k = top.toFixed(2) + bottom; if (k === c.mKey) return; c.mKey = k; c.series.priceScale().applyOptions({ scaleMargins: { top, bottom } });
  }
  // session shading: soft bands behind the candles (the chart's own background is see-through), intraday charts only
  const SESS = { asia: [120, 144, 255], london: [255, 190, 90], ny: [90, 200, 160] }, SESS_N = { asia: 'Asia', london: 'London', ny: 'New York' };
  function sessSoon(c) { if (c.opening || c.sessQ) return; c.sessQ = requestAnimationFrame(() => { c.sessQ = 0; sessPaint(c); }); }
  function sessPaint(c) {
    if (c.opening) return;
    tagPaint(c); if (window.CPP) window.CPP.paint(c); if (window.CPI) window.CPI.paint(c); if (window.CPLens) window.CPLens.paint(c); if (c.replay || c.pick || !c.rps.hidden) shadePaint(c);
    const sec=tfOf(c).sec;
    if(!c.fills && !c.tpo && (!(S.brk&&sec<86400||S.sess&&sec<=3600)||built(c))){
      if(c.sessCv.width)c.sessCv.width=c.sessCv.height=0;
      return;
    }
    const cv = c.sessCv, w = c.host.clientWidth, h = c.host.clientHeight, dpr = Math.max(1, window.devicePixelRatio || 1); if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
    const B = shown(c), ts = c.chart.timeScale(), r = ts.getVisibleLogicalRange(); if (!B.length || !r) return;
    const plotW = w - c.chart.priceScale('right').width(), plotH = paneH(c), half = (ts.options().barSpacing || 6) / 2, a = Math.max(0, Math.floor(r.from)), z = Math.min(B.length - 1, Math.ceil(r.to));
    if (c.fills) fillsPaint(c, x, a, z, plotW, plotH, ts);
    if (c.tpo && tfOf(c).sec <= 3600 && !built(c)) tpoPaint(c, x, a, z, plotW, plotH, ts, half);
    // session breaks: a fine dashed line where each trading day starts, through every pane; left out where the days would stand too close to read
    if (S.brk && tfOf(c).sec < 86400 && !built(c)) { const J = C.dayBreaks(B, a, z, C.CRYPTO.has(S.cells[c.i].k)), sp = half * 2; if (!(J.length > 1 && (J[J.length - 1] - J[0]) / (J.length - 1) * sp < 14)) { let foot = 0; try { foot = ts.height(); } catch (e) {} x.save(); x.strokeStyle = alpha(hexOf(LK.faint), 0.55); x.lineWidth = 1; x.setLineDash([4, 4]); x.beginPath(); for (const j of J) { const X = Math.round(ts.logicalToCoordinate(j) - half) + 0.5; if (X > 0 && X < plotW) { x.moveTo(X, 0); x.lineTo(X, h - foot); } } x.stroke(); x.restore(); } }
    if (!S.sess || tfOf(c).sec > 3600 || built(c)) return;
    x.save(); x.beginPath(); x.rect(0, 0, plotW, plotH); x.clip(); x.font = '500 12px Inter, system-ui, sans-serif';
    for (let j = a; j <= z;) {
      const s = C.sessionOf(B[j].time); let k = j; while (k < z && C.sessionOf(B[k + 1].time) === s && B[k + 1].time - B[k].time < 6 * 3600) k++;
      const col = SESS[s]; if (col) { const x0 = ts.logicalToCoordinate(j) - half, x1 = ts.logicalToCoordinate(k) + half; x.fillStyle = `rgba(${col}, .06)`; x.fillRect(x0, 0, x1 - x0, plotH); if (x1 - x0 > 70) { x.fillStyle = `rgba(${col}, .75)`; x.fillText(SESS_N[s], Math.max(x0, 0) + 6, plotH - 8); } }
      j = k + 1;
    }
    x.restore();
  }
  // an indicator's background (1 Dec 2026): between its two band lines on the price, or between its two levels in its own pane
  function fillsPaint(c, x, a, z, plotW, plotH, ts) {
    let P = []; try { P = c.chart.panes(); } catch (e) {} let y0 = 0; const tops = P.map((p) => { const t = y0; y0 += p.getHeight() + 1; return t; });
    for (const r of c.rows || []) { const f = r.x && r.x.fill, d = r.d; if (!f || !d || !d.fill) continue; x.save(); x.fillStyle = alpha(f.c, f.a);
      if (d.fill === 'lv') { const m = r.vals[0] && r.vals[0].m, top = tops[r.pane]; const lv = C.levelsOf(r.x); if (m && top != null && lv.length === 2) { const ya = m.priceToCoordinate(lv[1]), yb = m.priceToCoordinate(lv[0]); if (ya != null && yb != null) { const h = P[r.pane].getHeight(); x.beginPath(); x.rect(0, top, plotW, h); x.clip(); x.fillRect(0, top + Math.min(ya, yb), plotW, Math.abs(yb - ya)); } } }
      else { const U = r.vals[d.fill[0]], D = r.vals[d.fill[1]]; if (U && D) { x.beginPath(); x.rect(0, 0, plotW, plotH); x.clip(); const up = [], dn = [];
        for (let j = a; j <= z; j++) { const u = U.v[j], l = D.v[j]; if (u == null || l == null || !Number.isFinite(u) || !Number.isFinite(l)) continue; const X = ts.logicalToCoordinate(j), yu = c.series.priceToCoordinate(u), yl = c.series.priceToCoordinate(l); if (X == null || yu == null || yl == null) continue; up.push([X, yu]); dn.push([X, yl]); }
        if (up.length > 1) { x.beginPath(); up.forEach(([X, Y], k) => (k ? x.lineTo(X, Y) : x.moveTo(X, Y))); for (let k = dn.length - 1; k >= 0; k--) x.lineTo(dn[k][0], dn[k][1]); x.closePath(); x.fill(); } } }
      x.restore(); }
  }
  // market profile: each day's rows grow to the right from its first candle, with POC (solid) and the value area's edges (dashed)
  function tpoPaint(c, x, a, z, plotW, plotH, ts, half) {
    const B = shown(c), col = (c.tpo.c && c.tpo.c[0]) || '#f29900', y = (p) => c.series.priceToCoordinate(p);
    x.save(); x.beginPath(); x.rect(0, 0, plotW, plotH); x.clip();
    for (const d of C.marketProfile(B, a, z, C.CRYPTO.has(S.cells[c.i].k), c.tpo.p.n)) {
      const x0 = ts.logicalToCoordinate(d.a) - half, x1 = ts.logicalToCoordinate(d.z) + half, wide = (x1 - x0) * 0.6;
      d.n.forEach((n, r) => { const top = y(d.lo + (r + 1) * d.step), bot = y(d.lo + r * d.step); if (!n || top == null || bot == null) return; x.fillStyle = alpha(col, r >= d.vlo && r <= d.vhi ? 0.3 : 0.13); x.fillRect(x0, top, (wide * n) / d.max, Math.max(1, bot - top - 1)); });
      for (const [p, dash] of [[d.lo + (d.poc + 0.5) * d.step, []], [d.lo + (d.vhi + 1) * d.step, [4, 4]], [d.lo + d.vlo * d.step, [4, 4]]]) { const yy = y(p); if (yy == null) continue; x.setLineDash(dash); x.strokeStyle = col; x.lineWidth = 1; x.beginPath(); x.moveTo(x0, yy); x.lineTo(x1, yy); x.stroke(); }
    }
    x.restore();
  }
  // the indicator lines are made once per setting; after that a tick moves only their last point and a new candle sets their data
  // (removing and adding series on every tick made the chart stutter)
  const GUEST_NO_IND = false;
  const srcBars = (B, s) => (s && s !== 'close' ? B.map((b) => ({ ...b, close: s === 'open' ? b.open : s === 'high' ? b.high : s === 'low' ? b.low : s === 'hl2' ? (b.high + b.low) / 2 : s === 'hlc3' ? (b.high + b.low + b.close) / 3 : (b.open + b.high + b.low + b.close) / 4 })) : B);
  const tfHide = (x, c) => C.hiddenOn(x).includes(C.visOf(tfOf(c).sec));
  // worked out on a higher timeframe: the candles are folded, the indicator runs on those, each candle reads the last whole bucket
  const htfOuts = (d, B, sec, x) => { const R = C.resample(B, sec); const L = d.out(srcBars(R.bars, x.src), x.p, x, sec), r = L.map((o) => ({ ...o, v: C.htfValues(o.v, R.up) })); r.error = L.error; return r; };
  function clearPineLayers(c) {
    if (!c.pineLayers) return;
    for (const {series,layer} of c.pineLayers.values()) series.detachPrimitive(layer);
    c.pineLayers.clear();
  }
  function pineLayer(c,x,series,outs,rows,bars,scaleDrawings) {
    if (!window.CPPineDraw || !series) return;
    c.pineLayers ||= new Map();
    let entry=c.pineLayers.get(x);
    if (!rows.length) { if (entry) entry.layer.set([],bars,0); return; }
    if (entry && entry.series!==series) { entry.series.detachPrimitive(entry.layer); entry=null; }
    if (!entry) {
      entry={series,layer:new window.CPPineDraw.Layer(scaleDrawings)};
      c.pineLayers.set(x,entry);
      series.attachPrimitive(entry.layer);
    }
    entry.layer.set(rows,bars,outs.before||0);
  }
  // the tooltip a script gave a label or a table cell, while the pointer is on it
  let pineTipEl = null;
  function pineTip(c, q) {
    let text = '';
    if (q && q.point && c.pineLayers) for (const { series, layer } of c.pineLayers.values()) { if (layer.hits && layer.hits.length && (q.paneIndex ?? 0) === series.getPane().paneIndex()) text = layer.tipAt(q.point.x, q.point.y) || text; }
    if (!text) { if (pineTipEl) pineTipEl.hidden = true; return; }
    if (!pineTipEl) { pineTipEl = document.createElement('div'); pineTipEl.className = 'cp-tip pine'; pineTipEl.setAttribute('role', 'tooltip'); document.body.appendChild(pineTipEl); }
    pineTipEl.hidden = false; if (pineTipEl.textContent !== text) pineTipEl.textContent = text;
    const e = q.sourceEvent, w = pineTipEl.offsetWidth, h = pineTipEl.offsetHeight; if (!e) return;
    pineTipEl.style.left = Math.max(4, Math.min(innerWidth - w - 4, e.clientX + 14)) + 'px'; pineTipEl.style.top = (e.clientY + 18 + h > innerHeight ? Math.max(4, e.clientY - h - 10) : e.clientY + 18) + 'px';
  }
  function applyPineMarkers(c,B,custom){
    const up=hexOf(LK.up),down=hexOf(LK.dn),marks=[];
    for(const [x,outs] of custom) if(outs.strategy&&!x.nod)marks.push(...C.pineTradeMarkers(outs.strategy,outs.bars||B,tzOf(c),up,down));
    if(!c.pineMarks&&!marks.length)return;
    if(!c.pineMarks)c.pineMarks=LW.createSeriesMarkers(c.series,[]);
    c.pineMarks.setMarkers(marks.sort((a,b)=>a.time-b.time).slice(-450));
  }
  // the candles a member's own script is worked out on (C.scriptSpan). The stretch is kept by time, because older candles are put in front of it; the
  // same array is handed over while nothing in it changed, so the script's last answer is used again
  const ownScript = (c) => S.ind.some((x) => C.IND[x.t].mine && !x.off && !tfHide(x, c));
  const posOf = (B, t) => { let a = 0, z = B.length; while (a < z) { const m = (a + z) >> 1; if (B[m].time < t) a = m + 1; else z = m; } return a; };
  const heldSpan = (c, B) => { const w = c.win; if (!w || w.key !== c.key || w.replay !== !!c.replay) return null; const a = posOf(B, w.t0); return [a, w.t1 == null ? B.length : posOf(B, w.t1) + 1]; };
  function scriptBars(c, B, move) {
    let s = heldSpan(c, B); if (s && c.adding) { /* older candles are landing one read after another: the script waits until the view rests (scriptFollow) */ } else if (B.length <= C.SCRIPT_N) s = [0, B.length];
    else if (!s || move || s[1] - s[0] > C.SCRIPT_N + 2000) { const r = c.chart.timeScale().getVisibleLogicalRange(); s = C.scriptSpan(B.length, move && r ? r.from : B.length - 1, move && r ? r.to : B.length, s); }
    c.win = { key: c.key, replay: !!c.replay, t0: B[s[0]].time, t1: s[1] >= B.length ? null : B[s[1] - 1].time };
    const l = B[s[1] - 1], id = [s[1] - s[0], l.time, l.open, l.high, l.low, l.close, l.volume].join(), h = c.winB;
    if (!h || h.id !== id || h.first !== B[s[0]] || h.B.length !== s[1] - s[0]) c.winB = { id, first: B[s[0]], B: s[1] - s[0] === B.length ? B : B.slice(s[0], s[1]) };
    return { B: c.winB.B, s };
  }
  // the view came to rest outside the stretch: the script moves to where it is
  function scriptFollow(c) {
    clearTimeout(c.winT); if (!ownScript(c) || c.replay) return;
    c.winT = setTimeout(() => { const B = shown(c), r = c.chart.timeScale().getVisibleLogicalRange(), was = heldSpan(c, B); if (!r || !was || c.replay || !ownScript(c)) return; if (c.busyOld) { scriptFollow(c); return; }
      const to = C.scriptSpan(B.length, r.from, r.to, was); if (to[0] === was[0] && to[1] === was[1]) return; scriptBars(c, B, true); inds(c); legend(c, null); }, 220);
  }
  // a script's own alerts (24 Dec 2026, assets/cp-script-alerts.js): the ones switched on for this chart's market and timeframe
  const salOf = (c) => { const m = S.cells[c.i]; return (S.sal || []).filter((q) => q.k === m.k && q.tf === m.tf && S.ind.some((x) => x.sid === q.s)); };
  let SEEN = null; const salSeen = () => { if (!SEEN) { try { SEEN = JSON.parse(ls.get('cp-sal-seen')) || {}; } catch (e) { SEEN = {}; } } return SEEN; };
  const salCtx = (c) => { const m = mk(c), P = window.AstraeaHTF?.syminfoOf ? window.AstraeaHTF.syminfoOf(m.k) : {}; return { now: Date.now() / 1000, ticker: P.ticker || C.labelOf(m.k), exchange: P.prefix || '', interval: C.TF[S.cells[c.i].tf].l }; };
  // the script's answer on the newest candles: the chart's own when it is there, else worked out (the script is hidden, or the view is far back)
  const salRun = (c, x, outs) => { const B = shown(c), last = B[B.length - 1]; if (outs && outs.alerts && !(c.win && c.win.t1)) return { a: outs.alerts, B: outs.bars || B }; const T = B.length > C.SCRIPT_N ? B.slice(-C.SCRIPT_N) : B, o = last ? C.IND[x.t].out(srcBars(T, x.src), x.p, x, tfOf(c).sec, chartPineContext(c)) : []; return { a: o.alerts, B: T }; };
  function scriptAlerts(c, outs) {
    if (!window.CPSA || c.replay || c.past || c.stale || built(c)) return; const L = salOf(c); if (!L.length || shown(c).length < 5) return; farCheck(c);
    const Z = salSeen(), ctx = salCtx(c), got = new Map(); let news = false;
    for (const q of L) { const x = S.ind.find((y) => y.sid === q.s); if (x.htf) continue; if (!got.has(x)) got.set(x, salRun(c, x, outs.get(x))); const g = got.get(x); if (!g.a) continue;
      const id = window.CPSA.idOf(q), first = !Z[id], r = window.CPSA.fresh(window.CPSA.events(q.w, g.a, g.B, tfOf(c).sec, ctx), Z[id]); if (!first && !r.add.length) continue; Z[id] = r.seen; news = true;
      if (!first) for (const e of r.add.slice(-3)) if (window.msAlertSay) window.msAlertSay(`${C.labelOf(q.k)} ${ctx.interval}: ${e.text}`, indName(x)); }
    if (news) { for (const id of Object.keys(Z)) if (!(S.sal || []).some((q) => window.CPSA.idOf(q) === id)) delete Z[id]; ls.set('cp-sal-seen', JSON.stringify(Z)); }
  }
  // the same with this page closed (25 Dec 2026): the member lets the site keep a private copy of one script for one market and timeframe, and its timer
  // (api/_script-alerts.js) works it out. FAR = what the site has; a changed script, setting or choice is sent again while the page is open
  let FAR = null, farT = 0; const farOff = {};
  const farOf = (sid, k, tf) => (FAR ? FAR.scripts.find((r) => r.s === sid && r.k === k && r.tf === tf) : null);
  const farOk = (x, m) => !x.src && !x.htf && window.CPR && window.CPR.tfsOf(m.k).includes(m.tf) && window.CPR.SEC[m.tf] >= 300 && (window.CPS.get(x.sid) || {}).lang === 'pine';
  function farBody(c, x) { const m = S.cells[c.i], sc = window.CPS.drawn(x.sid), o = chartPineContext(c), v = { code: sc.code, inputs: x.in || {}, libs: window.CPS.libraries(sc.code), tick: o.mintick, point: o.pointValue };
    return { op: 'script', s: x.sid, name: sc.name, k: m.k, tf: m.tf, w: (S.sal || []).filter((q) => q.s === x.sid && q.k === m.k && q.tf === m.tf).map((q) => q.w).slice(0, 12), h: window.CPSA.mark(v), ...v }; }
  const farSend = async (body) => { FAR = await window.MXPush.scripts(body); return FAR; };
  async function farLoad() { if (GUEST || VT || !ACCT_U || !window.MXPush) return; try { await farSend(); } catch (e) { /* the panel leaves the switch out */ } }
  // a deleted script is not watched any more, and the site's copy goes with it
  async function farGone(sid) { if (!FAR) await farLoad(); for (const r of FAR ? FAR.scripts.filter((x) => x.s === sid) : []) await farSend({ op: 'script-off', id: r.id }).catch((e) => note(e.message)); }
  // sent when it differs from what the site has; the same version is not tried twice
  function farCheck(c) { if (!FAR || !FAR.scripts.length) return; const m = S.cells[c.i], now = Date.now(); if (now - farT < 3000 || !FAR.scripts.some((r) => r.k === m.k && r.tf === m.tf)) return; farT = now;
    for (const r of FAR.scripts) { if (r.k !== m.k || r.tf !== m.tf) continue; const x = S.ind.find((y) => y.sid === r.s); if (!x || !farOk(x, m)) continue; const b = farBody(c, x), sig = b.h + b.w.join('|'); if (!b.w.length || (b.h === r.h && b.w.join('|') === r.w.join('|')) || farOff[r.id] === sig) continue; farOff[r.id] = sig; farSend(b).catch((e) => note(e.message)); return; } }
  const farRows = () => (!FAR || !FAR.scripts.length ? '' : `<h4>Watched with this page closed</h4><ul class="al">${FAR.scripts.map((r) => `<li${r.on ? '' : ' class="off"'}><span class="go"><b>${esc(C.labelOf(r.k))} ${C.TF[r.tf] ? C.TF[r.tf].l : ''}</b><span>${esc(r.name)}: ${esc(r.w.map((w) => w.replace(/^c:/, '')).join(', '))}</span><span>${r.err ? `${r.on ? 'Last time it did not run: ' : 'Stopped: '}${esc(r.err)}` : r.fired ? `Last ${esc(new Date(r.fired * 1000).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}: ${esc(r.said)}` : 'Nothing said yet'}</span></span><button type="button" class="rm" data-frm="${esc(r.id)}" aria-label="Stop watching ${esc(r.name)} and delete the site's copy">×</button></li>`).join('')}</ul>${FAR.devices ? '' : '<p class="fine">No phone or browser of yours takes notifications yet: turn them on in your <a href="/#profile">Profile</a> on that device.</p>'}`);
  // the list in the Alerts panel: what each script on the charts can tell, for the market and timeframe in use; then the ones switched on elsewhere
  function salRows() {
    if (GUEST || VT || !window.CPSA) return ''; const c = act(), m = S.cells[c.i], done = new Set(), B = shown(c); let out = '';
    if (B.length >= 5 && !built(c)) for (const x of S.ind) { if (!x.sid || done.has(x.sid) || x.htf || !C.IND[x.t].mine) continue; done.add(x.sid); const L = window.CPSA.choices(salRun(c, x, null).a); if (!L.length) continue;
      out += `<fieldset class="sal"><legend>${esc(indName(x))}</legend>${L.map((q) => { const on = (S.sal || []).some((y) => y.s === x.sid && y.k === m.k && y.tf === m.tf && y.w === q.w); return `<label class="snd"><input type="checkbox" data-sal="${esc(JSON.stringify({ s: x.sid, k: m.k, tf: m.tf, w: q.w }))}"${on ? ' checked' : ''}> <span>${esc(q.label)}</span></label>`; }).join('')}${FAR && farOk(x, m) ? `<label class="snd far"><input type="checkbox" data-far="${esc(x.sid)}"${farOf(x.sid, m.k, m.tf) ? ' checked' : ''}> <span>Also with this page closed<small>The site keeps a private copy of this script and its settings, and tells your phone</small></span></label>` : ''}</fieldset>`; }
    const away = (S.sal || []).filter((q) => q.k !== m.k || q.tf !== m.tf || !done.has(q.s)); if (!out && !away.length && !farRows()) return '';
    const nm = (q) => { const x = S.ind.find((y) => y.sid === q.s), sc = window.CPS && window.CPS.get(q.s); return x ? indName(x) : sc ? sc.name : 'A script no longer here'; };
    return `<h4>From your scripts, on ${esc(C.labelOf(m.k))} ${C.TF[m.tf].l}</h4>${out || '<p class="none">No script on this chart has alerts of its own.</p>'}${away.length ? `<ul class="al">${away.map((q) => `<li><span class="go"><b>${esc(C.labelOf(q.k))} ${C.TF[q.tf] ? C.TF[q.tf].l : ''}</b><span>${esc(nm(q))}: ${esc(q.w.replace(/^c:/, ''))}</span></span><button type="button" class="rm" data-srm="${esc(window.CPSA.idOf(q))}" aria-label="Remove this alert">×</button></li>`).join('')}</ul>` : ''}${farRows()}<p class="fine">Watched while this page is open with that market and timeframe on a chart${FAR ? '; with it closed only where you switch that on, from 5 minutes up. The site reads the newest 1,500 candles once a candle has closed' : '; not sent to your phone'}. A condition and an order are read when a candle has closed. An alert never places an order.</p>`;
  }
  function inds(c, lastOnly) {
    const B = shown(c), customOuts = new Map(), W = B.length >= 5 && ownScript(c) ? scriptBars(c, B) : null;
    if (B.length >= 5) for (const x of S.ind) {
      const d = C.IND[x.t]; if (!d.mine || x.off || tfHide(x, c)) continue;
      const hs = x.htf && C.HTF[x.htf] > tfOf(c).sec ? C.HTF[x.htf] : 0;
      customOuts.set(x, C.spread(hs ? htfOuts(d, W.B, hs, x) : d.out(srcBars(W.B,x.src),x.p,x,tfOf(c).sec,chartPineContext(c)), W.s, B.length, W.B));
    }
    applyPineMarkers(c,B,customOuts); scriptAlerts(c, customOuts);
    c.tiles=[...customOuts].filter(([,o])=>o.tiles).map(([x,o])=>({id:String(x.sid||S.ind.indexOf(x)),name:indName(x),tiles:o.tiles}));if(c===act())tilesOf(c);
    // A script may become runnable once more history arrives; rebuild the chart series when its outputs appear or disappear.
    const customShape = JSON.stringify([...customOuts.values()].map(lines => [Boolean(lines.drawings?.length),lines.map(o => [o.t, o.hist, o.dots, o.dash, o.col, o.width, o.look?.k, o.look?.base, o.look?.dash, o.look?.loc, o.dp, o.fmt, o.row ? 1 : 0, o.look?.over ? 1 : 0])]));
    const sig = customShape + '|' + JSON.stringify(S.ind) + '|' + S.vol + '|' + LK.up + LK.dn + LK.bg + '|' + (B.length < 5) + '|' + tfOf(c).sec + '|' + (window.CPS && window.CPS.pyStamp ? window.CPS.pyStamp() : 0);
    c.fills = S.ind.some((x) => x.fill && !x.off);
    c.tpo = S.ind.find((x) => x.t === 'tpo' && !x.off && !tfHide(x, c));
    if (c.indSig !== sig) { clearPineLayers(c); for (const m of c.inds) c.chart.removeSeries(m); c.inds = []; c.indMeta = null; c.indCache = null; c.indSig = sig; lastOnly = false; }
    c.rows = []; margins(c); if (B.length < 5) return;
    // every oscillator gets a pane of its own under the price, with its own scale (drag the line between panes to resize); four at most
    const osc = S.ind.filter((x) => !x.off && !tfHide(x, c) && C.IND[x.t].on === 'osc').slice(0, 4), make = !c.indMeta, meta = make ? [] : c.indMeta;
    let col = 0, band = 0, n = 0; const cache = [], L = B.length - 1, up = alpha(hexOf(LK.up), 0.55), dn = alpha(hexOf(LK.dn), 0.55);
    for (const x of S.ind) {
      const d = C.IND[x.t], bad = (d.mine && customOuts.get(x)?.error) || '', isOsc = d.on === 'osc' && !bad;   // a script that stopped has no pane: its name and the reason stand on the price
      if (x.off || tfHide(x, c)) { col += d.out([], x.p, x).filter((o) => !o.dim).length; continue; }   // hidden: its default colours stay its own
      if (isOsc && !osc.includes(x)) continue;
      // on a tick only the last value is needed: it is worked out from the newest candles (C.tailOf), and the full arrays of the last
      // whole compute are kept and patched, so twelve thousand candles are not recomputed four times a second
      const hs = x.htf && C.HTF[x.htf] > tfOf(c).sec ? C.HTF[x.htf] : 0, tn = !d.mine && !hs && lastOnly && c.indCache ? C.tailOf(x) : null, T = tn && B.length > tn ? B.slice(B.length - tn) : B, part = T !== B;
      const pane = isOsc ? 1 + band : 0, outs = d.mine ? customOuts.get(x) : hs ? htfOuts(d, B, hs, x) : d.out(srcBars(T, x.src), x.p, x, tfOf(c).sec), row = { name: indName(x) + (hs ? ' · ' + ({ h1: '1H', h4: '4H', d1: '1D', w1: '1W' })[x.htf] : ''), vals: [], pane, x, d, bad }; let oi = 0, seenM = null, anchor = null;
      const startSeries=n;
      // An oscillator consisting only of drawing objects still needs a
      // pane with its own scale. The carrier has no visible line or legend.
      const ownRows=isOsc?(outs.drawings||[]).filter(q=>!q.over):outs.drawings;
      const carrier=Boolean(isOsc&&ownRows.length&&!outs.some(o=>!o.look?.over)&&window.CPPineDraw);
      if(carrier){
        let m=meta[n];
        if(make){
          m=c.chart.addSeries(LW.LineSeries,{lineVisible:false,priceLineVisible:false,lastValueVisible:false,crosshairMarkerVisible:false},pane);
          meta.push(m);c.inds.push(m);
        }
        const range=window.CPPineDraw.prices(ownRows),v=range?.minValue??0;
        m.setData([{time:B[0].time+tzOf(c),value:v},{time:B[L].time+tzOf(c),value:v}]);
        cache.push(null);n++;
      }
      for (const o of outs) {
        const li = oi, hid = !C.lineOn(x, li, o), own = x.c && x.c[oi], ls = (x.lt && x.lt[li]) ?? x.ls; const drawn = !!o.row && !!outs.drawings && ls == null, over = isOsc && !!o.look?.over, edgy = drawn && (o.look.loc === 'top' || o.look.loc === 'bottom'); oi++;
        if (o.row) { o.row.hid = hid || !drawn; o.row.own = own || null; o.row.wide = (x.lw && x.lw[li]) || x.w || 0; }
        const color = own || o.col || (o.dim ? alpha(IND_COL[col % 8], 0.5) : IND_COL[col % 8]); if (!o.dim) col++;
        if (part) { const keep = c.indCache[n]; if (keep && keep.length === B.length) { keep[L] = o.v[T.length - 1]; o.v = keep; } else o.v = d.out(srcBars(B, x.src), x.p, x, tfOf(c).sec)[oi - 1].v; }
        cache.push(o.v);
        const pt = (j) => {
          const c0=own || o.cols?.[j] || (d.mine ? o.col : null);
          return {time:B[j].time+tzOf(c),value:o.v[j],...(c0?{color:c0}:o.hist?{color:o.v[j]>=0?up:dn}:{})};
        };
        let m = meta[n];
        if (make) { const fm = x.dp == null && (o.dp != null || /^(?:percent|volume)$/.test(o.fmt)) ? { priceFormat: { type: /^(?:percent|volume)$/.test(o.fmt) ? o.fmt : 'price', precision: Math.min(8, o.dp ?? 2), minMove: 1 / 10 ** Math.min(8, o.dp ?? 2) } } : x.dp != null ? { priceFormat: { type: 'price', precision: x.dp, minMove: 1 / 10 ** x.dp } } : isOsc && !over ? { priceFormat: { type: 'price', precision: 2, minMove: 0.01 } } : { priceFormat: pxFmt(c) };
          m = o.hist ? c.chart.addSeries(LW.HistogramSeries, { ...fm, visible: !hid, priceLineVisible: false, lastValueVisible: x.pl === true, ...(o.look?.base ? { base: o.look.base } : {}) }, over ? 0 : pane) : c.chart.addSeries(LW.LineSeries, { ...fm, visible: !hid, color, lineWidth: (x.lw && x.lw[li]) || x.w || o.width || 1.5, ...(drawn ? { lineVisible: false } : o.dots || ls === 'pts' ? { lineVisible: false, pointMarkersVisible: true, pointMarkersRadius: ls === 'pts' ? ((x.lw && x.lw[li]) || x.w || 1) + 0.5 : 1.5 } : {}), ...(ls === 'step' || ls == null && o.look?.k === 'stepline' ? { lineType: 1 } : {}), ...(ls != null ? { lineStyle: ls === 'dot' ? 1 : ls === 'dash' ? 2 : 0 } : o.dash ? { lineStyle: 2 } : /^d/.test(o.look?.dash) ? { lineStyle: o.look.dash === 'dotted' ? 1 : 2 } : {}), priceLineVisible: false, lastValueVisible: /^(?:shape|char|arrow)$/.test(o.look?.k) ? false : x.pl ?? (isOsc && !o.dim), crosshairMarkerVisible: false }, over ? 0 : pane); meta.push(m); c.inds.push(m); }
        if (!m) { n++; continue; }   // no series for this line (a script's lines changed since they were made): the next draw makes them
        // A VWAP candle without a usable weight stays whitespace, including
        // a live candle replacing a formerly valid point at the same time.
        const point = j => edgy ? null : o.v[j] != null&&Number.isFinite(o.v[j]) ? pt(j) : x.t==='vwap' ? {time:B[j].time+tzOf(c)} : null;
        if(lastOnly){const latest=point(L);if(latest)m.update(latest);}
        else { const data=[];for(let j=0;j<=L;j++){const value=point(j);if(value)data.push(value);}m.setData(data); }
        n++; if (!hid && !over) seenM = m; if (!anchor && !edgy && !over && o.v.some((q) => q != null)) anchor = m; row.vals.push({ t: o.t, color, v: o.v, osc: isOsc && !over, m, hid, dp: x.dp ?? (o.fmt === 'volume' ? undefined : o.dp ?? (o.fmt === 'percent' ? 2 : undefined)), fmt: o.fmt });
      }
      const show=(L)=>(x.nod?(L||[]).filter(q=>q.drawing==='plot'):L||[]);
      pineLayer(c,S.ind.indexOf(x),isOsc?anchor||meta[startSeries]:c.series,outs,show(ownRows),outs.bars||B,carrier);
      if(isOsc)pineLayer(c,S.ind.indexOf(x)+'over',c.series,outs,show(outs.drawings).filter(q=>q.over),outs.bars||B,false);
      if (isOsc) { if (make && seenM && !x.nlv) for (const lv of C.levelsOf(x)) seenM.createPriceLine({ price: lv, color: LK.faint, lineWidth: 1, lineStyle: 2, axisLabelVisible: false }); band++; }
      c.rows.push(row);
    }
    if (make) { try { const P = c.chart.panes(); P.forEach((p, i) => p.setStretchFactor(i ? Math.min(0.26, 0.64 / Math.max(1, P.length - 1)) : 1)); } catch (e) {} c.olK = ''; }
    c.indMeta = meta; c.indCache = cache; if (c.fills || c.tpo) sessSoon(c);
  }
  // a phone (6 Dec 2026): the levels' tags sat on the price scale's numbers; there the line keeps no scale label and a short tag
  // with its price sits inside the plot by the line (tagPaint), above it, or below when two would touch
  async function levels(c) {
    for (const l of c.lines) c.series.removePriceLine(l); c.lines = []; c.lvT = null; tagPaint(c);
    if(c.replay||!S.lvl||tfOf(c).sec>=86400)return; const key=c.key,token=c.token,d=await days(S.cells[c.i].k);if(!d||key!==c.key||token!==c.token||!S.lvl||c.replay)return;
    for (const l of c.lines) c.series.removePriceLine(l); c.lines = [];
    const ph = TIGHT.matches || UP(); c.lvT = [];   // on a computer too the words are written by the page, on the left, clear of the newest candles (25 Dec 2026)
    const add = (price, title, short) => { c.lines.push(c.series.createPriceLine({ price, color: LK.faint, lineWidth: 1, lineStyle: 1, axisLabelVisible: !ph, axisLabelColor: LK.faint, axisLabelTextColor: LK.bg, title: '' })); c.lvT.push({ price, t: ph ? short : title }); };
    add(d.prevHigh, 'Prev day high', 'Prev high'); add(d.prevLow, 'Prev day low', 'Prev low'); add(d.open, 'Day open', 'Open');
    tagPaint(c);
  }
  // a phone (6 Dec 2026): the last price's label covered half a scale number, and the chart cannot hide one number. Here the page
  // writes the price scale's numbers itself (the chart's own are made clear), at the chart's own steps, and leaves out the one the
  // last price's label would touch; the label is drawn by the page too. Candles only, on a plain price scale.
  const lpOwn = (c) => !c.shooting && (TIGHT.matches || UP()) && !S.pct && !S.log && !c.over && !c.cmpS && ty(c) !== 'heikin' && !c.replay;
  const inkOn = (col) => { const h = hexOf(String(col)); if (!/^#[0-9a-f]{6}$/i.test(h)) return '#fff'; const n = parseInt(h.slice(1), 16), L = 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255); return L > 150 ? '#0b0f17' : '#fff'; };
  function tagPaint(c) {
    const el = c.lvTEl; if (!el) return; const T = c.lvT || [], own = lpOwn(c), z = UP() ? 1.55 : 1;
    if (own !== !!c.lpOwn) { c.lpOwn = own; c.series.applyOptions({ lastValueVisible: own ? false : candleOpts().lastValueVisible }); c.chart.priceScale('right').applyOptions({ textColor: own ? 'rgba(0, 0, 0, 0)' : LK.faint }); }
    else if (own && c.series.options().lastValueVisible) c.series.applyOptions({ lastValueVisible: false });   // a new look re-applies the candle options
    if (!T.length && !own) { if (c.lvTH) { c.lvTH = ''; el.textContent = ''; } return; }
    let ps = 0; try { ps = c.chart.priceScale('right').width(); } catch (e) {} const h = paneH(c), dec = mk(c).dec, f = (v) => scalePrice(v, dec), out = []; let last = -99;
    if (own && ps) {
      const B = shown(c), lb = B.length ? B[B.length - 1] : null, ly = lb ? c.series.priceToCoordinate(lb.close) : null, left = c.host.clientWidth - ps;
      const top = c.series.coordinateToPrice(0), bot = c.series.coordinateToPrice(h);
      if (top != null && bot != null && top > bot) for (const v of C.scaleTicks(bot, top, h)) { const y = c.series.priceToCoordinate(v); if (y == null || y < 8 * z || y > h - 8 * z || (ly != null && Math.abs(y - ly) < 18 * z) || (c.chY != null && Math.abs(y - c.chY) < 18 * z)) continue;
        out.push(`<s style="top:${Math.round(y - 7 * z)}px;left:${left}px">${f(v)}</s>`); }
      // the crosshair's own price label wins: the last-price tag steps aside whole while the two would meet (round 10)
      if (lb && ly != null && ly > 0 && ly < h && !(c.chY != null && Math.abs(c.chY - ly) < 22 * z)) { const col = lb.close >= lb.open ? LK.up : LK.dn;
        out.push(`<i class="lp" style="top:${Math.round(ly - 10 * z)}px;left:${left}px;background:${col};color:${inkOn(col)}">${f(lb.close)}</i>`); }
    }
    const rows = T.map((x) => ({ t: x.t, p: x.price, y: c.series.priceToCoordinate(x.price) })).filter((x) => x.y != null && x.y > 20 && x.y < h - 4).sort((a, b) => a.y - b.y);
    const left = !(TIGHT.matches || UP() || c.shooting), names = left ? (c.mBot || 0) + 2 : 0;   // a name that would touch the readout is left out there: its price stays on the scale
    for (const r of rows) { let top = r.y - 18 * z; if (top < last) top = r.y + 2; if (top < last || top + 16 * z > h || (left && top < names && c.host.clientWidth < 760)) continue; last = top + 17 * z;
      out.push(`<span style="top:${Math.round(top)}px;${left && top > names ? 'left:6px' : `right:${ps + 4}px`}">${esc(r.t)}${left ? '' : ` <b>${f(r.p)}</b>`}</span>`); }
    const html = out.join(''); if (html !== c.lvTH) { c.lvTH = html; el.innerHTML = html; }
  }
  function at(B, t) { let a = 0, z = B.length - 1; while (a <= z) { const m = (a + z) >> 1; if (B[m].time === t) return m; if (B[m].time < t) a = m + 1; else z = m - 1; } return -1; }
  // an indicator in the status line: its name (with its inputs unless they are switched off) and the values of the lines that show
  const inputsOf = (x) => C.IND[x.t].p.map(([k, , , , , , L]) => (L ? (x.p[k] ? L[x.p[k]].toLowerCase() : null) : x.p[k])).filter((v) => v != null && v !== '');
  const rowSeen = (r) => (r.x.nov ? [] : r.vals.filter((v) => !v.hid));
  function rowName(r) { const x = r.x, L = r.vals.filter((v) => !v.hid), base = r.name.replace(/ \(.*/, '');
    if (L.length === 1 && !(r.pane && r.d.mine)) return x.noi ? L[0].t.replace(/ [\d.]+$/, '') : L[0].t;
    const ins = r.d.mine || x.noi ? [] : inputsOf(x); return base + (ins.length ? ' ' + ins.join(' ') : ''); }
  const shortNum = (n) => { const a = Math.abs(n), k = a >= 1e9 ? [1e9, 'B'] : a >= 1e6 ? [1e6, 'M'] : a >= 1e3 ? [1e3, 'K'] : [1, '']; return +(n / k[0]).toFixed(2) + k[1]; };
  const rowVal = (v, j, f) => (v.v[j] == null ? '—' : v.fmt === 'volume' ? shortNum(v.v[j]) : v.fmt === 'percent' ? v.v[j].toFixed(v.dp ?? 2) + '%' : v.dp != null ? v.v[j].toFixed(v.dp) : v.osc ? v.v[j].toFixed(Math.abs(v.v[j]) < 10 ? 3 : 2) : f(v.v[j]));
  const badBtn = (r) => { if (!r.bad) return ''; const n = window.CPS.lineOf(r.bad); return `<button type="button" class="bad" data-lgbad="${S.ind.indexOf(r.x)}" title="${esc(r.bad)}" aria-label="${esc(r.name)} stopped: ${esc(r.bad)}. Open its code">Stopped${n ? ', line ' + n : ''}</button>`; };
  function legend(c, time) {
    dataSoon();
    const B = shown(c), el = c.lgEl || (c.lgEl = $('.cp-lg', c.el)), il = c.ilEl || (c.ilEl = $('.cp-il', c.el)); if (time !== undefined) c.lgT = time;
    const studies=c.studies;
    const compact=S.n===1;
    const holder=compact?studies:$('.cp-ch',c.el);
    if(il.parentElement!==holder)holder.append(il);
    if(!B.length||!compact){studies.hidden=true;studies.open=false;}
    if (!B.length) { if (c.lgK) { el.textContent = ''; il.innerHTML = ''; c.lgK = c.ilK = ''; } return; }
    let j = B.length - 1; if (c.lgT != null) { const f = at(B, c.lgT - tzOf(c)); if (f >= 0) j = f; }
    const b = B[j], p = j ? B[j - 1].close : b.open, ch = b.close - p, dec = mk(c).dec, f = (v) => C.fmtPx(v, dec), cls = ch >= 0 ? 'up' : 'dn';
    const h = `<span>O <b>${f(b.open)}</b></span><span>H <b>${f(b.high)}</b></span><span>L <b>${f(b.low)}</b></span><span>C <b>${f(b.close)}</b></span><span class="${cls}">${ch >= 0 ? '+' : '−'}${f(Math.abs(ch))} (${ch >= 0 ? '+' : '−'}${Math.abs(p ? ch / p * 100 : 0).toFixed(2)}%)</span>`;
    if (h !== c.lgK) { c.lgK = h; el.innerHTML = h; }
    const h2 = c.rows.filter((r) => !r.pane).map((r) => `<div data-ind="${S.ind.indexOf(r.x)}" title="Settings of this indicator"><span>${esc(rowName(r))}</span>${rowSeen(r).map((v) => `<b style="--c:${esc(v.color)}">${rowVal(v, j, f)}</b>`).join('')}${badBtn(r)}<i class="gear" aria-hidden="true"></i><button type="button" class="eye" data-lgeye="${S.ind.indexOf(r.x)}" title="Hide this line" aria-label="Hide ${esc(r.name.replace(/ \(.*/, ''))}"><svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10z"/><circle cx="10" cy="10" r="2.4"/></svg></button></div>`).join('');
    // the hidden lines stay in the legend, faded, with a crossed eye to bring them back (21 Dec 2026, the owner's video: chips with an eye)
    const shortName = (x) => { const d = C.IND[x.t]; if (d.mine) return indName(x); const ps = (d.p || []).map(([k, , def]) => (x.p && x.p[k] != null ? x.p[k] : def)); return x.t.toUpperCase() + (ps.length ? ' ' + ps.join(' ') : ''); };   // as the shown lines read: EMA 20
    const hid = S.ind.map((x, k) => ({ x, k })).filter((o) => o.x.off && C.IND[o.x.t]).map((o) => `<div class="off" data-ind="${o.k}" title="Settings of this indicator"><span>${esc(shortName(o.x))}</span><button type="button" class="eye" data-lgeye="${o.k}" title="Show this line" aria-label="Show ${esc(shortName(o.x))}"><svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10z"/><path d="M3 17L17 3"/></svg></button></div>`).join('');
    const h2b = h2 + hid;
    if (h2b !== c.ilK) { c.ilK = h2b; il.innerHTML = h2b;
      for(const name of il.querySelectorAll('[data-ind] > span')){
        if(!GUEST_NO_IND){name.tabIndex=0;name.setAttribute('role','button');}
      }
    }
    if(compact){
      const count=il.childElementCount;
      studies.hidden=!count;
      if(!count)studies.open=false;
      if(studies.dataset.count!==String(count)){
        studies.dataset.count=count;
        studies.querySelector('summary span').textContent=count;
        studies.querySelector('summary').setAttribute('aria-label','Indicators ('+count+')');
      }
    }
    const ol = c.olEl || (c.olEl = $('.cp-ol', c.el)); let P = []; try { P = c.chart.panes(); } catch (e) {}
    let y = c.host.offsetTop; const tops = P.map((p, i) => { const t = y; y += p.getHeight() + 1; return t; });
    const h3 = c.rows.filter((r) => r.pane && tops[r.pane] != null).map((r) => `<div data-ind="${S.ind.indexOf(r.x)}" title="Settings of this indicator" style="top:${Math.round(tops[r.pane]) + 4}px"><span>${esc(rowName(r))}</span>${rowSeen(r).map((v) => `<b style="--c:${esc(v.color)}">${rowVal(v, j, f)}</b>`).join('')}<i class="gear" aria-hidden="true"></i><button type="button" class="eye" data-lgeye="${S.ind.indexOf(r.x)}" title="Hide this line" aria-label="Hide ${esc(r.name.replace(/ \(.*/, ''))}"><svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10z"/><circle cx="10" cy="10" r="2.4"/></svg></button></div>`).join('');
    if (h3 !== c.olK) { c.olK = h3; ol.innerHTML = h3; }
  }
  // ---- live: ticks from one stream a market, a light poll as the safety net ----
  // a tick is folded into the candles at once and painted once a frame (several ticks of one frame are one paint)
  let rafQ = 0;
  function paint(c) { c.dirty = true; if (!rafQ) rafQ = requestAnimationFrame(() => { rafQ = 0; for (const x of CELLS) if (x.dirty) { x.dirty = false; tickCell(x); } }); }
  function tickCell(c) {
    const B = shown(c), b = B[B.length - 1]; if (!b || c.replay) return;
    if (built(c) && (c.indN !== B.length || c.t1 !== b.time)) { draw(c); return; }   // a brick was added or taken back: the list is set again
    const z = tzOf(c); if (ty(c) === 'heikin') { const H = C.heikin(B.length > 400 ? B.slice(-400) : B), h = H[H.length - 1]; c.series.update({ time: h.time + z, open: h.open, high: h.high, low: h.low, close: h.close }); } else c.series.update({ time: b.time + z, open: b.open, high: b.high, low: b.low, close: b.close });
    if (c.over) c.over.update(overData(c)(b));
    if (c.plus || c.idea) sessSoon(c); if (c.lvT || c.lpOwn) tagPaint(c);   // the scale moves with a new high or low, the last price with each tick: the tags follow
    const now = performance.now(); if (!c.opening && now - (c.indAt || 0) > Math.max(250, 8 * (c.indMs || 0))) { inds(c, c.indN === B.length); c.indN = B.length; mku(c); c.indAt = performance.now(); c.indMs = c.indAt - now;   /* heavy indicators on a long chart wait longer, so the page stays quick */ if (S.vol) c.vol.update({ time: b.time + z, value: b.volume, color: alpha(hexOf(b.close >= b.open ? LK.up : LK.dn), 0.35) }); }
    legend(c);
  }
  function onTick(k, px, t) {
    Q[k] = { ...(Q[k] || {}), px, at: Date.now() };
    for (const c of CELLS) if (c.i < S.n && S.cells[c.i].k === k && c.bars.length && !c.past && !c.stale && C.fold(c.bars, tfOf(c).sec, t, px, S.cells[c.i].tf, k)) paint(c);
    wlPrice(k);
  }
  function streams() {
    const want = new Set(CELLS.filter((c) => c.i < S.n).map((c) => S.cells[c.i].k).filter((k) => !C.noStream(k)));   // no live stream for crypto or gold in yuan: read every few seconds
    for (const k of Object.keys(ES)) if (!want.has(k) || document.hidden) { ES[k].close(); delete ES[k]; }
    if (document.hidden) return;
    for (const k of want) if (!ES[k]) ES[k] = openStream(k);
  }
  // the service ends a stream after 4.5 minutes; the next one is opened before that and takes over with its first price, so no tick is missed (22 Dec 2026)
  const NX = {};
  function openStream(k) {
    const es = new EventSource(`${MD}stream?sym=${k}`); es.at = es.born = Date.now();
    const mine = () => { es.at = Date.now(); if (ES[k] === es) return true; if (NX[k] !== es) { es.close(); return false; } if (ES[k]) ES[k].close(); ES[k] = es; delete NX[k]; return true; };
    es.onopen = () => { es.born = Date.now(); };
    es.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (!(m && Number.isFinite(m.b) && Number.isFinite(m.a))) { es.at = Date.now(); return; } if (!mine()) return;
      const old=Q[k]?.tape;
      if(Number.isFinite(m.t)&&(!old||!Number.isFinite(old.t)||m.t>=old.t)){
        const samples=(old?.samples||[]).filter(x=>x.t>=m.t-60).slice(-599);
        if(m.ok===true&&m.a>=m.b&&m.b>0)samples.push({t:m.t,spread:m.a-m.b,mid:(m.a+m.b)/2});
        Q[k]={...Q[k],tape:{t:m.t,b:m.b,a:m.a,ok:m.ok,samples}};
      }
      Q[k] = { ...(Q[k] || {}), bid: m.b, ask: m.a, live: true }; if (S.ba) CELLS.forEach((c) => { if (S.cells[c.i].k === k) baLines(c); }); const f = 10 ** (C.BY[k].dec + 1); onTick(k, Math.round((m.b + m.a) / 2 * f) / f, m.t); };
    es.addEventListener('hb', () => { es.at = Date.now(); });
    return es;
  }
  function renew() { const now = Date.now(); for (const k of Object.keys(NX)) if (!ES[k] || now - NX[k].born > 20e3) { NX[k].close(); delete NX[k]; } if (!document.hidden) for (const k of Object.keys(ES)) if (!NX[k] && now - ES[k].born > 240e3) NX[k] = openStream(k); }
  // a line alert has to work while the tab is in the background: that chart is still read, once a minute (23 Dec 2026: the feed stopped with
  // the tab, so the chime, the notice and the flashing title made for that moment could never come)
  const watched = (c) => { const a = window.msLineAlerts && window.msLineAlerts()[S.cells[c.i].k]; if (!(a && a.on || salOf(c).length) || Date.now() - Math.max(c.okAt || 0, c.lookAt || 0) < 55e3) return false; c.lookAt = Date.now(); return true; };   // a failed look waits a minute too
  async function poll(c) {
    if (c.i >= S.n || (document.hidden && !watched(c)) || !c.bars.length || c.stale || c.past) return; const key = c.key;
    if(c.polling===key)return;
    c.polling=key;
    try {
      if (C.FUTURES.has(S.cells[c.i].k) && Date.now() - c.okAt < 30000) return;
      const now = Date.now(), n = C.since(c.okAt, now, tfOf(c).sec); if (!n) { load(c); return; }
      const B = await bars(S.cells[c.i].k, S.cells[c.i].tf, 'n=' + n); if (key !== c.key || !B.length) return; c.okAt = now;
      const lastT = c.bars[c.bars.length - 1].time, es = ES[S.cells[c.i].k], live = es && Date.now() - es.at < 6000;
      // while ticks arrive the forming candle is the ticks' (a cached read would pull it back); closed candles always come from the read
      const use = live ? B.filter((b) => b.time < lastT || b.time > lastT) : B; if (!use.length) return;
      const n0 = c.bars.length; c.bars = C.merge(c.bars, use);
      if (c.replay) return; if (c.bars.length !== n0) draw(c); else paint(c); cmpPoll(c, n);
    } catch (e) { /* the next poll tries again */ } finally { if(c.polling===key)c.polling=null; }
  }
  // ---- sync between charts: the chart under the pointer leads ----
  function crossSync(c, p) {
    syncing = true;
    for (const o of CELLS) if (o !== c && o.i < S.n && o.bars.length) {
      if (!p || p.time == null) { o.chart.clearCrosshairPosition(); continue; }
      const sec = tfOf(o).sec, B = shown(o), t = p.time - tzOf(c); let b = null; for (let j = B.length - 1; j >= 0; j--) if (B[j].time <= t) { b = B[j]; break; }
      if (b && (built(o) || t < b.time + Math.max(sec, tfOf(c).sec))) try { o.chart.setCrosshairPosition(b.close, b.time + tzOf(o), o.series); } catch (e) {} else o.chart.clearCrosshairPosition();
    }
    syncing = false;
  }
  // Sync, Time: charts of one timeframe share the window; a chart of another timeframe keeps its own zoom and goes to the same moment (its
  // newest candle while the leading chart shows the newest). A chart whose loaded candles do not reach that far back stays where it is
  function rangeSync(c) {
    const ts = c.chart.timeScale(), r = ts.getVisibleRange(), lr = ts.getVisibleLogicalRange(), B = shown(c); if (!r || !lr || !B.length) return; syncing = true;
    const over = lr.to - (B.length - 1), end = over >= 0 ? null : B[Math.max(0, Math.floor(lr.to))].time + tfOf(c).sec - 1;
    for (const o of CELLS) if (o !== c && o.i < S.n && o.bars.length) { const os = o.chart.timeScale();
      if (S.cells[o.i].tf === S.cells[c.i].tf) { try { os.setVisibleRange(r); } catch (e) {} continue; }
      const O = shown(o), w = os.getVisibleLogicalRange(); if (!w || !O.length || (end != null && O[0].time > end)) continue;
      let to = O.length - 1 + Math.min(12, over); if (end != null) { let a = 0, z = O.length - 1; while (a < z) { const m = (a + z + 1) >> 1; if (O[m].time <= end) a = m; else z = m - 1; } to = a + 0.5; }
      if (Math.abs(to - w.to) > 0.01) os.setVisibleLogicalRange({ from: to - (w.to - w.from), to }); }
    setTimeout(() => { syncing = false; }, 0);
  }
  // ---- replay: the chart as it stood at a chosen candle, then one candle at a time (nothing after it is drawn) ----
  // the hidden side (22 Dec 2026, a member: "show the right side with highlighted"): while a start is chosen everything after the candle
  // under the pointer is shaded, with that candle's date on the line; in the replay the empty side after the replay's candle keeps the shade
  function shadePaint(c) {
    const el = c.rps, R = c.replay; if (!el) return; const ts = c.chart.timeScale(), B = shown(c); let t = null;
    if (c.pick && B.length) { if (c.pickT == null) { const r = ts.getVisibleLogicalRange(), j = r ? Math.round(r.from + (Math.min(r.to, B.length - 1) - r.from) * 0.7) : B.length - 1; c.pickT = B[Math.max(0, Math.min(B.length - 1, j))].time; } t = c.pickT; }
    else if (R) t = R.bars[R.at].time;
    let x = t == null ? null : ts.timeToCoordinate(t + tzOf(c)); if (x == null) { el.hidden = true; return; }
    x = Math.max(0, x + (ts.options().barSpacing || 6) / 2); const W = c.host.clientWidth - c.chart.priceScale('right').width(); if (x >= W) { el.hidden = true; return; }
    el.hidden = false; el.classList.toggle('pick', !!c.pick); el.style.left = c.host.offsetLeft + x + 'px'; el.style.width = W - x + 'px'; el.style.top = c.host.offsetTop + 'px'; el.style.height = Math.max(0, c.host.clientHeight - ts.height()) + 'px';
    const s = el.lastElementChild; s.textContent = c.pick ? (R ? 'Back to ' : 'Replay from ') + C.crossLabel(trueT(c, t + tzOf(c)), tfOf(c).sec) : ''; if (c.pick) { const w = s.offsetWidth; s.style.left = (W - x >= w + 16 ? 10 : Math.max(8 - x, -w - 10)) + 'px'; }   // beside the line, on the side with room
  }
  function setPick(c, on) { c.pick = on; c.pickT = null; if (on) c.el.dataset.pick = '1'; else c.el.removeAttribute('data-pick'); shadePaint(c); bar(); }
  function pickAt(c, time) {
    const R = c.replay; if (!R) { if (startReplay(c, time)) setPick(c, false); return; }
    const j = R.bars.findIndex((b) => b.time === time); if (j < 21 || j > R.at) { note('Choose a candle with at least 21 earlier candles loaded.'); return; }
    R.at = R.start = j; setPick(c, false); draw(c); rpText(c);
  }
  function pauseReplay(c) { const r=c.replay; if(r?.play!=null){clearInterval(r.play);r.play=null;} }
  function startReplay(c, time) {
    const cutoff=Date.now()/1000, bars=CR.capture(c.bars,tfOf(c),cutoff), at=bars.findIndex(b=>b.time===time);
    if(at<21||at>=bars.length-1){note('Choose a closed candle with at least 21 earlier candles and one later closed candle loaded.');return false;}
    pauseReplay(c);
    c.replay={at,start:at,bars,cutoff,play:null,speed:1};
    $('.cp-rp',c.el).hidden=false;draw(c);fit(c);baLines(c);levels(c);stat();rpText(c);
    note(matchMedia('(pointer: coarse)').matches&&!matchMedia('(any-pointer: fine)').matches?'Replay: ▶| one candle forward, ◀ back, ▶ plays, 1× sets the pace, ✕ leaves.':'Replay uses a fixed closed-candle snapshot. Use →/← to step, Space to play, or Restart to return to the start.');
    return true;
  }
  // a day long ago (23 Dec 2026, Explore: Big days): its candles stand in for the live ones until the replay is left, then the chart that was here comes back
  function goPast(k, tf, B, time) {
    const c = act(); if (c.replay) rp(c, 'exit'); if (c.pick) setPick(c, false); const x = S.cells[c.i], was = { k: x.k, tf: x.tf, cmp: x.cmp }; keep(c.key, c.bars); c.token++; B.past = true; x.k = k; x.tf = tf; delete x.cmp;
    c.key = c.studyKey = k + '|' + tf; c.past = was; c.noOld = c.fresh = true; c.stale = c.kept = false; c.bars = B; c.rng = null; clearStudy(c); head(c); say(c, ''); streams(); if (!startReplay(c, time)) { backNow(c); return null; } cmpLoad(c); bar(); wl(); mku(c); return c;
  }
  function backNow(c) { const w = c.past; pauseReplay(c); c.replay = null; c.past = null; const x = S.cells[c.i]; x.k = w.k; x.tf = w.tf; if (w.cmp) x.cmp = w.cmp; save(); c.bars = []; c.rng = null; load(c); bar(); wl(); mku(c); }
  function rpText(c) {
    const R=c.replay,b=R.bars[R.at],end=R.at>=R.bars.length-1,status=$('.cp-rpt',c.el);
    status.textContent=C.crossLabel(trueT(c,b.time+tzOf(c)),tfOf(c).sec)+' · '+(end?'End of loaded history':R.play!=null?'Playing':'Paused');
    const play=$('[data-rp="play"]',c.el);
    play.innerHTML=R.play!=null?RP_IC.pause:RP_IC.play;play.setAttribute('aria-label',R.play!=null?'Pause':'Play');
    play.disabled=end;$('[data-rp="fwd"]',c.el).disabled=end;
    $('[data-rp="back"]',c.el).disabled=R.at<=21;
    $('[data-rp="restart"]',c.el).disabled=R.at===R.start&&R.play==null;
    $('[data-rp="speed"]',c.el).textContent=R.speed+'×';
  }
  function rp(c, what) {
    const R = c.replay; if (!R) return;
    if(what==='pick'){pauseReplay(c);setPick(c,!c.pick);if(c.pick)note('Click an earlier candle to go back to it.');}
    else if(c.pick)setPick(c,false);
    if(what==='exit'&&c.past){backNow(c);return;}
    if(what==='exit'){pauseReplay(c);c.replay=null;$('.cp-rp',c.el).hidden=true;draw(c);fit(c);baLines(c);levels(c);stat();cmpLoad(c);bar();return;}
    if(what==='restart'){pauseReplay(c);R.at=R.start;draw(c);fit(c);}
    if(what==='speed'){const playing=R.play!=null;R.speed=R.speed===1?2:R.speed===2?5:R.speed===5?10:1;if(playing){pauseReplay(c);R.play=setInterval(()=>rp(c,'fwd'),600/R.speed);}}
    if(what==='play'){if(R.play!=null)pauseReplay(c);else if(R.at<R.bars.length-1)R.play=setInterval(()=>rp(c,'fwd'),600/R.speed);}
    if(what==='fwd'&&R.at<R.bars.length-1){
      R.at++;
      const b=R.bars[R.at],z=tzOf(c);if(ty(c)==='heikin'||built(c))draw(c);else{c.series.update({time:b.time+z,open:b.open,high:b.high,low:b.low,close:b.close});if(c.over)c.over.update(overData(c)(b));if(S.vol)c.vol.update({time:b.time+z,value:b.volume,color:alpha(hexOf(b.close>=b.open?LK.up:LK.dn),.35)});inds(c,true);legend(c,null);}
      if(R.at===R.bars.length-1)pauseReplay(c);
    }
    if(what==='back'&&R.at>21){pauseReplay(c);R.at--;draw(c);}
    rpText(c);
  }
  // ---- layout, active chart, toolbar state ----
  const act = () => CELLS[S.act] || CELLS[0];
  $('#cp-app').readTwinQuote=()=>{
    const c=act(),k=c&&S.cells[c.i].k;
    return c?{...Q[k]?.tape,k,ownerStudy:ACCT_U==='owner',dec:mk(c).dec,replay:!!(c.replay||c.past),connected:ES[k]?.readyState===1}:null;
  };
  // Chart-only projected scenarios. The overlay never changes price data or chart ranges.
  let twinLayer, twinTimer;
  $('#cp-app').addEventListener('twin-view',({detail:v})=>{
    clearInterval(twinTimer);
    if(twinLayer){
      twinLayer.width=twinLayer.height=0;
      twinLayer.remove();twinLayer=null;
    }
    if(!v||!['map','oracle','ghost'].includes(v.kind))return;
    const canvas=document.createElement('canvas');
    twinLayer=canvas;
    canvas.setAttribute('aria-hidden','true');
    canvas.style.cssText='position:absolute;top:0;left:0;pointer-events:none;z-index:3;background:transparent';
    let previous='';
    function paintTwin(){
      if(document.hidden)return;
      const c=act();
      if(!c||S.cells[c.i].k!==v.market||c.replay||c.past||built(c)||!document.getElementById('au-twin')?.open){
        canvas.remove();previous='';return;
      }
      if(canvas.parentNode!==c.host){c.host.append(canvas);previous='';}
      const ts=c.chart.timeScale(),r=ts.getVisibleLogicalRange(),bars=shown(c),last=bars.at(-1);
      if(!r||!last)return;
      const w=c.host.clientWidth-c.chart.priceScale('right').width(),h=paneH(c),sec=tfOf(c).sec;
      if(w<1||h<1)return;
      const key=[w,h,r.from,r.to,last.time,sec,c.series.priceToCoordinate(last.close),c.series.priceToCoordinate(last.close*1.01)].join('/');
      if(key===previous)return;
      previous=key;
      const ratio=Math.min(3,window.devicePixelRatio||1);
      canvas.style.width=w+'px';canvas.style.height=h+'px';
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
      const g=canvas.getContext('2d'),dx=w/(r.to-r.from||1);
      g.scale(ratio,ratio);
      if(v.kind==='ghost'){
        const {at,levels,paths,mid,unit}=v.data;
        if(sec<60||last.time>at||at-last.time>sec||ty(c)!=='candles'||Math.abs(last.close-mid)>unit*2)return;
        const x=ts.logicalToCoordinate(bars.length-1);
        if(x==null||x<0||x>w)return;
        const y=p=>c.series.priceToCoordinate(p),step=dx*60/sec;let labelY=-30;
        for(const level of levels){
          const py=y(level.price);
          if(py==null||py<15||py>h-10)continue;
          g.strokeStyle=g.fillStyle=level.above?'#c67a44':'#19998a';
          g.setLineDash([3,4]);g.beginPath();g.moveTo(0,py);g.lineTo(w,py);g.stroke();
          if(Math.abs(labelY-py)>18&&py>105){g.font='600 12px system-ui';g.fillText(level.count+' touches',8,py-5);labelY=py;}
        }
        if(step*paths[0].length<14||w-x<15)return;
        g.save();g.beginPath();g.rect(x+dx*.45,0,w,h);g.clip();
        paths.forEach((path,i)=>{
          g.strokeStyle=['#19a695','#ba8e46','#8491ad'][i];
          g.globalAlpha=.87;g.lineWidth=1.6;g.setLineDash([4,3]);g.beginPath();g.moveTo(x,y(mid));
          path.forEach((bar,j)=>g.lineTo(x+step*(j+1),y(mid+unit*bar.close)));g.stroke();
        });
        if(sec===60){
          g.setLineDash([]);g.globalAlpha=.44;g.lineWidth=1;
          paths[1].forEach((bar,j)=>{
            const xx=x+dx*(j+1),open=y(mid+unit*bar.open),close=y(mid+unit*bar.close);
            g.strokeStyle='#b9893c';g.beginPath();g.moveTo(xx,y(mid+unit*bar.hi));g.lineTo(xx,y(mid+unit*bar.lo));g.stroke();
            g.strokeRect(xx-dx*.29,Math.min(open,close),dx*.58,Math.max(1,Math.abs(open-close)));
          });
        }
        g.restore();
      }else if(v.kind==='map'){
        if(sec>=86400)return;
        g.globalAlpha=.12;
        for(let i=Math.max(0,Math.floor(r.from));i<=Math.min(bars.length-1,Math.ceil(r.to));i++){
          const x=ts.logicalToCoordinate(i);
          if(x==null)continue;
          g.fillStyle=v.data[Math.floor(bars[i].time/3600)%24];
          g.fillRect(x-dx/2,0,dx,h);
        }
      }else{
        const {at,anchor,levels}=v.data;
        const x=ts.logicalToCoordinate(bars.length-1);
        if(!(sec>0)||x==null||x<0||x>=w||Math.abs(last.time-at)>Math.max(sec,3600))return;
        const step=dx*3600/sec;
        levels.forEach(({values},n)=>{
          g.strokeStyle=['#dea755','#13aca3','#d07474'][n];
          g.lineWidth=2;g.setLineDash([5,4]);g.beginPath();
          values.forEach((pct,j)=>{
            const y=c.series.priceToCoordinate(anchor*(1+pct/100));
            if(y!=null)g.lineTo(x+step*j,y);
          });
          g.stroke();
        });
      }
    }
    paintTwin();twinTimer=setInterval(paintTwin,180);
  });

  // a script's tiles (assets/cp-tiles.js): those of the chart in use
  const tilesOf = (c) => { window.CPTiles?.set(c?.tiles || [], { dp: c ? mk(c).dec : 2, off: c ? tzOf(c) : 0 }); };
  function setAct(i) { if (i >= S.n) i = 0; if (S.act !== i) { S.act = i; save(); } CELLS.forEach((c) => c.el.classList.toggle('act', c.i === S.act && S.n > 1)); bar(); stat(); tilesOf(act()); }
  // n: a number of charts (its usual layout) or a layout's id (C.layOf)
  let lookLayoutRevision = 0;
  function layout(want) {
    const L = C.layOf(typeof want === 'string' ? want : C.layFor(want)) || C.layOf('1x1'), n = L.n, g = $('#cp-grid');
    if (S.n !== n || S.lay !== L.id) lookLayoutRevision++;
    S.n = n; S.lay = L.id; if (S.act >= n) S.act = 0; save(); g.dataset.n = n; g.dataset.lay = L.id; sizeGrid(L);
    for (let i = CELLS.length; i < n; i++) mkCell(i);   // a chart is made when a layout first asks for it
    CELLS.forEach((c) => c.el.style.setProperty('--ga', (L.a && L.a[c.i]) || 'auto'));
    CELLS.forEach((c) => { const on = c.i < n; c.el.hidden = !on; if (!on && c.replay) {pauseReplay(c);rpText(c);} if (on && c.key !== S.cells[c.i].k + '|' + S.cells[c.i].tf) load(c); });
    setAct(S.act); streams(); sizeCells(); applyMode(); favAll(); gutters(); document.dispatchEvent(new CustomEvent('cp:layout'));
  }
  // another set of charts in place of this one: a saved layout, the account's newer copy, a shared view. S stays the same object
  function adopt(raw) { const next = C.normState(raw); for (const k of Object.keys(S)) delete S[k]; Object.assign(S, next); INDWAS = JSON.stringify(S.ind); TZ = C.zoneOffset(S.tz, Date.now() / 1000); }
  // a saved layout brings its charts, never an older copy of the member's watchlists
  const withLists = (st) => { const x = { ...st }; delete x.wls; delete x.wsort; delete x.wf; if (S.wf) x.wf = S.wf; return S.wls ? { ...x, wls: S.wls, wsort: S.wsort, watch: S.watch } : x; };
  function applyState(raw) {
    const wlOn = S.wl; CELLS.forEach((c) => { if (c.pick) setPick(c, false); if (c.replay) rp(c, 'exit'); if (c.bars.length) keep(c.key, c.bars); });
    adopt(raw); S.wl = wlOn; applyTheme();
    CELLS.forEach((c) => { const x = S.cells[c.i]; if (c.key !== x.k + '|' + x.tf) { c.bars = []; c.key = ''; } c.rng = null; clearStudy(c); c.indSig = null; });
    layout(S.lay); relook(); CELLS.forEach((c) => { if (c.i < S.n) { cmpLoad(c); baLines(c); } }); bar(); wl(); wlQuotes(); clock(); applyMode();
  }
  // one chart again from any chart of a grid (6 Dec 2026: a member found "a lot of them at the same time", small, and no plain way back)
  function solo(i) {
    const a = CELLS[0], b = CELLS[i];
    if (i > 0 && b) { for (const c of [a, b]) if (c.replay) rp(c, 'exit'); keep(a.key, a.bars); keep(b.key, b.bars); S.cells = C.soloCells(S.cells, i); a.bars = []; b.bars = []; a.key = b.key = ''; }
    S.act = 0; layout(1); note('One chart. The layout buttons on the bar (Alt + 1 to 4) bring the grid back.');
  }
  function sizeCells() {
    // a phone: two charts stacked only with room for both, else the chart in use alone and a switch above it (6 Dec 2026)
    const g = $('#cp-grid'), sw = $('#cp-csw'), ph = typeof PHONE !== 'undefined' && PHONE.matches;
    if (ph && S.act >= C.PHONE_MAX) setAct(0);   // a phone shows the first two charts of a grid; the chart in use is one of them
    const one = ph && C.phoneOne(S.n, g.clientHeight + (sw && !sw.hidden ? sw.offsetHeight : 0));
    g.toggleAttribute('data-one', one); if (sw) { sw.hidden = !one; csw(); }
    for (const c of CELLS) if (c) { const r = c.el.getBoundingClientRect(); c.el.toggleAttribute('data-sm', S.n > 1 && (one || C.smallCell(r.width, r.height))); }   // the switch's lone chart gets the short legend too
  }
  function csw() {
    const sw = $('#cp-csw'); if (!sw || sw.hidden) return;
    sw.innerHTML = '<div class="tabs" role="tablist" aria-label="Chart in view">' + S.cells.slice(0, Math.min(S.n, C.PHONE_MAX)).map((x, i) => `<button type="button" role="tab" data-i="${i}" aria-selected="${i === S.act}">${esc((C.BY[x.k] || {}).label || x.k)} <span>${esc((C.TF[x.tf] || {}).l || x.tf)}</span></button>`).join('') + '</div>'
      + '<button type="button" class="cp-csw-one" data-one="1" title="Show only this chart (back to one chart)" aria-label="Show only this chart"><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5h4.5V8M8 16.5H3.5V12M16.5 3.5 11 9M3.5 16.5 9 11"/></svg></button>';   // "Only this chart" beside the tabs, off the legend
  }
  function market1(i, k) { if (!C.BY[k]||S.cells[i].k===k) return; keep(CELLS[i].key, CELLS[i].bars); S.cells[i].k = k; if (S.cells[i].cmp === k) delete S.cells[i].cmp; if (!C.tfOk(k, S.cells[i].tf)) S.cells[i].tf = '1h'; save(); CELLS[i].bars = []; CELLS[i].rng = null; load(CELLS[i]); }
  function tf1(i, tf) { if (S.cells[i].tf===tf || !C.tfOk(S.cells[i].k, tf)) return; keep(CELLS[i].key, CELLS[i].bars); S.cells[i].tf = tf; save(); CELLS[i].bars = []; CELLS[i].rng = null; load(CELLS[i]); }
  const inLay = () => CELLS.filter((c) => c.i < S.n).map((c) => c.i);
  window.XRoomCharts={active:()=>window.msCharts?.list.find(cx=>cx.id==='cp'+S.act),select(k,tf){if(!C.BY[k]||!C.TF[tf]||!C.tfOk(k,tf))return false;if(S.cells[S.act].k!==k)setMarket(S.act,k);if(S.cells[S.act].tf!==tf)setTf(S.act,tf);return true}};
  function setMarket(i, k) { if (!C.BY[k]) return; for (const j of S.syn.k ? inLay() : [i]) market1(j, k); bar(); wl(); }
  function setTf(i, tf) { if (!C.TF[tf]) return; if (!C.tfOk(S.cells[i].k, tf)) { note(C.FUTURES.has(S.cells[i].k) ? 'Futures support standard intervals from 1 minute to 1 day.' : `${C.labelOf(S.cells[i].k)} has the 1m, 5m, 15m, 1h, 4h and D timeframes here, and your own ones built from them, shorter than a week.`); return; } for (const j of S.syn.tf ? inLay() : [i]) tf1(j, tf); bar(); }
  // ---- layout and sync (22 Dec 2026, a member's picture: "add sync for multiple layouts"): the grid, the mixed layouts, six switches ----
  const SYN_ROWS = [['k', 'Market', 'Change it on one chart, every chart follows'], ['tf', 'Timeframe', 'One timeframe on every chart'], ['cross', 'Crosshair', 'The pointer shows on every chart'], ['time', 'Time', 'Scroll one chart, the others go to the same moment'], ['range', 'Date range', 'The 1D to All buttons set every chart'], ['type', 'Chart type', 'Candles, bars or line on every chart']];
  function setSyn(k, on) {
    const c = act(); if (k === 'type') { if (on) { S.type = ty(c); S.cells.forEach((x) => { delete x.type; }); } else S.cells.forEach((x) => { x.type = S.type; }); }
    S.syn[k] = on; save();
    if (on && k === 'k') setMarket(c.i, S.cells[c.i].k); else if (on && k === 'tf') setTf(c.i, S.cells[c.i].tf); else if (on && k === 'time') { lead = c.i; rangeSync(c); } else if (k === 'type') redrawAll(); else if (!on && k === 'cross') CELLS.forEach((x) => { if (x !== c) x.chart.clearCrosshairPosition(); });
    bar();
  }
  // the saved layouts and where they are kept (assets/cp-sync.js)
  function layList() {
    const Y = window.CPSYNC; if (!Y || VT) return ''; const L = Y.layouts(), st = Y.status();
    const where = GUEST || st.s === 'off' ? 'Kept in this browser. Sign in to have them on every device.' : st.s === 'full' ? 'Your account\'s chart storage is full: delete some drawings or layouts.' : st.s === 'wait' ? 'Kept in this browser; your account could not be reached just now and is tried again.' : 'Your charts, drawings and layouts are kept on your account and open on every device. Scripts you wrote stay on the device you wrote them on.';
    const what = (x) => { const s = C.normState(x.state), c = s.cells.slice(0, s.n).map((q) => C.labelOf(q.k) + ' ' + C.TF[q.tf].l); return c.slice(0, 3).join(', ') + (c.length > 3 ? ` and ${c.length - 3} more` : ''); };
    return `<h4>Saved layouts</h4>${L.map((x) => `<div class="lr"><button type="button" class="lo" data-lo="${esc(x.id)}">${esc(x.name)}<small>${esc(what(x))}</small></button><button type="button" data-lu="${esc(x.id)}" title="Save the charts on the screen under this name">Update</button><button type="button" data-ld="${esc(x.id)}" aria-label="Delete ${esc(x.name)}" title="Delete">×</button></div>`).join('')}<button type="button" class="ln2" data-ln>Save these charts as a layout…</button><p>${where}</p>`;
  }
  // ---- a link to this view (22 Dec 2026): the charts, their indicators and, when asked, the drawings of the markets shown ----
  // a position drawing goes without its account, risk and size; the member's own scripts stay private (only built-in indicators go)
  const dayW = (at) => (Number.isFinite(Date.parse(at)) ? new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'earlier');
  const forLink = (d) => { const o = { ...d }; for (const k of Object.keys(o)) if (/^pos/.test(k) && k !== 'posStyle') delete o[k]; delete o.alert; delete o.fired; return o; };
  function viewOf(draws) {
    const s = JSON.parse(JSON.stringify(S)); s.cells = s.cells.slice(0, S.n); s.ind = s.ind.filter((x) => !x.sid); delete s.sets; delete s.watch; delete s.wls; delete s.wsort; delete s.wf; delete s.wlw; delete s.gs; delete s.favInd; delete s.indDef; delete s.favTf; delete s.myTf; delete s.wl; delete s.say; delete s.asnd; delete s.sal; delete s.tz; delete s.xt;
    const c = act(), B = shown(c), r = c.chart.timeScale().getVisibleLogicalRange(), D = {};
    if (draws && window.MSDraw) for (const k of new Set(s.cells.map((x) => x.k))) { const L = window.MSDraw.saved(k).map(forLink); if (L.length) D[k] = L; }
    const at = (i) => (B.length ? B[Math.max(0, Math.min(B.length - 1, Math.round(i)))].time : null);
    return { state: s, draws: D, view: r && B.length ? { from: at(r.from), to: at(r.to), edge: r.to >= B.length - 1 } : null };
  }
  // the picture a link shows in a message or a post: candles, the market and the timeframe, drawn here from the prices alone. Never a screenshot:
  // a trade, a note, a member's script or a markup cannot get into it
  function linkPic(name) {
    const c = act(), B = shown(c), r = c.chart.timeScale().getVisibleLogicalRange(); if (B.length < 5) return null;
    const hi = Math.min(B.length, r ? Math.ceil(r.to) + 1 : B.length), z = hi > 20 ? hi : B.length, A = B.slice(Math.max(0, Math.max(z - 110, r && hi > 20 ? Math.floor(r.from) : 0)), z); if (A.length < 5) return null;
    const cv = document.createElement('canvas'), W = 1200, H = 630, T = 178, F = 556, x = cv.getContext('2d'); cv.width = W; cv.height = H;
    const top = Math.max(...A.map((b) => b.high)), low = Math.min(...A.map((b) => b.low)), Y = (p) => T + (F - T) * (1 - (p - low) / (top - low || 1)), w = (W - 120) / A.length, f = (n, s) => { x.font = `${n} ${s}px Inter, system-ui, sans-serif`; };
    const bg = x.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#0d1730'); bg.addColorStop(1, '#16264d'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < 5; i++) { const y = T + (F - T) * i / 4; x.beginPath(); x.moveTo(60, y); x.lineTo(W - 60, y); x.stroke(); }
    A.forEach((b, i) => { const m = 60 + w * (i + 0.5), q = Math.max(2, w * 0.66); x.fillStyle = b.close >= b.open ? '#3fc79a' : '#f0647a'; x.fillRect(m - 1, Y(b.high), 2, Math.max(1, Y(b.low) - Y(b.high))); x.fillRect(m - q / 2, Math.min(Y(b.open), Y(b.close)), q, Math.max(2, Math.abs(Y(b.open) - Y(b.close)))); });
    x.fillStyle = '#fff'; f(700, 60); x.fillText(name, 60, 92, 760); x.fillStyle = 'rgba(255,255,255,.72)'; f(500, 28); x.fillText(`${mk(c).name} · ${C.crossLabel(trueT(c, A[A.length - 1].time + tzOf(c)), tfOf(c).sec)}`, 60, 136, 760);
    x.textAlign = 'right'; x.fillStyle = '#fff'; f(700, 48); x.fillText(C.fmtPx(A[A.length - 1].close, mk(c).dec), W - 60, 92, 320); x.fillStyle = 'rgba(255,255,255,.72)'; f(600, 26); x.fillText('X Charts', W - 60, 604); x.textAlign = 'left'; f(500, 24); x.fillText('Open it live, free, no account needed', 60, 604);
    try { const d = cv.toDataURL('image/jpeg', 0.86); return d.length < 260e3 ? d : null; } catch (e) { return null; }
  }
  function openShare(anchor) {
    let links = null, url = '', err = '', busy = false, dr = true, pic = null; const Y = window.CPSYNC;
    const n = () => (window.MSDraw ? [...new Set(S.cells.slice(0, S.n).map((x) => x.k))].reduce((a, k) => a + window.MSDraw.saved(k).length, 0) : 0), own = S.ind.filter((x) => x.sid).length;
    const paint = () => keepFocus(() => { pop.innerHTML = `<h3>Share these charts</h3><p>Anyone with the link sees ${S.n === 1 ? 'this chart' : 'these charts'} live, with ${S.n === 1 ? 'its' : 'their'} indicators. Your name, account and trades are not in it.${own ? ' Your own scripts are left out.' : ''}</p>
      ${n() ? `<label><input type="checkbox" data-sd${dr ? ' checked' : ''}> With my ${n() === 1 ? 'drawing' : n() + ' drawings'}, notes included</label>` : ''}
      ${url ? `<div class="su"><input type="text" readonly value="${esc(url)}" aria-label="The link"><button type="button" class="go" data-sc>Copy</button>${navigator.share ? '<button type="button" data-ss>Send…</button>' : ''}</div>${pic ? `<figure class="sp"><img src="${pic}" width="1200" height="630" alt="The picture shown with the link: ${esc(name())}"><figcaption>Shown with the link in a message or a post.</figcaption></figure>` : ''}` : `<button type="button" class="go" data-sm2${busy ? ' disabled' : ''}>${busy ? 'Making the link…' : 'Make a link'}</button>`}
      ${err ? `<p class="none" role="alert">${esc(err)}</p>` : ''}
      ${links && links.length ? `<h4>Your links</h4>${links.map((x) => `<div class="lr"><a class="lo" href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}<small>${esc(dayW(x.at))}</small></a><button type="button" data-su="${esc(x.t)}">Delete</button></div>`).join('')}<p>A deleted link stops working at once.</p>` : ''}`; });
    const name = () => { const c = act(); return `${mk(c).label} ${tfOf(c).l}` + (S.n > 1 ? ` and ${S.n - 1} more` : ''); };
    openPop('', anchor, 'sharep'); paint(); pop.setAttribute('aria-label', 'Share these charts'); const here = () => !pop.hidden && pop.classList.contains('sharep');
    const list = () => Y.shares().then((L) => { links = L; if (here()) paint(); }).catch(() => {}); list();
    const copy = async () => { try { await navigator.clipboard.writeText(url); note('Link copied.'); } catch (e) { const i = pop.querySelector('.su input'); if (i) i.select(); note('Press and hold the link to copy it.'); } };
    pop.onchange = (e) => { if (e.target.hasAttribute('data-sd')) { dr = e.target.checked; url = ''; paint(); } };
    pop.onclick = async (e) => { const b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-sm2')) { busy = true; err = ''; paint(); try { pic = linkPic(name()); url = await Y.share(name(), viewOf(dr), pic); } catch (x) { err = x.message; } busy = false; if (here()) { paint(); if (url) { copy(); list(); } } }
      else if (b.hasAttribute('data-sc')) copy(); else if (b.hasAttribute('data-ss')) navigator.share({ title: name() + ' · Aureum Charts', url }).catch(() => {});
      else if (b.dataset.su) { b.disabled = true; try { await Y.unshare(b.dataset.su); if (url.endsWith(b.dataset.su)) url = ''; } catch (x) { err = x.message; } list(); } };
  }
  // the bar of a shared view: what it is, a copy for a member, the way back to the reader's own charts
  function viewBar() {
    const el = document.createElement('div'); el.className = 'cp-vw'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Shared view');
    el.innerHTML = `<span><b>${esc(VIEW.name || 'Shared view')}</b> Shared ${esc(dayW(VIEW.at))}<i>. Your own charts are not changed.</i></span>${GUEST ? '<button type="button" class="go" data-vo>Make it my chart</button>' : '<button type="button" data-vk>Keep a copy</button>'}<a href="/pro">${GUEST ? 'Free charts' : 'My charts'}</a>`;
    $('.cp-bar').after(el);
    // a guest takes the view as their own charts in this browser: indicators, drawings, everything can then be changed
    const drawsHere = () => { const D = VIEW.v.draws || {}; for (const k of Object.keys(D)) if (C.BY[k]) ls.set('ms-dr-' + k, window.CPSYNC.merge('d:' + k, ls.get('ms-dr-' + k) || '[]', JSON.stringify(D[k]))); };
    el.onclick = async (e) => {
      if (e.target.closest('[data-vo]')) { const old = ls.get('cp-state'); if (old && window.msConfirm && !await window.msConfirm('Your charts in this browser are replaced by these. Your drawings stay.', { title: 'Make it my chart', ok: 'Replace' })) return;
        const now = JSON.parse(old || '{}'), st = C.normState({ ...VIEW.v.state, watch: now.watch, wls: now.wls, wsort: now.wsort, theme: now.theme || VIEW.v.state.theme }); if (!old) st.wl = true; ls.set('cp-state', JSON.stringify(st)); drawsHere(); location.href = '/pro'; return; }
      if (!e.target.closest('[data-vk]')) return; const Y = window.CPSYNC, o = Y.saveLayout(VIEW.name || 'Shared view', VIEW.v.state); if (!o.id) { note(o); return; }
      drawsHere();
      e.target.closest('[data-vk]').disabled = true; note('Kept: the charts under Saved layouts, the drawings on their markets.'); };
    // the stretch of time that was on the screen, once its candles are there
    const V = VIEW.v.view; if (!V || V.edge || !Number.isFinite(V.from) || !Number.isFinite(V.to)) return; let n = 0;
    const id = setInterval(() => { const c = act(), B = c && c.bars; if (++n > 40) clearInterval(id); if (!B || !B.length) return; clearInterval(id);
      if (V.from < B[0].time) { note('This view is further back than the candles loaded: scroll left to reach it.'); return; } try { c.chart.timeScale().setVisibleRange({ from: V.from + tzOf(c), to: Math.min(V.to, B[B.length - 1].time) + tzOf(c) }); } catch (e) {} }, 250);
  }
  let BEFORE = null;   // the charts as they were before a ready-made start, for "Put my charts back"
  const readyList = () => (VT ? '' : `<h4>Ready-made</h4><div class="rd">${C.READY.map((x) => `<button type="button" data-rd="${x.id}">${x.name}<small>${x.what}</small></button>`).join('')}</div>${BEFORE ? '<button type="button" class="ln2" data-rb>Put my charts back</button>' : '<p>Your indicators, colours and drawings stay.</p>'}`);
  function openLay(anchor) {
    const icon = (id) => { const L = C.layOf(id); return `<i class="li" style="grid-template:${L.r} / ${L.c}" aria-hidden="true">${L.a.map((a) => `<b style="grid-area:${a}"></b>`).join('')}</i>`; };
    const name = () => { const L = C.layOf(S.lay); return `${L.name}${S.n > 1 && !L.a ? ` · ${S.n} charts` : ''}`; };
    const paint = () => keepFocus(() => { const g = /^(\d)x(\d)$/.exec(S.lay) || [0, 0, 0];
      pop.innerHTML = (PHONE.matches ? '<h3>Layouts</h3>' + readyList() : `<h3>Layout and sync</h3><div class="ly"><div class="lg" role="group" aria-label="Grid of charts">${[1, 2, 3, 4].map((y) => [1, 2, 3, 4].map((x) => { const L = C.layOf(x + 'x' + y); return `<button type="button" data-ly="${x}x${y}" data-x="${x}" data-y="${y}"${L ? '' : ' disabled'} class="${x <= +g[1] && y <= +g[2] ? 'in' : ''}" aria-pressed="${S.lay === x + 'x' + y}" aria-label="${L ? L.name : `${x} across, ${y} down: more than ${C.MAX_CHARTS} charts`}"></button>`; }).join('')).join('')}</div>
        <div class="lm" role="group" aria-label="Mixed layouts">${Object.keys(C.MIXED).map((id) => `<button type="button" data-ly="${id}" aria-pressed="${S.lay === id}" title="${C.MIXED[id].name}" aria-label="${C.MIXED[id].name}">${icon(id)}</button>`).join('')}</div></div><p class="ln" aria-live="polite">${name()}</p>${readyList()}`)
        + `<h4>Shared by the charts</h4>${SYN_ROWS.map(([k, l, d]) => `<label class="sy"><input type="checkbox" role="switch" data-syn="${k}"${S.syn[k] ? ' checked' : ''}><span>${l}<small>${d}</small></span></label>`).join('')}${S.n === 1 ? '<p>With one chart these wait for the next layout.</p>' : ''}${layList()}`; });
    openPop('', anchor, 'layp'); paint(); pop.setAttribute('aria-label', PHONE.matches ? 'Layouts' : 'Layout and sync');
    pop.onclick = async (e) => { const rd = e.target.closest('[data-rd]'), rb = e.target.closest('[data-rb]');
      if (rd) { const was = JSON.parse(JSON.stringify(S)); closePop(); applyState(C.readyState(S, rd.dataset.rd)); BEFORE = BEFORE || was; note(`${C.READY.find((x) => x.id === rd.dataset.rd).name}. Layouts has "Put my charts back".`); return; }
      if (rb) { const b = BEFORE; BEFORE = null; closePop(); applyState({ ...JSON.parse(JSON.stringify(S)), n: b.n, lay: b.lay, act: b.act, cells: b.cells, syn: b.syn }); note('Your charts are back.'); return; }
      const Y = window.CPSYNC, q = e.target.closest('[data-lo],[data-lu],[data-ld],[data-ln]');
      if (q && Y) { const D = q.dataset, x = Y.layouts().find((y) => y.id === (D.lo || D.lu || D.ld));
        if (D.lo && x) { closePop(); applyState(withLists(x.state)); note(`"${x.name}" is on the charts.`); }
        else if (D.lu && x) { const o = Y.saveLayout(x.name, S, x.id); note(o.id ? `"${x.name}" now holds these charts.` : o); paint(); }
        else if (D.ld && x) { if (!window.msConfirm || await window.msConfirm(`Delete the layout "${x.name}"? The charts on the screen stay as they are.`, { title: 'Delete layout', ok: 'Delete' })) { Y.dropLayout(x.id); if (!pop.hidden) paint(); } }
        else if (D.ln != null) { const v = window.msAsk && await window.msAsk('A name for these charts: their markets, timeframes, indicators and colours', '', { title: 'Save this layout', ok: 'Save', max: 40 }); if (v != null) { const o = Y.saveLayout(v, S); note(o.id ? `Saved as "${o.name}".` : o); if (!pop.hidden) paint(); } }
        return; } const b = e.target.closest('[data-ly]'); if (b && !b.disabled) { layout(b.dataset.ly); paint(); } };
    pop.onchange = (e) => { const k = e.target.dataset.syn; if (k) setSyn(k, e.target.checked); };
    if (!PHONE.matches) { const hi = (e) => { const b = e.target.closest('.lg [data-x]'), ok = b && !b.disabled; pop.querySelectorAll('.lg [data-x]').forEach((q) => q.classList.toggle('hv', !!ok && +q.dataset.x <= +b.dataset.x && +q.dataset.y <= +b.dataset.y)); const n = pop.querySelector('.ln'); if (n) n.textContent = ok ? C.layOf(b.dataset.ly).name : name(); };
      pop.querySelector('.ly') && (pop.onpointerover = (e) => { if (pop.classList.contains('layp')) hi(e); }); }
  }
  // ---- the charts' time zone ----
  const tzName = () => (S.tz ? (C.ZONES.find(([k]) => k === S.tz) || [])[1] : 'This device');
  function setTz(z) {
    S.tz = z; save(); TZ = C.zoneOffset(z, Date.now() / 1000);
    CELLS.forEach((c) => { if (!c.bars.length) return; if (c.i >= S.n) { if (c.replay) rp(c, 'exit'); c.key = ''; c.bars = []; return; }
      const ts = c.chart.timeScale(), r = ts.getVisibleLogicalRange(); clearStudy(c); c.indSig = null; draw(c); levels(c); cmpLoad(c); if (r) ts.setVisibleLogicalRange(r); if (c.replay) rpText(c); shadePaint(c); });
    clock();
  }
  function openTz(anchor) {
    const now = Date.now() / 1000, L = C.ZONES.map(([k, l]) => ({ k, l, o: C.zoneOffset(k, now) })).sort((a, b) => a.o - b.o || a.l.localeCompare(b.l));
    const row = (k, l, o) => `<button type="button" data-tz="${k}" aria-pressed="${S.tz === k}"><span>${l}</span><small>${C.tickLabel(now + o, 3)} · ${C.offLabel(o)}</small></button>`;
    openPop(`<h3>Time zone</h3>${row('', 'This device', C.zoneOffset('', now))}<hr>${L.map((x) => row(x.k, x.l, x.o)).join('')}`, anchor, 'menu tzp');
    pop.onclick = (e) => { const b = e.target.closest('[data-tz]'); if (!b) return; const z = b.dataset.tz; closePop(); if (z !== S.tz) { setTz(z); note(`The charts read in ${z ? tzName() + ' time' : 'this device\'s time'}. Daily and longer candles keep their dates.`); } };
    const on = pop.querySelector('[aria-pressed="true"]'); if (on && on.dataset.tz) pop.scrollTop = on.offsetTop - pop.clientHeight / 2;
  }
  function bar() {
    const c = act(); if (!c) return; const symbolButton=$('#cp-b-sym');
    symbolButton.textContent=mk(c).label;
    if($('#cp-mobile-tf')){
      $('#cp-mobile-tf').textContent=tfOf(c).g==='Minutes'?tfOf(c).l:tfOf(c).l.toUpperCase();
      $('#cp-b-sym').title=mk(c).name+' · Change market';
      phoneReadout();
    }
    if(symbolButton.dataset.market!==S.cells[c.i].k) symbolButton.dataset.market=S.cells[c.i].k;
    $('#cp-b-tf').textContent = tfOf(c).l;
    document.querySelectorAll('#cp-lay [data-n]').forEach((b) => b.setAttribute('aria-pressed', String(C.layFor(+b.dataset.n) === S.lay))); rngMark();
    { const mb = $('#cp-b-mk'); if (mb) { mb.setAttribute('aria-pressed', String(!!S.mk.on && mkFree(S.cells[S.act].k))); mb.classList.toggle('lk', !mkFree(S.cells[S.act].k)); } }
    $('#cp-b-type').textContent = { candles: 'Candles', hollow: 'Hollow', heikin: 'Heikin-Ashi', bars: 'Bars', line: 'Line', step: 'Step line', area: 'Area', baseline: 'Baseline', volc: 'Volume candles', hilo: 'High-low', renko: 'Renko', range: 'Range', lbreak: 'Line break', kagi: 'Kagi', pnf: 'P&F' }[ty(c)];
    $('#cp-b-wl').setAttribute('aria-pressed', String(S.wl)); $('#cp-b-log').setAttribute('aria-pressed', String(S.log)); $('#cp-b-pct').setAttribute('aria-pressed', String(S.pct));
    document.body.dataset.wl = S.wl ? '1' : '0';
    document.querySelectorAll('#cp-tfs [data-tf]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tf === S.cells[S.act].tf)));
    const tb = (k, on) => { const b = document.querySelector(`#cp-tabs [data-tab="${k}"]`); if (b) b.setAttribute('aria-pressed', String(!!on)); };
    tb('wl', S.wl); tb('draw', document.body.hasAttribute('data-rail')); tb('rp', c.replay || c.pick);
    csw();
  }
  function redrawAll() { CELLS.forEach((c) => { if (c.i < S.n && c.bars.length) { draw(c); levels(c); } }); }
  // a Python indicator's lines arrive from its worker after the chart was drawn (21 Dec 2026): draw again then
  window.addEventListener('cps-ready', () => redrawAll());
  function relook() { LK = look(); CELLS.forEach((c) => { skin(c); c.chart.applyOptions(chartOpts(c)); if (c.bars) mark(c); if (c.bars.length) { draw(c); levels(c); } }); }
  // ---- popovers: one host, closed by Escape or a press outside ----
  const pop = $('#cp-pop');
  // keyboard (6 Dec 2026, round 16): the popover sits at the end of the page, so Tab from its button walked the toolbar and never
  // reached it. It is now a labelled dialog that takes the focus when it opens (its first control when opened from the keyboard,
  // else the sheet itself, so the next Tab lands inside), keeps Tab inside, and gives the focus back to its button when it closes
  const FOCUSABLE = 'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea, button:not([disabled]), summary, a[href], [tabindex]:not([tabindex="-1"])';
  const popFocusables = () => [...pop.querySelectorAll(FOCUSABLE)].filter((e) => e.getClientRects().length && !e.closest('[hidden]') && !(e.closest('details:not([open])') && !e.matches('details > summary')));
  function openPop(html, anchor, cls) {
    // from the keyboard: its button, or (round 17) a line of an open sheet that opens the next one (More, then Markup or Colours)
    const ae = document.activeElement, kb = (!!anchor && anchor.matches && anchor.matches(':focus-visible')) || (!pop.hidden && pop.contains(ae) && ae !== pop && ae.matches(':focus-visible'));
    if (pop.anchor?.hasAttribute('data-draw-family') && pop.anchor !== anchor) pop.anchor.setAttribute('aria-expanded', 'false');
    pop.moved = null; pop.oninput = pop.onchange = pop.onclick = pop.onkeydown = pop.onpointerdown = pop.onscroll = pop.onpointerover = null; pop.className = 'cp-pop ' + (cls || ''); pop.innerHTML = html;
    // The accessible name must be present in the same frame the dialog opens.
    const h = pop.querySelector('h3');
    pop.setAttribute('aria-label', (h && h.textContent.trim()) || (anchor && (anchor.getAttribute('aria-label') || anchor.textContent.trim())) || 'Menu');
    pop.hidden = false; pop.anchor = anchor; placePop();
    requestAnimationFrame(() => { if (pop.hidden || pop.anchor !== anchor || pop.contains(document.activeElement)) return;
      const first = kb && popFocusables()[0]; (first || pop).focus({ preventScroll: true }); });
  }
  // a sheet drawn again (an indicator opened, hidden or added; a colour preset): the focus goes back to the same control
  function keepFocus(fn) {
    const a = document.activeElement, inside = !pop.hidden && a !== pop && pop.contains(a);
    const sel = inside ? a.localName + [...a.attributes].filter((x) => x.name.startsWith('data-')).map((x) => `[${x.name}${x.value ? `="${CSS.escape(x.value)}"` : ''}]`).join('') + (a.classList.contains('find') ? '.find' : '') : '';
    fn();
    if (inside && !pop.contains(document.activeElement)) { const n = (sel !== a.localName && pop.querySelector(sel)) || popFocusables()[0]; (n || pop).focus({ preventScroll: true }); }
  }
  pop.addEventListener('keydown', (e) => { if (pop.hidden || !pop.classList.contains('menu') || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    const t = e.target; if (t.matches && t.matches('select, textarea, input:not([type="checkbox"]):not([type="radio"])')) return;
    const f = popFocusables(); if (!f.length) return; e.preventDefault(); const i = f.indexOf(document.activeElement), n = f.length;
    f[e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : e.key === 'ArrowDown' ? (i + 1) % n : (i <= 0 ? n - 1 : i - 1)].focus(); });
  pop.addEventListener('keydown', (e) => { if (e.key !== 'Tab' || pop.hidden) return; const f = popFocusables(); if (!f.length) { e.preventDefault(); return; }
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && (i === -1 || i === f.length - 1)) { e.preventDefault(); f[0].focus(); } });
  // below the button when it fits, else above when that side has more room; never past the window's edge (the list scrolls).
  // Placed again whenever its size changes: most menus open empty and draw their rows a moment later.
  function placePop() {
    const anchor = pop.anchor; if (pop.hidden || !anchor || !anchor.isConnected) return;
    pop.style.maxHeight = ''; const r = anchor.getBoundingClientRect(), w = pop.offsetWidth, h = pop.scrollHeight + 2;
    // the status bar at the foot stays clear: a long menu ends above it and scrolls inside (6 Dec 2026)
    const st = $('.cp-st'), sr = st && st.offsetParent ? st.getBoundingClientRect() : null, floor = sr && sr.top > r.bottom ? sr.top - 4 : innerHeight;
    const below = floor - r.bottom - 14, above = r.top - 14, up = h > below && above > below, room = Math.max(160, up ? above : below);
    if (pop.moved && !PHONE.matches) { const t = Math.max(8, Math.min(innerHeight - Math.min(h, innerHeight - 16) - 8, pop.moved[1])); pop.style.maxHeight = innerHeight - 16 + 'px'; pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, pop.moved[0])) + 'px'; pop.style.top = t + 'px'; return; }
    if (pop.classList.contains('draw-flyout') && anchor.hasAttribute('data-draw-family') && !TIGHT.matches) {
      const available = Math.max(100, floor - 16);
      pop.style.maxHeight = available + 'px';
      pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right + 8)) + 'px';
      pop.style.top = Math.max(8, Math.min(r.top, floor - Math.min(h, available) - 8)) + 'px';
      return;
    }
    if (h > room) pop.style.maxHeight = room + 'px';
    pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px'; pop.style.top = (up ? Math.max(8, r.top - Math.min(h, room) - 6) : r.bottom + 6) + 'px';
  }
  if (window.ResizeObserver) { let pq = 0; new ResizeObserver(() => { if (!pq) pq = requestAnimationFrame(() => { pq = 0; placePop(); }); }).observe(pop); }
  const closePop = (away) => { const back = !pop.hidden && !away && pop.contains(document.activeElement) ? pop.anchor : null;
    if (pop.anchor?.hasAttribute('data-draw-family')) pop.anchor.setAttribute('aria-expanded', 'false');
    pop.hidden = true; pop.innerHTML = ''; pop.className = 'cp-pop'; pop.moved = null; pop.oninput = pop.onchange = pop.onclick = pop.onkeydown = pop.onpointerdown = null;
    if (back && back.isConnected && back.getClientRects().length) back.focus({ preventScroll: true }); };
  document.addEventListener('pointerdown', (e) => { if (!pop.hidden && !pop.classList.contains('pinned') && e.target.id !== 'cp-shade' && !pop.contains(e.target) && e.target !== pop.anchor && !(pop.anchor && pop.anchor.contains(e.target))) closePop(true); }, true);
  // a timeframe of the member's own joins their list (24 Dec 2026); false when the list is full
  function mineTf(id) { if (!C.TF[id] || !C.TF[id].own || S.myTf.includes(id)) return true; if (S.myTf.length >= C.MY_TF) return false; S.myTf.push(id); save(); return true; }
  function openTf(i, anchor) {
    const cur = S.cells[i].tf, k0 = S.cells[i].k, groups = [...new Set(C.TFS.map((t) => t.g))], mine = [...new Set([...S.myTf, ...(C.TF[cur].own ? [cur] : [])])].map((t) => C.TF[t]).sort((a, b) => a.sec - b.sec), u = openTf.u || 'm';
    const own = `<div class="g own"><span>Your own</span>${mine.length ? '<div>' + mine.map((t) => `<span class="tfw"><button type="button" data-tf="${t.id}" aria-pressed="${t.id === cur}"${C.tfOk(k0, t.id) ? '' : ' disabled title="Not available for this market"'}>${t.l}</button><button type="button" class="fv" data-fav="${t.id}" aria-pressed="${S.favTf.includes(t.id)}" aria-label="${S.favTf.includes(t.id) ? 'Remove' : 'Add'} ${t.l} ${S.favTf.includes(t.id) ? 'from' : 'to'} favourites" title="Favourite">★</button>${S.myTf.includes(t.id) ? `<button type="button" class="fv" data-tfrm="${t.id}" aria-label="Remove ${t.l} from your timeframes" title="Remove">×</button>` : ''}</span>`).join('') + '</div>' : ''}<form class="tfadd"><input type="number" name="n" min="1" max="1440" step="1" inputmode="numeric" placeholder="45" aria-label="How many" aria-describedby="cp-tfwhy"><select name="u" aria-label="Unit">${[['s', 'seconds'], ['m', 'minutes'], ['h', 'hours'], ['d', 'days'], ['w', 'weeks'], ['M', 'months']].map(([v, l]) => `<option value="${v}"${v === u ? ' selected' : ''}>${l}</option>`).join('')}</select><button type="submit">Add</button></form><p class="fvn" id="cp-tfwhy" role="status"></p></div>`;
    openPop(groups.map((g) => `<div class="g"><span>${g}</span><div>${C.TFS.filter((t) => t.g === g).map((t) => `<span class="tfw"><button type="button" data-tf="${t.id}" aria-pressed="${t.id === cur}"${C.tfOk(S.cells[i].k, t.id) ? '' : ' disabled title="Not available for this market"'}>${t.l}</button><button type="button" class="fv" data-fav="${t.id}" aria-pressed="${S.favTf.includes(t.id)}" aria-label="${S.favTf.includes(t.id) ? 'Remove' : 'Add'} ${t.l} ${S.favTf.includes(t.id) ? 'from' : 'to'} favourites" title="Favourite">★</button></span>`).join('')}</div></div>`).join('') + own + '<p class="fvn">Star a timeframe to keep it one tap away beside the chart.</p>' + '<p>Or just type it: 15, 45, 4h, 30s, 2d, w.</p>', anchor, 'tfp');
    const again = () => { save(); favAll(); const y = pop.scrollTop; openTf(i, anchor); pop.scrollTop = y; }, form = pop.querySelector('.tfadd');
    form.onsubmit = (e) => { e.preventDefault(); const n = Number(form.n.value), unit = openTf.u = form.u.value, why = C.tfWhy(n, unit, k0); if (why) { pop.querySelector('#cp-tfwhy').textContent = why; form.n.focus(); return; } const id = C.tfId(n, unit); if (!mineTf(id)) { pop.querySelector('#cp-tfwhy').textContent = `${C.MY_TF} of your own at most: remove one first.`; return; } setTf(i, id); closePop(); };
    pop.onclick = (e) => { const rm = e.target.closest('[data-tfrm]'); if (rm) { const id = rm.dataset.tfrm; S.myTf = S.myTf.filter((t) => t !== id); S.favTf = S.favTf.filter((t) => t !== id); again(); pop.querySelector('.tfadd input').focus(); return; } const f = e.target.closest('[data-fav]'); if (f) { const id = f.dataset.fav, k = S.favTf.indexOf(id); if (k >= 0) S.favTf.splice(k, 1); else if (S.favTf.length < 8) S.favTf.push(id); else note('Eight favourites at most: remove one first.'); save(); favAll(); const y = pop.scrollTop; openTf(i, anchor); pop.scrollTop = y; return; } const b = e.target.closest('[data-tf]'); if (b) { setTf(i, b.dataset.tf); closePop(); } };
  }
  function openType(anchor) {
    const TN = { candles: ['Candles'], hollow: ['Hollow candles', 'A rising body stays empty'], heikin: ['Heikin-Ashi', 'Smoothed candles'], bars: ['Bars', 'Open, high, low and close as ticks'], line: ['Line', 'The closes'], step: ['Step line', 'The closes, held flat between candles'], area: ['Area', 'The closes, filled below'], baseline: ['Baseline', 'Above and below the price 200 candles ago'], ...(window.CPT || {}).MORE, ...(window.CPT || {}).NAMES };
    const P = (window.CPT || { IDS: [] }).IDS, c0 = act(), one = (t) => `<button type="button" data-ty="${t}" aria-pressed="${t === ty(act())}">${TN[t][0]}${TN[t][1] ? `<small>${TN[t][1]}</small>` : ''}</button>`;
    openPop('<h4>Chart type</h4>' + C.TYPES.filter((t) => TN[t] && !P.includes(t)).map(one).join('')
      + (P.length ? `<h4>Built from price, not time</h4>${P.map(one).join('')}${built(c0) ? `<label class="cmp">Box size, now ${C.fmtPx(boxOf(c0), mk(c0).dec)}<select data-bx aria-label="Box size">${[[0.5, 'Small'], [1, 'Normal'], [2, 'Large'], [4, 'Very large']].map(([v, l]) => `<option value="${v}"${v === (S.bx || 1) ? ' selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}` : '')
      + `<h4>On the chart</h4><label><input type="checkbox" data-sw="vol" ${S.vol ? 'checked' : ''}> Volume</label><label><input type="checkbox" data-sw="sess" ${S.sess ? 'checked' : ''}> Session shading (Asia, London, New York)</label><label><input type="checkbox" data-sw="brk" ${S.brk ? 'checked' : ''}> Daily dividers (start of each trading day)</label>${GUEST ? '' : `<label><input type="checkbox" data-sw="xn" ${S.xn ? 'checked' : ''}> News: CPI, jobs, Fed and others</label>${VT ? '' : `<label><input type="checkbox" data-sw="xt" ${S.xt ? 'checked' : ''}> My closed trades</label>`}`}<label><input type="checkbox" data-sw="lvl" ${S.lvl ? 'checked' : ''}> Previous day's levels (high, low, open)</label><label><input type="checkbox" data-sw="lg" ${S.lg !== false ? 'checked' : ''}> Open, high, low, close readout</label><label><input type="checkbox" data-sw="wm" ${S.wm !== false ? 'checked' : ''}> Market name behind the candles</label><label><input type="checkbox" data-sw="ba" ${S.ba ? 'checked' : ''}> Bid and ask lines (live prices)</label>`
      + `<h4>Price scale</h4><label><input type="checkbox" data-sc="pct" ${S.pct ? 'checked' : ''}> Percent price scale</label><label><input type="checkbox" data-sc="log" ${S.log ? 'checked' : ''}> Logarithmic price scale</label>`
      + `<label class="cmp">Compare with <select data-cmp aria-label="Compare the chart in use with another market"><option value="">No other market</option>${C.MARKETS.filter((m) => m.k !== S.cells[S.act].k).map((m) => `<option value="${m.k}" ${S.cells[S.act].cmp === m.k ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}</select></label>`
      + `<h4>Reading</h4><label><input type="checkbox" data-sw="say" ${S.say ? 'checked' : ''}> Read the price aloud each minute (screen reader)</label>`
      + `<h4>Look</h4><button type="button" data-look>Colours and background…</button>`, anchor, 'menu typem');
    pop.onclick = (e) => { if (e.target.closest('[data-look]')) { openLook(anchor); return; } const b = e.target.closest('[data-ty]'); if (b) { if (S.syn.type) S.type = b.dataset.ty; else S.cells[S.act].type = b.dataset.ty; save(); redrawAll(); CELLS.forEach((c) => { if (c.i < S.n && c.bars.length) { fit(c); cmpLoad(c); } }); bar(); closePop(); } };
    pop.onchange = (e) => { const t = e.target, k = t.dataset.sw; if (t.hasAttribute('data-bx')) { S.bx = +t.value; save(); redrawAll(); CELLS.forEach((c) => { if (c.i < S.n && c.bars.length && built(c)) fit(c); }); openType(anchor); return; }
      if (k === 'lg' || k === 'wm') { S[k] = t.checked; save(); clean(); return; }
      if (k === 'ba') { S.ba = t.checked; save(); baAll(); return; }
      if (k === 'say') { S.say = t.checked; save(); const o = $('#cp-say'); if (o) o.textContent = ''; if (S.say) sayPrice(); return; } if (k) { S[k] = t.checked; save(); redrawAll(); return; }
      if (t.dataset.sc) { $('#cp-b-' + t.dataset.sc).click(); pop.querySelectorAll('[data-sc]').forEach((x) => { x.checked = !!S[x.dataset.sc]; }); return; }
      if (t.matches('[data-cmp]')) { const c = act(); if (t.value) S.cells[c.i].cmp = t.value; else delete S.cells[c.i].cmp; save(); cmpLoad(c); } };
  }
  // the Markup menu: the Desk's Meridian / cycle / Mosha switches (Settings → Chart layers → Meridian markup on the Desk)
  const MK_ROWS = [['bo', 'BO lines'], ['hist', 'Earlier breaks (BOS / ChoCh)'], ['ibos', 'Internal breaks (iBO)'], ['origin', 'Origin zones'], ['cf', 'CF'], ['vr', 'VR'], ['htf', 'Higher-timeframe origins'],
    ['zones', 'Fresh entry zones'], ['cycle', 'Market cycle'], ['mosha', 'Mosha layer'], ['next', 'Next setup'], ['detail', 'More labels'], ['clean', 'Clean look (fewer words)']];
  // the Desk's other chart layers (step 1b): the ICT markup in place of the Meridian one, and the layers both read
  const MK_ROWS2 = [['ict', 'ICT markup instead (FVGs, Asia / London ranges, NY midnight open, EQ)'], ['sess', 'London and New York opens (M15 and lower)'], ['news', 'High-impact news (M15 and lower)'],
    ['kl', 'Previous week high / low'], ['piv', 'Daily pivots'], ['ct', 'Council trades (lines and past entries)']];
  // a guest has the markup on gold (22 Dec 2026, owner: the new-visitor improvements), read from the candles alone: never the council's trades,
  // the Mosha layer, the next setup, the ICT markup or the news file. The caps are laid over whatever this browser has kept; the clean look is a guest's start
  const GUEST_MK = 'xau', GUEST_OFF = { ct: false, mosha: false, next: false, ict: false, news: false };
  const mkFree = (k) => !GUEST || k === GUEST_MK, mkShow = () => (GUEST ? { clean: true, ...S.mk.show, ...GUEST_OFF } : S.mk.show), mkRows = (L) => (GUEST ? L.filter(([k]) => !(k in GUEST_OFF)) : L);
  const mkOn = (k) => (k in mkShow() ? mkShow()[k] : !!(MK && MK.SHOW[k]));
  // ---- guests (5 Dec 2026, step 1d, owner: X Charts "limited" for guests): candles, indicators and drawings are open to
  // everyone; the markups, paper orders, the market phase and the structure assistant show a lock and a sign-in prompt
  let GUEST = false, ACCT_U = '', ACCT_OWN = false;   // ACCT_OWN: the owner, or an account with full access; ACCT_U: the account's key, for the owner / macro tester store
  function signPrompt(anchor, what) {
    openPop(`<h3>${esc(what)}</h3><p class="none">For members of the desk. Sign in to use paper orders, the market phase, the structure assistant and the markup on every market. Candles, indicators, drawings and the markup on gold are open to everyone.</p><a class="cp-in" href="/?signin=pro">Sign in</a>`, anchor, 'menu lock');
  }
  function goldMk() { if (S.cells[S.act].k !== GUEST_MK) setMarket(S.act, GUEST_MK); S.mk.on = true; save(); bar(); mkAll(); note('The breaks and zones are read on closed candles. A reading of structure, not a trade signal.'); }
  function openMk(anchor) {
    if (!mkFree(S.cells[S.act].k)) {   // a guest on another market: gold is one press away
      openPop(`<h3>Markup</h3><p class="none">Without an account the structure markup works on gold. Sign in to have it on every market.</p><button type="button" class="cp-gold" data-gold>Show it on gold</button><a class="cp-in" href="/?signin=pro">Sign in</a>`, anchor, 'menu lock');
      pop.onclick = (e) => { if (e.target.closest('[data-gold]')) { closePop(); goldMk(); } }; return;
    }
    // a first visit finds the markup off: the layers stay live (dimmed) and ticking one switches the markup on (6 Dec 2026)
    const hint = () => (S.mk.on ? `On: the layers ticked below are drawn on ${GUEST ? 'gold' : 'every chart'}.` : 'Off. Tick it, or any layer below, to draw the markup on the charts.');
    // a phone (6 Dec 2026): the switch stays pinned on top, the thirteen Meridian layers fold into one group, "Other layers" shows at once
    const cnt = () => `${mkRows(MK_ROWS).filter(([k]) => mkOn(k)).length} of ${mkRows(MK_ROWS).length} ticked`;
    openPop(`<div class="mk-top"><label class="mk-on"><input type="checkbox" data-mk="on" ${S.mk.on ? 'checked' : ''}> <b>Markup</b></label><p class="mk-hint" aria-live="polite">${hint()}</p></div><hr>`
      + `<div class="mk-cols"><div class="mk-c"><details class="mk-g"${PHONE.matches || UP() ? '' : ' open'}><summary>Meridian layers <small class="mk-n">${cnt()}</small></summary><div class="mk-l">` + mkRows(MK_ROWS).map(([k, l]) => `<label><input type="checkbox" data-mk="${k}" ${mkOn(k) ? 'checked' : ''}> ${l}</label>`).join('')
      + '</div></details></div><div class="mk-c"><h4>Other layers</h4>' + mkRows(MK_ROWS2).map(([k, l]) => `<label><input type="checkbox" data-mk="${k}" ${mkOn(k) ? 'checked' : ''}> ${l}</label>`).join('') + '' + (GUEST ? '<p class="mk-note">Free on gold. Sign in for every market.</p>' : '') + '<p class="mk-note">Breaks, zones and the cycle read on closed candles: the six timeframes D1, H4, H1, M15, M5 and M1 get the full markup, any other timeframe its own breaks.' + (GUEST ? '' : ' ICT is a separate edge: with it on, the Meridian layers and the council\'s trades are not drawn.') + ' A reading of structure, not a tested rule.</p></div></div>', anchor, 'menu mk' + (S.mk.on ? '' : ' mk-off'));   // two columns on a desktop (6 Dec 2026)
    pop.onchange = (e) => { const k = e.target.dataset.mk; if (!k) return;
      if (k === 'on') S.mk.on = e.target.checked;
      else { if (!S.mk.on) { S.mk.on = true; e.target.checked = true; pop.querySelector('[data-mk="on"]').checked = true; } S.mk.show[k] = e.target.checked; }
      pop.classList.toggle('mk-off', !S.mk.on); pop.querySelector('.mk-hint').textContent = hint(); pop.querySelector('.mk-n').textContent = cnt();
      save(); bar(); mkAll(); };
  }
  // ---- colours (1 Dec 2026, owner: "let people change color candles body wick fill, background color of some indicators") ----
  const LOOK_ROWS = [['Rising candle', [['up', 'Body'], ['bUp', 'Border'], ['wUp', 'Wick']]], ['Falling candle', [['dn', 'Body'], ['bDn', 'Border'], ['wDn', 'Wick']]]];
  const hex6 = (v) => { const h = hexOf(String(v)); return /^#[0-9a-f]{6}$/i.test(h) ? h : '#888888'; };
  function openLook(anchor) {
    const cur = (k) => hex6(k === 'bg' ? LK.bg : LK[k]);
    const sw = (k, lab) => `<label class="sw"><input type="color" data-c="${k}" value="${cur(k)}" aria-label="${lab}"><span>${lab}</span></label>`;
    const same = (a, b) => C.COL_KEYS.every((k) => (a[k] || '') === (b[k] || ''));
    const paint = () => keepFocus(() => { const K = S.col || {};
      pop.innerHTML = `<h3>Colours</h3><div class="pre" role="group" aria-label="Ready-made looks">${C.PRESETS.map((p) => `<button type="button" data-pre="${p.id}" aria-pressed="${same(K, p.col)}"><i style="background:${p.col.bg || LK.themeBg}"><b style="background:${p.col.up || LK.themeUp}"></b><b style="background:${p.col.dn || LK.themeDn}"></b></i>${p.name}</button>`).join('')}</div>
        ${LOOK_ROWS.map(([h, ks]) => `<h4>${h}</h4><div class="sws">${ks.map(([k, l]) => sw(k, l)).join('')}</div>`).join('')}
        <h4>Chart</h4><div class="sws">${sw('bg', 'Background')}<label class="ck"><input type="checkbox" data-grid ${K.grid ? 'checked' : ''}> Grid lines</label><label class="ck"><input type="checkbox" data-dividers ${S.brk ? 'checked' : ''}> Daily dividers</label></div>
        <div class="foot"><button type="button" data-reset>Back to the theme's colours</button></div><p>Kept with your charts. Hollow candles keep the rising body empty; line and area charts use the theme's accent.</p>`; });
    openPop('', anchor, 'lookp'); paint();
    const set = () => { S.col = C.cleanCol(S.col); save(); relook(); };
    pop.oninput = (e) => { const k = e.target.dataset.c; if (!k) return; S.col = { ...(S.col || {}), [k]: e.target.value }; set(); pop.querySelectorAll('[data-pre]').forEach((b) => b.setAttribute('aria-pressed', 'false')); };
    pop.onchange = (e) => {
      if (e.target.hasAttribute('data-dividers')) {
        S.brk = e.target.checked;
        save();
        CELLS.slice(0,S.n).forEach(sessSoon);
        return;
      }
      if (e.target.hasAttribute('data-grid')) { S.col = { ...(S.col || {}), grid: e.target.checked }; set(); } };
    pop.onclick = (e) => { const p = e.target.closest('[data-pre]'); if (p) { const g = !!(S.col && S.col.grid); S.col = { ...C.PRESETS.find((x) => x.id === p.dataset.pre).col, grid: g }; set(); paint(); } else if (e.target.closest('[data-reset]')) { S.col = {}; set(); paint(); } };
  }
  const PIN = '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.500l5.500 5.500-2.500.500-3 3 .200 3.300-1.200 1.200-7-7 1.200-1.200 3.300.200 3-3zM7.500 12.500L3 17"/></svg>';
  const EYE = '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10z"/><circle cx="10" cy="10" r="2.3"/></svg>', EYE_OFF = '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l14 14M8.3 5c.6-.3 1.100-.5 1.700-.5 5 0 8 5.500 8 5.500s-.8 1.500-2.300 2.900M12 14.900c-.6.4-1.300.6-2 .6-5 0-8-5.500-8-5.500s1.100-2 3.100-3.600"/></svg>';
  // `at`: the place of one indicator on the charts. Then the popover is that indicator's settings and nothing else (22 Dec 2026, a member)
  function openInd(anchor, at, editor = false) {
    const one = !editor && at != null && !!S.ind[at];
    const lineCols = (x) => { let col = 0; const before = S.ind.slice(0, S.ind.indexOf(x)); for (const y of before) col += C.IND[y.t].out([], y.p, y).filter((o) => !o.dim).length; return C.IND[x.t].out(shown(CELLS[S.act]) || [], x.p, x, tfOf(CELLS[S.act]).sec,chartPineContext(CELLS[S.act])).map((o, k) => { const def = IND_COL[col % 8]; if (!o.dim) col++; return { t: o.t, hist: o.hist, off: o.off, dots: o.dots, dash: o.dash, lv: !!(o.dim && o.col), k, v: (x.c && x.c[k]) || o.col || (o.hist ? hexOf(LK.up) : def) }; }); };
    // each indicator on the charts is one row (its colour, name and settings in short) that opens to its fields (6 Dec 2026)
    const sumOf = (x) => inputsOf(x).join(', ');
    // the inputs the script itself declares (input.int(9, "Fast") ...) as fields: change them here, the code stays as written (15 Dec 2026)
    // "New York time, 07:00–13:00 on your clock": which clock a script reads a time range on
    const clockOf = (v, zones) => { const z = zones[String(v).split(':')[0]]; if (!z) return ''; const own = C.onClock(v, z, S.tz, Date.now() / 1000); return ((C.ZONES.find(([k]) => k === z) || [])[1] || (/UTC$/.test(z) ? 'UTC' : z)) + ' time' + (own ? `, ${own} on ${S.tz ? 'this chart' : 'your clock'}` : ''); };
    const inputRows = (x, j) => { const B = shown(CELLS[S.act]) || [], L = window.CPS && B.length ? window.CPS.inputs(B,x.sid,tfOf(CELLS[S.act]).sec,chartPineContext(CELLS[S.act]),x.in) : []; let grp = null; const zones = L.length ? window.CPS.zones(B, x.sid, x.in, tfOf(CELLS[S.act]).sec, chartPineContext(CELLS[S.act])) : {};
      // Only the last field of each contiguous inline row carries its tooltip.
      const tips = [];
      let rowTip = '';
      L.forEach((field, i) => {
        if (field.tip !== undefined) rowTip = field.tip;
        const next = L[i + 1];
        if (!field.line || field.line !== next?.line || field.group !== next?.group) {
          tips[i] = rowTip;
          rowTip = '';
        }
      });
      let open = null; const html = L.map((q, i) => { const v0 = x.in && x.in[q.k] != null ? x.in[q.k] : q.def, v = (q.kind === 'int' || q.kind === 'float') && typeof v0 === 'string' && Number.isFinite(+v0) ? +v0 : v0, at0 = `data-j="${j}" data-in="${esc(q.k)}"${q.active === false ? " disabled" : ""}`, row = q.line ? (q.group || '') + '|' + q.line : null, name = q.bare ? '' : esc(q.label || q.k), full = esc(q.label || q.k), attr = name ? at0 : `${at0} aria-label="${full}"`, tip = tips[i] ? ` title="${esc(tips[i])}"` : '', f = C.fieldOf(q, v), head = q.group && q.group !== grp ? `<h5>${esc(q.group)}</h5>` : ''; grp = q.group || null;
        // inputs with the same inline name stand on one row, as on the platform the script came from
        const at = (h) => { const out = (open && open !== row ? '</div>' : '') + head + (row && open !== row ? '<div class="il">' : '') + h; open = row; return out; };
        const pick = (O, num) => `<label${tip}>${name}<select ${attr} data-in-kind="${num ? 'number' : 'text'}">${O.map(([o, l]) => `<option value="${esc(o)}"${o === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`, had = (O) => (O.some(([o]) => o === v) ? O : [[v, v], ...O]);
        if (f === 'tick') return at(`<label class="tk"${tip}><input type="checkbox" ${attr}${v ? ' checked' : ''}> <span>${name}</span></label>`);
        if (f === 'list') return at(pick(q.options.map((o) => [o, q.names ? q.names[o] : o]), q.kind === 'int' || q.kind === 'float'));
        if (f === 'zone') return at(pick(had(C.ZONES), false));
        if (f === 'frame') return at(pick(had([['', 'Chart'], ['1', '1 minute'], ['5', '5 minutes'], ['15', '15 minutes'], ['30', '30 minutes'], ['60', '1 hour'], ['240', '4 hours'], ['D', '1 day'], ['W', '1 week'], ['M', '1 month']]), false));
        if (f === 'colour') return at(`<label class="swi"${tip}>${name}<input type="color" ${attr} data-in-kind="colour" value="${C.colParts(v).hex}"></label>`);
        if (f === 'date') return at(`<label class="dt"${tip}>${name}<input type="datetime-local" ${attr} data-in-kind="date" value="${new Date(v + 1000 * C.zoneOffset(S.tz, v / 1000)).toISOString().slice(0, 16)}"></label>`);
        if (f === 'times') { const p = C.sesParts(v), said = clockOf(v, zones);
          return at(`<div class="sp" role="group" aria-label="${full}"${tip}><span>${name}<small>${esc(said)}</small></span><input type="text" inputmode="numeric" maxlength="5" autocomplete="off" title="24 hours, for example 21:30. Up and down arrows move it by 15 minutes" ${at0} data-in-kind="times" data-ses="a" aria-label="${full}, from" value="${p.a}"><i aria-hidden="true">–</i><input type="text" inputmode="numeric" maxlength="5" autocomplete="off" title="24 hours, for example 21:30. Up and down arrows move it by 15 minutes" ${at0} data-in-kind="times" data-ses="b" aria-label="${full}, to" value="${p.b}"></div>`); }
        if (f === 'text') return at(`<label${tip}>${name}<input type="text" maxlength="256" ${attr} data-in-kind="text" value="${esc(v)}"></label>`);
        return at(`<label${tip}>${name}<input type="number"${q.min != null ? ` min="${q.min}"` : ''}${q.max != null ? ` max="${q.max}"` : ''} step="${q.step || (q.kind === 'int' ? 1 : 'any')}" value="${esc(v)}" ${attr}></label>`); }).join(''); return html + (open ? '</div>' : ''); };
    // the settings in three tabs (23 Dec 2026, a member: "add this when we open any indicator settings ... in style add options to disable or enable visuals")
    const TABS = [['in', 'Inputs'], ['st', 'Style'], ['vi', 'Visibility']], tabAt = new Map(), snap = one ? JSON.stringify(S.ind[at]) : '';
    const opts = (L, v) => L.map(([k, l]) => `<option value="${k}"${String(v) === String(k) ? ' selected' : ''}>${l}</option>`).join('');
    const tick = (j, k, on, l) => `<label class="tk"><input type="checkbox" data-j="${j}" data-tk="${k}"${on ? ' checked' : ''}> <span>${l}</span></label>`;
    const inTab = (x, j) => { const d = C.IND[x.t], n = esc(d.name);
      return `${d.mine ? `<div class="r2"><button type="button" class="ed" data-sced="${esc(x.sid)}">Edit code</button><button type="button" class="ed" data-bt="${esc(x.sid)}" title="Run its buy and sell shapes through the strategy tester">Backtest its setups</button></div>` + inputRows(x, j) : ''}${d.p.map(([key, lab, , mn = 1, mx = 500, dc, L]) => L ? `<label>${lab}<select data-j="${j}" data-k="${key}">${opts(L.map((l, i) => [i, l]), x.p[key])}</select></label>` : `<label>${lab}<input type="number" min="${mn}" max="${mx}" step="${dc != null ? 1 / 10 ** dc : key === 'k' ? 0.1 : 1}" value="${x.p[key]}" data-j="${j}" data-k="${key}"></label>`).join('')}`
        + (C.SRC_OK.has(x.t) ? `<label>Source<select data-j="${j}" data-src aria-label="Price ${n} reads">${opts([['close', 'Close'], ['open', 'Open'], ['high', 'High'], ['low', 'Low'], ['hl2', '(High + low) / 2'], ['hlc3', '(High + low + close) / 3'], ['ohlc4', '(Open + high + low + close) / 4']], x.src || 'close')}</select></label>` : '')
        + (d.vp ? '' : `<label>Timeframe<select data-j="${j}" data-htf aria-label="Timeframe ${n} is worked out on">${opts([['', "This chart's"], ['h1', '1 hour'], ['h4', '4 hours'], ['d1', '1 day'], ['w1', '1 week']], x.htf || '')}</select></label>`); };
    const stTab = (x, j) => { const d = C.IND[x.t], L = d.vp ? [] : lineCols(x), col = (k, v, l) => `<input type="color" data-j="${j}" data-lc="${k}" value="${hex6(v)}" aria-label="Colour of ${esc(l)}">`;
      const lines = L.map((o) => `<div class="ln"><label class="tk"><input type="checkbox" data-j="${j}" data-lon="${o.k}"${C.lineOn(x, o.k, o) ? ' checked' : ''}> <span>${esc(o.t.replace(/ \d+$/, ''))}</span></label>${col(o.k, o.v, o.t)}${o.hist || o.dots ? '' : `<select data-j="${j}" data-lwd="${o.k}" aria-label="Line width of ${esc(o.t)}">${opts([[1, 'Thin'], [2, 'Medium'], [3, 'Thick']], (x.lw && x.lw[o.k]) || x.w || 1)}</select><select data-j="${j}" data-lst="${o.k}" aria-label="Line style of ${esc(o.t)}">${opts([['', 'Solid'], ['dot', 'Dotted'], ['dash', 'Dashed'], ['step', 'Steps'], ['pts', 'Points']], (x.lt && x.lt[o.k]) ?? x.ls ?? (o.dash ? 'dash' : ''))}</select>`}</div>`).join('');
      return (d.vp ? `<div class="ln"><span class="tk">Profile</span>${col(0, (x.c && x.c[0]) || '#f29900', 'the profile')}</div>` : lines || '<p class="none">No line to style until this chart has its candles.</p>')
        + (d.fill ? `<div class="ln">${tick(j, 'fill', !!x.fill, 'Background')}${x.fill ? `<input type="color" data-j="${j}" data-fc value="${x.fill.c}" aria-label="Background colour"><input type="range" min="2" max="60" value="${Math.round(x.fill.a * 100)}" data-j="${j}" data-fa aria-label="How strong the background is">` : ''}</div>` : '')
        + (d.lv ? `<div class="ln lv">${tick(j, 'nlv', !x.nlv, d.lv.length > 1 ? 'Level lines' : 'Level line')}${C.levelsOf(x).map((v, i) => `<input type="number" step="any" data-j="${j}" data-lv="${i}" value="${v}" aria-label="${d.lv.length < 2 ? 'Level' : i ? 'Upper level' : 'Lower level'} of ${esc(d.name)}">`).join('')}</div>` : '') + (d.mine ? tick(j, 'nod', !x.nod, 'Drawings and trade arrows') : '')
        + (d.vp ? '' : `<h5>Output values</h5><label>Precision<select data-j="${j}" data-dp aria-label="Decimals of ${esc(d.name)}">${opts([['', 'Default'], ...[0, 1, 2, 3, 4, 5, 6].map((v) => [v, v === 1 ? '1 decimal' : v + ' decimals'])], x.dp ?? '')}</select></label>${tick(j, 'pl', x.pl ?? d.on === 'osc', 'Labels on price scale')}${tick(j, 'nov', !x.nov, 'Values in status line')}`)
        + (d.vp || d.mine || !d.p.length ? '' : `<h5>Input values</h5>${tick(j, 'noi', !x.noi, 'Inputs in status line')}`); };
    const viTab = (x, j) => { const h = C.hiddenOn(x); return '<p class="none">Show this indicator on charts of:</p>' + [['s', 'Seconds'], ['m', 'Minutes'], ['h', 'Hours'], ['d', 'Days'], ['w', 'Weeks'], ['mo', 'Months and longer']].map(([k, l]) => `<label class="tk"><input type="checkbox" data-j="${j}" data-hv="${k}"${h.includes(k) ? '' : ' checked'}> <span>${l}</span></label>`).join(''); };
    const setOf = (x, j) => { const t = tabAt.get(j) || 'in'; return `<div class="set"><div class="itabs" role="tablist" aria-label="Settings of ${esc(indName(x))}">${TABS.map(([k, l]) => `<button type="button" role="tab" id="cp-it-${j}-${k}" aria-controls="cp-ip-${j}" aria-selected="${t === k}" tabindex="${t === k ? 0 : -1}" data-itab="${k}" data-tj="${j}">${l}</button>`).join('')}</div><div class="ipane" role="tabpanel" id="cp-ip-${j}" aria-labelledby="cp-it-${j}-${t}">${(t === 'st' ? stTab : t === 'vi' ? viTab : inTab)(x, j)}</div>${one ? '' : `<span class="acts2"><button type="button" data-j="${j}" data-icopy>Copy</button><button type="button" data-j="${j}" data-ireset>Reset</button></span>`}</div>`; };
    const rowOf = (x, j) => { const d = C.IND[x.t], op = one || openJ.has(j), lc = lineCols(x).find((o) => !o.hist && !o.lv), sm = sumOf(x);
      const acts = `<span class="acts"><button type="button" data-eye="${j}" aria-pressed="${!x.off}" title="${x.off ? 'Show on the charts' : 'Hide from the charts (kept in the list)'}" aria-label="${x.off ? 'Show' : 'Hide'} ${esc(d.name)}">${x.off ? EYE_OFF : EYE}</button><button type="button" data-del="${j}" title="Remove" aria-label="Remove ${esc(d.name)}">×</button></span>`;
      return `<li class="${x.off ? 'hid' : ''}${op ? ' open' : ''}">${one ? `<div class="oh"><h3>${esc(indName(x))}</h3><span class="acts"><button type="button" class="pin" data-pin aria-pressed="${pop.classList.contains('pinned')}" title="Keep this window open while you use the chart" aria-label="Keep this window open">${PIN}</button><button type="button" data-eye="${j}" aria-pressed="${!x.off}" title="${x.off ? 'Show on the charts' : 'Hide from the charts'}" aria-label="${x.off ? 'Show' : 'Hide'} ${esc(d.name)}">${x.off ? EYE_OFF : EYE}</button><button type="button" data-x title="Close" aria-label="Close">×</button></span></div>` : `<button type="button" class="hd" data-open="${j}" aria-expanded="${op}" title="${op ? 'Fold' : 'Open'} the settings of ${esc(indName(x))}"><i class="dot" style="background:${lc ? hex6(lc.v) : 'transparent'}" aria-hidden="true"></i><b>${esc(indName(x))}</b>${sm ? `<small>${esc(sm)}</small>` : ''}</button>${acts}`}${setOf(x, j)}</li>`; }, rows = () => S.ind.map(rowOf).join('') || '<li class="e">No indicator on the charts yet. Pick one from the list.</li>';
    let q = ''; const gOpen = new Set(), openJ = new Set(); if (at != null && S.ind[at]) openJ.add(at);   // a phone folds the groups (6 Dec 2026); the ones opened stay open while the sheet is redrawn
    // the window (22 Dec 2026, a member: "with the left side lists"): the groups on the left, their indicators on the right
    let cat = 'all'; const CAT = C.IND_CATS, ofCat = (k) => (C.IND_INFO[k] || ['trend'])[0], LIB = Object.keys(C.IND).filter((k) => !C.IND[k].mine);
    const card = (k) => { const n = S.ind.filter((x) => x.t === k).length, st = S.favInd.includes(k); return `<div class="ai"><button type="button" data-add="${k}" title="${esc(C.IND[k].name)}"><span>${esc(C.IND[k].name)}</span>${n ? `<em>${n > 1 ? n + ' on' : 'On'}</em>` : ''}<small>${esc((C.IND_INFO[k] || [])[1] || '')}${C.IND[k].on === 'osc' ? ' · own pane' : ''}</small></button><button type="button" class="fv" data-favi="${k}" aria-pressed="${st}" aria-label="${st ? 'Remove from' : 'Add to'} favourites: ${esc(C.IND[k].name)}" title="${st ? 'Remove from favourites' : 'Add to favourites'}">${st ? '★' : '☆'}</button></div>`; };
    const adds = () => { const m = q.trim().toLowerCase(), ks = LIB.filter((k) => (m ? C.IND[k].name.toLowerCase().includes(m) || k.includes(m) || C.IND_INFO[k][1].toLowerCase().includes(m) : cat === 'all' || (cat === 'fav' ? S.favInd.includes(k) : ofCat(k) === cat))), grp = (on, h) => { const g = ks.filter((k) => ofCat(k) === on); return g.length ? `<details class="grp" data-g="${on}"${m || !(PHONE.matches || UP()) || cat !== 'all' || gOpen.has(on) ? ' open' : ''}><summary>${h} <small>${g.length}</small></summary><div class="add">${g.map(card).join('')}</div></details>` : ''; };
      return (m ? mine(m) : '') + CAT.map(([k, h]) => grp(k, h)).join('') || (cat === 'fav' && !m ? '<p class="none">No favourite yet. The star beside an indicator keeps it here.</p>' : '<p class="none">No indicator by that name. Ask for it from your Profile on the desk: "Message the desk".</p>'); };
    const nav = () => { const b = (k, l, n) => `<button type="button" data-cat="${k}" aria-pressed="${!q.trim() && cat === k}"><span>${l}</span>${n != null ? `<small>${n}</small>` : ''}</button>`, mn = window.CPS ? window.CPS.list().length : 0;
      return `<nav class="inav" aria-label="Indicator groups"><h4>Yours</h4>${b('on', 'On the charts', S.ind.length)}${b('fav', 'Favourites', S.favInd.length)}${window.CPS ? b('mine', 'My indicators', mn) + '<button type="button" data-scnew title="Pine Script or MetaTrader code, or Python"><span>Write an indicator</span></button>' : ''}<h4>Library</h4>${b('all', 'All', LIB.length)}${CAT.map(([k, h]) => b(k, h, LIB.filter((x) => ofCat(x) === k).length)).join('')}</nav>`; };
    const mine = (m) => { if (!window.CPS) return ''; const L = window.CPS.list().filter((x) => !m || x.name.toLowerCase().includes(m)); if (!L.length) return m ? '' : '<h4>My indicators</h4><p class="none">None yet. "Write an indicator" opens the editor for Pine Script, MetaTrader or Python code.</p>';
      return `<h4>My indicators (${L.length})</h4><div class="mine">${L.map((q) => { const on = S.ind.some((x) => x.sid === q.id); return `<div class="sc"><span><b>${esc(q.name)}</b><small>${q.lang === 'mql' ? 'MetaTrader' : q.lang === 'python' ? 'Python' : 'Pine Script'} · ${q.osc ? 'own pane' : 'on price'}</small></span><button type="button" data-scadd="${esc(q.id)}"${on ? ' disabled' : ''}>${on ? 'Shown' : 'Show'}</button><button type="button" data-sced="${esc(q.id)}">Edit</button><button type="button" data-bt="${esc(q.id)}" title="Run its buy and sell shapes through the strategy tester">Backtest</button><button type="button" data-scdel="${esc(q.id)}" aria-label="Delete ${esc(q.name)}">×</button></div>`; }).join('')}</div>`; };
    const paint = () => keepFocus(() => { const f = pop.querySelector('.find'), had = f && document.activeElement === f;
      if (one) { if (!S.ind[at]) { closePop(); return; } pop.innerHTML = `<ul class="on one">${rowOf(S.ind[at], at)}</ul><div class="of"><button type="button" data-j="${at}" data-icopy>Copy</button><button type="button" data-allind>All indicators</button><button type="button" class="rmv" data-del="${at}">Remove</button></div><div class="ok"><select data-idef aria-label="Defaults"><option value="">Defaults</option><option value="reset">Reset settings</option>${C.IND[S.ind[at].t].mine ? '' : `<option value="save">Save as default</option>${S.indDef[S.ind[at].t] ? '<option value="own">Use my default</option><option value="drop">Forget my default</option>' : ''}`}</select><button type="button" data-icancel title="Undo what you changed in this window">Cancel</button><button type="button" class="go" data-iok>Ok</button></div>`; return; }
      const lib = !!q.trim() || !(cat === 'on' || cat === 'mine');
      pop.innerHTML = `<h3>Indicators</h3><input type="search" class="find" placeholder="Search: rsi, cloud, average…" aria-label="Search the indicators to add" value="${esc(q)}"><div class="iw">${nav()}<div class="ib"><div class="cur"${lib ? ' hidden' : ''}>${cat === 'mine' ? mine() : `<h4>On the charts (${S.ind.length})</h4><ul class="on">${rows()}</ul>`}</div><div class="adds"${lib ? '' : ' hidden'}>${adds()}</div><p>Up to eight; four in panes of their own under the price. They draw on every chart.</p></div></div>`; if (had) pop.querySelector('.find').focus(); });
    if (!editor) { openPop('', anchor, one ? 'indp ind1' : 'indp indw'); paint(); pop.setAttribute('aria-label', one ? indName(S.ind[at]) + ' settings' : 'Indicators'); placePop(); } pop.onscroll = () => pop.classList.toggle('scr', pop.scrollTop > 0);
    // the search filters as you type and, while it holds text, the sheet shows only what it found; a folded group remembers its state
    if (pop.tg) pop.removeEventListener('toggle', pop.tg, true); pop.tg = (e) => { const d = e.target; if (!pop.classList.contains('indp') || !d.matches || !d.matches('details.grp')) return; if (q.trim() || cat !== 'all') return; if (d.open) gOpen.add(d.dataset.g); else gOpen.delete(d.dataset.g); }; pop.addEventListener('toggle', pop.tg, true);
    const apply = () => { S.ind = C.cleanInd(S.ind); save(); CELLS.forEach((c) => { if (c.i < S.n && c.bars.length) { inds(c); legend(c, null); sessSoon(c); } }); if (window.msVprofRepaint) window.msVprofRepaint(); };
    const scShow = (rec) => {
      const current = S.ind.find((x) => x.sid === rec.id), osc = S.ind.filter((x) => x.sid !== rec.id && C.IND[x.t]?.on === 'osc').length;
      if (!current && S.ind.length >= 8) { note('Eight indicators at most: remove one first.'); return false; }
      if (rec.osc && osc >= 4) { note('Four separate indicator panes at most: remove one first.'); return false; }
      const t = rec.osc ? 'customosc' : 'custom';
      if (current) { current.t = t; delete current.off; } else S.ind.push({ t, sid: rec.id, p: {} });
      CELLS.forEach((c) => { c.indSig = null; });
      apply(); if (!pop.hidden && pop.classList.contains('indp')) paint();
      return true;
    };
    if (editor) {
      closePop();
      window.CPS?.edit(editor.sid || null, () => shown(CELLS[S.act]) || [], scShow, () => tfOf(CELLS[S.act]).sec, {retain:!editor.sid,stopped:editor.stopped,anchor,context:()=>chartPineContext(CELLS[S.act])});
      return;
    }
    const scClick = async (e) => { const n = e.target.closest('[data-scnew]'), ed = e.target.closest('[data-sced]'), ad = e.target.closest('[data-scadd]'), dl = e.target.closest('[data-scdel]'); if (!window.CPS || !(n || ed || ad || dl)) return false;
      const B = shown(CELLS[S.act]) || [];
      if (n) { closePop(); window.CPS.edit(null, () => shown(CELLS[S.act]) || [], scShow, () => tfOf(CELLS[S.act]).sec, {anchor,context:()=>chartPineContext(CELLS[S.act])}); } else if (ed) { closePop(); window.CPS.edit(ed.dataset.sced, () => shown(CELLS[S.act]) || [], scShow, () => tfOf(CELLS[S.act]).sec, {anchor,context:()=>chartPineContext(CELLS[S.act])}); }
      else if (ad) { const q = window.CPS.get(ad.dataset.scadd); if (q) {
        const error = window.CPS.error(B,q.id,null,tfOf(CELLS[S.act]).sec,chartPineContext(CELLS[S.act]));
        if (error) note(error); else scShow({ ...q, osc: window.CPS.paneOf(B, q.id, tfOf(CELLS[S.act]).sec, chartPineContext(CELLS[S.act])) });
      } }
      else if (dl) { const q = window.CPS.get(dl.dataset.scdel); if (q && (window.msConfirm ? await window.msConfirm(`Delete "${q.name}"? ${window.PineKeep ? 'The Pine Editor\'s History keeps its code on this device for 30 days.' : 'Its code is removed from this device.'}`, { title: 'Delete this indicator', ok: 'Delete', danger: true }) : confirm(`Delete "${q.name}"?`))) { window.CPS.del(q.id); farGone(q.id); S.ind = S.ind.filter((x) => x.sid !== q.id); apply(); paint(); } }
      return true; };
    // a new one starts from the member's own default when there is one; "Reset settings" goes back to the indicator's own
    const fresh = (t) => (S.indDef[t] ? JSON.parse(JSON.stringify(S.indDef[t])) : { t, p: {} });
    const reset = (j) => { const x0 = S.ind[j]; for (const k of Object.keys(x0)) if (!['t', 'sid'].includes(k)) delete x0[k]; x0.p = {}; apply(); paint(); };
    const defs = (v) => { const x = S.ind[at], t = x.t, nm = indName(x).replace(/ \(.*/, ''); if (v === 'reset') { reset(at); return; }
      if (v === 'own') { S.ind[at] = fresh(t); apply(); paint(); return; }
      if (v === 'save') { S.indDef = C.cleanDefs({ ...S.indDef, [t]: x }); note(`Saved. A new ${nm} starts with these settings.`); } else { delete S.indDef[t]; note(`Your ${nm} default is forgotten.`); }
      save(); paint(); };
    // the window moves by its head, out of the way of the candles (a desktop; a phone has the sheet)
    if (one) pop.onpointerdown = (e) => { const h = e.target.closest('.oh'); if (!h || e.button || PHONE.matches || UP() || e.target.closest('button')) return; const r = pop.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top; h.setPointerCapture(e.pointerId); e.preventDefault();
      h.onpointermove = (m) => { pop.moved = [m.clientX - dx, m.clientY - dy]; placePop(); }; h.onpointerup = h.onpointercancel = () => { h.onpointermove = h.onpointerup = h.onpointercancel = null; }; };
    const goTab = (j, k) => { tabAt.set(j, k); paint(); const b = pop.querySelector(`#cp-it-${j}-${k}`); if (b) b.focus({ preventScroll: true }); placePop(); };
    pop.onkeydown = (e) => { if (e.target.dataset && e.target.dataset.ses && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { const v = C.clockStep(e.target.value, e.key === 'ArrowUp' ? 15 : -15); if (v) { e.preventDefault(); e.target.value = v; pop.onchange({ target: e.target }); } return; } const b = e.target.closest && e.target.closest('[data-itab]'), d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!b || !d) return; e.preventDefault(); const i = TABS.findIndex(([k]) => k === b.dataset.itab); goTab(+b.dataset.tj, TABS[(i + d + 3) % 3][0]); };
    // one line's own setting: the places before it stay on their default
    const setAt = (x, key, k, v) => { const a = (x[key] || []).slice(); while (a.length <= k) a.push(null); a[k] = v; x[key] = a; }, fills = new Map();
    const setTick = (x, j, t) => { const on = t.checked, d = t.dataset;
      if (d.lon != null) setAt(x, 'on', +d.lon, on);
      else if (d.hv) { const h = new Set(C.hiddenOn(x)); if (on) h.delete(d.hv); else h.add(d.hv); x.hv = [...h]; }
      else if (d.tk === 'pl') x.pl = on;
      else if (d.tk === 'fill') { if (on) x.fill = fills.get(j) || { c: hex6(LK.accent), a: 0.12 }; else { fills.set(j, x.fill); delete x.fill; } }
      else if (on) delete x[d.tk]; else x[d.tk] = true;
      apply(); if (d.tk === 'fill') paint(); };
    pop.onclick = async (e) => { const bt = e.target.closest('[data-bt]'); if (bt) { STRATUI = Object.assign(STRATUI || { script: '' }, { mode: 'sig', sig: bt.dataset.bt }); STRAT = Object.assign({}, STRAT || {}, { rule: 'signals' }); closePop(); openStrat(anchor); return; } if (await scClick(e)) return; if (e.target.closest('[data-x], [data-iok]')) { closePop(); return; }
      if (e.target.closest('[data-icancel]')) { if (JSON.stringify(S.ind[at]) !== snap) { S.ind[at] = JSON.parse(snap); apply(); } closePop(); return; }
      if (e.target.closest('[data-pin]')) { const on = pop.classList.toggle('pinned'); e.target.closest('[data-pin]').setAttribute('aria-pressed', String(on)); return; }
      const tb = e.target.closest('[data-itab]'); if (tb) { goTab(+tb.dataset.tj, tb.dataset.itab); return; }
      if (e.target.closest('[data-allind]')) { openInd($('#cp-b-ind')); return; } const ct = e.target.closest('[data-cat]'), fi = e.target.closest('[data-favi]'); if (ct) { cat = ct.dataset.cat; q = ''; paint(); pop.scrollTop = 0; return; } if (fi) { const k = fi.dataset.favi, z = S.favInd.indexOf(k); if (z >= 0) S.favInd.splice(z, 1); else S.favInd.push(k); save(); paint(); return; } const o = e.target.closest('[data-open]'); if (o) { const j = +o.dataset.open; if (openJ.has(j)) openJ.delete(j); else openJ.add(j); paint(); return; } const ic = e.target.closest('[data-icopy]'), ir = e.target.closest('[data-ireset]'); if (ic) { if (S.ind.length >= 8) { note('Eight indicators at most: remove one first.'); return; } const x0 = S.ind[+ic.dataset.j]; S.ind.push(JSON.parse(JSON.stringify(x0))); apply(); paint(); if (one) note('Copied. The copy is on the charts with the same settings.'); return; } if (ir) { reset(+ir.dataset.j); return; } const a = e.target.closest('[data-add]'), d = e.target.closest('[data-del]'), y = e.target.closest('[data-eye]'); if (y) { const x = S.ind[+y.dataset.eye]; if (x.off) delete x.off; else x.off = true; apply(); paint(); } else if (a) { if (S.ind.length >= 8) { note('Eight indicators at most: remove one first.'); return; } S.ind.push(fresh(a.dataset.add)); apply(); paint(); } else if (d) { S.ind.splice(+d.dataset.del, 1); openJ.clear(); apply(); if (one) closePop(); else paint(); } };
    pop.oninput = (e) => { const t = e.target, j = t.dataset.j; if (t.classList.contains('find')) { q = t.value; const lib = !!q.trim() || !(cat === 'on' || cat === 'mine'); pop.querySelector('.adds').innerHTML = adds(); pop.querySelector('.adds').hidden = !lib; pop.querySelector('.cur').hidden = lib; pop.querySelectorAll('.inav [data-cat]').forEach((b) => b.setAttribute('aria-pressed', String(!q.trim() && b.dataset.cat === cat))); return; } if (j == null) return; const x = S.ind[+j]; if (!x) return;
      if (t.dataset.lc != null) { const c = (x.c || []).slice(); while (c.length <= +t.dataset.lc) c.push(null); c[+t.dataset.lc] = t.value; x.c = c; apply(); }
      else if (t.hasAttribute('data-fc')) { x.fill = { c: t.value, a: x.fill ? x.fill.a : 0.12 }; apply(); }
      else if (t.hasAttribute('data-fa') && x.fill) { x.fill = { c: x.fill.c, a: +t.value / 100 }; apply(); } };
    function refreshInputActivity(x, j) {
      const cell = CELLS[S.act], bars = shown(cell);
      if (!bars?.length || !window.CPS) return;
      const fields = window.CPS.inputs(bars, x.sid, tfOf(cell).sec, chartPineContext(cell), x.in);
      const disabled = new Set(fields.filter(q => q.active === false).map(q => q.k));
      for (const field of pop.querySelectorAll('[data-in]')) {
        if (field.dataset.j === j) field.disabled = disabled.has(field.dataset.in);
      }
    }
    pop.onchange = (e) => { if (e.target.hasAttribute('data-idef')) { const v = e.target.value; if (v) defs(v); return; } const j = e.target.dataset.j, k = e.target.dataset.k; const xs = j != null ? S.ind[+j] : null; if (xs && e.target.hasAttribute('data-in')) { const key = e.target.dataset.in, bool = e.target.type === 'checkbox', text=e.target.dataset.inKind==='text', kind = e.target.dataset.inKind, was = () => { const c = CELLS[S.act], q = window.CPS.inputs(shown(c), xs.sid, tfOf(c).sec, chartPineContext(c)).find((y) => y.k === key); return xs.in && xs.in[key] != null ? xs.in[key] : q && q.def; }; let val = bool ? e.target.checked : text ? e.target.value : parseFloat(e.target.value); if (kind === 'colour') val = e.target.value + ((C.colParts(was()) || {}).a || ''); if (kind === 'times') { const g = e.target.closest('.sp'), t = (n) => g.querySelector(`[data-ses="${n}"]`).value; val = C.sesJoin(t('a'), t('b'), (C.sesParts(was()) || {}).days); if (!val) { paint(); return; } e.target.value = C.clock24(e.target.value); } if (kind === 'date') { const w = Date.parse(e.target.value + ':00Z') / 1000; if (!Number.isFinite(w)) { paint(); return; } val = 1000 * (w - C.zoneOffset(S.tz, w - C.zoneOffset(S.tz, w))); } if (kind === 'colour' || kind === 'times' || bool || text && val.length<=256 || Number.isFinite(val)) xs.in = { ...(xs.in || {}), [key]: val }; apply(); refreshInputActivity(xs, j); pop.querySelectorAll('.sp').forEach((g) => { const i = g.querySelector('input'), y = S.ind[+i.dataset.j], c = CELLS[S.act], t = (n) => g.querySelector(`[data-ses="${n}"]`).value; if (y) g.querySelector('small').textContent = clockOf(C.sesJoin(t('a'), t('b'), ''), window.CPS.zones(shown(c), y.sid, y.in, tfOf(c).sec, chartPineContext(c))); }); return; } const D = e.target.dataset; if (xs && (D.lon != null || D.tk || D.hv)) { setTick(xs, +j, e.target); return; } if (xs && D.lv != null) { const L = C.levelsOf(xs).slice(), v = parseFloat(e.target.value); L[+D.lv] = v; if (!Number.isFinite(v) || L.length > 1 && !(L[0] < L[1])) { note('The lower level has to stay under the upper one.'); paint(); return; } xs.lvs = L; apply(); return; } if (xs && D.lwd != null) { setAt(xs, 'lw', +D.lwd, +e.target.value); apply(); return; } if (xs && D.lst != null) { setAt(xs, 'lt', +D.lst, e.target.value); apply(); return; } if (xs && e.target.hasAttribute('data-dp')) { if (e.target.value === '') delete xs.dp; else xs.dp = +e.target.value; apply(); return; } if (xs && e.target.hasAttribute('data-src')) { if (e.target.value === 'close') delete xs.src; else xs.src = e.target.value; apply(); return; } if (xs && e.target.hasAttribute('data-htf')) { if (e.target.value) xs.htf = e.target.value; else delete xs.htf; apply(); return; } if (j != null && k) { S.ind[+j].p[k] = +e.target.value; apply(); } };
  }
  // ---- quick type: a letter opens the market search, a digit the timeframe box ----
  const pal = $('#cp-pal'), palIn = $('#cp-pal-in'), palList = $('#cp-pal-list'); let palMode = 'sym', palSel = 0, palRows = [];
  // the market search (6 Dec 2026, round 17): a modal combobox. It gives the focus back to what opened it, keeps Tab on its field,
  // its Escape closes it only (it went on to leave replay or the chart-only view), and the arrows move through a listbox whose
  // selected row stays in view and is read out (aria-activedescendant)
  let palBack = null;
  function openPal(mode, i, first) { if (pal.hidden) { const a = document.activeElement; palBack = a && a !== document.body && !pal.contains(a) ? a : null; } palMode = mode; palFor = i == null ? S.act : i; pal.hidden = false; $('#cp-pal-h').textContent = mode === 'sym' ? `Market for chart ${palFor + 1}` : `Timeframe for chart ${palFor + 1}`; palIn.value = first || ''; palIn.placeholder = mode === 'sym' ? 'gold, nas, eurusd, oil…' : '15, 4h, 30s, d, w'; palIn.focus(); palPaint(); }
  const closePal = () => { if (pal.hidden) return; pal.hidden = true; palIn.setAttribute('aria-expanded', 'false'); palIn.removeAttribute('aria-activedescendant');
    const b = palBack; palBack = null; if (b && b.isConnected && b.getClientRects().length) b.focus({ preventScroll: true }); };
  function palPaint() {
    palIn.setAttribute('aria-expanded', 'true');
    if (palMode === 'tf') { const id = C.parseTf(palIn.value); palRows = id ? [id] : []; palList.innerHTML = id ? `<li role="option" id="cp-pal-o0" aria-selected="true"><b>${C.TF[id].l}</b><span>${C.TF[id].own ? 'Your own, built from ' + C.TF[C.baseTf(id, S.cells[palFor].k) || C.TF[id].base].l + ' candles' : C.TF[id].g}</span></li>` : '<li class="e">Type a timeframe: 1, 5, 15, 45, 60, 240, 4h, 30s, d, 2d, w, 1M.</li>'; palAct(); return; }
    palRows = C.matchMarkets(palIn.value, 14); palSel = Math.min(palSel, Math.max(0, palRows.length - 1));
    palList.innerHTML = palRows.map((m, j) => `<li role="option" id="cp-pal-o${j}" data-j="${j}" aria-selected="${j === palSel}"><b>${esc(m.label)}</b><span>${esc(m.name)}</span><i>${S.watch.includes(m.k) ? 'in watchlist' : ''}</i></li>`).join('') || '<li class="e">No market by that name.</li>';
    palAct();
  }
  function palAct() { const li = palList.querySelector('li[aria-selected="true"]'); if (li) { palIn.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' }); } else palIn.removeAttribute('aria-activedescendant'); }
  function palGo() { if (palMode === 'tf') { if (palRows[0]) { if (C.tfOk(S.cells[palFor].k, palRows[0])) mineTf(palRows[0]); setTf(palFor, palRows[0]); } } else if (palRows[palSel]) setMarket(palFor, palRows[palSel].k); closePal(); }
  palIn.addEventListener('input', () => { palSel = 0; palPaint(); });
  palIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); palGo(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePal(); } else if (e.key === 'Tab') e.preventDefault();
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'PageDown' || e.key === 'PageUp') { e.preventDefault(); const n = palRows.length; if (!n) return; const st = e.key.startsWith('Page') ? 5 : 1, d = /Down$/.test(e.key) ? st : -st;
      palSel = st === 1 ? (palSel + d + n) % n : Math.max(0, Math.min(n - 1, palSel + d)); palPaint(); } });
  palList.addEventListener('click', (e) => { const li = e.target.closest('li[data-j]'); if (li) { palSel = +li.dataset.j; palGo(); } else if (palMode === 'tf' && palRows[0]) palGo(); });
  pal.addEventListener('pointerdown', (e) => { if (e.target === pal) closePal(); });
  // ---- watchlist ----
  function wl() {
    const cur = act() ? S.cells[S.act].k : '';
    wlHead();
    $('#cp-wl-list').innerHTML = wlOrder().map((k) => { const m = C.BY[k]; const fl = (S.wf || {})[k] || {}; return `<li data-k="${k}" draggable="true" class="${k === cur ? 'cur' : ''}"${fl.c ? ` data-flag="${fl.c}"` : ''}><button type="button" class="go"${fl.n ? ` title="${esc(fl.n)}"` : ''}>${window.CPBadge.badge(k, m)}<span class="tx"><b>${esc(m.label)}${fl.c ? `<span class="cp-sr">, ${FLAGS[fl.c - 1]} flag</span>` : ''}</b><span>${esc(fl.n || m.name)}</span></span></button><span class="px" data-px="${k}">—</span><span class="chg" data-chg="${k}"></span><button type="button" class="rm" aria-label="Remove ${esc(m.label)} from the watchlist">×</button><button type="button" class="mv" aria-label="Move ${esc(m.label)}: drag it, or use the up and down arrow keys"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16M4 12h16M4 16h16"/></svg></button></li>`; }).join('') || '<li class="none">Nothing here yet. Open a market, then press "+ Add".</li>';
    S.watch.forEach(wlPrice); wlDrag();
    try { document.dispatchEvent(new CustomEvent('cp:market', { detail: { k: cur } })); } catch (e) {}   // assets/cp-fund.js follows the chart's market
  }
  // the watchlist reorders by drag (16 Dec 2026): pick a row up, drop it where it should stand; the order is kept
  let WLD = null, WLED = false;
  const chgOf = (k) => { const q = Q[k]; return q && q.prev && Number.isFinite(q.px) ? (q.px - q.prev) / q.prev * 100 : null; }, wlOrder = () => C.sortWatch(S.watch, S.wsort, chgOf);
  // several lists (25 Dec 2026): the name is a choice of lists, the two column heads sort, and Edit shows a handle on every row for a finger, a mouse or the arrow keys
  function wlHead() {
    const L = S.wls ? S.wls.l : [{ n: 'Watchlist' }], a = S.wls ? S.wls.a : 0, pick = $('#cp-wl-pick'), opt = (v, l) => `<option value="${v}">${esc(l)}</option>`;
    pick.innerHTML = L.map((x, i) => opt(i, x.n)).join('') + (VT || POP ? '' : `<optgroup label="Lists">${L.length < C.MAX_LISTS ? opt('new', 'New list…') : ''}${opt('name', 'Rename this list…')}${L.length > 1 ? opt('del', 'Delete this list…') : ''}</optgroup>`); pick.value = String(a);
    const so = S.wsort || '', say = (id, on, words) => { const b = $(id); b.dataset.s = on; b.setAttribute('aria-label', words); b.title = words; };
    say('#cp-wl-az', so === 'az' ? 'up' : so === 'za' ? 'dn' : '', so === 'az' ? 'Sorted by name, A to Z. Press for Z to A' : so === 'za' ? 'Sorted by name, Z to A. Press for your own order' : 'Sort by name');
    say('#cp-wl-ch', so === 'up' ? 'dn' : so === 'dn' ? 'up' : '', so === 'up' ? 'Sorted by the day\'s change, best first. Press for worst first' : so === 'dn' ? 'Sorted by the day\'s change, worst first. Press for your own order' : 'Sort by the change against the previous day\'s close');
    const wlb = $('#cp-wl'); wlb.toggleAttribute('data-ed', WLED); const ed = $('#cp-wl-ed'); ed.textContent = WLED ? 'Done' : 'Edit'; ed.setAttribute('aria-pressed', String(WLED)); }
  const lists = () => S.wls || (S.wls = { a: 0, l: [{ n: 'Watchlist', k: S.watch.slice() }] });
  function openWl(i) { const W = lists(); if (!W.l[i]) return; W.l[W.a].k = S.watch.slice(); W.a = i; S.watch = W.l[i].k.slice(); WLED = false; save(); wl(); wlQuotes(); }
  async function wlDo(what) { const W = S.wls, now = W ? W.l[W.a].n : 'Watchlist', ask = (t, v, ok) => (window.msAsk ? window.msAsk('A name for this list', v, { title: t, ok, max: 24 }) : null), clean = (v) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, 24);
    if (what === 'new') { const n = clean(await ask('New watchlist', '', 'Create')); if (n) { lists().l.push({ n, k: [] }); openWl(S.wls.l.length - 1); note(`"${n}" is ready. Open a market, then press "+ Add".`); return; } }
    if (what === 'name') { const n = clean(await ask('Rename this list', now, 'Rename')); if (n) { lists().l[S.wls.a].n = n; save(); } }
    if (what === 'del' && W && W.l.length > 1 && window.msConfirm && await window.msConfirm(`Delete the list "${now}"? The markets themselves stay in X Charts.`, { title: 'Delete this list', ok: 'Delete', danger: true })) { const at = W.a; W.l.splice(at, 1); W.a = 0; S.watch = W.l[0].k.slice(); save(); wl(); wlQuotes(); return; }
    wlHead(); }
  // one row to another place: the order seen becomes the member's own order, and the sorting ends
  function wlMove(k, at) { const a = wlOrder(), from = a.indexOf(k); at = Math.max(0, Math.min(a.length - 1, at)); if (from < 0 || from === at) return false; a.splice(from, 1); a.splice(at, 0, k); S.watch = a; delete S.wsort; save(); wl(); return true; }
  $('#cp-wl-pick').addEventListener('change', (e) => { const v = e.target.value; if (/^\d+$/.test(v)) openWl(+v); else { wlHead(); wlDo(v); } });
  $('#cp-wl-ed').addEventListener('click', () => { WLED = !WLED; wlHead(); });
  for (const [id, a, b] of [['#cp-wl-az', 'az', 'za'], ['#cp-wl-ch', 'up', 'dn']]) $(id).addEventListener('click', () => { const n = S.wsort === a ? b : S.wsort === b ? '' : a; if (n) S.wsort = n; else delete S.wsort; save(); wl(); });
  { const ul = $('#cp-wl-list'); let g = null;
    ul.addEventListener('pointerdown', (e) => { const b = e.target.closest('.mv'); if (!b || e.button) return; const li = b.closest('li'); g = { li, id: e.pointerId, k: li.dataset.k }; e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) {} li.classList.add('drag'); b.focus({ preventScroll: true }); });
    ul.addEventListener('pointermove', (e) => { if (!g || e.pointerId !== g.id) return; const r = ul.getBoundingClientRect(); if (e.clientY < r.top + 30) ul.scrollTop -= 10; else if (e.clientY > r.bottom - 30) ul.scrollTop += 10;
      const over = [...ul.querySelectorAll('li[data-k]')].find((n) => { const q = n.getBoundingClientRect(); return n !== g.li && e.clientY > q.top && e.clientY < q.bottom; }); if (!over) return; const q = over.getBoundingClientRect(), down = over.compareDocumentPosition(g.li) & 2 ? e.clientY > q.top + q.height / 2 : false, up = over.compareDocumentPosition(g.li) & 4 ? e.clientY < q.top + q.height / 2 : false;
      if (down) over.after(g.li); else if (up) over.before(g.li); });
    const end = (e) => { if (!g || e.pointerId !== g.id) return; const x = g; g = null; x.li.classList.remove('drag'); const at = [...ul.querySelectorAll('li[data-k]')].indexOf(x.li); if (e.type === 'pointercancel' || !wlMove(x.k, at)) wl(); const b = ul.querySelector(`li[data-k="${x.k}"] .mv`); if (b) b.focus({ preventScroll: true }); };
    ul.addEventListener('pointerup', end); ul.addEventListener('pointercancel', end);
    ul.addEventListener('dragstart', (e) => { if (g) e.preventDefault(); }, true);
    ul.addEventListener('keydown', (e) => { const b = e.target.closest('.mv'); if (!b || !/^Arrow(Up|Down)$/.test(e.key)) return; e.preventDefault(); e.stopPropagation(); const k = b.closest('li').dataset.k, at = wlOrder().indexOf(k) + (e.key === 'ArrowUp' ? -1 : 1); if (wlMove(k, at)) { const n = ul.querySelector(`li[data-k="${k}"] .mv`); if (n) n.focus(); note(`${C.BY[k].label} is number ${at + 1} of ${S.watch.length}.`); } }); }
  function wlDrag() { const ul = $('#cp-wl-list'); if (!ul || ul.dataset.dnd) return; ul.dataset.dnd = '1';
    ul.addEventListener('dragstart', (e) => { const li = e.target.closest && e.target.closest('li[data-k]'); if (!li) return; WLD = li.dataset.k; li.classList.add('drag'); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', WLD); } catch (x) {} });
    ul.addEventListener('dragend', () => { WLD = null; ul.querySelectorAll('.drag, .over-t, .over-b').forEach((n) => n.classList.remove('drag', 'over-t', 'over-b')); });
    ul.addEventListener('dragover', (e) => { if (!WLD) return; const li = e.target.closest('li[data-k]'); if (!li || li.dataset.k === WLD) return; e.preventDefault(); const r = li.getBoundingClientRect(), top = e.clientY < r.top + r.height / 2;
      ul.querySelectorAll('.over-t, .over-b').forEach((n) => n.classList.remove('over-t', 'over-b')); li.classList.add(top ? 'over-t' : 'over-b'); });
    ul.addEventListener('drop', (e) => { if (!WLD) return; const li = e.target.closest('li[data-k]'); if (!li || li.dataset.k === WLD) return; e.preventDefault(); const r = li.getBoundingClientRect(), top = e.clientY < r.top + r.height / 2, from = WLD;
      const a = wlOrder().filter((k) => k !== from), at = a.indexOf(li.dataset.k) + (top ? 0 : 1); a.splice(at, 0, from); delete S.wsort; S.watch = a; WLD = null; save(); wl(); }); }
  function wlPrice(k) {
    const q = Q[k], a = document.querySelector(`[data-px="${k}"]`), b = document.querySelector(`[data-chg="${k}"]`); if (!q || !a) return;
    a.textContent = C.fmtPx(q.px, C.BY[k].dec); if (q.prev) { const ch = (q.px - q.prev) / q.prev * 100; b.textContent = (ch >= 0 ? '+' : '−') + Math.abs(ch).toFixed(2) + '%'; b.className = 'chg ' + (ch >= 0 ? 'up' : 'dn'); }
  }
  async function wlQuotes() {
    if (document.hidden || !S.wl) return;
    for (const k of S.watch.slice()) { const d = await days(k); if (d) { const live = Q[k] && Q[k].live && Date.now() - Q[k].at < 60e3; Q[k] = { ...(Q[k] || {}), prev: d.prevClose, px: live ? Q[k].px : (DAYS[k].last || (DAYS[k].last = await lastPx(k, d))), at: (Q[k] && Q[k].at) || Date.now() }; wlPrice(k); } }
    // sorted by the day's change: the rows change places here, once a minute, not with every price, and never under a finger or the keyboard
    if (/^(up|dn)$/.test(S.wsort || '')) { const ul = $('#cp-wl-list'), seen = [...ul.querySelectorAll('li[data-k]')].map((n) => n.dataset.k).join(); if (seen !== wlOrder().join() && !WLED && !ul.matches(':hover') && !ul.contains(document.activeElement)) wl(); }
  }
  async function lastPx(k, d) { try { const B = await bars(k, '1h', 'n=2'); return B.length ? B[B.length - 1].close : d.prevClose; } catch (e) { return d.prevClose; } }
  $('#cp-wl-list').addEventListener('click', (e) => { const li = e.target.closest('li[data-k]'); if (!li) return; if (e.target.closest('.mv')) return; if (e.target.closest('.rm')) { S.watch = S.watch.filter((k) => k !== li.dataset.k); save(); wl(); } else { setMarket(S.act, li.dataset.k); if (PHONE.matches || SIDE.matches || FULLV()) { S.wl = false; save(); bar(); } } });
  let ahead = 0;
  $('#cp-wl-list').addEventListener('pointerover', (e) => { const li = e.target.closest('li[data-k]'); clearTimeout(ahead); if (!li) return; const k = li.dataset.k, tf = S.cells[S.act].tf, key = k + '|' + tf; if (CACHE.has(key) || k === S.cells[S.act].k) return; ahead = setTimeout(() => { bars(k, tf, 'n=500').then((B) => keep(key, B)).catch(() => {}); }, 120); });
  $('#cp-wl-add').addEventListener('click', () => { const k = S.cells[S.act].k; if (!S.watch.includes(k) && S.watch.length >= C.MAX_WATCH) note(`${C.MAX_WATCH} markets a list at most: start another list.`); else if (!S.watch.includes(k)) { S.watch.push(k); save(); wl(); wlQuotes(); note(C.BY[k].label + ' is in the watchlist.'); } else note(C.BY[k].label + ' is already in the watchlist. Open another market, then press this again.'); });
  // ---- a computer's extras (25 Dec 2026, owner: "want more improvements on desktop site not phone") ----
  // a right-click on a row: open it here or beside, a colour flag, a note, to the top, off the list
  const FLAGS = ['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple']; let WMENU = null;
  function flag(k, x) { const F = C.cleanFlags({ ...(S.wf || {}), [k]: { ...((S.wf || {})[k] || {}), ...x } }); if (Object.keys(F).length) S.wf = F; else delete S.wf; save(); wl(); }
  function beside(k) { const n = S.n < 4 ? S.n + 1 : S.n, i = S.n < 4 ? n - 1 : (S.act + 1) % S.n; if (n > S.n) { S.cells[i] = { ...S.cells[i], k, tf: C.tfOk(k, S.cells[S.act].tf) ? S.cells[S.act].tf : '1h' }; delete S.cells[i].cmp; layout(n); } else market1(i, k); setAct(i); wl(); }
  function rowMenu(li, x, y) {
    if (!WMENU) { WMENU = document.createElement('div'); WMENU.id = 'cp-wmenu'; WMENU.className = 'ms-cmenu'; WMENU.setAttribute('role', 'menu'); WMENU.hidden = true; document.body.appendChild(WMENU);
      const shut = (back) => { if (WMENU.hidden) return; WMENU.hidden = true; const b = back && $(`#cp-wl-list li[data-k="${WMENU.k}"] .go`); if (b) b.focus({ preventScroll: true }); };
      document.addEventListener('pointerdown', (e) => { if (!WMENU.contains(e.target)) shut(); }, true);
      WMENU.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); shut(true); return; } if (!/^Arrow/.test(e.key)) return; e.preventDefault(); e.stopPropagation(); const B = [...WMENU.querySelectorAll('button')], j = B.indexOf(document.activeElement); B[(j + (/Down|Right/.test(e.key) ? 1 : B.length - 1)) % B.length].focus(); });
      WMENU.addEventListener('click', async (e) => { const b = e.target.closest('button'); if (!b) return; const k = WMENU.k, a = b.dataset.w; shut(true);
        if (b.dataset.c) flag(k, { c: +b.dataset.c }); else if (a === 'here') setMarket(S.act, k); else if (a === 'side') beside(k); else if (a === 'top') wlMove(k, 0); else if (a === 'rm') { S.watch = S.watch.filter((q) => q !== k); save(); wl(); }
        else if (a === 'note' && window.msAsk) { const v = await window.msAsk('Shown under the market in your watchlists', ((S.wf || {})[k] || {}).n || '', { title: `Note on ${C.labelOf(k)}`, ok: 'Keep', max: 140 }); if (v != null) flag(k, { n: v }); } }); }
    const k = WMENU.k = li.dataset.k, f = (S.wf || {})[k] || {}, one = (w, t) => `<button type="button" role="menuitem" data-w="${w}">${t}</button>`;
    WMENU.innerHTML = one('here', 'Open on this chart') + (POP || VT ? '' : one('side', S.n < 4 ? 'Open in one more chart' : 'Open on the next chart')) + `<hr class="cm-sep"><div class="fl" role="group" aria-label="Flag">${[0, 1, 2, 3, 4, 5, 6].map((c) => `<button type="button" role="menuitemradio" aria-checked="${(f.c || 0) === c}" data-c="${c}" data-flag="${c}" title="${c ? FLAGS[c - 1] : 'No flag'}" aria-label="${c ? FLAGS[c - 1] + ' flag' : 'No flag'}"></button>`).join('')}</div>` + one('note', f.n ? 'Change the note…' : 'Add a note…') + '<hr class="cm-sep">' + one('top', 'Move to the top') + one('rm', 'Remove from the list');
    WMENU.hidden = false; const w = WMENU.offsetWidth, h = WMENU.offsetHeight; WMENU.style.transform = `translate(${Math.round(Math.max(8, Math.min(innerWidth - w - 8, x)))}px, ${Math.round(Math.max(8, Math.min(innerHeight - h - 8, y)))}px)`; WMENU.querySelector('button').focus({ preventScroll: true });
  }
  $('#cp-wl-list').addEventListener('contextmenu', (e) => { const li = e.target.closest('li[data-k]'); if (!li || PHONE.matches || UP()) return; e.preventDefault(); const r = li.getBoundingClientRect(); rowMenu(li, e.clientX || r.left + 40, e.clientY || r.bottom); });
  // the next or the one before in the watchlist, on the chart in use (Alt and an arrow)
  function wlStep(d) { const L = wlOrder(); if (!L.length) return; const j = L.indexOf(S.cells[S.act].k), k = L[j < 0 ? (d > 0 ? 0 : L.length - 1) : (j + d + L.length) % L.length]; setMarket(S.act, k); const li = $(`#cp-wl-list li[data-k="${k}"]`); if (li) li.scrollIntoView({ block: 'nearest' }); }
  // the side panel: the watchlist, or the data under the pointer (every value at once); its width is dragged
  let SIDE_T = 'wl', DTQ = 0;
  function side(t) { SIDE_T = t; const w = $('#cp-wl'); w.classList.toggle('fx-on', t !== 'wl'); $('#cp-dt').hidden = t !== 'dt'; $('#cp-side').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.t === t))); document.dispatchEvent(new CustomEvent('cp:side', { detail: t })); dataSoon(); }
  $('#cp-side').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) side(b.dataset.t); });
  function dataSoon() { if (SIDE_T !== 'dt' || DTQ || !S.wl) return; DTQ = requestAnimationFrame(() => { DTQ = 0; dataPaint(); }); }
  function dataPaint() {
    const c = act(), el = $('#cp-dt'); if (!c || !el || el.hidden) return; const B = shown(c); if (!B.length) { el.innerHTML = '<p class="none">No candles yet.</p>'; return; }
    let j = B.length - 1, on = false; if (c.lgT != null) { const q = at(B, c.lgT - tzOf(c)); if (q >= 0) { j = q; on = true; } }
    const b = B[j], p = j ? B[j - 1].close : b.open, dec = mk(c).dec, f = (v) => C.fmtPx(v, dec), pc = (v) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2) + '%', side1 = (v) => (v >= 0 ? 'up' : 'dn'), row = (l, v, cls, col) => `<div><dt>${col ? `<i style="--c:${esc(col)}"></i>` : ''}${esc(l)}</dt><dd${cls ? ` class="${cls}"` : ''}>${v}</dd></div>`, ch = b.close - p, last = B[B.length - 1].close;
    let px = null; if (on && c.dtY != null) { try { px = c.series.coordinateToPrice(c.dtY); } catch (e) {} }
    const d = new Date((b.time + tzOf(c)) * 1000), day = d.toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    el.innerHTML = `<h4>${esc(mk(c).label)} <span>${esc(tfOf(c).l)}</span></h4><p>${on ? 'The candle under the pointer' : 'The latest candle. Point at the chart to read another one.'}</p><dl>${row('Date', esc(day))}${tfOf(c).sec < 86400 ? row('Time', d.toISOString().slice(11, 16)) : ''}${row('Open', f(b.open))}${row('High', f(b.high))}${row('Low', f(b.low))}${row('Close', f(b.close))}${row('Change', `${ch >= 0 ? '+' : '−'}${f(Math.abs(ch))} (${pc(p ? ch / p * 100 : 0)})`, side1(ch))}${row('Range', f(b.high - b.low))}${b.volume ? row('Volume', shortNum(b.volume)) : ''}</dl>`
      + (px > 0 ? `<h5>Pointer</h5><dl>${row('Price', f(px))}${row('From the last price', `${px >= last ? '+' : '−'}${f(Math.abs(px - last))} (${pc((px - last) / last * 100)})`, side1(px - last))}</dl>` : '')
      + c.rows.map((r) => { const V = rowSeen(r); return V.length ? `<h5>${esc(rowName(r))}</h5><dl>${V.map((v) => row(V.length > 1 ? v.t : 'Value', rowVal(v, j, f), '', v.color)).join('')}</dl>` : ''; }).join('');
  }
  { const g = $('#cp-wl-grip'), w = $('#cp-wl'); let x0 = null, w0 = 0; const put = (n, done) => { if (n == null) delete S.wlw; else S.wlw = Math.round(Math.max(240, Math.min(560, n))); document.body.style.setProperty('--wlw', (S.wlw || 308) + 'px'); g.setAttribute('aria-valuenow', S.wlw || 308); if (done) save(); };
    g.setAttribute('aria-valuemin', 240); g.setAttribute('aria-valuemax', 560); put(S.wlw);
    g.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); x0 = e.clientX; w0 = w.offsetWidth; g.setPointerCapture(e.pointerId); g.classList.add('on'); });
    g.addEventListener('pointermove', (e) => { if (x0 != null) put(w0 + x0 - e.clientX); });
    for (const ev of ['pointerup', 'pointercancel']) g.addEventListener(ev, () => { if (x0 == null) return; x0 = null; g.classList.remove('on'); save(); });
    g.addEventListener('dblclick', () => put(null, true)); g.addEventListener('keydown', (e) => { if (!/^Arrow(Left|Right)$/.test(e.key)) return; e.preventDefault(); e.stopPropagation(); put(w.offsetWidth + (e.key === 'ArrowLeft' ? 16 : -16), true); }); }
  // the lines between the charts of a layout are dragged; a double-click makes them even again. One handle for each edge a chart shares
  function sizeGrid(L) { const g = $('#cp-grid'), z = (S.gs || {})[L.id] || {}, t = (v, d) => (v ? v.map((n) => `minmax(0, ${n}fr)`).join(' ') : d); g.style.setProperty('--gc', t(z.c, L.c)); g.style.setProperty('--gr', t(z.r, L.r)); }
  function gutters() {
    const g = $('#cp-grid'); g.querySelectorAll('.cp-gut').forEach((n) => n.remove()); if (S.n < 2 || !WIDE.matches) return;
    const L = C.layOf(S.lay), G = g.getBoundingClientRect(), z = () => (S.gs || {})[L.id] || {}, seen = new Set();
    const edge = (ax, i, pos, from, len) => { const id = ax + i + '|' + Math.round(from); if (seen.has(id)) return; seen.add(id); const n = document.createElement('div'); n.className = 'cp-gut ' + ax; n.dataset.i = i; n.title = 'Drag to resize the charts; double-click for the usual sizes'; n.style.cssText = ax === 'c' ? `left:${pos}px;top:${from}px;height:${len}px` : `top:${pos}px;left:${from}px;width:${len}px`; g.appendChild(n); };
    const track = (ax) => { const T = z()[ax] || C.tracks(ax === 'c' ? L.c : L.r), sum = T.reduce((a, b) => a + b, 0), W = ax === 'c' ? g.clientWidth : g.clientHeight; let s = 0; return T.slice(0, -1).map((t) => { s += t; return s / sum * W; }); }, X = track('c'), Y = track('r'), near = (A, v) => A.findIndex((q) => Math.abs(q - v) < 8);
    for (const c of CELLS) if (c.i < S.n) { const r = c.el.getBoundingClientRect(), l = r.left - G.left - g.clientLeft, t = r.top - G.top - g.clientTop, a = near(X, l + r.width), b = near(Y, t + r.height); if (a >= 0) edge('c', a, l + r.width, t, r.height); if (b >= 0) edge('r', b, t + r.height, l, r.width); }
  }
  { const g = $('#cp-grid'); let d = null; const L = () => C.layOf(S.lay), keepT = (ax, T) => { S.gs = { ...(S.gs || {}), [S.lay]: { ...((S.gs || {})[S.lay] || {}), [ax]: T } }; sizeGrid(L()); };
    g.addEventListener('pointerdown', (e) => { const n = e.target.closest('.cp-gut'); if (!n || e.button) return; e.preventDefault(); e.stopPropagation(); const ax = n.classList.contains('c') ? 'c' : 'r'; d = { n, ax, i: +n.dataset.i, p: ax === 'c' ? e.clientX : e.clientY, T: ((S.gs || {})[S.lay] || {})[ax] || C.tracks(L()[ax]) }; n.setPointerCapture(e.pointerId); n.classList.add('on'); }, true);
    g.addEventListener('pointermove', (e) => { if (!d) return; const m = (d.ax === 'c' ? e.clientX : e.clientY) - d.p; if (!d.go && Math.abs(m) < 3) return; d.go = true; keepT(d.ax, C.moveTrack(d.T, d.i, m / (d.ax === 'c' ? g.clientWidth : g.clientHeight))); });
    for (const ev of ['pointerup', 'pointercancel']) g.addEventListener(ev, () => { if (!d) return; const x = d; d = null; x.n.classList.remove('on'); if (x.go) { save(); gutters(); sizeCells(); } });   // a plain press keeps the handle, so a double-click can land on it
    g.addEventListener('dblclick', (e) => { if (!e.target.closest('.cp-gut') || !S.gs) return; delete S.gs[S.lay]; if (!Object.keys(S.gs).length) delete S.gs; sizeGrid(L()); save(); gutters(); sizeCells(); });
    let q = 0; new ResizeObserver(() => { if (d || q) return; q = requestAnimationFrame(() => { q = 0; gutters(); }); }).observe(g); }
  // the toolbar never runs past its end: the buttons used least step into More, only as many as it takes
  const STEP = ['#cp-b-fs', '#cp-b-focus', '#cp-b-pop', '#cp-b-help', '#cp-b-theme', '#cp-b-look', '#cp-b-sync', '#cp-lay', '#cp-b-rp', '#cp-b-shot'];
  function fitBar() { if(floating())return; const b = $('.cp-bar'), m = $('#cp-b-more'), over = () => b.scrollWidth > b.clientWidth + 1; STEP.forEach((s) => delete $(s).dataset.out); delete m.dataset.on; if (PHONE.matches || UP() || !over()) return; m.dataset.on = ''; for (const s of STEP) { $(s).dataset.out = ''; if (!over()) return; } }
  { const r = new ResizeObserver(fitBar), b = $('.cp-bar'); r.observe(b); const all = () => [...b.children].forEach((n) => r.observe(n)); all(); new MutationObserver(all).observe(b, { childList: true, subtree: true }); }
  // no connection: said in the bottom bar for as long as it lasts, and once as it starts and ends
  addEventListener('offline', () => { feed(); note('You are offline. The prices stand still until the connection is back.'); }); addEventListener('online', () => { feed(); note('Back online.'); CELLS.forEach(poll); });
  // ---- status bar: ranges, the day's range against a normal day, the clock ----
  function note(t) { const n = $('#cp-note'); n.textContent = t; clearTimeout(note.t); note.t = setTimeout(() => { n.textContent = ''; }, 5000); }
  async function stat() {
    const c=act(),el=$('#cp-st-day');if(!c||!el)return;
    if(c.replay){el.textContent='';return;}
    const k=S.cells[c.i].k,d=await days(k);if(d)PREV[k]=d.prevClose;
    if(c!==act()||c.replay||k!==S.cells[S.act].k)return;
    const dec=mk(c).dec;kpi(); if (!d || !d.share) { el.textContent = ''; return; }
    el.innerHTML = `Today's range <b>${C.fmtPx(d.now, dec)}</b> = <b>${Math.round(d.share * 100)}%</b> of a normal day`;
    el.title = `A normal day: ${C.fmtPx(d.avg, dec)}, the average of the last ${d.n} complete days. ` + 'The high minus the low of today against that average. A description of how far the market has moved, not a forecast.';
  }
  // ---- stat cards above the chart (dashboard look): price, the day's range, a normal day, the previous close ----
  // owner, Dec 2026 ("remove that 4 cards"): the four cards are no longer drawn; the section stays empty and hidden (:empty)
  const KPI_ON = false;
  function kpi() {
    const el = $('#cp-kpi'); if (!KPI_ON || !el || PHONE.matches) return; const c = act(); if (!c) return; const B = shown(c), lb = B[B.length - 1], k = S.cells[c.i].k, m = mk(c), dec = m.dec, pv = PREV[k], d = DAYS[k] && DAYS[k].v;
    if (!lb) { if (el.dataset.sig !== 'none') { el.dataset.sig = 'none'; el.innerHTML = ''; } return; }
    const day0 = Math.floor(lb.time / 86400) * 86400, today = B.filter((b) => b.time >= day0), hi = Math.max(...today.map((b) => b.high)), lo = Math.min(...today.map((b) => b.low)), op = today[0].open;
    const tail = B.slice(-60).map((b) => b.close), chg = pv ? (lb.close - pv) / pv * 100 : null, up = chg == null || chg >= 0, f = (v) => C.fmtPx(v, dec);
    const pos = hi > lo ? Math.max(0, Math.min(100, (lb.close - lo) / (hi - lo) * 100)) : 50, share = d && d.share ? Math.round(d.share * 100) : null;
    const sig = [k, S.cells[c.i].tf, c.replay ? 'r' : '', f(lb.close), f(hi), f(lo), pv, share, B.length].join('|'); if (el.dataset.sig === sig) return; const first = !el.dataset.sig, was = el.dataset.px, same = el.dataset.k === k; el.dataset.sig = sig; el.dataset.px = String(lb.close); el.dataset.k = k;
    const sp = C.spark(tail), pill = chg == null ? '' : `<span class="pill ${up ? 'up' : 'dn'}">${up ? '▲' : '▼'} ${Math.abs(chg).toFixed(2)}%</span>`;
    const card = (cls, lab, val, sub, extra) => `<div class="cp-kc ${cls}"><span class="l">${lab}</span><b class="v">${val}</b><span class="s">${sub}</span>${extra || ''}</div>`;
    el.innerHTML =
      card('px', m.label, f(lb.close) + pill, pv ? 'Change ' + (lb.close - pv >= 0 ? '+' : '−') + f(Math.abs(lb.close - pv)) + ' on yesterday' : tfOf(c).l + ' candles', sp ? `<svg class="sp ${up ? 'up' : 'dn'}" viewBox="0 0 120 34" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="${sp}"/></svg>` : '') +
      card('rg', "Day's range", f(lo) + ' – ' + f(hi), 'Opened at ' + f(op), `<i class="bar"><u style="left:${pos.toFixed(1)}%"></u></i>`) +
      card('nd', 'A normal day', share != null ? share + '%' : '—', d && d.share ? `${f(d.now)} of ${f(d.avg)} · last ${d.n} days` : 'Not enough days yet', share != null ? `<i class="bar fill"><u style="width:${Math.min(100, share)}%"></u></i>` : '') +
      card('pc', 'Previous close', pv ? f(pv) : '—', pv ? 'Open ' + (op >= pv ? '+' : '−') + f(Math.abs(op - pv)) + ' from it' : 'Waiting for the daily candle');
    if (first) { el.classList.add('in'); setTimeout(() => el.classList.remove('in'), 900); }
    else if (same && was && +was !== lb.close) { const v = el.querySelector('.px .v'); if (v) { v.classList.add(lb.close > +was ? 'fl-up' : 'fl-dn'); } }
  }
  // the feed of the chart in use, in words: live ticks and how fresh, or a slower read, or a closed market
  function feed() {
    const c = act(), el = $('#cp-st-feed'); if (!c || !el) return; const k = S.cells[c.i].k, q = Q[k], es = ES[k], now = Date.now(), age = q && q.at ? (now - q.at) / 1000 : null;
    const shut = (C.weekend(now / 1000) || !!C.holiday(now / 1000)) && !C.CRYPTO.has(k), live = es && now - es.at < 15000;
    const st = navigator.onLine === false ? ['off', 'Offline: prices stand still'] : c.replay ? ['rp', 'Replay'] : C.FUTURES.has(k) ? ['slow', 'Delayed · CNBC'] : shut ? ['off', 'Market closed'] : live && age != null && age < 20 ? ['on', age < 1.5 ? 'Live' : `Live · last price ${Math.round(age)} s ago`] : live ? ['on', 'Live · quiet'] : ['slow', `Reading every ${C.pollSec(tfOf(c).sec)} s`];
    if (el.dataset.s !== st[0] || el.lastChild.textContent !== st[1]) { el.dataset.s = st[0]; el.innerHTML = '<i></i><span></span>'; el.lastChild.textContent = st[1]; }
    const countTitle = `${c.bars.length.toLocaleString()} candles loaded on this chart`;
    if (el.title !== countTitle) el.title = countTitle;
  }
  function phoneReadout(){
    const c=act(),state=$('#cp-mobile-status');
    if((!PHONE.matches&&!floating())||!state||!c)return;
    const key=S.cells[c.i].k,now=Date.now()/1000,q=Q[key]?.tape,bar=raw(c).at(-1);
    const live=q?.ok===true&&ES[key]?.readyState===1&&now-q.t>=-2&&now-q.t<=15;
    const label=c.replay?'Replay':c.past?'History':!navigator.onLine?'Offline':
      (C.weekend(now)||C.holiday(now))&&!C.CRYPTO.has(key)?'Closed':C.FUTURES.has(key)?'Delayed':live?'Live':'Last price';
    if(floating()){const quote=$('#cp-px');quote.title=label;quote.dataset.live=String(live&&!c.replay&&!c.past&&label==='Live');}
    state.textContent=label;
    state.dataset.live=String(label==='Live');
    const price=$('#cp-px'),band=$('#cp-mobile-range');
    band.hidden=!bar;
    if(!bar){price.textContent='Loading…';return;}
    const f=x=>C.fmtPx(x,mk(c).dec),prev=!c.replay&&!c.past&&PREV[key];
    const change=prev&&(!floating()||now-bar.time<Math.max(4*86400,tfOf(c).sec*2))?100*(bar.close/prev-1):null;
    const value=f(bar.close)+(change===null?'':'<i class="'+(change>=0?'up':'dn')+'">'+(change>=0?'+':'−')+Math.abs(change).toFixed(2)+'%</i>');
    if(value!==price.innerHTML)price.innerHTML=value;
    const pos=bar.high>bar.low?(bar.close-bar.low)/(bar.high-bar.low):.5;
    band.firstElementChild.textContent=f(bar.low);
    band.lastElementChild.textContent=f(bar.high);
    band.style.setProperty('--position',Math.min(100,Math.max(0,pos*100))+'%');
    band.setAttribute('aria-label',tfOf(c).l+' candle low '+f(bar.low)+', high '+f(bar.high));
  }
  function clock() {
    feed(); kpi(); const now = Date.now() / 1000; { const o = C.zoneOffset(S.tz, now); if (o !== TZ) { setTz(S.tz); return; } }   // the clocks changed while the page was open
    $('#cp-st-clock').textContent = C.tickLabel(Math.floor(now) + TZ, 4) + ' ' + C.offLabel(TZ) + ' · ' + ({ asia: 'Asia session', london: 'London session', ny: 'New York session', late: 'After New York' }[C.sessionOf(now)]) + (C.weekend(now) ? ' · weekend, most markets closed' : C.holiday(now) ? ' · ' + C.holiday(now) + ', most markets closed' : '');
    if(PHONE.matches||floating())phoneReadout();
    for (const c of CELLS) if (c.i < S.n) { const b = c.bars[c.bars.length - 1], sec = tfOf(c).sec, el = $('.cp-cd', c.el); if (!b || c.replay || C.FUTURES.has(S.cells[c.i].k) || sec >= 604800) { el.textContent = ''; continue; } const left = Math.round(C.tfEnd(S.cells[c.i].tf, b.time, S.cells[c.i].k) - now); const cdTxt = left > 0 && left <= Math.max(sec, tfOf(c).own && sec >= 86400 ? sec * 2 : 0) ? (left >= 86400 && tfOf(c).own ? Math.floor(left / 86400) + 'd ' + Math.floor(left % 86400 / 3600) + 'h ' : left >= 3600 ? Math.floor(left / 3600) + 'h ' : '') + String(Math.floor(left % 3600 / 60)).padStart(2, '0') + ':' + String(left % 60).padStart(2, '0') : ''; if (el.textContent !== cdTxt) el.textContent = cdTxt; }
  }
  // the range buttons say which one is in use (6 Dec 2026, round 18): the chart in use keeps the days it was set to until it is moved
  function rngMark() { const c = act(), v = c ? c.rng : null; document.querySelectorAll('#cp-ranges [data-d]').forEach((b) => b.setAttribute('aria-pressed', String(v != null && +b.dataset.d === v))); }
  // two charts that move together (round 19) share the mark: set on both, let go on both
  function rngOff(i) { const L = S.syn.range ? CELLS.filter((x) => x.i < S.n) : [CELLS[i]]; if (L.some((x) => x && x.rng != null)) { L.forEach((x) => { if (x) x.rng = null; }); rngMark(); } }
  function range(days) {
    const c = act(), B = shown(c); if (!B.length) return; c.rng = days; if (S.syn.range) CELLS.forEach((x) => { if (x.i < S.n) x.rng = days; }); rngMark(); syncing = true;
    for (const x of S.syn.range ? CELLS.filter((y) => y.i < S.n && y.bars.length) : [c]) {
      const X = shown(x), end = X[X.length - 1].time, from = days ? end - days * 86400 : X[0].time, first = X.findIndex((b) => b.time >= from);
      if (x === c && first <= 0 && days && !c.noOld) note('Only part of that range is loaded. Scroll left to load more history.');
      x.chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, x === c ? first : Math.min(first, X.length - 20)) - 1, to: X.length + 4 }); x.series.priceScale().applyOptions({ autoScale: true }); }   // another chart keeps twenty candles in view: one day on a daily chart is a single candle
    setTimeout(() => { syncing = false; }, 0);
  }
  // ---- tools: a picture, the candles as a file, go to a date, saved setups ----
  function saveFile(text, name, type) { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([text], { type })); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
  function exportCsv() { const c = act(), B = raw(c); if (!B.length) return; saveFile(C.csv(B, mk(c).dec), `${mk(c).label.replace(/\W+/g, '')}-${tfOf(c).l}-${B.length}-candles.csv`, 'text/csv'); note(`${B.length.toLocaleString()} candles saved as a file (times in UTC).`); }
  function openEvidence(anchor) {
    const c=act(),market=S.cells[c.i].k,label=mk(c).label,f=tfOf(c),requested=C.FUTURES.has(market)?'CNBC':C.CRYPTO.has(market)?'Kraken':'OANDA';
    const reported=FEED.get(market+'|'+C.baseTf(f.id,market))||null;
    const capturedAt=Date.now()/1000, asOf=c.replay?.cutoff??capturedAt;
    const view=raw(c).map(({time,open,high,low,close,volume})=>({time,open,high,low,close,volume}));
    const cov=CR.coverage(view,f,asOf);
    const iso=t=>t==null?'—':new Date(t*1000).toISOString().replace('T',' ').replace(/\.000Z$/,' UTC').replace(/Z$/,' UTC');
    const cells=[['Scope',c.replay?'Replay snapshot, through cursor only':'Candles currently loaded'],['Requested feed',requested],
      ['Feed reported by server',reported||'Not reported'],['Last view capture',iso(capturedAt)],['Loaded candles',String(cov.count)],
      ['First candle open',iso(cov.first)],['Last candle open',iso(cov.last)],['Last elapsed candle open',iso(cov.lastElapsed)],
      ['Elapsed intervals',String(cov.elapsed)],['Intervals still open',String(cov.stillOpen)],
      ['Timestamp breaks',String(cov.breaks)],['Overlapping intervals',String(cov.spacing)]];
    const hint=f.id==='1Y'?'Yearly candles are assembled from the monthly candles this feed returned; underlying years may be partial.':f.own?'Your own timeframe: each candle is built from the feed\u2019s '+C.TF[C.baseTf(f.id,market)].l+' candles'+(f.sec<86400&&86400%f.sec?', starting again at midnight UTC, so the last one of a day is shorter.':'.'):'';
    const breaks=cov.gaps.length?'<h4>First timestamp breaks</h4><ul>'+cov.gaps.map(g=>'<li>Next expected after prior candle: '+esc(iso(g.expected))+'; next received: '+esc(iso(g.actual))+'</li>').join('')+'</ul>':'';
    openPop('<h3>Chart data &amp; evidence</h3><p class="how">'+esc(label+' · '+f.l)+'</p><dl class="cp-evidence-list">'+cells.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl><p class="how">Timestamp breaks can include normal market closures. Elapsed periods are not proof that the provider has finalized the candle. '+esc(hint)+'</p>'+breaks+'<button type="button" data-ce="download"'+(!cov.elapsed?' disabled':'')+'>Download elapsed candle evidence (JSON)</button><p class="how" data-ce-status role="status">Raw chart OHLCV at feed precision with a SHA-256 fingerprint when available; no strategy, account, or future replay data.</p>',anchor,'menu tools evidence');
    const download=pop.querySelector('[data-ce="download"]'),status=pop.querySelector('[data-ce-status]'),replay=!!c.replay;
    download.addEventListener('click',async()=>{
      download.disabled=true;status.textContent='Preparing the captured candle data…';
      try{
        const result=await CR.evidence(view,f,asOf,market,requested,reported,replay);
        if(!result)throw Error('No elapsed candles are available.');
        saveFile(JSON.stringify(result,null,2)+'\n',label.replace(/\W+/g,'')+'-'+f.id+'-candle-evidence.json','application/json');
        status.textContent=result.count+' candles downloaded'+(result.sha256?' · SHA-256 included.':' · fingerprint unavailable.');
      }catch(e){status.textContent='The candle evidence could not be downloaded.';}
      finally{download.disabled=false;}
    });
  }
  async function goDate(given) {   // a date handed in (assets/saturn-control.js) is not asked for; the answer says what is shown
    const c=act(),initial=raw(c),token=c.token,replay=c.replay;
    if(!initial.length||(given==null&&!window.msAsk))return;
    const value=given!=null?given:await window.msAsk('Enter a UTC date, or include hours and minutes.',new Date(initial.at(-1).time*1000).toISOString().slice(0,10),{title:'Go to a date',ok:'Go',placeholder:'2026-11-20 or 2026-11-20 14:30'});
    if(value==null)return;
    if(c!==act()||token!==c.token||replay!==c.replay){note('The chart changed. Open Go to a date again.');return;}
    const t=CR.utcDate(value),f=tfOf(c);
    if(t==null){note('Enter a valid UTC date such as 2026-11-20 or 2026-11-20 14:30.');return;}
    if(built(c)){const L=shown(c),i=L.findLastIndex((b)=>b.time<=t);if(i<0){note('That date is before the first '+C.fmtPx(boxOf(c),mk(c).dec)+' box on this chart. Scroll back, or use candles.');return;}c.chart.timeScale().setVisibleLogicalRange({from:i-40,to:i+20});return {kind:'box',time:L[i].time};}
    let B=shown(c),match=CR.locate(B,f,t);if(!match)return;
    // Explicit navigation may request one bounded older window. Replay always
    // remains inside its existing snapshot; a market change discards any result.
    if(match.kind==='before'&&!replay&&!C.CRYPTO.has(S.cells[c.i].k)&&f.id!=='1Y'){
      const market=S.cells[c.i].k,from=Math.max(0,Math.floor(t-240*f.sec)),to=Math.min(Math.floor(t+240*f.sec),B[0].time-1);
      if(to>=from){
        note('Looking for earlier candles around that UTC date…');
        try{
          const past=(await bars(market,f.id,'from='+from+'&to='+to)).filter(b=>b.time>=from&&b.time<=to);
          if(c!==act()||token!==c.token||c.replay!==replay){note('The chart changed. Open Go to a date again.');return;}
          if(past.length){c.bars=C.merge(past,c.bars);B=shown(c);match=CR.locate(B,f,t);draw(c);keep(c.key,c.bars);note('Earlier candles loaded around the requested UTC date.');}
        }catch(e){if(c!==act()||token!==c.token||c.replay!==replay)return;}
      }
    }
    if(match.kind==='before')note('That date is before the loaded candles. Showing the oldest loaded candle.');
    if(match.kind==='after')note('That date is past the visible history. Showing its latest candle.');
    if(match.kind==='break')note('No candle covers that time. Showing the next available candle.');
    const see=Math.max(50,Math.min(260,Math.round((c.host.clientWidth||800)/8)));
    c.chart.timeScale().setVisibleLogicalRange({from:match.index-Math.floor(see/2),to:match.index+Math.ceil(see/2)});
    c.series.priceScale().applyOptions({autoScale:true});
    return {kind:match.kind,time:B[match.index].time,index:match.index};
  }
  function useSet(x, restoreTypes) {
    S.ind = restoreTypes ? x.ind : C.cleanInd(x.ind);
    S.col = restoreTypes ? x.col : C.cleanCol(x.col);
    S.type = x.type;
    S.cells.forEach((y,i) => { if (restoreTypes?.[i]) y.type = restoreTypes[i]; else delete y.type; });
    save(); relook(); bar();
    CELLS.forEach((c) => { if (c.i < S.n && c.bars.length) cmpLoad(c); });
    CELLS.forEach((c) => { if (c.i < S.n && c.bars.length) { inds(c); legend(c, null); sessSoon(c); } });
    if (!restoreTypes) note('Setup "' + x.name + '" is on the charts.');
  }
  async function addSet() { if (!window.msAsk) return; if ((S.sets || []).length >= 8) { note('Eight setups at most: delete one first.'); return; } const v = await window.msAsk('A name for this setup (its indicators, colours and chart type)', '', { title: 'Save this setup', ok: 'Save', max: 24 }); if (v == null) return;
    const next = C.cleanSets([...(S.sets || []).filter((y) => y.name !== String(v).trim()), { name: v, ind: S.ind, col: S.col, type: ty(act()) }]); if (next.length === (S.sets || []).filter((y) => y.name !== String(v).trim()).length) { note('Give the setup a name.'); return; } S.sets = next; save(); note('Saved. It is under Tools.'); }
  function openTools(anchor) {
    const sets = () => (S.sets || []).map((x, j) => `<div class="set"><button type="button" data-use="${j}">${esc(x.name)}<small>${x.ind.length} indicator${x.ind.length === 1 ? '' : 's'}</small></button><button type="button" data-rm="${j}" aria-label="Delete the setup ${esc(x.name)}" title="Delete">×</button></div>`).join('') || '<p class="none">No setup saved yet. A setup keeps your indicators, their colours and the chart type under a name.</p>';
    // the menu in four groups (15 Dec 2026): the chart itself, alerts and testing, analysis, saved setups
    const chartContext = () => {
      const current = S.cells[S.act];
      return savedOk() && current ? window.AstraeaChartContext?.toAstraea(current.k,current.tf) : null;
    };
    const paint = () => { const paper = !!(window.msPaperOn && window.msPaperOn()), context = chartContext();
      pop.innerHTML = `<h3>Tools</h3>${window.CPS ? '<button type="button" data-t="pine">Pine Editor</button>' : ''}<button type="button" data-t="ideas">Explore…<small>Two futures, chart twin, trap spotter, big days and more</small></button><h4>Chart</h4>${GUEST || VT ? '' : '<button type="button" data-t="link">Share these charts by link…</button>'}<button type="button" data-t="shot">Picture of the chart…<small>Up to 8K, to save, copy or share</small></button><button type="button" data-t="csv">Download the candles (CSV file)</button><button type="button" data-t="date">Go to a date…</button><button type="button" data-t="evidence">Chart data &amp; evidence<small>Coverage, source and elapsed candle export</small></button>
        ${C.CRYPTO.has(S.cells[S.act].k) ? '<button type="button" data-t="flow">Order flow<small>Buying against selling, large trades, liquidations</small></button>' : ''}<h4>Alerts and testing</h4>${canTrade() ? '<button type="button" data-t="trade">Trade my accounts<small>One ticket, copied to your demo accounts</small></button>' : ''}${ACCT_U === 'owner' && canTrade() ? '<button type="button" data-t="saxo">Saxo simulator<small>Gold and Nasdaq, every order with a stop</small></button><button type="button" data-t="oanda">OANDA practice<small>Gold and Nasdaq, every order with a stop</small></button><button type="button" data-t="capital">Capital.com demo<small>Gold and Nasdaq, every order with a stop</small></button><button type="button" data-t="deribit">Deribit test<small>Bitcoin, Ether, Solana and XRP</small></button><button type="button" data-t="mt">MetaTrader demo<small>MT4 or MT5 on your computer</small></button><button type="button" data-t="tasty">tastytrade sandbox<small>Micro gold and Nasdaq futures, every order with a stop</small></button>' : ''}<button type="button" data-t="alerts">Alerts…</button><button type="button" data-t="scan">Find markets…<small>By indicator and price, in all 80 markets</small></button><button type="button" data-t="strat">Strategy tester<small>Test a rule, your own indicator's setups or a strategy</small></button>${savedOk()?`<button type="button" data-t="astraea"${context?'':' disabled'}>Open this chart in Astraea<small>${context?'Copy market and timeframe only':'This market or timeframe is not supported in Astraea'}</small></button>`: ''}${GUEST ? '' : `<button type="button" data-t="pp" role="menuitemcheckbox" aria-checked="${paper}">Paper trading account<small>${paper ? 'On: play money, every order with a stop' : 'Off: practise trades with play money'}</small></button>`}
        <h4>Analysis</h4>${GUEST ? '<button type="button" data-t="similar">Has this happened before?<small>Find earlier moves of the same shape</small></button><button type="button" data-t="lock" class="lk">Structure assistant<small>Sign in to use it</small></button><button type="button" data-t="lock" class="lk">Market phase<small>Sign in to use it</small></button><button type="button" data-t="lock" class="lk">Paper trading account<small>Sign in to use it</small></button>' : '<button type="button" data-t="similar">Has this happened before?<small>Find earlier moves of the same shape</small></button><button type="button" data-t="why">Why did it move?<small>Tap a candle: the releases and headlines around it</small></button><button type="button" data-t="trades">My trades<small>On the chart, with a review</small></button>' + '<button type="button" data-t="sa">Structure assistant<small>An AI reading of direction, structure and the cycle</small></button><button type="button" data-t="phase">Market phase<small>D1 to M15 for this market: side, stage, storyline</small></button>'}
        <h4>Setups</h4>${sets()}<button type="button" data-t="save">Save the charts as a setup…</button>`; };
    openPop('', anchor, 'menu tools'); paint();
    pop.onclick = (e) => { const t = e.target.closest('[data-t]'), u = e.target.closest('[data-use]'), r = e.target.closest('[data-rm]');
      if (u) { const x = S.sets[+u.dataset.use]; closePop(); if (x) useSet(x); } else if (r) { S.sets.splice(+r.dataset.rm, 1); save(); paint(); }
      else if (t) { const k = t.dataset.t; if (k === 'pine') { openInd(anchor, null, true); return; } if (k === 'lock') { signPrompt(anchor, t.firstChild.textContent); return; } if (['ideas', 'phase', 'similar', 'strat'].includes(k)) onCandles(act()); if (k === 'trade') { closePop(); trade(); return; } if (k === 'saxo' || k === 'oanda' || k === 'capital' || k === 'deribit' || k === 'mt' || k === 'tasty') { closePop(); broker(k); return; } if (k === 'ideas') { explore(anchor); return; } if (k === 'flow') { closePop(); flow(); return; } if (k === 'scan') { openCond(anchor, true); return; } if (k === 'phase') { openPhase(anchor); return; } if (k === 'link') { openShare(anchor); return; } if (k === 'why') { closePop(); onCandles(act()); window.CPP.pickWhy(); return; } if (k === 'similar' || k === 'trades') { window.CPP[k === 'trades' ? 'openTrades' : 'openSimilar'](anchor); return; } if (k === 'strat') { openStrat(anchor); return; } if (k === 'alerts') { openAlerts(anchor); return; } if (k === 'evidence') { openEvidence(anchor); return; } if (k === 'astraea') { const href=chartContext(); if(href){closePop();location.assign(href);} return; } closePop(); if (k === 'sa') { const b = document.getElementById('ms-sa-btn'); if (b) b.click(); return; } if (k === 'shot') shot(); else if (k === 'pp') { if (window.msPaperOn) window.msPaperOn(!window.msPaperOn()); } else if (k === 'csv') exportCsv(); else if (k === 'date') goDate(); else addSet(); } };
  }
  // ---- the alerts list (15 Dec 2026, from the audit against TradingView): every line alert on every market, in one place
  function openAlerts(anchor) {
    const day = (t) => new Date(t * 1000).toISOString().slice(5, 16).replace('T', ' ') + ' UTC', NM = { h: 'Line', hr: 'Ray', t: 'Trend line' };
    const rows = () => { const L = (window.msAlerts ? window.msAlerts() : []).sort((a, b) => (b.on - a.on) || (b.fired - a.fired));
      if (!L.length) return '<p class="none">No line alerts yet. Right-click the price scale and pick "Alert at …", or select a line and press Alert in its bar.</p>';
      return `<ul class="al">${L.map((a) => { const dec = (C.BY[a.mk] && C.BY[a.mk].dec) != null ? C.BY[a.mk].dec : 2;
        return `<li${a.on ? '' : ' class="off"'}><button type="button" class="go" data-go="${esc(a.mk)}" title="Open this market on the chart in use"><b>${esc(C.labelOf(a.mk))}</b><span>${NM[a.type] || 'Line'}${a.price != null ? ' at ' + C.fmtPx(a.price, dec) : ''}</span></button><em>${a.on ? 'On' : 'Fired ' + day(a.fired)}</em><button type="button" class="tg" data-mk="${esc(a.mk)}" data-i="${a.i}" data-on="${a.on ? 0 : 1}" aria-label="${a.on ? 'Turn this alert off (the line stays on the chart)' : 'Switch this alert on again'}">${a.on ? 'Turn off' : 'On again'}</button><button type="button" class="rm" data-mk="${esc(a.mk)}" data-i="${a.i}" aria-label="Delete this alert and its line"${a.lock ? ' disabled' : ''}>×</button></li>`; }).join('')}</ul>`; };
    const sndOn = () => S.asnd !== false;
    const paint = () => { pop.innerHTML = `<h3>Alerts</h3><button type="button" class="cnew" data-cnew>New condition alert<small>${GUEST ? 'Sign in to use it' : 'On an indicator, a price, or up to three together'}</small></button>${GUEST ? '' : condRows()}${salRows()}${GUEST ? '' : '<button type="button" class="cnew" data-clog>History<small>What came true in the last 90 days</small></button>'}<h4>On your lines</h4>${rows()}<label class="snd"><input type="checkbox" data-snd ${sndOn() ? 'checked' : ''}> <b>Play a sound</b></label><p class="fine">A condition alert is watched by the site, and so is a level line: both reach your phone with this page closed once notifications are on in your <a href="/#profile">Profile</a>. A sloped line is only watched while this page is open and the market is on a chart.</p>`; };
    openPop('', anchor, 'menu alp'); paint(); if (!GUEST) Promise.all([condLoad(), farLoad()]).then(() => { if (!pop.hidden && pop.querySelector('[data-cnew]')) keepFocus(paint); });
    // the site's copy follows the switches of the chart in use; the last choice off takes the copy away
    const farPaint = () => { if (!pop.hidden && pop.querySelector('[data-cnew]')) keepFocus(paint); };
    const farSet = (sid, on) => { const c = act(), m = S.cells[c.i], x = S.ind.find((y) => y.sid === sid), r = farOf(sid, m.k, m.tf); if (!x || (on === undefined && !r)) return; const b = farBody(c, x);
      if (on && !b.w.length) { note('Switch on what it should tell first.'); farPaint(); return; } if (on === false && !r) return;
      farSend(on === false || !b.w.length ? { op: 'script-off', id: r.id } : b).then(farPaint, (err) => { note(err.message); farPaint(); }); };
    pop.onchange = (e) => { if (e.target.dataset && e.target.dataset.sal) { const q = JSON.parse(e.target.dataset.sal), id = window.CPSA.idOf(q), rest = (S.sal || []).filter((y) => window.CPSA.idOf(y) !== id);
        if (e.target.checked && rest.length >= window.CPSA.MAX) { e.target.checked = false; note(`${window.CPSA.MAX} script alerts at most: switch one off first.`); return; }
        delete salSeen()[id]; S.sal = e.target.checked ? [...rest, q] : rest; save(); if (e.target.checked) { CELLS.forEach((c) => { if (c.i < S.n && c.bars.length) inds(c); }); if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {}); } farSet(q.s); return; }
      if (e.target.dataset && e.target.dataset.far) { farSet(e.target.dataset.far, e.target.checked); return; }
      if (e.target.hasAttribute && e.target.hasAttribute('data-snd')) { S.asnd = e.target.checked; window.msAlertSnd = S.asnd; save(); } };
    pop.onclick = (e) => { const fr = e.target.closest('[data-frm]'); if (fr) { farSend({ op: 'script-off', id: fr.dataset.frm }).then(farPaint, (err) => note(err.message)); return; }
      const sr = e.target.closest('[data-srm]'); if (sr) { S.sal = (S.sal || []).filter((y) => window.CPSA.idOf(y) !== sr.dataset.srm); save(); keepFocus(paint); return; }
      if (e.target.closest('[data-clog]')) { openLog(anchor); return; }
      const cn = e.target.closest('[data-cnew]'), co = e.target.closest('[data-con]'), cr = e.target.closest('[data-crm]');
      if (cn) { if (GUEST) signPrompt(anchor, 'Condition alerts'); else openCond(anchor); return; }
      if (co || cr) { condSend(co ? { op: 'rule-on', id: co.dataset.con, on: co.dataset.on === '1' } : { op: 'rule-off', id: cr.dataset.crm }).then(() => { if (!pop.hidden && pop.querySelector('[data-cnew]')) keepFocus(paint); }).catch((x) => note(x.message)); return; }
      const g = e.target.closest('[data-go]'), t = e.target.closest('.tg'), r = e.target.closest('.rm');
      if (g) { closePop(); setMarket(S.act, g.dataset.go); } else if (t && window.msAlertSet) { window.msAlertSet(t.dataset.mk, +t.dataset.i, t.dataset.on === '1'); paint(); } else if (r && window.msAlertRemove) { window.msAlertRemove(r.dataset.mk, +r.dataset.i); paint(); } };
  }
  // ---- condition alerts (24 Dec 2026): the rule is read by assets/cp-rules.js, kept and watched by the site; this page shows the list,
  // makes a new one, and says it when one has come true while the page is open
  let CONDS = null;
  const condApi = (body) => (window.MXPush ? window.MXPush.rules(body) : Promise.reject(new Error('The alerts could not be reached. Try again.')));   // the calls are in assets/push.js
  const condSend = async (body) => { CONDS = await condApi(body); return CONDS; };
  async function condLoad() {
    if (GUEST || VT || !ACCT_U) return; let L; try { L = await condApi(); } catch (e) { if (!CONDS) CONDS = false; return; }
    CONDS = L; let seen = {}; try { seen = JSON.parse(ls.get('cp-cond-seen')) || {}; } catch (e) {}
    const now = Date.now() / 1000, next = {}; for (const r of L) { next[r.id] = r.fired; if (r.fired > (seen[r.id] || 0) && now - r.fired < 3600 && window.msAlertSay && window.CPR) window.msAlertSay(`${C.labelOf(r.k)} ${C.TF[r.tf].l}: ${window.CPR.words(r)}`, 'Alert'); }
    ls.set('cp-cond-seen', JSON.stringify(next));
  }
  // the history (25 Dec 2026): kept by the site for 90 days, newest first, with the alerts of lines that fired on this device among them
  async function openLog(anchor) {
    const at = (t) => new Date(t * 1000).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); let L = null, err = '';
    const paint = () => { const here = (window.msAlerts ? window.msAlerts() : []).filter((a) => a.fired).map((a) => ({ k: a.mk, w: a.price != null && C.BY[a.mk] ? 'Your line at ' + C.fmtPx(a.price, C.BY[a.mk].dec) : 'Your line', p: null, at: a.fired })), all = [...(L || []), ...here].filter((x) => C.BY[x.k]).sort((a, b) => b.at - a.at);
      pop.innerHTML = `<h3>Alert history</h3>${err ? `<p class="none">${esc(err)}</p>` : L ? '' : '<p class="none" role="status">Reading…</p>'}${all.length ? `<ul class="al lg">${all.map((x) => `<li><button type="button" class="go" data-go="${esc(x.k)}" title="Open this market on the chart in use"><b>${esc(C.labelOf(x.k))}</b><span>${esc(x.w)}${x.p > 0 ? ', at ' + C.fmtPx(x.p, C.BY[x.k].dec) : ''}</span></button><em>${esc(at(x.at))}</em></li>`).join('')}</ul>` : L && !err ? '<p class="none">Nothing has come true yet. When an alert does, it is listed here.</p>' : ''}<div class="cgo"><button type="button" data-back>Back</button>${L && L.length ? '<button type="button" data-lclr>Clear the history</button>' : ''}</div>`; };
    openPop('', anchor, 'menu alp'); paint(); const mine = () => !pop.hidden && pop.querySelector('.cgo [data-back]') && !pop.querySelector('[data-make]');
    pop.onchange = null; pop.onclick = async (e) => { const g = e.target.closest('[data-go]'); if (g) { closePop(); setMarket(S.act, g.dataset.go); return; } if (e.target.closest('[data-back]')) { openAlerts(anchor); return; }
      if (e.target.closest('[data-lclr]')) { try { L = await window.MXPush.log(true); err = ''; } catch (x) { err = x.message; } if (mine()) keepFocus(paint); } };
    try { if (!window.MXPush) throw new Error('The history could not be read. Try again.'); L = await window.MXPush.log(); } catch (x) { err = x.message; } if (mine()) keepFocus(paint);
  }
  function condRows() {
    if (CONDS === false) return '<p class="none">Your condition alerts could not be read just now.</p>'; if (!CONDS || !CONDS.length || !window.CPR) return '';
    const t0 = Date.now() / 1000, day = (t) => new Date(t * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    return `<ul class="al cd">${CONDS.map((q) => (q.end && q.end <= t0 ? { ...q, on: false, over: true } : q)).map((r) => `<li${r.on ? '' : ' class="off"'}><button type="button" class="go" data-go="${esc(r.k)}" title="Open this market on the chart in use"><b>${esc(C.labelOf(r.k))} ${C.TF[r.tf].l}</b><span>${esc(window.CPR.words(r))}</span></button><em>${r.on ? (r.end ? 'On until ' + esc(day(r.end)) : 'On') + (r.fired ? ', last ' : '') : r.over ? 'Ended ' + esc(day(r.end)) + (r.fired ? ', fired ' : '') : 'Fired '}${r.fired ? esc(C.crossLabel ? new Date(r.fired * 1000).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '') : r.on || r.over ? '' : 'never'}</em><button type="button" class="tg" data-con="${r.id}" data-on="${r.on ? 0 : 1}">${r.on ? 'Turn off' : 'On again'}</button><button type="button" class="rm" data-crm="${r.id}" aria-label="Remove the alert ${esc(window.CPR.words(r))}">×</button></li>`).join('')}</ul>`;
  }
  // the form: up to three conditions; each side is the price, a number (right side) or a line of an indicator, those on this chart first
  // With `scan` the same form is the screener (24 Dec 2026): which markets meet the conditions on their last finished candle. Its candles are read once, at the press of the button
  let SCAN = null;
  function openCond(anchor, scan, prefill) {
    const R = window.CPR, c = act(), cell = S.cells[c.i]; if (!R) { note('Reload the page and try again.'); return; }
    const mine = S.ind.filter((x) => R.INDS.includes(x.t) && !x.off && !x.src && !x.htf).map((x) => ({ i: x.t, p: x.p })), osc = mine.find((x) => C.IND[x.i].lv), first = osc || { i: 'rsi', p: { n: 14 } };
    const F = prefill || (scan && SCAN ? SCAN.F : { k: scan ? 'xau' : cell.k, tf: R.tfsOf(cell.k).includes(cell.tf) ? cell.tf : '1h', every: false, g: 'all', all: [{ a: { t: 'ind', i: first.i, p: { ...first.p }, o: 0 }, op: scan ? 'below' : 'down', b: { t: 'num', v: String(((C.IND[first.i].lv || [])[0]) ?? 0) } }] });
    const val = (x) => (x.t === 'ind' ? `ind:${x.i}:${x.o}` : x.t), opt = (v, l, x) => `<option value="${v}"${val(x) === v ? ' selected' : ''}>${esc(l)}</option>`, onChart = new Set(mine.map((x) => x.i));
    const list = (x, right) => { const line = (i) => { const p = x.t === 'ind' && x.i === i ? x.p : (mine.find((q) => q.i === i) || {}).p, L = R.outs(i, C.cleanInd([{ t: i, p }])[0].p); return L.map((t, o) => opt(`ind:${i}:${o}`, L.length > 1 && !t.toLowerCase().includes(i) ? `${C.IND[i].name.split(' (')[0]}: ${t}` : t, x)).join(''); };
      return `${right ? opt('num', 'A number', x) : ''}${opt('px', 'Price', x)}${onChart.size ? `<optgroup label="On this chart">${[...onChart].map(line).join('')}</optgroup>` : ''}<optgroup label="Indicators">${R.INDS.filter((i) => !onChart.has(i)).map(line).join('')}</optgroup>`; };
    const side = (x, j, s) => `<div class="cs"><select data-j="${j}" data-side="${s}" aria-label="${s === 'a' ? 'What to watch' : 'Compared with'}">${list(x, s === 'b')}</select>${x.t === 'num' ? `<label>Value<input type="number" step="any" inputmode="decimal" data-j="${j}" data-num value="${esc(x.v)}"></label>` : ''}${x.t === 'ind' ? C.IND[x.i].p.map(([k, l, , mn = 1, mx = 500]) => `<label>${esc(l)}<input type="number" step="${k === 'k' ? 0.1 : 1}" min="${mn}" max="${mx}" data-j="${j}" data-side="${s}" data-p="${k}" value="${esc(x.p[k])}"></label>`).join('') : ''}</div>`;
    // how long it is watched: `till` days, or the end of a day picked here (this device's clock)
    const endOf = () => { if (scan || !F.till) return 0; if (F.till !== 'day') return Math.floor(Date.now() / 1000) + 86400 * +F.till; const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(F.day || ''); return m ? Math.floor(new Date(+m[1], m[2] - 1, +m[3], 23, 59, 59).getTime() / 1000) : NaN; };
    const read = () => { const end = endOf(); return end !== end || (end && end <= Date.now() / 1000) ? null : R.clean(end ? { ...F, end } : F); };
    if (scan && (!SCAN || prefill)) SCAN = { F, res: null };
    const inG = () => C.MARKETS.filter((m) => (F.g === 'all' || (F.g === 'wl' ? S.watch.includes(m.k) : m.group === F.g)) && R.tfsOf(m.k).includes(F.tf));
    const results = () => { const X = SCAN.res; if (!X) return ''; if (X.busy) return `<p class="cnow">Reading ${X.done} of ${X.of} markets…</p>`;
      return `<div class="cres"><h4>${X.L.length ? `${X.L.length} of ${X.of - X.bad} markets` : 'No market meets this now'}</h4><p class="fine">${esc(X.said)}, on ${C.TF[X.tf].l === 'D' ? 'daily' : C.TF[X.tf].l} candles.${X.bad ? ` ${X.bad} could not be read.` : ''}</p>${X.L.length ? `<ul>${X.L.map((m) => `<li><button type="button" data-open="${esc(m.k)}"><b>${esc(C.labelOf(m.k))}</b><small>${esc(C.BY[m.k].name || '')}</small><span>${C.fmtPx(m.close, C.BY[m.k].dec)}</span><em>${m.n === 1 ? 'just now' : m.n > 100 ? 'over 100 candles' : `for ${m.n} candles`}</em></button></li>`).join('')}</ul>` : ''}</div>`; };
    const search = async () => { const r = read(); if (!r) return; const L = inG(), n = R.need(r), X = SCAN.res = { busy: true, done: 0, of: L.length, bad: 0, L: [], tf: r.tf, said: R.words(r) }, t = Date.now() / 1000, Q = L.slice(), show = () => { const el = pop.querySelector('.cout'); if (SCAN.res === X && !pop.hidden && el) el.innerHTML = results(); }; show(); now();
      const one = async () => { while (Q.length && SCAN.res === X) { const m = Q.shift(); let s = null; try { s = R.stand(r, await bars(m.k, r.tf, 'n=' + n), t); } catch (e) {} if (!s) X.bad++; else if (s.on) X.L.push({ k: m.k, ...s }); X.done++; show(); } };
      await Promise.all(Array.from({ length: 6 }, one)); X.busy = false; X.L.sort((a, b) => a.n - b.n || (a.k < b.k ? -1 : 1)); show(); if (SCAN.res === X && !pop.hidden && pop.querySelector('.cout')) { now(); const el = pop.querySelector('.cres'); if (el) el.scrollIntoView({ block: 'nearest' }); } };
    // how it stands on the candles in view: said only when this chart is the alert's own market and timeframe
    const now = () => { const r = read(), el = pop.querySelector('.cnow'), go = pop.querySelector('[data-make]'); if (!el) return; go.disabled = !r || !!(scan && (!inG().length || (SCAN.res && SCAN.res.busy))); if (!r) { el.textContent = R.clean(F) ? 'Choose an end date that is still to come.' : 'Fill in every number, and compare two different things.'; return; }
      const q = act(), own = !scan && q && S.cells[q.i].k === F.k && S.cells[q.i].tf === F.tf && !q.replay && q.bars.length > 50; if (!own) { el.innerHTML = `<b>${esc(R.words(r))}</b>`; return; }
      const t = Date.now() / 1000, B = R.closed(q.bars, F.tf, t), st = R.states(r, B), n = R.hits(r, B, 0, t).length; el.innerHTML = `<b>${esc(R.words(r))}</b><span>${st[st.length - 1] == null ? 'Not enough candles to say how it stands now.' : `${st[st.length - 1] ? 'True on the last finished candle: the alert waits for it to end and come back.' : 'Not true on the last finished candle.'} It became true ${n ? n + (n === 1 ? ' time' : ' times') : 'not once'} in the last ${B.length.toLocaleString('en-GB')} candles.`}</span>`; };
    const paint = () => { pop.innerHTML = `<h3>${scan ? 'Find markets' : 'New condition alert'}</h3><div class="ctop">${scan ? `<label>In<select data-grp>${[['all', 'All markets'], ['wl', 'My watchlist'], ...C.GROUPS].map(([k, l]) => `<option value="${k}"${k === F.g ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>` : `<b>${esc(C.labelOf(F.k))}</b>`}<label>Timeframe<select data-tf>${R.tfsOf(F.k).map((t) => `<option value="${t}"${t === F.tf ? ' selected' : ''}>${C.TF[t].l}</option>`).join('')}</select></label></div>
        ${F.all.map((q, j) => `<fieldset class="cq"><legend>${j ? 'and' : 'When'}</legend>${j ? `<button type="button" class="rm" data-cx="${j}" aria-label="Remove this condition">×</button>` : ''}${side(q.a, j, 'a')}<select data-j="${j}" data-op aria-label="How">${Object.entries(R.OPS).map(([k, l]) => `<option value="${k}"${k === q.op ? ' selected' : ''}>${l}</option>`).join('')}</select>${side(q.b, j, 'b')}</fieldset>`).join('')}
        ${F.all.length < R.MAX_CONDS ? '<button type="button" class="cadd" data-cadd>Add a condition</button>' : ''}<p class="cnow" role="status"></p>
        ${scan ? `<div class="cout">${results()}</div><p class="fine">Read on each market's last finished candle. A list of what fits your conditions, not of what to trade.</p>` : `<label class="snd"><input type="checkbox" data-every ${F.every ? 'checked' : ''}> <b>Tell me each time, not once</b></label>
        <div class="ctop cend"><label>Ends<select data-till>${[['', 'Never'], ['1', 'In a day'], ['7', 'In a week'], ['30', 'In a month'], ['90', 'In three months'], ['day', 'On a date…']].map(([k, l]) => `<option value="${k}"${k === (F.till || '') ? ' selected' : ''}>${l}</option>`).join('')}</select></label>${F.till === 'day' ? `<label>Last day<input type="date" data-day value="${esc(F.day || '')}"></label>` : ''}</div>
        <p class="fine">Read when a candle closes; it reaches you within a few minutes. It says what happened, not what to trade.</p>`}<div class="cgo"><button type="button" data-back>Back</button><button type="button" class="pri" data-make>${scan ? 'Find markets' : 'Create alert'}</button></div>`; now(); };
    openPop('', anchor, scan ? 'menu alp cnd scn' : 'menu alp cnd'); paint();
    pop.oninput = (e) => { const t = e.target, q = F.all[+t.dataset.j]; if (t.hasAttribute('data-num')) q.b.v = t.value; else if (t.dataset.p) q[t.dataset.side].p[t.dataset.p] = t.value === '' ? NaN : +t.value; else return; now(); };
    pop.onchange = (e) => { const t = e.target, q = F.all[+t.dataset.j];
      if (t.hasAttribute('data-every')) { F.every = t.checked; return; } if (t.hasAttribute('data-till')) { F.till = t.value; if (F.till === 'day' && !F.day) { const d = new Date(Date.now() + 7 * 864e5); F.day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; } keepFocus(paint); return; } if (t.hasAttribute('data-day')) { F.day = t.value; now(); return; } if (t.hasAttribute('data-tf')) { F.tf = t.value; now(); return; } if (t.hasAttribute('data-grp')) { F.g = t.value; now(); return; } if (t.hasAttribute('data-op')) { q.op = t.value; now(); return; }
      if (t.dataset.p) { const x = q[t.dataset.side]; x.p = C.cleanInd([{ t: x.i, p: x.p }])[0].p; keepFocus(paint); return; }
      if (t.localName === 'select' && t.dataset.side) { const [w, i, o] = t.value.split(':'), old = q[t.dataset.side]; q[t.dataset.side] = w === 'num' ? { t: 'num', v: '' } : w === 'px' ? { t: 'px' } : { t: 'ind', i, o: +o, p: { ...(old.i === i ? old.p : C.cleanInd([{ t: i, p: (mine.find((x) => x.i === i) || {}).p }])[0].p) } };
        if (t.dataset.side === 'a' && w === 'ind' && q.b.t === 'num' && i !== old.i) q.b.v = String((C.IND[i].lv || [''])[0]); keepFocus(paint); } };
    pop.onclick = async (e) => { const x = e.target.closest('[data-cx]'), om = e.target.closest('[data-open]');
      if (om) { const X = SCAN.res; closePop(); setTf(S.act, X.tf); setMarket(S.act, om.dataset.open); return; }
      if (x) { F.all.splice(+x.dataset.cx, 1); paint(); } else if (e.target.closest('[data-cadd]')) { F.all.push({ a: { t: 'px' }, op: 'above', b: { t: 'ind', i: 'ema', p: { n: 200 }, o: 0 } }); paint(); const L = pop.querySelectorAll('.cq select'); L[(F.all.length - 1) * 3].focus(); }
      else if (e.target.closest('[data-back]')) { if (scan) openTools(anchor); else openAlerts(anchor); }
      else if (scan && e.target.closest('[data-make]')) search();
      else if (e.target.closest('[data-make]')) { const r = read(), b = e.target.closest('[data-make]'); if (!r) { now(); return; } b.disabled = true; try { await condSend({ op: 'rule', rule: r }); note('Alert created.'); if (!pop.hidden && pop.contains(b)) openAlerts(anchor); } catch (err) { b.disabled = false; const el = pop.querySelector('.cnow'); if (el) el.textContent = err.message; } } };
    if (scan && prefill) search();
  }
  // more history for a test or a search, up to n candles
  const loadHistory = async (c, n) => { for (let q = 0; q < 12 && c.bars.length < n && !c.noOld && !c.replay; q++) { const before = c.bars.length; if (c.busyOld) { await new Promise((ok) => setTimeout(ok, 500)); continue; } await older(c); if (c.bars.length === before) break; } };
  // ---- strategy tester (15 Dec 2026, the owner's notes: "a strategy tester based on indicators"): pick an entry rule built on an indicator, a
  // stop, a target and costs; it runs over the candles of the chart in use (assets/cp-strategy.js) and says in words how far to trust the result.
  // Display only: no order is placed; the settings last for this visit.
  const TRIES = new Set(), COMPANION_CHART_RESULTS = new Map(); let STRAT = null, STRATUI = null, SAVED = null, STRAT_BUSY = false, STRAT_BASELINE = null;
  // the strategies saved on the tester page (21 Dec 2026, owner and macro only): read once a visit from the account's store
  const savedOk = () => ACCT_U === 'owner' || ACCT_U === 'macro' || ACCT_U === 'fred';
  let SAVED_PINE=[];
  const loadSaved = (force=false) => (!force && SAVED ? Promise.resolve(SAVED) : fetch('/api/tester', { credentials: 'same-origin' }).then(r=>{if(!r.ok)throw Error('Account library unavailable');return r.json();}).then(j=>{SAVED_PINE=Array.isArray(j.pine)?j.pine:[];return SAVED=Array.isArray(j.strategies)?j.strategies:[];}));
  function openStrat(anchor, readLibrary = true) {
    onCandles(act());
    const ST = window.CPSTRAT; if (!ST) { note('The strategy tester did not load: reload the page.'); return; }
    const sp = STRAT || (STRAT = ST.cleanSpec({})), UI = STRATUI || (STRATUI = { mode: 'rule', script: '' });
    // Contract specifications are per market and never inferred from price display precision.
    const pinePointValues=chartPinePoints;
    const pineContractKey = (c) => mk(c).k;
    const fx = (v, d = 2) => (v == null || !Number.isFinite(v) ? (v === Infinity ? '∞' : '–') : v.toFixed(d));
    const day = (t) => new Date(t * 1000).toISOString().slice(0, 16).replace('T', ' ');
    const isStrat = (q) => q && ((q.lang === 'pine' && /\bstrategy\s*\(/.test(q.code || '')) || (q.lang === 'mql' && /\bOnTick\s*\(|\bOrderSend\s*\(|\bCTrade\b/.test(q.code || '')));
    const indScripts = () => ((window.CPS && window.CPS.list()) || []).filter((q) => !isStrat(q));
    let accountPine=[],accountPineState=savedOk()?'loading':'unavailable';
    const scripts = () => ((window.CPS && window.CPS.list()) || []).filter(isStrat).concat(accountPine);
    const sharedSelection=()=>accountPine.find(q=>q.id===UI.script);
    const refreshAccountPine=async()=>{
      if(!savedOk())return;
      accountPineState='loading';
      try{
        await loadSaved(true);
        accountPine=SAVED_PINE.filter(q=>isStrat({lang:'pine',code:q.spec?.source})).map(q=>({id:'account-pine:'+q.id,accountId:q.id,name:q.name+' · Account v'+q.revision,at:q.at,lang:'pine',code:q.spec.source}));
        accountPineState='ready';
      }catch(e){accountPine=[];accountPineState='error';}
      if(!pop.hidden&&pop.classList.contains('strat')){const keep=pop.scrollTop;paint();pop.scrollTop=keep;}
    };
    // the panel's design (15 Dec 2026, second pass): a segmented switch for the few choices, number boxes with steppers, the setup in cards that fold to one
    // line once a test has run, a verdict with its sign, six figures, a running total with its end marked, the unseen part set against the earlier part in two bars, then sections
    const seg = (name, val, opts, label) => `<div class="seg2" role="radiogroup" aria-label="${esc(label)}">${opts.map(([v, l]) => `<button type="button" role="radio" aria-checked="${String(v) === String(val)}" data-seg="${name}" data-v="${v}">${l}</button>`).join('')}</div>`;
    const num = (attrs, val, label, extra = '') => `<div class="stp"><button type="button" data-step="-1" tabindex="-1" aria-label="Less">−</button><input type="number" ${attrs} value="${val}" aria-label="${esc(label)}" ${extra}><button type="button" data-step="1" tabindex="-1" aria-label="More">+</button></div>`;
    const fld = (label, inner) => `<div class="fl"><span class="fk">${label}</span>${inner}</div>`;
    const common = () => `<section class="st-card"><h4 class="gh">Trades</h4>
        ${UI.mode !== 'script' ? fld('Trade', seg('side', sp.side, [['both', 'Both ways'], ['long', 'Buys'], ['short', 'Sells']], 'Which side to trade') + `<input type="hidden" data-f="side" value="${sp.side}">`) : ''}
        <div class="g2">${fld(UI.mode !== 'script' ? 'Stop (ATR ×)' : 'Safety stop (ATR ×)', num('step="0.1" min="0.3" max="10" data-f="stopK"', sp.stopK, 'Stop distance in ATR (14) multiples'))}
        ${UI.mode !== 'script' ? fld('Target (R)', num('step="0.1" min="0.3" max="20" data-f="targetR"', sp.targetR, 'Target in R')) : ''}
        ${fld('Leave after (candles)', num('step="1" min="1" max="1000" data-f="maxBars"', sp.maxBars, 'Leave after this many candles'))}
        ${fld('Commission (% of the stop)', num('step="1" min="0" max="100" data-f="costPct"', sp.costPct, 'Commission and spread on a trade, as a share of the stop distance'))}
        ${fld('Slippage (% of the stop, each fill)', num('step="1" min="0" max="100" data-f="slipPct"', sp.slipPct, 'Slippage on each fill (entry and exit), as a share of the stop distance'))}</div></section>
      <section class="st-card"><h4 class="gh">Data and account</h4>
        ${fld('Test on', seg('hist', +UI.hist || 0, [[0, 'The chart'], [2000, '2,000 candles'], [5000, '5,000 candles']], 'How many candles to test on'))}
        <div class="g2">${fld('Last part unseen (%)', num('step="5" min="10" max="60" data-f="oos"', sp.oos, 'Share of the newest candles kept for the out-of-sample reading'))}
        ${fld('Risk a trade (% of account)', num('step="0.1" min="0.1" max="5" data-f="riskPct"', sp.riskPct, 'Share of the account risked on each trade, for the account line'))}
        ${fld('Starting account', num('step="500" min="100" max="1000000000" data-f="startBal"', sp.startBal, 'Starting account in money, for the money fall'))}</div></section>`;
    const fields = () => { const R = ST.RULES[sp.rule], L = scripts(), head = `<section class="st-card"><h4 class="gh first">What to test</h4>${seg('mode', UI.mode, [['rule', 'An indicator rule'], ['sig', 'My indicator'], ['script', 'My strategy']].concat(savedOk() ? [['saved', 'Saved']] : []), 'What to test')}`;
      if (UI.mode === 'script') { if (!L.some((q) => q.id === UI.script) && !(accountPineState==='loading'&&String(UI.script).startsWith('account-pine:'))) UI.script = L.length ? L[0].id : '';
        return head + `<p class="what">Your strategy places its own orders: strategy.entry / exit / close in Pine Script, OrderSend or CTrade in a MetaTrader expert advisor (MQL4 / MQL5). It runs candle by candle: an order given on a candle's close fills at the next open (an expert advisor runs at each candle's open: read shift 1 and older). A trade whose script gives no stop gets the safety stop below, so every trade has one.</p>
          ${fld('Strategy', `<select data-u="script" aria-label="Which of your strategies to test">${L.length ? L.map((q) => `<option value="${esc(q.id)}"${q.id === UI.script ? ' selected' : ''}>${esc(q.name)}</option>`).join('') : '<option value="">None saved yet</option>'}</select>`)}
          ${L.find((q) => q.id === UI.script)?.lang === 'pine' ? fld('Verified contract point value', num('step="any" min="0" data-pine-point', pinePointValues[pineContractKey(act())] || '', 'Instrument value for a full price point; enter only if verified')) + fld('Verified minimum tick',num('step="any" min="0" data-pine-tick',chartPineTicks[pineContractKey(act())]||'', 'Instrument minimum price increment; enter only if verified')) : ''}
          ${L.find((q) => q.id === UI.script)?.lang === 'pine' ? fld('Bar Magnifier lower timeframe', magnifierPicker(S.cells[act().i].k,tfOf(act()),UI.magnifier)) : ''}
          <div class="g2 bt2"><button type="button" data-sw>Write a strategy</button><button type="button" data-se${UI.script && !sharedSelection() ? '' : ' disabled'}>Edit it</button></div>${savedOk()?`<p class="what">${accountPineState==='loading'?'Reading your private Pine library…':accountPineState==='error'?'Account Pine library unavailable.':'Account strategies are shared with Astraea. Edit and version them there.'} <button type="button" data-pine-refresh>Refresh library</button> <a href="/tester#tool-pineLab">Open Astraea ↗</a></p>`:''} </section>${common()}`; }
      if (UI.mode === 'saved') { const L = SAVED || []; if (!L.some((q) => q.id === UI.saved)) UI.saved = L.length ? L[0].id : '';
        return head + `<p class="what">${SAVED == null ? 'Reading your saved strategies…' : L.length ? 'A strategy saved on the tester page, with all its settings, run on the candles of this chart.' : 'Nothing saved yet: save a strategy on the tester page first.'}</p>
          ${fld('Strategy', `<select data-u="saved" aria-label="Which saved strategy to run">${L.length ? L.map((q) => `<option value="${esc(q.id)}"${q.id === UI.saved ? ' selected' : ''}>${esc(q.name)}</option>`).join('') : '<option value="">None saved yet</option>'}</select>`)}</section>`; }
      if (UI.mode === 'sig') { const I = indScripts(); if (!I.some((q) => q.id === UI.sig)) UI.sig = I.length ? I[0].id : '';
        return head + `<p class="what">${esc(ST.RULES.signals.what)} Its inputs are the ones set on the chart (Indicators, open it); the tester only reads the shapes it draws.</p>
          ${fld('Indicator', `<select data-u="sig" aria-label="Which of your indicators gives the setups">${I.length ? I.map((q) => `<option value="${esc(q.id)}"${q.id === UI.sig ? ' selected' : ''}>${esc(q.name)}</option>`).join('') : '<option value="">None saved yet</option>'}</select>`)}
          <div class="g2 bt2"><button type="button" data-sw="sig">Write an indicator</button><button type="button" data-se="sig"${UI.sig ? '' : ' disabled'}>Edit it</button></div></section>${common()}`; }
      return head + `${fld('Entry rule', `<select data-f="rule" aria-label="Entry rule">${Object.keys(ST.RULES).filter((k) => k !== 'signals').map((k) => `<option value="${k}"${k === sp.rule ? ' selected' : ''}>${esc(ST.RULES[k].name)}</option>`).join('')}</select>`)}
        <p class="what">${esc(R.what)}</p><div class="g2">${R.p.map(([k, l, , mn, mx]) => fld(esc(l), num(`step="any" min="${mn}" max="${mx}" data-p="${k}"`, sp.p[k], l))).join('')}</div></section>${common()}`; };
    // the setup in one line, for when it is folded
    const setupLine = () => { const b = [];
      if (UI.mode === 'saved') { const q = (SAVED || []).find((x) => x.id === UI.saved); return 'Saved: ' + (q ? q.name : 'none'); }
      if (UI.mode === 'script') { const q = scripts().find((x) => x.id === UI.script); b.push(q ? q.name : 'My strategy'); } else if (UI.mode === 'sig') { const q = indScripts().find((x) => x.id === UI.sig); b.push(q ? q.name + ' (its setups)' : 'My indicator'); } else { const R = ST.RULES[sp.rule]; b.push(R.name); R.p.forEach(([k, l]) => b.push(l.toLowerCase() + ' ' + sp.p[k])); }
      if (UI.mode !== 'script') b.push({ both: 'both ways', long: 'buys only', short: 'sells only' }[sp.side] || 'both ways'); b.push('stop ' + sp.stopK + ' ATR'); if (UI.mode !== 'script') b.push('target ' + sp.targetR + ' R'); return b.join(' · '); };
    let last = null, show = true, sel = -1;
    // (21 Dec 2026) the account in % against buying and holding the market over the same candles: solid for the rule, dashed for holding
    const mon = (v) => (v == null || !Number.isFinite(v) ? '–' : Math.round(v).toLocaleString('en-GB'));
    const accChart = (A) => { const q = A.curve; if (!q || q.length < 2) return ''; const W = 320, H = 90, PD = 6, n = q[q.length - 1].x || 1, all = q.flatMap((p) => [p.acc, p.bh]), lo = Math.min(0, ...all), hi = Math.max(0, ...all), rg = hi - lo || 1;
      const X = (x) => ((x / n) * W).toFixed(1), Y = (v) => (PD + (H - 2 * PD) - ((v - lo) / rg) * (H - 2 * PD)).toFixed(1);
      return `<div class="eqw"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="eq" role="img" aria-label="Your account ${(A.ret * 100).toFixed(1)}% against buying and holding ${(A.bh * 100).toFixed(1)}%"><line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}"/><polyline points="${q.map((p) => `${X(p.x)},${Y(p.bh)}`).join(' ')}" style="stroke-dasharray:4 3;opacity:.7"/><polyline points="${q.map((p) => `${X(p.x)},${Y(p.acc)}`).join(' ')}"/></svg></div>
        <div class="eqk"><span>Your account (solid) against buying and holding (dashed), in %</span><b class="${A.ret >= A.bh ? 'up' : 'dn'}">${(A.ret * 100 >= 0 ? '+' : '−') + Math.abs(A.ret * 100).toFixed(1)}% · ${(A.bh * 100 >= 0 ? '+' : '−') + Math.abs(A.bh * 100).toFixed(1)}%</b></div>`; };
    const comparison = () => {
      const prior=STRAT_BASELINE, latest=last?.receiptValue, pending=last?.receiptPending;
      if(!prior&&!latest&&!pending)return '';
      const state=latest&&prior&&prior!==latest?C.compareRunReceipts(prior,latest):null;
      const title=receipt=>receipt?esc(receipt.chart.market.toUpperCase()+' · '+receipt.chart.interval+' · '+receipt.chartCandles.count+' candles · '+(receipt.chartCandles.sha256?.slice(0,12)||'no fingerprint')):'—';
      const val=(v,unit,delta=false)=>{
        if(!Number.isFinite(v))return '—';
        const number=unit==='pct'?v*100:v, suffix=unit==='pct'?(delta?' pp':'%'):unit==='R'?' R':'';
        return (delta&&number>0?'+':'')+(unit==='count'?number.toFixed(0):number.toFixed(2))+suffix;
      };
      return `<section class="st-card rc-compare" aria-label="Run comparison">
        <h4 class="gh first">Compare runs</h4>
        ${prior?`<p class="meta"><b>Pinned:</b> ${title(prior)}</p>`:''}
        ${latest?`<p class="meta"><b>Latest:</b> ${title(latest)}</p>`:''}
        <div class="rc-actions">
          ${C.runCanPin(latest)?`<button type="button" class="go2" data-baseline-pin>${prior?'Replace baseline with latest':'Pin latest as baseline'}</button>`:''}
          ${prior?'<button type="button" class="go2" data-baseline-clear>Clear baseline</button>':''}
        </div>
        ${pending?'<p class="meta">Checking the candle fingerprint…</p>':latest&&!C.runCanPin(latest)?'<p class="meta">Pinning needs fingerprinted, closed chart candles and any lower candles used by the magnifier.</p>':''}
        ${state?`<p class="${state.matched?'meta':'warn'}" data-comparison-state>${state.matched?'Same candle inputs and tester execution mode.':'Deltas unavailable. '+esc(state.reasons.join(' '))}</p>
          ${state.settingsChanged?'<p class="meta">Tester settings differ. Strategy source and script inputs are not compared.</p>':''}
          <table class="rc-table"><thead><tr><th scope="col">Metric</th><th scope="col">Baseline</th><th scope="col">Latest</th><th scope="col">Δ</th></tr></thead><tbody>${state.rows.map(row=>`<tr><th scope="row">${row.label}</th><td>${val(row.baseline,row.unit)}</td><td>${val(row.latest,row.unit)}</td><td>${val(row.delta,row.unit,true)}</td></tr>`).join('')}</tbody></table>
          <p class="meta">${!state.sameHoldout?'Holdout split changed or is unavailable. ':''}${!state.allRated?'Some or all executions lack comparable rated R. ':''}${!state.sameAccount?'Account deltas need matching balance and risk assumptions. ':''}These are historical differences, not evidence that a variant will perform better.</p>`
          :prior&&!pending?'<p class="meta">Run a new test to compare with this baseline.</p>':'<p class="meta">Pin this run, change a setting or strategy, then test again.</p>'}
        <p class="meta">One baseline per visit. Source and candle prices are not kept.</p>
      </section>`;
    };
    const refreshComparison=()=>{const el=pop.querySelector('[data-run-compare]');if(el)el.innerHTML=comparison();};
    const tradeList=()=>last?.trades?[...last.trades,...(last.unratedTrades||[])].sort((a,b)=>a.j-b.j||a.t1-b.t1):[];
    const result = () => { if (!last) return '<div class="st-empty"><i class="ei" aria-hidden="true"></i><b>Set it up, then press Run.</b><span>Pine strategies use their own simulated order rules. The result says how far to trust it.</span></div>'; if (last.error) return `<p class="none">${esc(last.error)}</p>`;
      const a = last.stats, i = last.inSample, o = last.outSample, pc = (v) => (v == null ? '–' : Math.round(v * 100) + '%'), sgn = (v, d = 2) => (v == null || !Number.isFinite(v) ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d)), dir = (v) => (v == null ? '' : v > 0 ? 'up' : v < 0 ? 'dn' : '');
      const tone = a.n < 30 ? ['warn', '!', 'Too few trades to say anything'] : a.t == null || Math.abs(a.t) < 2 ? ['neutral', '≈', 'Cannot be told from luck'] : a.t >= 2 ? ['good', '✓', 'Promising, on candles already seen'] : ['bad', '✕', 'Loses after costs'];
      const E = last.equity, W = 320, H = 100, PD = 8; let chart = ''; if (E.length) { const lo = Math.min(0, ...E), hi = Math.max(0, ...E), rg = hi - lo || 1, fxp = (k) => k / Math.max(1, E.length - 1), fy = (v) => (PD + (H - 2 * PD) - (v - lo) / rg * (H - 2 * PD)) / H, X = (k) => (fxp(k) * W).toFixed(1), Y = (v) => (fy(v) * H).toFixed(1), z = Y(0);
        const pts = E.map((v, k) => `${X(k)},${Y(v)}`).join(' '), end = E[E.length - 1];
        chart = `<div class="eqw"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="eq" role="img" aria-label="Running total of the trades in R, ${fx(a.total, 1)} at the end"><defs><linearGradient id="cpEqG" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--au-accent, #2962ff)" stop-opacity=".30"/><stop offset="1" stop-color="var(--au-accent, #2962ff)" stop-opacity="0"/></linearGradient></defs><line x1="0" x2="${W}" y1="${z}" y2="${z}"/><polygon fill="url(#cpEqG)" points="0,${z} ${pts} ${X(E.length - 1)},${z}"/><polyline points="${pts}"/></svg><i class="eqd ${dir(end)}" style="left:${(fxp(E.length - 1) * 100).toFixed(2)}%;top:${(fy(end) * 100).toFixed(2)}%"></i></div>
          <div class="eqk"><span>The trades one after another, in R</span><b class="${dir(a.total)}">${sgn(a.total, 1)} R</b></div>`; }
      const tries = [...TRIES].filter((k) => k.startsWith(last.key)).length, dec = mk(act()).dec, A = last.account, mc = ST.monte(last.trades.map((t) => t.R)), nb = last.nb, d = ST.detail(last.trades), WY = d.why;
      const tile = (l, v, c = '', sub = '') => `<div class="tl2 ${c}"><span>${l}</span><b>${v}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
      const mx = Math.max(0.01, Math.abs(i.mean || 0), Math.abs(o.mean || 0)), bar = (lab, x, n) => `<div class="cb"><span>${lab}<small>${x.n} trades</small></span><div class="cbt"><i class="${dir(x.mean)}" style="--w:${Math.min(50, Math.abs(x.mean || 0) / mx * 50).toFixed(1)}%"></i></div><b class="${dir(x.mean)}">${x.n ? sgn(x.mean) + ' R' : '–'}</b></div>`;
      const srow = (n, x) => `<tr><th scope="row">${n}</th><td>${x.n}</td><td>${pc(x.winRate)}</td><td class="${dir(x.mean)}">${sgn(x.mean)}</td><td class="${dir(x.total)}">${sgn(x.total, 1)}</td><td>${fx(x.pf)}</td><td>${fx(x.maxDD, 1)}</td><td>${fx(x.t)}</td></tr>`;
      const row = (n, x) =>`<tr><th scope="row">${n}</th><td>${x.n}</td><td>${pc(x.winRate)}</td><td class="${dir(x.mean)}">${sgn(x.mean)}</td><td class="${dir(x.total)}">${sgn(x.total, 1)}</td><td>${fx(x.pf)}</td><td>${fx(x.t)}</td></tr>`;
      const all=tradeList(),cash=last.pineTerminal,nativeDD=Number.isFinite(cash?.maxCloseDrawdown)?cash.maxCloseDrawdown:null,intrabarDD=cash?.maxIntrabarDrawdown??null;
      const model=last.scriptFirst
        ? `Pine script fills · ${last.scriptCosts?.commissionType==='none'?'no commission':esc(last.scriptCosts?.commissionType||'commission')+' '+fx(last.scriptCosts?.commissionValue)} · ${last.scriptCosts?.slippageTicks||0} ticks slippage`
        : `a commission of ${last.spec.costPct}% and slippage of ${last.spec.slipPct}% of the stop on each fill`;
      return `<div class="vd ${tone[0]}" role="status"><i class="vi" aria-hidden="true">${tone[1]}</i><div><b>${tone[2]}</b><span>${esc(last.words[0] || '')}</span></div></div>
        <div class="tiles">${tile('Trades', last.scriptFirst?all.length:a.n,'',last.scriptFirst&&all.length!==a.n?a.n+' with initial risk':'')}${tile('Won', pc(a.winRate))}${tile('Avg a trade', sgn(a.mean) + '<em> R</em>', dir(a.mean))}${tile('Profit factor', fx(a.pf))}${tile('t of the avg', fx(a.t))}${tile('Worst fall', fx(a.maxDD, 1) + '<em> R</em>', '', last.account ? (last.account.maxDD * 100).toFixed(1) + '% · ' + mon(last.account.money) : '')}</div>
        <section class="st-card flat">${chart}<p class="meta">${last.name ? esc(last.name) + ' · ' : ''}${last.n} candles, ${day(last.t0)} to ${day(last.t1)} UTC · ${model}${last.skipped ? ` · ${last.skipped} entr${last.skipped === 1 ? 'y' : 'ies'} skipped` : ''}</p></section>
        <section class="st-card"><h4 class="gh first">Does it hold on candles it never saw?</h4><div class="cmpb">${bar('Earlier part', i)}${bar('Last ' + last.spec.oos + '% (unseen)', o)}</div><p class="meta">The average a trade on the earlier candles against the newest ones, which nothing was fitted to. A rule that is only good on the first is fitted to the past.</p></section>
        ${tries > 1 ? `<p class="warn">You have tried ${tries} rule settings on this chart. Try enough and one will look good by luck: a t of 2 turns up by chance about one time in twenty.</p>` : ''}
        <div class="acts3"><label class="ck"><input type="checkbox" data-show${show ? ' checked' : ''}> Trades on the chart</label>${UI.mode === 'script' || nb ? '' : '<button type="button" class="go2" data-nb>Check nearby settings</button>'}${UI.mode === 'rule' && last.spec.rule !== 'signals' ? `<button type="button" class="go2" data-walk${last.walkBusy ? ' disabled' : ''}>${last.walkBusy ? 'Walking forward…' : 'Walk forward'}</button>` : ''}${window.CPRobust && !last.stress ? '<button type="button" class="go2" data-stress>Stress test</button>' : ''}<button type="button" class="go2" data-csv>Download the trades (CSV)</button>${last.receipt ? '<button type="button" class="go2" data-receipt>Download run receipt (JSON)</button>' : ''}</div>${window.CPRobust ? window.CPRobust.view(last.stress) : ''}${window.CPP ? window.CPP.walkView(last.walk, last.walkBars) : ''}
        <details class="sec"><summary>More numbers</summary><table class="st cmp"><thead><tr><th>Part of the candles</th><th>Trades</th><th>Won</th><th>Avg R</th><th>Total R</th><th>PF</th><th>t</th></tr></thead><tbody>${row('All', a)}${row('Earlier part', i)}${row('Last ' + last.spec.oos + '% (unseen)', o)}</tbody></table>
          <table class="st cmp side"><thead><tr><th>Side</th><th>Trades</th><th>Won</th><th>Avg R</th><th>Total R</th><th>PF</th><th>Worst fall R</th><th>t</th></tr></thead><tbody>${srow('Buys', d.sides.long)}${srow('Sells', d.sides.short)}${srow('All', d.sides.all)}</tbody></table>
          <table class="st det"><tbody><tr><th scope="row">A win / a loss</th><td>${sgn(d.avgWin)} R</td><td>${sgn(d.avgLoss)} R</td></tr>
          <tr><th scope="row">Largest win / loss</th><td>${sgn(d.best)} R</td><td>${sgn(d.worst)} R</td></tr>
          <tr><th scope="row">Expectancy a trade</th><td>${sgn(d.expectancy)} R</td><td>Sharpe per trade ${fx(d.sharpe)}</td></tr>
          <tr><th scope="row">Candles held</th><td>winners ${fx(d.barsWin, 1)}</td><td>losers ${fx(d.barsLoss, 1)}</td></tr>
          <tr><th scope="row">Longest run of losses</th><td>${d.worstRun}</td><td>${['target', 'stop', 'trail', 'breakeven', 'time', 'end', 'signal'].filter((k) => WY[k]).map((k) => WY[k] + ' ' + k).join(', ')}</td></tr>${window.CPRobust ? window.CPRobust.riskRows(last.trades) : ''}</tbody></table></details>
        <details class="sec"><summary>As an account${A ? `<small>${sgn(A.ret * 100, 1)}% · worst fall ${(A.maxDD * 100).toFixed(1)}%</small>` : ''}</summary>${A ? `<p class="meta">${last.scriptFirst?'Realised return on closed trades':'Risking '+A.riskPct+'% of an account on every trade'}: ${sgn(A.ret * 100, 1)}% over these candles, worst realised fall from a peak ${(A.maxDD * 100).toFixed(1)}%.${nativeDD==null?'':' Marked drawdown at candle closes: '+mon(nativeDD)+'.'}${intrabarDD==null?'':' Estimated intrabar drawdown from the realised peak: '+mon(intrabarDD)+'.'}</p>${accChart(A)}<p class="meta">Buying and holding over the same candles: ${sgn(A.bh * 100, 1)}%. The worst fall from a peak is ${mon(A.money)} of a ${mon(A.startBal)} account.</p>` : ''}${mc ? `<p class="meta">The same trades in another order would typically fall ${fx(mc.ddMid, 1)} R from a peak, and one time in twenty ${fx(mc.ddBad, 1)} R or more (${mc.runs} shuffles). Plan for the bad one, not the typical one.</p>` : '<p class="meta">Too few trades to shuffle.</p>'}</details>
        ${nb ? `<details class="sec" open><summary>Nearby settings<small>${nb.good} of ${nb.of} still make money</small></summary><table class="st nb"><thead><tr><th>Setting next to yours</th><th>Trades</th><th>Avg R</th><th>t</th></tr></thead><tbody>${nb.rows.map((r) => `<tr><th scope="row">${esc(r.label)}</th><td>${r.n}</td><td class="${r.mean > 0 ? 'up' : 'dn'}">${fx(r.mean)}</td><td>${fx(r.t)}</td></tr>`).join('')}</tbody></table>
          <p class="${nb.of && nb.good / nb.of < 0.5 ? 'warn' : 'meta'}">${nb.of && nb.good / nb.of < 0.5 ? 'A result that only works at exactly these numbers is most likely luck.' : 'A result that survives small changes is more believable than one that does not, but it is still candles already seen.'}</p></details>` : ''}
        <details class="sec" open><summary>All ${all.length} closed trades<small>select one to see it on the chart</small></summary><div class="tl" role="list">${all.map((t, k) => `<button type="button" role="listitem" data-tr="${k}"${k === sel ? ' aria-pressed="true"' : ''}><b class="bd ${t.dir > 0 ? 'up' : 'dn'}">${t.dir > 0 ? 'Buy' : 'Sell'}</b><span class="tm"><span>${C.fmtPx(t.entry, dec)} → ${C.fmtPx(t.exit, dec)}<i class="why">${t.why}</i></span><small>${day(t.t0)}${t.stop != null ? ` · stop ${C.fmtPx(t.stop, dec)}${t.target != null ? ', target ' + C.fmtPx(t.target, dec) : ''}` : ''}${t.read ? `<br>${esc(t.read)}` : ''}</small></span><b class="rc ${t.R > 0 ? 'up' : 'dn'}">${t.R==null?'R unavailable':(t.R>0?'+':'−')+Math.abs(t.R).toFixed(2)+' R'}</b></button>`).reverse().join('')}</div></details>
        <details class="sec"><summary>What the numbers can and cannot say</summary><ul class="words">${last.words.map((w) => `<li>${esc(w)}</li>`).join('')}</ul></details>`; };
    // the trades on the chart (15 Dec 2026): an arrow at each entry and a dot at each exit with its result, a dashed line from the entry to the exit (green a win,
    // red a loss), and for the trade picked in the list its stop and target as lines. The newest 150 trades; the last 40 carry their price and result in words.
    const clearLines = (c) => { for (const k of ['stLn', 'stSel']) { for (const l of c[k] || []) { try { c.chart.removeSeries(l); } catch (e) {} } c[k] = []; } };
    const line = (c, pts, col, style, w) => { try { const l = c.chart.addSeries(LW.LineSeries, { color: col, lineWidth: w || 1, lineStyle: style, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }); l.setData(pts); return l; } catch (e) { return null; } };
    const marks = () => { const c = act(); if (!c) return; try { if (!c.stMk) c.stMk = LW.createSeriesMarkers(c.series, []); } catch (e) { return; }
      clearLines(c); const B = shown(c), up = hexOf(LK.up), dn = hexOf(LK.dn), M = [], dec = mk(c).dec;
      if (show && last && last.trades) { const all=tradeList(),T=all.slice(-150),tail = T.length - 40;
        T.forEach((t, q) => { if (!B[t.i] || !B[t.j]) return; const w=q>=tail,gain=t.R??(t.dir*(t.exit-t.entry)), tx = (v) => C.fmtPx(v, dec);
          M.push({ time: B[t.i].time + tzOf(c), position: t.dir > 0 ? 'belowBar' : 'aboveBar', color: t.dir > 0 ? up : dn, shape: t.dir > 0 ? 'arrowUp' : 'arrowDown', text: w ? (t.dir > 0 ? 'Buy ' : 'Sell ') + tx(t.entry) : '' });
          M.push({ time: B[t.j].time + tzOf(c), position: 'inBar', color:gain>0?up:dn,shape:'circle',text:w?(t.R==null?'Sim exit':(t.R>0?'+':'−')+Math.abs(t.R).toFixed(1)+'R'):'' });
          if (t.j > t.i) { const l = line(c, [{ time: B[t.i].time + tzOf(c), value: t.entry }, { time: B[t.j].time + tzOf(c), value: t.exit }], gain>0?up:dn,2,1); if (l) c.stLn.push(l); } });
        const t = sel>=0?all[sel]:null;   // the one picked: its stop and target over the candles it lived through
        if (t && B[t.i] && B[t.j]) { const t0 = B[t.i].time + tzOf(c), t1 = B[Math.max(t.j, t.i + 1)] ? B[Math.max(t.j, t.i + 1)].time + tzOf(c) : B[t.j].time + tzOf(c) + 1, add = (v, col, st) => { const l = line(c, [{ time: t0, value: v }, { time: t1, value: v }], col, st, 2); if (l) c.stSel.push(l); };
          add(t.entry, hexOf(LK.accent || LK.up), 0); if (t.stop != null) add(t.stop, dn, 1); if (t.target != null) add(t.target, up, 1); } }
      M.sort((x, y) => x.time - y.time); try { c.stMk.setMarkers(M); } catch (e) {} };
    // more history for a long test: the chart loads older candles the way scrolling left does, up to the number asked (a thousand a read)
    // the picked trade is put on the left of the chart, clear of the panel
    const focusTrade = (k) => { const c = act(), t=tradeList()[k], B = c && shown(c); if (!t || !B || !B[t.i]) return; sel = k; show = true; marks();
      const from = Math.max(0, t.i - 15), to = Math.min(B.length - 1, t.j + Math.max(60, (t.j - t.i) * 6)); try { c.chart.timeScale().setVisibleRange({ from: B[from].time + tzOf(c), to: B[to].time + tzOf(c) }); } catch (e) {} };
    const paint = () => { const c = act();
      pop.innerHTML = `<div class="st-top"><i class="ti" aria-hidden="true"></i><div><h3>Strategy tester</h3><small>Test a rule on the candles of this chart</small></div><span class="chip">${esc(mk(c).label)} · ${esc(tfOf(c).l)}</span></div>
        <details class="st-setup"${UI.setupOpen !== false ? ' open' : ''}><summary><b>Setup</b><em>${esc(setupLine())}</em></summary>${fields()}</details>
        <div class="out" aria-live="polite"><div data-run-compare>${comparison()}</div><div data-run-result>${result()}</div></div>
        <p class="fine">A test on candles already seen is not an edge. It shows what a rule would have done here, after modeled costs. Pine scripts can omit protective stops.</p>
        <div class="st-foot"><button type="button" class="go" data-run>Run the test</button></div>`; };
    if (pop.stT) pop.removeEventListener('toggle', pop.stT, true); pop.stT = (e) => { if (e.target.classList && e.target.classList.contains('st-setup')) UI.setupOpen = e.target.open; }; pop.addEventListener('toggle', pop.stT, true);
    openPop('', anchor, 'menu strat'); paint(); if (readLibrary) refreshAccountPine();

    const read = () => { const rf = pop.querySelector('[data-f="rule"]'), o = { rule: rf ? rf.value : sp.rule, p: rf ? {} : Object.assign({}, sp.p) }; pop.querySelectorAll('[data-p]').forEach((i) => { o.p[i.dataset.p] = i.value; }); pop.querySelectorAll('[data-f]').forEach((i) => { if (i.dataset.f !== 'rule') o[i.dataset.f] = i.value; }); return o; };
    pop.chartSettingsSnapshot=()=>ST.cleanSpec(read());
    pop.onchange = (e) => { const t = e.target; if (t.matches('[data-pine-point],[data-pine-tick]')) {
      const value=Number(t.value),key=pineContractKey(act()),settings=t.hasAttribute('data-pine-tick')?chartPineTicks:pinePointValues;
      if(Number.isFinite(value)&&value>0)settings[key]=value;
      else{delete settings[key];t.value='';}
      CELLS.forEach(c=>{if(c.i<S.n&&c.bars.length&&mk(c).k===key){inds(c);legend(c,null);}});
      last = null; pop.querySelector('[data-run-result]').innerHTML = result(); refreshComparison(); return;
    } if (t.matches('[data-u]')) { UI[t.dataset.u] = t.value; if (t.dataset.u === 'mode') { if (t.value === 'sig') sp.rule = 'signals'; else if (sp.rule === 'signals') { sp.rule = 'cross'; sp.p = ST.defaults('cross'); } } last = null; const keep = pop.scrollTop; paint(); pop.scrollTop = keep; return; } if (t.matches('[data-show]')) { show = t.checked; marks(); return; } if (!t.matches('[data-f],[data-p]')) return; const was = sp.rule, n = read(); if (n.rule !== was) n.p = {}; STRAT = Object.assign(sp, ST.cleanSpec(n)); if (n.rule !== was) { const keep = pop.scrollTop; paint(); pop.scrollTop = keep; } };
    pop.onclick = async (e) => { if(e.target.closest('[data-pine-refresh]')){await refreshAccountPine();return;} const sgb = e.target.closest('[data-seg]'), stb = e.target.closest('[data-step]');
      if (stb) { const inp = stb.parentNode.querySelector('input'); if (inp) { const stp = parseFloat(inp.step) || 1, mn = inp.min === '' ? -Infinity : +inp.min, mxv = inp.max === '' ? Infinity : +inp.max, dc = (String(inp.step).split('.')[1] || '').length; let v = (parseFloat(inp.value) || 0) + (+stb.dataset.step) * stp; v = Math.min(mxv, Math.max(mn, v)); inp.value = v.toFixed(Math.max(dc, 0)).replace(/\.0+$/, ''); inp.dispatchEvent(new Event('change', { bubbles: true })); } return; }
      if (sgb) { const nm = sgb.dataset.seg, v = sgb.dataset.v;
        if (nm === 'side') { sp.side = v; const h = pop.querySelector('input[data-f="side"]'); if (h) h.value = v; pop.querySelectorAll('[data-seg="side"]').forEach((b) => b.setAttribute('aria-checked', String(b === sgb))); return; }
        UI[nm] = nm === 'hist' ? +v : v; if (nm === 'mode') { if (v === 'sig') sp.rule = 'signals'; else if (sp.rule === 'signals') { sp.rule = 'cross'; sp.p = ST.defaults('cross'); } last = null; } const keep = pop.scrollTop; paint(); pop.scrollTop = keep; return; }
      if(e.target.closest('[data-baseline-pin]')&&C.runCanPin(last?.receiptValue)){
        STRAT_BASELINE=last.receiptValue;refreshComparison();
        pop.querySelector('[data-baseline-clear]')?.focus();return;
      }
      if(e.target.closest('[data-baseline-clear]')){
        STRAT_BASELINE=null;refreshComparison();
        (pop.querySelector('[data-baseline-pin]')||pop.querySelector('[data-run]'))?.focus();return;
      }
      const receiptButton = e.target.closest('[data-receipt]'), receipt = last?.receipt;
      if (receiptButton && receipt) {
        receiptButton.disabled = true;
        try {
          const value = await receipt;
          if (!value) { note('Run receipt unavailable. Run the test again.'); return; }
          if (last?.receipt !== receipt || pop.hidden || !receiptButton.isConnected) return;
          saveFile(JSON.stringify(value, null, 2) + '\n', 'charts-pro-run-receipt.json', 'application/json');
        } finally { receiptButton.disabled = false; }
        return;
      }
      if (e.target.closest('[data-walk]') && last && !last.error && !last.walkBusy) { const R = last, c = act(), out = () => { if (last === R && !pop.hidden && pop.chartBacktest === runHistorical) { const y = pop.scrollTop; pop.querySelector('[data-run-result]').innerHTML = result(); pop.scrollTop = y; } }; if (R.key !== S.cells[c.i].k + '|' + S.cells[c.i].tf + '|') { note('Run the test on this chart first.'); return; } R.walkBusy = true; out(); loadHistory(c, 5000).then(() => { if (R.key !== S.cells[c.i].k + '|' + S.cells[c.i].tf + '|') return { error: 'The chart changed. Run the test again.' }; R.walkBars = shown(c).slice(-20000); return window.CPP.walk(R.walkBars, R.spec); }).catch(() => ({ error: 'The check could not run. Try again.' })).then((w) => { R.walkBusy = false; R.walk = w; out(); }); return; }
      // the stress test and the repaint check (assets/cp-robust.js), on the candles the test itself used
      if (e.target.closest('[data-stress]') && last && !last.error && !last.stress && window.CPRobust) { const R = last, B = R.usedBars, RB = window.CPRobust; try { R.stress = RB.stress(B, R, ST);
          if (!R.stress.error) R.stress.repaint = R.noAgain ? { error: R.noAgain } : R.againT ? RB.repaintTrades(B, R.trades, R.againT) : R.spec.rule !== 'signals' ? RB.repaint(B, ST.RULES[R.spec.rule].sig(B, R.spec.p), (b) => ST.RULES[R.spec.rule].sig(b, R.spec.p)) : R.again && R.sigs ? RB.repaint(B, R.sigs, R.again, 6) : { error: 'not available for this kind of rule.' }; } catch (er) { R.stress = R.stress && R.stress.rows ? Object.assign(R.stress, { repaint: { error: 'could not run.' } }) : { error: 'The stress test could not run on this result.' }; }
        const y = pop.scrollTop; pop.querySelector('[data-run-result]').innerHTML = result(); pop.scrollTop = y; pop.querySelector('[data-stress-view] summary')?.focus(); return; }
      const nbb = e.target.closest('[data-nb]'), csv = e.target.closest('[data-csv]'); if (csv && last && last.trades) { const q = (v) => String(v), rows = ['side,entry time (UTC),entry,stop,target,exit time (UTC),exit,how it ended,gross R,R after costs and slippage,how the rule read the chart'].concat(last.trades.map((t) => [t.dir > 0 ? 'buy' : 'sell', day(t.t0), t.entry, t.stop == null ? '' : t.stop, t.target == null ? '' : t.target, day(t.t1), t.exit, t.why, (t.gross || 0).toFixed(3), t.R.toFixed(3), '"' + String(t.read || '').replace(/"/g, '""') + '"'].map(q).join(','))); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.join('\n') + '\n'], { type: 'text/csv' })); a.download = 'strategy-test-trades.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); return; }
      if (nbb && last && !last.error) { const c = act(), B = shown(c), keep = pop.scrollTop; try { last.nb = ST.neighbours(B, Object.assign({}, STRAT, UI.mode === 'sig' ? { rule: 'signals' } : {}), last.sigs); last.nb.rows.forEach((r) => TRIES.add(last.key + 'nb|' + r.label)); } catch (er) { last.nb = { rows: [], good: 0, of: 0 }; } paint(); pop.scrollTop = keep; return; }
      const tr = e.target.closest('[data-tr]'); if (tr) { focusTrade(+tr.dataset.tr); pop.querySelectorAll('[data-tr]').forEach((b) => b.setAttribute('aria-pressed', String(b === tr))); return; } if (e.target.closest('[data-sw]') || e.target.closest('[data-se]')) { if (!window.CPS) return; const ed = e.target.closest('[data-se]'), sg = (ed || e.target.closest('[data-sw]')).dataset[ed ? 'se' : 'sw'] === 'sig'; closePop(); window.CPS.edit(ed ? (sg ? UI.sig : UI.script) : null, shown(act()), (rec) => { if (sg) { UI.mode = 'sig'; UI.sig = rec.id; sp.rule = 'signals'; } else if (isStrat(rec)) { UI.mode = 'script'; UI.script = rec.id; } openStrat(anchor); }, tfOf(act()).sec); return; } if (!e.target.closest('[data-run]')) return; await runHistorical(); };
    async function runHistorical(reviewStillCurrent) {
      if (STRAT_BUSY || pop.hidden || !pop.classList.contains('strat') || pop.chartBacktest !== runHistorical) return null;
      STRAT_BUSY = true;
      try {
        const modeAtStart = UI.mode, c = act(), runMarket = S.cells[c.i].k, runFrame = S.cells[c.i].tf; STRAT = Object.assign(sp, ST.cleanSpec(read())); let r, sid = ''; const go = pop.querySelector('[data-run]'); if (+UI.hist > shown(c).length) { if (go) { go.disabled = true; go.textContent = 'Loading more history…'; } await loadHistory(c, +UI.hist); if (go) { go.disabled = false; } } if (S.act !== c.i || S.cells[c.i].k !== runMarket || S.cells[c.i].tf !== runFrame || UI.mode !== modeAtStart ||
          pop.hidden || !pop.classList.contains('strat') || pop.chartBacktest !== runHistorical) return null;
      if(reviewStillCurrent&&!reviewStillCurrent())throw Error('Chart, replay position or setup changed while loading history. Prepare the backtest again.');
      let B = shown(c), lowerForReceipt = null; const wasReplay = !!c.replay, runTime = new Date();
      const evidence = { runAtUtc: runTime.toISOString(), market: runMarket, interval: runFrame,
        frameSeconds: tfOf(c).sec, feed: C.CRYPTO.has(runMarket) ? 'Kraken via AureumDesk' : 'AureumDesk chart candle service',
        replay: wasReplay, mode: modeAtStart };
      if (UI.mode === 'script') { let sc = window.CPS && window.CPS.get(UI.script); const shared=sharedSelection(); if(shared)sc=shared; if (!sc || !window.MS_SCRIPT) { last = { error: 'Pick one of your strategies first, or write one.' }; paint(); return; } sid = 'script:' + sc.id + ':' + sc.at + '|';
        try {
          const base=tfOf(c).sec, selected=pop.querySelector('[data-u="magnifier"]')?.value||'', scriptId=UI.script;
          const frame=magnifierFrames(runMarket,base).find(x=>x.id===selected), key=pineContractKey(c),point=pinePointValues[key],tickSize=chartPineTicks[key],setup=JSON.stringify(STRAT);
          const effectiveSource=()=>sharedSelection()?.code||(window.CPS&&window.CPS.get(UI.script)?.code);
          const current=()=>S.act===c.i&&S.cells[c.i].k===runMarket&&S.cells[c.i].tf===runFrame&&!!c.replay===wasReplay&&
            UI.mode===modeAtStart&&UI.script===scriptId&&effectiveSource()===sc.code&&pinePointValues[key]===point&&chartPineTicks[key]===tickSize&&JSON.stringify(STRAT)===setup&&
            !pop.hidden&&pop.classList.contains('strat')&&pop.chartBacktest===runHistorical&&(pop.querySelector('[data-u="magnifier"]')?.value||'')===selected;
          const options={atrN:14,stopK:STRAT.stopK,maxBars:STRAT.maxBars,mintick:sc.lang==='pine'?tickSize:Math.pow(10,-mk(c).dec),pointValue:point};
          if(sc.lang==='pine'){await window.CPS?.stock?.(sc.code);if(!current())return null;Object.assign(options,{market:runMarket,open:true,librarySources:window.CPS?.libraries?.(sc.code)});if(window.CPS?.rows){options.rows=await window.CPS.rows(sc,B,base,options);if(!current())return null;}}
          Object.assign(evidence, {language: sc.lang, minTick: options.mintick, pointValue: point});
          if(selected){
            if(!frame||sc.lang!=='pine')throw Error('Choose a supported lower timeframe for this Pine strategy.');
            B=B.filter(row=>row.time+base<=Math.floor(Date.now()/1000));
            if(go){go.disabled=true;go.textContent='Loading Bar Magnifier candles…';}
            const magnifierBars=await chartMagnifier(runMarket,frame,base,B,current).catch(e=>{if(current())throw e;return null;});if(!current()||!magnifierBars)return null;
            Object.assign(options,{magnifierSec:frame.sec,magnifierBars,executionModel:'tradingview-ohlc'});
            evidence.lowerInterval = selected; lowerForReceipt = magnifierBars;
          }
          const data=C.runChartStrategy(window.MS_SCRIPT,window.AstraeaHTF,sc,B,base,options);
          if(selected&&!data.notes?.some(note=>note.startsWith('Historical lower-candle broker replay')))throw Error('This Pine strategy disables Bar Magnifier. Set use_bar_magnifier=true or remove the false declaration.');
          r=ST.fromScript(B,STRAT,data);r.name=sc.name;r.script=1;if(selected||Object.keys(options.rows||{}).length)r.noAgain='not available for a script that reads another timeframe.';else r.againT=(b)=>ST.fromScript(b,r.spec,C.runChartStrategy(window.MS_SCRIPT,window.AstraeaHTF,sc,b,base,options)).trades;r.pineTerminal=data.strategy?.terminal||null; if(selected){r.name+=' · Bar Magnifier '+selected;sid+='magnifier:'+selected+'|';}
        } catch (er) { last = { error: String((er && er.message) || er) }; paint(); return; } } else if (UI.mode === 'sig') { const sc = window.CPS && window.CPS.get(UI.sig); if (!sc || !window.MS_SCRIPT) { last = { error: 'Pick one of your indicators first, or write one.' }; paint(); return; }
        evidence.language = sc.lang; const placed = S.ind.find((x) => x.sid === sc.id && x.in), over = placed ? placed.in : null; sid = 'sig:' + sc.id + ':' + sc.at + ':' + JSON.stringify(over) + '|';
        try { if (sc.lang === 'python') { if (!window.CPPY) throw new Error('The Python runner did not load. Reload the page.'); const go2 = pop.querySelector('[data-run]'); if (go2) go2.textContent = 'Running your Python…'; const sg2 = await window.CPPY.run(sc.code, B.map((b) => ({ time: b.time, open: b.open, high: b.high, low: b.low, close: b.close }))); r = ST.run(B, Object.assign({}, STRAT, { rule: 'signals' }), sg2); r.sigs = sg2; r.name = sc.name; } else {
          if (sc.lang === 'pine') await window.CPS.stock?.(sc.code);
          const sigOpt = sc.lang === 'pine' ? { open: true, market: runMarket, librarySources: window.CPS.libraries?.(sc.code), ...(over ? { inputs: over } : {}) } : over ? { inputs: over } : undefined; if (sigOpt?.open && window.CPS?.rows) sigOpt.rows = await window.CPS.rows(sc, B, tfOf(c).sec, sigOpt);
          const res = C.runChartStrategy(window.MS_SCRIPT, window.AstraeaHTF, sc, B, tfOf(c).sec, sigOpt), sg = ST.signalsOf(B, res.plots), sec0 = tfOf(c).sec; r = ST.run(B, Object.assign({}, STRAT, { rule: 'signals' }), sg); r.sigs = sg; if (Object.keys(sigOpt?.rows || {}).length) r.noAgain = 'not available for an indicator that reads another timeframe.'; else r.again = (b) => ST.signalsOf(b, C.runChartStrategy(window.MS_SCRIPT, window.AstraeaHTF, sc, b, sec0, sigOpt).plots); r.name = sc.name; if (!r.error && !r.trades.length && !sg.some(Boolean)) r.error = 'This indicator draws no buy or sell shape on these candles (a plotshape under or over a candle, or a plot titled buy / sell). Add one, then run again.'; } } catch (er) { last = { error: String((er && er.message) || er) }; paint(); return; } } else if (UI.mode === 'saved') { const q = (SAVED || []).find((x) => x.id === UI.saved); if (!q) { last = { error: 'Pick a saved strategy, or save one on the tester page first.' }; paint(); return; } sid = 'saved:' + q.id + ':' + q.at + '|';
        try { const sp0 = q.spec || {}; if (sp0.rule === 'py') { evidence.language = 'python'; if (!window.CPPY) throw new Error('The Python runner did not load. Reload the page.'); const sg3 = await window.CPPY.run(sp0.py || '', B.map((b) => ({ time: b.time, open: b.open, high: b.high, low: b.low, close: b.close }))); r = ST.run(B, Object.assign({}, sp0, { rule: 'signals' }), sg3); r.sigs = sg3; } else r = ST.run(B, sp0); r.name = q.name; } catch (er) { last = { error: String((er && er.message) || er) }; paint(); return; } } else r = ST.run(B, STRAT);
      if (!r.error) { r.usedBars = B; r.n = B.length; r.t0 = B[0].time; r.t1 = B[B.length - 1].time; r.key = runMarket + '|' + runFrame + '|'; TRIES.add(r.key + sid + JSON.stringify(STRAT));
        evidence.openCandleMayBeIncluded = (r.t1 + evidence.frameSeconds) * 1000 > runTime.getTime();
        r.receipt = C.runReceipt(r, B, evidence, lowerForReceipt).catch(() => null);
        r.receiptPending=true;
        r.receipt.then(value=>{
          r.receiptPending=false;r.receiptValue=value;
          if(last===r&&!pop.hidden&&pop.chartBacktest===runHistorical)refreshComparison();
        });
        if (S.cells[c.i].k === runMarket && S.cells[c.i].tf === runFrame && wasReplay === !!c.replay) {
          COMPANION_CHART_RESULTS.set(c.i, {market:runMarket,frame:runFrame,replay:wasReplay,n:r.n,t0:r.t0,t1:r.t1,
            trades:r.trades.length,winRate:r.stats?.winRate,total:r.stats?.total,outTrades:r.outSample?.n,outMean:r.outSample?.mean});
        } } sel = -1; last = r; if (!r.error) UI.setupOpen = false; paint(); marks(); const o = pop.querySelector('.out'); if (o && !r.error) { try { o.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (er) {} }
        return r;
      } finally { STRAT_BUSY = false; const button=pop.chartBacktest===runHistorical&&pop.querySelector('[data-run]'); if(button){button.disabled=false;button.textContent='Run the test';} }
    }
    pop.chartBacktest = runHistorical;
  }
  // ---- market phase (4 Dec 2026, step 1c): the Desk's phase reader (assets/ms-phase.js, window.MS_PHASE, a copy of the research
  // reader) on the active chart's market: D1, H4, H1 and M15 with the storyline on the timeframe below, from closed candles only.
  // A reading of structure, not a tested rule; nothing stored, nothing traded.
  async function openPhase(anchor) {
    onCandles(act());
    const P = window.MS_PHASE, c = act(), k = S.cells[S.act].k, m = mk(c), fmt = (v) => (v == null ? '—' : C.fmtPx(v, m.dec));
    const head = `<h3>Market phase · ${esc(m.label)}${c.replay ? ' · at the replay candle' : ''}</h3>`;
    openPop(head + '<p class="none">Reading the D1, H4, H1, M15 and M5 candles…</p>', anchor, 'menu phase'); if (!P) { pop.innerHTML = head + '<p class="none">The phase reader is still loading. Try again in a moment.</p>'; return; }
    const SEC = { '1d': 86400, '4h': 14400, '1h': 3600, '15m': 900, '5m': 300 }, V = c.replay ? shown(c) : null, now = V ? V[V.length - 1].time + tfOf(c).sec : Date.now() / 1000, B = {};
    // in a replay: the candles up to the replay's, not today's (23 Dec 2026)
    const q = (tf) => (V && !C.CRYPTO.has(k) ? `from=${Math.floor(now - 640 * SEC[tf])}&to=${Math.floor(now)}` : 'n=400');
    try { await Promise.all(Object.keys(SEC).map(async (tf) => { B[tf] = P.fromChart(await bars(k, tf, q(tf)), SEC[tf], 0, now); })); } catch (e) { if (!pop.hidden) pop.innerHTML = head + '<p class="none">The candles could not be read. Try again in a moment.</p>'; return; }
    if (pop.hidden || !pop.classList.contains('phase') || S.cells[S.act].k !== k) return;
    let R = null; try { R = P.TFS.every((t) => B[t].length >= 8) ? P.readPhase(B, now) : null; } catch (e) { R = null; }
    if (!R) { pop.innerHTML = head + '<p class="none">Not enough closed candles on this market yet.</p>'; return; }
    const ST = { move: 'Move', pullback: 'Pullback', continuation: 'Continuation', range: 'Range' }, SP = { BO: 'BO only', VR: 'VR', CF: 'CF' };
    const rows = P.TFS.map((t) => { const x = R.tf[t], s = x.story, lv = s.cf ? s.cf.level : s.vr ? s.vr.level : null;
      return `<tr><th scope="row">${P.NAME[t]}</th><td class="${x.side > 0 ? 'up' : x.side < 0 ? 'dn' : ''}">${x.side > 0 ? '▲ Up' : x.side < 0 ? '▼ Down' : 'No side'}${x.side && !x.confirmed ? `<small>${x.failedChoCh ? 'a ChoCh against it failed' : 'ChoCh only'}</small>` : ''}</td>`
        + `<td>${esc(ST[x.stage] || x.stage)}<small>read on ${esc(x.belowRead)}</small></td>`
        + `<td>${x.pos == null ? '—' : Math.round(x.pos * 100) + '% of the leg'}${x.half != null ? `<small>50% of the ${x.rangeUsed === 'internal' ? 'internal' : 'external'} range: ${fmt(x.half)}</small>` : ''}</td>`
        + `<td>${s.step === 'none' ? '—' : esc(s.tf + ' ' + (SP[s.step] || s.step))}${lv != null ? `<small>${s.cf ? 'CF' : 'VR'} level ${fmt(lv)}</small>` : ''}</td></tr>`; }).join('');
    pop.innerHTML = head + `<p class="ph-one">${R.agree.all ? 'All four ' + (R.tf['1d'].side > 0 ? 'up' : 'down') : esc(R.summary)}</p><div class="ph-w"><table><thead><tr><th></th><th scope="col">Side</th><th scope="col">Stage</th><th scope="col">In its range</th><th scope="col">Storyline below</th></tr></thead><tbody>${rows}</tbody></table></div><p class="none">Closed candles only. A reading of structure, not a tested rule, and not advice.</p>`;
  }
  // ---- a picture of the active chart, with its drawings ----
  //      drawn again at up to 8K (assets/cp-hires.js, 22 Dec 2026), never the screen's pixels enlarged
  function photo(c, k) {
    const m = mk(c), B = shown(c), b = B[B.length - 1], p = B.length > 1 ? B[B.length - 2].close : b.open, ch = b.close - p, f = (v) => C.fmtPx(v, m.dec), w = c.host.clientWidth, h = c.host.clientHeight, copy = (v) => { const q = document.createElement('canvas'); if (!v || !v.width) return null; q.width = v.width; q.height = v.height; q.getContext('2d').drawImage(v, 0, 0); return q; };
    const val = (v, j) => rowVal(v, j, f), j = B.length - 1, nm = rowName;
    let P = []; try { P = c.chart.panes(); } catch (e) {} let y = 0; const tops = P.map((q) => { const t = y; y += q.getHeight() + 1; return t; });
    c.shooting = true; if (window.MSDraw && window.MSDraw.unselect) window.MSDraw.unselect();
    try {
      let T = []; const tags = () => { let at = 1e9; T = (c.lvT || []).map((q) => ({ t: q.t + ' ' + f(q.price), y: c.series.priceToCoordinate(q.price), right: w - c.chart.priceScale('right').width() - 2 })).filter((q) => q.y != null && q.y > 18 && q.y < paneH(c)).sort((a, b) => b.y - a.y).map((q) => { q.y = Math.min(q.y, at - 15); at = q.y; return q; }); };   // from the lowest up, never on each other
      const layers = window.MXHires.at(c.chart, c.host, k, () => { margins(c); tagPaint(c); const g = c.chart.takeScreenshot(); const under = S.sess || S.brk || c.fills || c.tpo; if (under) sessPaint(c); tags(); const a = under ? copy(c.sessCv) : null; if (window.MSDraw) window.MSDraw.unselect(); return [a, g, window.MSDraw && window.MSDraw.saved(m.k).length ? copy(c.host.querySelector('.ms-dr-cv')) : null]; });
      return window.MXPicture.card({ w, h, k, look: { bg: LK.bg, ink: LK.ink, dim: LK.faint, line: LK.line }, label: m.label, name: m.name, tf: tfOf(c).l, ohlc: [['O', f(b.open)], ['H', f(b.high)], ['L', f(b.low)], ['C', f(b.close)]],
        change: { t: `${ch >= 0 ? '+' : '−'}${f(Math.abs(ch))} (${ch >= 0 ? '+' : '−'}${Math.abs(p ? ch / p * 100 : 0).toFixed(2)}%)`, c: ch >= 0 ? LK.up : LK.dn }, layers,
        inds: c.rows.filter((r) => !r.pane).map((r) => [{ t: nm(r) }, ...rowSeen(r).map((v) => ({ t: val(v, j), c: v.color }))]), panes: c.rows.filter((r) => r.pane && tops[r.pane] != null).map((r) => ({ y: tops[r.pane], t: nm(r) + ' ' + rowSeen(r).map((v) => val(v, j)).join(' ') })),
        tags: T });
    } finally { c.shooting = false; margins(c); if (window.MSDraw) window.MSDraw.unselect(); sessPaint(c); tagPaint(c); }
  }
  // an iPhone or iPad holds 16.7 million pixels in one canvas, other phones more, a computer an 8K sheet easily
  const APPLE = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform || '') && navigator.maxTouchPoints > 1);
  let PICK = 7680;   // 8K unless the member picks 4K (this visit)
  function picture(all, long) {
    const L = all ? CELLS.filter((c) => c.i < S.n && c.bars.length && c.host.clientWidth) : [act()], R = L.map((c) => c.host.getBoundingClientRect()), W = all ? Math.max(...R.map((r) => r.right)) - Math.min(...R.map((r) => r.left)) : R[0].width, H = all ? Math.max(...R.map((r) => r.bottom)) - Math.min(...R.map((r) => r.top)) : R[0].height;
    const k = window.MXHires.scaleFor(W, H + 90 * (all ? 2 : 1), window.devicePixelRatio, APPLE ? 16e6 : matchMedia('(pointer: coarse)').matches ? 32e6 : 80e6, long), z = act(), zone = tzOf(z), when = new Date((Date.now() / 1000 + zone) * 1000).toISOString().slice(0, 16).replace('T', ' ');
    return window.MXPicture.sheet(L.map((c, i) => Object.assign(photo(c, k), { x: R[i].left, y: R[i].top })), k, { bg: LK.bg, ink: LK.ink, dim: LK.faint, line: LK.line }, `${dayW(when.slice(0, 10))} ${when.slice(11)} ${zone ? C.offLabel(zone) : 'UTC'}`);
  }
  function shot() {
    const c = act(); if (!c || !c.bars.length) { note('The chart has no candles yet.'); return; }
    let all = false, blob = null, cv = null, url = '', run = 0; const many = CELLS.filter((x) => x.i < S.n && x.bars.length && x.host.clientWidth).length > 1, name = () => `${mk(c).label.replace(/\W+/g, '')}-${tfOf(c).l}${all ? '-charts' : ''}-${new Date().toISOString().slice(0, 10)}.png`;
    const file = () => new File([blob], name(), { type: 'image/png' }), canShare = () => { try { return !!(blob && navigator.canShare && navigator.canShare({ files: [file()] })); } catch (e) { return false; } }, canCopy = !!(navigator.clipboard && navigator.clipboard.write && window.ClipboardItem), here = () => !pop.hidden && pop.classList.contains('picp');
    const paint = () => keepFocus(() => { pop.innerHTML = `<h3>Picture of the chart</h3>${many ? `<div class="seg" role="group" aria-label="What is in the picture"><button type="button" data-pa="0" aria-pressed="${!all}">This chart</button><button type="button" data-pa="1" aria-pressed="${all}">All charts</button></div>` : ''}
      <div class="seg" role="group" aria-label="Size of the picture">${[[7680, '8K'], [3840, '4K']].map(([v, l]) => `<button type="button" data-pz="${v}" aria-pressed="${PICK === v}">${l}</button>`).join('')}</div>
      <div class="pv">${url ? `<img src="${url}" alt="Preview of the picture">` : '<span>Drawing the picture…</span>'}</div>${cv ? `<p>${cv.width.toLocaleString('en-US')} × ${cv.height.toLocaleString('en-US')} pixels, PNG${blob ? `, ${(blob.size / 1e6).toFixed(1)} MB` : ''}. Drawings and indicators are in it; your name and account are not.</p>` : ''}
      <div class="ac"><button type="button" class="go" data-ps${blob ? '' : ' disabled'}>Save</button>${canCopy ? `<button type="button" data-pc${blob ? '' : ' disabled'}>Copy</button>` : ''}${canShare() ? '<button type="button" data-ph>Share…</button>' : ''}</div>`; });
    const make = () => { const n = ++run; if (url) URL.revokeObjectURL(url); url = ''; blob = cv = null; paint(); setTimeout(() => { if (n !== run) return; const less = () => { if (PICK > 3840) { PICK = 3840; note('This device cannot hold an 8K picture. Made in 4K.'); make(); } else { closePop(); note('The picture could not be made. Try again.'); } }; try { cv = picture(all, PICK); } catch (e) { less(); return; } cv.toBlob((x) => { if (n !== run) return; if (!x) { less(); return; } blob = x; url = URL.createObjectURL(x); if (here()) paint(); }, 'image/png'); }, 30); };
    openPop('', PHONE.matches ? null : $('#cp-b-shot'), 'picp'); pop.setAttribute('aria-label', 'Picture of the chart'); make();
    pop.onclick = async (e) => { const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.pa) { all = b.dataset.pa === '1'; make(); } else if (b.dataset.pz) { PICK = +b.dataset.pz; make(); } else if (!blob) return;
      else if (b.hasAttribute('data-ps')) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name(); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); note('Picture saved.'); }
      else if (b.hasAttribute('data-pc')) { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); note('Picture copied. Paste it anywhere.'); } catch (x) { note('The browser did not allow copying. Use Save.'); } }
      else if (b.hasAttribute('data-ph')) navigator.share({ files: [file()], title: `${mk(c).label} ${tfOf(c).l}` }).catch(() => {}); };
  }
  // ---- the phone app (1 Dec 2026): tab bar, sheets, one-tap timeframes, install, share, screen kept on. Display only. ----
  // a phone either way up (6 Dec 2026, round 13): on its side (844 x 390) the level labels on the scale half-covered its numbers, as
  // they did upright before rounds 8 and 9; the levels' tags in the plot and the page-drawn scale numbers serve a short touch screen too
  const TIGHT = matchMedia(handset?'all':'(max-width: 700px), (max-height: 500px) and (pointer: coarse)');
  // a phone on its side (round 14's layout): the watchlist lies over the chart and a pick closes it (round 20)
  const SIDE = matchMedia(handset?'not all':'(min-width: 701px) and (max-height: 520px) and (orientation: landscape) and (pointer: coarse)');
  const PREV = {}, QUICK = ['1m', '5m', '15m', '30m', '1h', '4h', '1d', '1w'].filter((t) => C.TF[t]);
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const buzz = () => { try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) {} };
  let installEv = null, wake = null, wakeOn = false;
  const instBtn = () => { const b = $('#cp-b-install'); if (b) b.hidden = !installEv || standalone(); };
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEv = e; instBtn(); });
  window.addEventListener('appinstalled', () => { installEv = null; instBtn(); note('Installed. X Charts now opens from its own icon.'); });
  // a second window with one chart, for another screen (it never writes the saved layout)
  function popOut() { const c = S.cells[S.act], w = window.open('/pro?s=' + encodeURIComponent(c.k) + '&tf=' + encodeURIComponent(c.tf), '_blank', 'popup,width=1100,height=720'); if (!w) note('The browser blocked the new window. Allow pop-ups for this site.'); }
  // focus: the chart takes the whole window (toolbar, drawing rail, watchlist and status bar step aside); Shift+F or Esc brings them back
  function focus(on) { document.body.toggleAttribute('data-focus', on); $('#cp-focus-x').hidden = !on; if (on) note('Chart only. Shift + F or Esc brings the toolbar back.'); }
  function theme() { const now = document.documentElement.dataset.theme === 'light' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: light)').matches) ? 'light' : 'dark'; S.theme = now === 'light' ? 'dark' : 'light'; save(); applyTheme(); }
  async function keepOn(on) {
    wakeOn = on; try { if (on && navigator.wakeLock && !document.hidden) wake = await navigator.wakeLock.request('screen'); else if (!on && wake) { await wake.release(); wake = null; } } catch (e) { wakeOn = false; }
    return wakeOn;
  }
  // ---- drawing tools made easy (1 Dec 2026): on a phone the Draw tab opens a sheet of NAMED tools (it was a row of 16 bare icons);
  // with a mouse a tool's name and key show at once beside the rail. Each entry presses the drawing layer's own button.
  // Give each family its own stable silhouette even when its first tool changes.
  const familyGlyphs = {
    studies:'M3 7h18M3 17h18M6 12h12M12 2v3M12 19v3',
    lines: 'M5.5 16.5l11-10M6 18.2a2.2 2.2 0 1 1-4.4 0 2.2 2.2 0 1 1 4.4 0M21 5a2.2 2.2 0 1 1-4.4 0A2.2 2.2 0 1 1 21 5',
    fib: 'M3 4h18M3 9h13M3 13h17M3 19h18M4 19l4-4m3-3 3-3m3-3 2-2',
    forecast: 'M3 19l6-8 4 4 8-11m-6 0h6v6M3 5h3m-3 4h1m13 10h4',
    ranges: 'M6 3v18m-3-15 3-3 3 3M3 18l3 3 3-3M12 4h9v16h-9zM12 12h9',
    shapes: 'M3 3h12v12H3zM10 15a5.5 5.5 0 1 0 5-5',
    waves: 'M2 17l5-12 5 14 5-11 5 7M6 5h2m3 14h2m3-11h2',
    notes: 'M4 8V4h16v4M12 4v16m-4 0h8'
  };
  const DRAW_FAMILIES = [
    { id: 'lines', name: 'Lines & channels', tools: ['t','ray','extended','angle','info','h','hr','v','cl','c','reg','flat','disjoint'] },
    { id: 'fib', name: 'Fibonacci & pitchfork', tools: ['f','fe','fibchannel','ft','fbt','gannfan','gannbox','pitchfan','pf','pfi','pfs','pfm'] },
    { id: 'studies', name: 'Smart levels', tools: ['liq','session','opening','prev','breaker','sd'] },
    { id: 'forecast', name: 'Projection & volume', tools: ['p','ob','fvg','w','avp','frvp','b','cyc'] },
    { id: 'ranges', name: 'Ranges & positions', tools: ['m','pr','dr','lp','sp'] },
    { id: 'shapes', name: 'Shapes & arrows', tools: ['r','rotbox','o','circle','tri','arc','curve','doublecurve','path','polyline','brush','highlighter','a','arrowmarker','arrowup','arrowdown'] },
    { id: 'waves', name: 'Patterns & waves', tools: ['xabcd','abcd','ell5','ellabc','elltri'] },
    { id: 'notes', name: 'Text & notes', tools: ['x','call','pl','img'] }
  ];
  const drawButtons = () => [...document.querySelectorAll('#ms-dr-bar > button:not([data-draw-family]):not([data-draw-all])')];
  const drawName = (b) => (b.getAttribute('aria-label') || b.dataset.tip || b.title).split(/[:(]/)[0].trim();
  function drawingRows(group, sources, stars) {
    return group.tools.map((key) => {
      const b = sources.find((src) => src.dataset.dt === key); if (!b) return '';
      const title = drawName(b), keyHint = /\((Alt\+[^)]+)\)/.exec(b.title || b.dataset.tip || '')?.[1];
      const fav = !!window.MSDraw?.favourite?.(key);
      return `<div class="cp-draw-row"><button type="button" class="cp-draw-pick" data-draw-pick="${key}" aria-pressed="${b.getAttribute('aria-pressed') === 'true'}">${b.querySelector('svg').outerHTML}<span>${esc(title)}</span>${keyHint ? `<kbd>${esc(keyHint)}</kbd>` : ''}</button>`
        + (stars ? `<button type="button" class="cp-draw-star" data-draw-star="${key}" aria-label="${fav ? 'Remove from favourites: ' : 'Add to favourites: '}${esc(title)}" aria-pressed="${fav}">${fav ? '★' : '☆'}</button>` : '') + '</div>';
    }).join('');
  }
  function bindDrawingMenu(sources) {
    function star(button) {
      const id = button.dataset.drawStar, title = drawName(sources.find((b) => b.dataset.dt === id));
      const fav = window.MSDraw.toggleFavourite(id);
      button.setAttribute('aria-pressed', String(fav));
      button.setAttribute('aria-label', (fav ? 'Remove from favourites: ' : 'Add to favourites: ') + title);
      button.textContent = fav ? '★' : '☆';
    }
    pop.onclick = (e) => {
      const b = e.target.closest('[data-draw-pick],[data-draw-star],[data-draw-command]');
      if (!b) return;
      if (b.dataset.drawStar) { star(b); return; }
      const src = b.dataset.drawPick != null ? sources.find((node) => node.dataset.dt === b.dataset.drawPick) : sources[Number(b.dataset.drawCommand)];
      if (!src || src.disabled) return;
      drawUsed(src.dataset.dt); buzz(); closePop(); src.click();
    };
    pop.oncontextmenu = (e) => {
      if (pop.hidden || !pop.classList.contains('draw-flyout') && !pop.classList.contains('drawp')) return;
      const leaf=e.target.closest('[data-draw-pick]'), b=leaf?.parentElement.querySelector('[data-draw-star]');
      if (b) { e.preventDefault(); star(b); }
    };
  }
  // the sheet of every tool on a phone (25 Dec 2026, owner: "list the tools organised as well, take ideas from tradingview"): a search, one tab
  // a family, the favourites and the last six used on top. A row presses the drawing layer's own button, as before
  const DRAW_WORDS = { liq:'liquidity sweep',prev:'day week month',sd:'supply demand base',opening:'orb london ny tokyo',session:'london ny tokyo',ob:'smart supply demand impulse',fvg:'smart imbalance gap', f: 'fibo golden', fe: 'fibo', p: 'forecast target', m: 'ruler distance', pr: 'ruler', dr: 'ruler time', lp: 'buy trade risk reward stop target', sp: 'sell trade risk reward stop target', r: 'box zone', o: 'ellipse', h: 'support resistance level', hr: 'support resistance level', c: 'parallel', brush: 'pen freehand', highlighter: 'pen marker', x: 'note label', call: 'comment', img: 'photo picture', avp: 'vwap profile', frvp: 'profile', b: 'alert', cyc: 'cycle' };
  const drawRecent = () => { try { const L = JSON.parse(ls.get('cp-dr-last') || '[]'); return Array.isArray(L) ? L.filter((k) => DRAW_FAMILIES.some((g) => g.tools.includes(k))).slice(0, 6) : []; } catch (e) { return []; } };
  const drawUsed = (k) => { if (k) ls.set('cp-dr-last', JSON.stringify([k, ...drawRecent().filter((x) => x !== k)].slice(0, 6))); };
  function openDraw(anchor, tab = 'all') {
    const sources = drawButtons(), misc = sources.filter((b) => b.dataset.dt == null), src = (k) => sources.find((b) => b.dataset.dt === k), all = DRAW_FAMILIES.flatMap((g) => g.tools).filter(src), favs = () => all.filter((k) => window.MSDraw?.favourite?.(k));
    const utilities = misc.map((b) => `<button type="button" data-draw-command="${sources.indexOf(b)}"${b.disabled ? ' disabled' : ''}${b.hasAttribute('aria-pressed') ? ` aria-pressed="${b.getAttribute('aria-pressed') === 'true'}"` : ''}>${b.querySelector('svg').outerHTML}<span>${esc(drawName(b))}</span></button>`).join('');
    const sect = (name, tools) => tools.length ? `<section class="cp-draw-section"><h4>${name}<small>${tools.length}</small></h4><div class="cp-draw-list">${drawingRows({ tools }, sources, true)}</div></section>` : '';
    const quick = (name, tools) => tools.length ? `<section class="cp-draw-quick"><h4>${name}</h4><div>${tools.map((k) => `<button type="button" data-draw-quick="${k}">${src(k).querySelector('svg').outerHTML}<span>${esc(drawName(src(k)))}</span></button>`).join('')}</div></section>` : '';
    const tabs = [['all', 'All'], ['fav', '★ Favourites'], ...DRAW_FAMILIES.map((g) => [g.id, g.name])];
    openPop(`<div class="cp-draw-top"><h3>Drawing tools</h3><input type="search" class="cp-draw-find" placeholder="Search ${all.length} tools" aria-label="Search the drawing tools" autocomplete="off" autocapitalize="off" spellcheck="false"><div class="cp-draw-tabs" role="group" aria-label="Tool families">${tabs.map(([k, n]) => `<button type="button" data-draw-tab="${k}" aria-pressed="false">${esc(n)}</button>`).join('')}</div></div><div class="cp-draw-body"></div><div class="g cp-draw-ctl" role="group" aria-label="Drawing controls">${utilities}</div>`, anchor, 'drawp');
    bindDrawingMenu(sources);
    const body = $('.cp-draw-body', pop), find = $('.cp-draw-find', pop), pick = pop.onclick;
    const paint = () => { const q = find.value.trim().toLowerCase(), words = q.split(/\s+/);
      pop.querySelectorAll('[data-draw-tab]').forEach((b) => b.setAttribute('aria-pressed', String(!q && b.dataset.drawTab === tab)));
      if (q) { const hit = all.filter((k) => { const g = DRAW_FAMILIES.find((x) => x.tools.includes(k)), t = `${drawName(src(k))} ${g.name} ${DRAW_WORDS[k] || ''}`.toLowerCase(); return words.every((w) => t.includes(w)); }); body.innerHTML = sect('Found', hit) || '<p class="none">No tool by that name.</p>'; }
      else if (tab === 'fav') body.innerHTML = sect('Favourites', favs()) || '<p class="none">No favourites yet. Tap the star beside a tool: it is then kept here and in the small bar on the chart.</p>';
      else if (tab === 'all') body.innerHTML = quick('Favourites', favs()) + quick('Last used', drawRecent().filter(src)) + DRAW_FAMILIES.map((g) => sect(g.name, g.tools.filter(src))).join('');
      else { const g = DRAW_FAMILIES.find((x) => x.id === tab); body.innerHTML = sect(g.name, g.tools.filter(src)); }
      pop.scrollTop = 0; placePop(); };
    const show = () => { const b = pop.querySelector(`[data-draw-tab="${tab}"]`), h = b.parentElement; h.scrollLeft = b.offsetLeft - h.offsetLeft - 8; };
    pop.oninput = (e) => { if (e.target === find) paint(); };
    pop.onclick = (e) => { const t = e.target.closest('[data-draw-tab]'), f = e.target.closest('[data-draw-quick]');
      if (t) { buzz(); tab = t.dataset.drawTab; find.value = ''; paint(); show(); return; }
      if (f) { buzz(); drawUsed(f.dataset.drawQuick); closePop(); src(f.dataset.drawQuick).click(); return; }
      pick(e); };
    paint(); show();
  }
  function drawingFamilies() {
    const rail=$('#cp-rail'), list=$('#ms-dr-bar'), desktop=matchMedia(handset?'not all':'(min-width: 701px)');
    if (!rail || !list || !list.querySelector('[data-dt=""]')) return;
    const sources=drawButtons(), start=list.querySelector('[data-dt=""]'), controls=[];
    list.setAttribute('role','toolbar'); list.setAttribute('aria-label','Chart drawing tools');
    for (const group of DRAW_FAMILIES) {
      const first=sources.find(b=>b.dataset.dt===group.tools[0]); if (!first) continue;
      const b=document.createElement('button');
      b.type='button'; b.dataset.drawFamily=group.id; b.title=group.name; b.setAttribute('aria-label',group.name);
      b.setAttribute('aria-haspopup','dialog'); b.setAttribute('aria-controls','cp-pop'); b.setAttribute('aria-expanded','false');
      b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="'+familyGlyphs[group.id]+'"/></svg><i aria-hidden="true"></i>';
      b.addEventListener('click',()=>{
        if (!pop.hidden && pop.anchor===b) { closePop(); return; }
        if (UP()) { openDraw(b, group.id); b.setAttribute('aria-expanded','true'); return; }
        openPop('<header><h3>'+group.name+'</h3><small>'+group.tools.length+' tools</small></header><div class="cp-draw-list">'+drawingRows(group,sources,true)+'</div><p class="how">Star a tool to keep it in your floating favourites.</p>',b,'draw-flyout menu');
        b.setAttribute('aria-expanded','true'); bindDrawingMenu(sources);
      });
      controls.push({b,group});
    }
    // every tool in one sheet with a search, first in the rail of an upright phone (charts-pro.css shows it there)
    const every=document.createElement('button');
    every.type='button'; every.dataset.drawAll=''; every.title='All drawing tools'; every.setAttribute('aria-label','All drawing tools'); every.setAttribute('aria-haspopup','dialog');
    every.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l4-1L19 8l-3-3L5 16l-1 4zM14 7l3 3"/></svg>';
    every.addEventListener('click',(e)=>{ e.stopPropagation(); if(!pop.hidden&&pop.anchor===every)closePop(); else openDraw(every); });
    list.prepend(every); start.after(...controls.map(({b})=>b)); rail.dataset.drawFamilies='1';
    const refresh=()=>{
      const active = sources.find(b=>b.dataset.dt && b.getAttribute('aria-pressed')==='true');
      for (const {b,group} of controls) b.toggleAttribute('data-group-active',!!active && group.tools.includes(active.dataset.dt));
    };
    new MutationObserver(refresh).observe(list,{subtree:true,attributes:true,attributeFilter:['aria-pressed']});
    rail.addEventListener('scroll',()=>{if(!pop.hidden&&pop.classList.contains('draw-flyout'))placePop();},{passive:true});
    desktop.addEventListener('change',()=>{if(!pop.hidden&&pop.classList.contains('draw-flyout'))closePop(true);});
    refresh();
  }
  // the drawing rail's overflow (6 Dec 2026, round 15): on a phone on its side the rail holds 17 tools and shows about six, and nothing
  // said there were more. An arrow at the end that has more (a 40 px button over a fade) scrolls it a page; the tool in use is kept
  // in view. Both arrows take no room in the list (sticky, a negative margin), so showing one moves no tool. A rail that runs
  // across (an upright phone) shows none.
  function railCues() {
    const rail = $('#cp-rail'), list = $('#ms-dr-bar'); if (!rail || !list) return;
    const arrow = (dir) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'cp-rs ' + (dir < 0 ? 'up' : 'dn'); b.hidden = true;
      b.setAttribute('aria-label', dir < 0 ? 'More tools above' : 'More tools below'); b.title = b.getAttribute('aria-label');
      b.innerHTML = `<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="${dir < 0 ? 'M5 12.5l5-5 5 5' : 'M5 7.5l5 5 5-5'}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      b.addEventListener('click', () => { rail.scrollBy({ top: dir * Math.max(80, rail.clientHeight - 96), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }); return b; };
    const up = arrow(-1), dn = arrow(1); rail.prepend(up); rail.append(dn);
    const upd = () => { const down = getComputedStyle(list).flexDirection === 'column', t = rail.scrollTop, m = rail.scrollHeight - rail.clientHeight;
      const u = down && t > 4, d = down && m > 4 && t < m - 4; if (up.hidden === u) up.hidden = !u; if (dn.hidden === d) dn.hidden = !d; };
    rail.addEventListener('scroll', upd, { passive: true }); try { new ResizeObserver(upd).observe(rail); } catch (e) { addEventListener('resize', upd); }
    new MutationObserver(() => { const selected = list.querySelector('[data-dt][aria-pressed="true"]:not([data-dt=""])'), on=selected?.getClientRects().length ? selected : list.querySelector('[data-group-active]'); if (on && getComputedStyle(list).flexDirection === 'column') {
      const r = on.getBoundingClientRect(), q = rail.getBoundingClientRect(); if (r.top < q.top + 40) rail.scrollBy({ top: r.top - q.top - 44 }); else if (r.bottom > q.bottom - 40) rail.scrollBy({ top: r.bottom - q.bottom + 44 }); }
      upd(); }).observe(list, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed'] });
    upd();
  }
  // the rail's names: a mouse sees them on hover; on touch (6 Dec 2026, round 16) a tap shows the tool's name for a moment beside it
  // while the tool is picked as before, and a press held for 450 ms shows the name only (that press picks nothing), so a phone held
  // sideways can learn the icons. ms-draw.js is not touched: a held press's click is stopped here, on its way down to the strip
  function tips() {
    const rail = $('#cp-rail'); if (!rail) return; let tip = null, tt = 0, hold = 0, held = false, x0 = 0, y0 = 0;
    const hide = () => { clearTimeout(tt); if (tip) tip.hidden = true; };
    const show = (b, touch) => {
      if (b.title) { b.dataset.tip = b.title; b.title = ''; }
      const m = /^(.*?)(?: \(([^)]*)\))?$/.exec(b.dataset.tip || b.getAttribute('aria-label') || ''); if (!m || !m[1]) return false;
      if (!tip) { tip = document.createElement('div'); tip.className = 'cp-tip'; tip.setAttribute('aria-hidden', 'true'); document.body.appendChild(tip); }
      tip.classList.toggle('touch', !!touch);
      tip.innerHTML = esc(m[1]) + (!touch && m[2] ? ` <kbd>${esc(m[2])}</kbd>` : '') + (!touch && b.dataset.dt ? '<small>Double-click to keep it on</small>' : ''); tip.hidden = false;
      const r = b.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, list = $('#ms-dr-bar');
      const across = !!list && getComputedStyle(list).flexDirection !== 'column';
      if (!across && r.right + 8 + w <= innerWidth - 8) { tip.style.left = Math.round(r.right + 8) + 'px'; tip.style.top = Math.round(Math.max(8, Math.min(innerHeight - h - 8, r.top + r.height / 2 - h / 2))) + 'px'; }
      else { tip.style.left = Math.round(Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))) + 'px'; tip.style.top = Math.round(r.top - h - 8 >= 8 ? r.top - h - 8 : r.bottom + 8) + 'px'; }
      return true; };
    const later = (ms) => { clearTimeout(tt); tt = setTimeout(hide, ms); };
    rail.addEventListener('pointerover', (e) => { const b = e.target.closest('button'); if (!b || e.pointerType === 'touch') return; show(b, false); });
    rail.addEventListener('pointerout', (e) => { if (e.pointerType !== 'touch') hide(); });
    rail.addEventListener('pointerdown', (e) => { hide(); clearTimeout(hold); held = false; if (e.pointerType !== 'touch') return; const b = e.target.closest('#ms-dr-bar button'); if (!b) return;
      x0 = e.clientX; y0 = e.clientY; hold = setTimeout(() => { if (show(b, true)) held = true; }, 450); });
    rail.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch' && Math.hypot(e.clientX - x0, e.clientY - y0) > 10) { clearTimeout(hold); if (!held) hide(); } });
    rail.addEventListener('pointerup', (e) => { if (e.pointerType !== 'touch') return; clearTimeout(hold); if (held) { later(1200); return; }
      const b = e.target.closest('#ms-dr-bar button:not([data-draw-family]):not([data-draw-all])'); if (b && Math.hypot(e.clientX - x0, e.clientY - y0) <= 10 && show(b, true)) later(1400); });
    rail.addEventListener('pointercancel', () => { clearTimeout(hold); if (!held) hide(); });
    rail.addEventListener('click', (e) => { if (held) { held = false; e.preventDefault(); e.stopPropagation(); } }, true);
    rail.addEventListener('contextmenu', (e) => { if (e.target.closest('#ms-dr-bar button')) e.preventDefault(); });
    rail.addEventListener('scroll', hide, true);
  }
  // the More list (6 Dec 2026, round 11): the phone's More sheet (the tab bar) and the tablet toolbar's More menu (#cp-b-more, 701 to
  // 1279 px, where the toolbar has no room for every button) draw from this one list, each action with its own handler. `phone` is
  // its line on the phone (none: not there); `tb` is the toolbar button it stands in for on a tablet, where it shows only while
  // charts-pro.css hides that button at the width in use (`tbLabel` when its words there differ)
  const TIPS = '<h3>Tips for touch</h3><dl><dt>Drag</dt><dd>move through time; drag the price scale to stretch it</dd><dt>Pinch</dt><dd>zoom in and out</dd><dt>Press and hold</dt><dd>the crosshair, with the candle\'s open, high, low, close</dd><dt>Top left</dt><dd>the market (search by name) and its timeframe</dd><dt>Draw</dt><dd>pick a named tool, then tap the chart: the bar on the chart says what to tap next; <b>Keep on</b> draws several in a row. A drawing is kept for that market on this phone</dd><dt>Replay</dt><dd>tap the candle to start from, then step forward</dd><dt>Turn the phone</dt><dd>the chart takes the whole screen</dd></dl>';
  const ios = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  // a toolbar button hidden by the width: click it, and a popup it opens is placed under More
  const tapBar = (sel) => (anchor) => { closePop(); $(sel).click(); if (!pop.hidden) { pop.anchor = anchor; placePop(); } };
  // the two views of a phone (24 Dec 2026): the full one is set in charts-pro.html before the first paint, so the choice reloads the page
  const MORE_ACTS = [
    {k:'mobile-market',phone:'Markets and watchlist',run:()=>{closePop();$('#cp-b-wl').click();}},
    {k:'mobile-pine',phone:()=>window.CPS && 'Pine Editor',run:anchor=>openInd(anchor,null,true)},
    {k:'mobile-replay',phone:()=>act().replay?'Exit replay':'Bar replay',run:()=>{closePop();$('#cp-b-rp').click();}},
    {k:'phone-canvas',phone:()=>phoneCanvas()?'Use desk colours on phone':'Use Aureum chart on phone',run:()=>{
      closePop();ls.set('cp-phone-canvas',phoneCanvas()?'theme':'white');relook();bar();
    }},
    { k: 'range', kind: 'row', head: 'Range', phone: 'Range', opts: () => [[1, '1D'], [5, '5D'], [30, '1M'], [90, '3M'], [180, '6M'], [365, '1Y'], [0, 'All']], on: (n) => !!act() && act().rng === n, run: (a, b) => { closePop(); range(+b.dataset.n); } },
    { k: 'lay', kind: 'row', head: 'Charts', phone: 'Charts', tb: '#cp-lay', opts: (tab) => tab ? [[1, 'One'], [2, 'Two'], [3, 'Three'], [4, 'Four']] : [[1, 'One chart'], [2, 'Two charts']],
      on: (n, tab) => (tab || n === 1 ? S.n === n : S.n >= 2), run: (a, b) => { closePop(); layout(+b.dataset.n); } },
    { k: 'mk', cls: 'mkm', phone: () => MK && `Markup: breaks, zones, the market cycle<small>${!mkFree(S.cells[S.act].k) ? 'Free on gold' : S.mk.on ? 'On' : 'Off'}</small>`, run: (a) => openMk(a) },
    { k: 'ideas', phone: 'Explore<small>Two futures, chart twin, trap spotter, big days and more</small>', tb: '#cp-b-shot', tbLabel: 'Explore: two futures, chart twin, trap spotter', run: (a) => explore(a) },
    { k: 'type', phone: 'Chart type, daily dividers & volume', run: (a) => openType(a) },
    { k: 'rp', tb: '#cp-b-rp', tbLabel: () => (act().replay ? 'Exit replay' : 'Replay: the chart as it stood, one candle at a time'), run: tapBar('#cp-b-rp') },
    { k: 'look', phone: 'Colours and background', tb: '#cp-b-look', run: (a) => openLook(a) },
    { k: 'auto', phone: 'Fit the price and go to the latest candle', run: () => { closePop(); $('#cp-b-auto').click(); } },
    { k: 'shot', phone: 'Share a picture of the chart', run: () => { closePop(); shot(); } },
    { k: 'link', phone: () => !GUEST && !VT && 'Share these charts by link', run: (a) => openShare(a) },
    { k: 'alerts', phone: 'Alerts on your lines<small>Every line alert on every market</small>', run: (a) => openAlerts(a) },
    { k: 'strat', phone: 'Strategy tester<small>Test a rule, your own indicator\'s setups or a strategy</small>', run: (a) => openStrat(a) },
    { k: 'sync', phone: 'Saved layouts and sync', tb: '#cp-b-sync', tbLabel: 'Layout and sync', run: (a) => openLay(a) },
    { k: 'tz', phone: () => `Time zone<small>${tzName()}</small>`, tb: '#cp-st-clock', tbLabel: 'Time zone of the charts', run: (a) => openTz(a) },
    { k: 'tools', phone: 'Tools: go to a date, download candles, setups', tb: '#cp-b-shot', tbLabel: 'Tools: a picture, the candles as a file, go to a date, setups', run: (a) => openTools(a) },
    { k: 'theme', tb: '#cp-b-theme', tbLabel: 'Light or dark', run: tapBar('#cp-b-theme') },
    { k: 'pop', tb: '#cp-b-pop', tbLabel: 'Open the chart in a window of its own', run: tapBar('#cp-b-pop') },
    { k: 'focus', tb: '#cp-b-focus', tbLabel: 'Chart only: hide the bars', run: tapBar('#cp-b-focus') },
    { k: 'fs', tb: '#cp-b-fs', tbLabel: 'Full screen', run: tapBar('#cp-b-fs') },
    { k: 'twin', tab: () => 'Aureum Twin', phone: 'Aureum Twin', run: () => { closePop(); document.getElementById('pl-twin')?.click(); } },
    { k: 'updates', tab: () => 'Update centre', phone: 'Update centre', run: () => { closePop(); document.getElementById('pl-open')?.click(); } },
    { k: 'keys', tb: '#cp-b-help', tbLabel: 'Keys and tips', run: tapBar('#cp-b-help') },
    { k: 'log', kind: 'check', phone: 'Logarithmic price scale', on: () => S.log, change: () => $('#cp-b-log').click() },
    { k: 'say', kind: 'check', phone: 'Read the price aloud each minute (screen reader)', tb: '#cp-b-help', tbLabel: 'Read the price aloud each minute (screen reader)', on: () => !!S.say,
      change: (el) => { S.say = el.checked; save(); const o = $('#cp-say'); if (o) o.textContent = ''; if (S.say) sayPrice(); } },
    { k: 'wake', kind: 'check', phone: () => !!navigator.wakeLock && 'Keep the screen on', on: () => wakeOn,
      change: async (el) => { el.checked = await keepOn(el.checked); if (el.checked) note('The screen stays on while X Charts is open.'); } },
    { k: 'install', kind: 'html', sep: true, phone: () => (standalone() ? '' : installEv ? '<button type="button" data-m="install">Install the app on this phone</button>' : ios() ? '<h4>Install on this iPhone</h4><p class="how">In Safari tap <b>Share</b>, then <b>Add to Home Screen</b>. X Charts then opens full screen from its own icon.</p>' : '<h4>Install</h4><p class="how">Open the browser menu and choose <b>Install app</b> or <b>Add to Home screen</b>.</p>'),
      run: () => { if (!installEv) return; const ev = installEv; installEv = null; closePop(); ev.prompt(); } },
    { k: 'help', sep: true, phone: 'Tips for touch', run: (a) => openPop(TIPS, a, 'help') },
    { k: 'desk', phone: 'Back to the desk', run: () => { location.href = '/'; } },
  ];
  // one menu for both: `tab` is the tablet toolbar's More, otherwise the phone's sheet
  function moreMenu(anchor, tab) {
    if(tab && floating())return floatMenu(anchor,'more');
    const val = (v) => (typeof v === 'function' ? v() : v), popWin = document.documentElement.dataset.pop === '1';
    const gone = (id) => { const e = $(id); return !!e && !e.hidden && getComputedStyle(e).display === 'none'; };
    const shown = (x) => (tab && x.tab ? !!x.tab() : tab ? !!x.tb && gone(x.tb) && !(popWin && ['lay', 'sync', 'pop'].includes(x.k)) : !!val(x.phone));
    let h = '', sep = false;
    for (const x of MORE_ACTS) {
      if (!shown(x)) continue; const l = val(tab ? x.tab || x.tbLabel || x.phone : x.phone);
      if (x.sep && !tab && !sep) { h += '<hr>'; sep = true; }
      if (x.kind === 'row') h += `<h4>${x.head}</h4><div class="row" role="group" aria-label="${x.head}">${x.opts(tab).map(([n, w]) => `<button type="button" data-m="${x.k}" data-n="${n}"${x.on ? ` aria-pressed="${x.on(n, tab)}"` : ''}>${w}</button>`).join('')}</div>`;
      else if (x.kind === 'check') h += `<label><input type="checkbox" data-m="${x.k}" ${x.on() ? 'checked' : ''}> ${l}</label>`;
      else if (x.kind === 'html') h += l;
      else h += `<button type="button" data-m="${x.k}"${x.cls ? ` class="${x.cls}"` : ''}>${l}</button>`;
    }
    openPop('<h3>More</h3>' + (h || '<p class="none">Every button is on the toolbar.</p>'), anchor, tab ? 'menu bm' : 'menu more');
    const find = (el) => MORE_ACTS.find((x) => x.k === el.dataset.m);
    pop.onclick = (e) => { const b = e.target.closest('button[data-m]'); const x = b && find(b); if (!x || !x.run) return; if (!tab) buzz(); x.run(anchor, b); };
    pop.onchange = (e) => { const x = e.target.dataset.m && find(e.target); if (x && x.change) x.change(e.target); };
  }
  const openMore = (anchor) => moreMenu(anchor, false), openBarMore = (anchor) => moreMenu(anchor, true);
  const tfRow = () => { $('#cp-tfs').innerHTML = (S.favTf.length ? S.favTf : QUICK).map((t) => `<button type="button" data-tf="${t}" aria-pressed="false">${C.TF[t].l}</button>`).join('') + '<button type="button" data-all="1" aria-label="Every timeframe">⋯</button>'; if (typeof bar === 'function') try { bar(); } catch (e) {} };
  function phoneWire() {
    $('#cp-tfs').dataset.done = '1'; tfRow();
    $('#cp-csw').addEventListener('click', (e) => { if (e.target.closest('[data-one]')) { buzz(); solo(S.act); return; } const b = e.target.closest('[data-i]'); if (!b) return; buzz(); setAct(+b.dataset.i); sizeCells(); });
    $('#cp-tfs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; buzz(); if (b.dataset.all) openTf(S.act, b); else setTf(S.act, b.dataset.tf); });
    const phoneDock=$('#cp-tabs');
    $('.cp-bar').insertAdjacentHTML('beforeend','<small id="cp-mobile-status"></small><button type="button" id="cp-range-toggle" aria-label="Candle range" aria-controls="cp-mobile-range" aria-expanded="false"></button><div id="cp-mobile-range" role="img" hidden><span></span><i></i><span></span></div>');
    const toggle=$('#cp-range-toggle');
    toggle.onclick=()=>toggle.setAttribute('aria-expanded',String(toggle.getAttribute('aria-expanded')!=='true'));
    phoneDock.insertAdjacentHTML('afterbegin','<button type="button" data-tab="interval" aria-label="Timeframe"><b id="cp-mobile-tf"></b><span>Interval</span></button><button type="button" data-tab="twin" aria-label="Aureum Twin"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8c1.7 6.9 3.3 8.5 10.2 10.2-6.9 1.7-8.5 3.3-10.2 10.2C10.3 15.3 8.7 13.7 1.8 12 8.7 10.3 10.3 8.7 12 1.8Z" fill="currentColor" stroke="none"/></svg><span>Twin</span></button>');
    phoneDock.querySelectorAll('button').forEach(btn=>{
      const label=btn.querySelector('span');
      if(label&&!btn.hasAttribute('aria-label'))btn.setAttribute('aria-label',label.textContent);
    });
    const zoom=document.createElement('div');
    zoom.id='cp-mobile-zoom';
    zoom.innerHTML='<button aria-label="Zoom out" type="button">−</button><button aria-label="Fit chart" type="button"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 9V4H9M15 4H20V9M4 15V20H9M15 20H20V15"/></svg></button><button aria-label="Zoom in" type="button">+</button>';
    $('#cp-app').append(zoom);
    zoom.onclick=e=>{
      const btn=e.target.closest('button'),c=act();
      if(!btn||!c)return;
      if(btn===zoom.children[1]){c.series.priceScale().applyOptions({autoScale:true});fit(c);return;}
      const ts=c.chart.timeScale(),r=ts.getVisibleLogicalRange();
      if(!r)return;
      const count=Math.max(7,Math.min(500,(r.to-r.from)*(btn===zoom.children[0]?1.4:1/1.4)));
      ts.setVisibleLogicalRange({from:r.to-count,to:r.to});
    };
    $('#cp-tabs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-tab]'); if (!b) return; const t = b.dataset.tab; buzz();
      if (t !== 'wl' && S.wl) { S.wl = false; save(); }
      if(t==='twin'){closePop();$('#cp-twin')?.click();}
      else if(t==='interval')openTf(S.act,b);
      else if (t === 'wl') { closePop(); $('#cp-b-wl').click(); } else if (t === 'ind') openInd(b); else if (t === 'draw') openDraw(b); else if (t === 'rp') { closePop(); $('#cp-b-rp').click(); } else openMore(b);
      bar();
    });
    $('#cp-shade').addEventListener('click', () => { closePop(); if (S.wl) { S.wl = false; save(); bar(); } });
    // a sheet is pulled down by its top edge to close it
    const pull = (el, close) => { let y0 = null, dy = 0; el.addEventListener('touchstart', (e) => { y0 = (PHONE.matches || UP() && el === pop) && e.touches[0].clientY - el.getBoundingClientRect().top < (UP() ? 80 : 44) ? e.touches[0].clientY : null; dy = 0; }, { passive: true });
      el.addEventListener('touchmove', (e) => { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); el.style.transform = `translateY(${dy}px)`; }, { passive: true });
      el.addEventListener('touchend', () => { if (y0 == null) return; el.style.transform = ''; if (dy > 70) close(); y0 = null; }); };
    pull(pop, closePop); pull($('#cp-wl'), () => { S.wl = false; save(); bar(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && wakeOn) keepOn(true); });
    { let up = UP(); addEventListener('resize', () => { if (up === UP()) return; up = UP(); closePop(); relook(); }); }   // turned: the scales' numbers follow
    PHONE.addEventListener('change', () => { closePop(); relook(); CELLS.forEach(sessSoon); bar(); CELLS.forEach((c) => { if (c && c.bars.length) levels(c); }); });
    TIGHT.addEventListener('change', () => { if (PHONE.matches) return; CELLS.forEach((c) => { if (c && c.bars.length) levels(c); }); });   // turning a phone on its side
  }
  // ---- wiring ----
  // Desktop-only floating toolbar. Move the real controls so keyboard shortcuts,
  // account state and chart actions use the same event handlers as the phone.
  const floating=()=>$('#cp-app').hasAttribute('data-float');
  function floatMenu(anchor,kind){
    if(!pop.hidden&&pop.anchor===anchor){closePop();return;}
    const c=act(), key=mk(c),items=[];
    const row=(name,fn,detail='',current=false)=>{
      const idx=items.push(fn)-1;
      return '<button type="button" data-float-row="'+idx+'"'+(current?' class="chosen"':'')+'><span>'+esc(name)+'</span>'+(detail?'<small>'+esc(detail)+'</small>':'')+'</button>';
    };
    const tap=(name,id,info='')=>$(id)&&!$(id).hidden?row(name,()=>tapBar(id)(anchor),info):'';
    const action=(name,id,info='')=>{
      const a=MORE_ACTS.find(v=>v.k===id);
      if(!a?.run||typeof a.phone==='function'&&!a.phone())return '';
      return row(name,()=>a.run(anchor),info);
    };
    const section=(title,body)=>body?'<section><h4>'+title+'</h4>'+body+'</section>':'';
    const titles={view:'Chart',more:'Workspace',smart:'Smart drawings',interval:'Timeframe'};
    let h='';
    if(kind==='interval'){
      const tfBtns=ts=>'<div class="fd-tiles">'+ts.filter(t=>C.TF[t]&&C.tfOk(S.cells[c.i].k,t)).map(t=>row(C.TF[t].l,()=>setTf(c.i,t),'',tfOf(c).id===t)).join('')+'</div>';
      h=section('Intervals',tfBtns(['1m','5m','15m','1h','4h','1d']))+
        (S.favTf.length?section('Favourites',tfBtns(S.favTf)):'')+
        row('All intervals & favourites',()=>openTf(c.i,anchor),'☆')+
        '<form class="fd-time"><input aria-label="Custom timeframe" placeholder="Type 45m, 2h, 3d…" required maxlength="8"><button>Apply</button></form>';
    }else if(kind==='smart'){
      const levels=window.MSDraw?.nearby?.('cp'+c.i)||[];
      h=section('On this chart · '+esc(key.label),levels.length?levels.slice(0,5).map(r=>row(r.name,r.open,r.detail)).join(''):'<p>Enable ✦ Smart on a drawing to track its distance from price.</p>')+
        section('Add a drawing',row('Smart levels',()=>openDraw(anchor,'studies'),'Sessions, liquidity & zones')+
        row('Lines & channels',()=>openDraw(anchor,'lines'))+row('Fibonacci',()=>openDraw(anchor,'fib'))+
        row('Projection & volume',()=>openDraw(anchor,'forecast'),'Blocks, gaps & VWAP')+
        row('All drawing tools',()=>openDraw(anchor)))+
        section('Manage',row('Drawings & indicators',()=>$('#ms-dr-bar [data-dl]').click(),'Alt L')+action('Alerts','alerts'));
    }else if(kind==='view'){
      const app=$('#cp-app');
      const toggle=(id,name,on)=>row(name,()=>{app.toggleAttribute(id,!on);CELLS.forEach(x=>{if(x)paint(x);});},on?'On':'Off',on);
      h=section('Appearance',row('Chart type & volume',()=>openType(anchor),$('#cp-b-type').textContent.trim())+
        row('Colours & background',()=>openLook(anchor))+tap('Switch theme','#cp-b-theme'))+
        section('On the chart',row('Daily dividers',()=>{S.brk=!S.brk;save();CELLS.slice(0,S.n).forEach(sessSoon);},S.brk?'On':'Off',S.brk)+
          toggle('data-readout','Candle values',app.hasAttribute('data-readout'))+
          row('Indicator values',()=>app.toggleAttribute('data-quiet-ind'),app.hasAttribute('data-quiet-ind')?'Off':'On')+
          tap('Drawing toolbar','#cp-rail-switch',document.body.hasAttribute('data-rail-off')?'Off':'On')+
          tap('Range & clock bar','#cp-strip-switch',document.body.hasAttribute('data-strip')?'On':'Off'))+
        section('Layout','<div class="fd-tiles">'+[1,2,3,4].map(n=>row(n===1?'Single':n+' charts',()=>layout(n),'',S.n===n)).join('')+'</div>'+action('Saved layouts & sync','sync')+action('Time zone','tz')+tap('Chart only','#cp-b-focus','Shift F'));
    }else{
      h=section('Analyse',(!$('#cp-b-ind').offsetWidth?row('Indicators',()=>openInd(anchor)):'')+
        (!$('#cp-b-rp').offsetWidth?tap('Replay','#cp-b-rp'):'')+
        ($('#cp-twin')&&!$('#cp-twin').offsetWidth?tap('Twin','#cp-twin'):'')+
        action('Markup','mk')+tap('Market structure','#ms-sa-btn')+action('Explore','ideas')+
        action('Strategy tester','strat')+(window.CPS?row('Pine Editor',()=>openInd(anchor,null,true)):'')+
        row('Tools & data',()=>openTools(anchor),'Go to date, export'))+
        section('Workspace',(!$('#cp-b-wl').offsetWidth?tap('Watchlist','#cp-b-wl'):'')+
        tap('Open in a new window','#cp-b-pop')+tap('Full screen','#cp-b-fs')+action('Share chart image','shot')+
        action('Share layout','link')+tap('Install X Charts','#cp-b-install'))+
        section('Aureum',row('Back to Desk',()=>$('.cp-brand').click())+tap('Update centre','#pl-open')+tap('Keyboard shortcuts','#cp-b-help','?'));
    }
    openPop('<h3>'+titles[kind]+'</h3>'+h,anchor,'menu float-menu fd-'+kind);
    pop.onclick=e=>{
      const b=e.target.closest('[data-float-row]');if(!b)return;
      const run=items[Number(b.dataset.floatRow)];closePop();run();
    };
    const form=pop.querySelector('.fd-time');
    if(form)form.onsubmit=e=>{
      e.preventDefault();
      const input=form.querySelector('input'),raw=input.value.trim().toLowerCase();
      const tf=/^\d+$/.test(raw)?raw+'m':raw;
      if(C.TF[tf]&&C.tfOk(S.cells[c.i].k,tf)){closePop();setTf(c.i,tf);return;}
      const parts=/^(\d+)([smhdw])$/.exec(tf);
      if(!parts){input.setCustomValidity('Enter an interval such as 45m or 2h.');input.reportValidity();input.oninput=()=>input.setCustomValidity('');return;}
      openTf(c.i,anchor);
      const add=pop.querySelector('.tfadd');
      if(add){add.elements.n.value=parts[1];add.elements.u.value=parts[2];if(add.elements.u.value)add.requestSubmit();else add.elements.n.focus();}
    };
  }
  function chartTutorial(){
    closePop();
    const guide=document.createElement('dialog');
    guide.id='cp-tutorial';guide.setAttribute('aria-labelledby','fd-guide-title');
    const chapters=[
      ['Start here',[
        ['Read the chart','The market and interval sit together. The quote shows the latest available close. Hover over the price to check its feed status. On desktop choose Chart → Candle values to see open, high, low and close for the candle under the pointer.'],
        ['Choose a market or interval','Select the symbol to search for a market. Select the interval to use a preset, star a favourite in All intervals, or enter a custom duration such as 45m. On a phone the interval is in the floating bottom bar.'],
        ['Pan, zoom and reset','Drag the plot to travel through time. Scroll or pinch to zoom. Drag the right price scale to change vertical spacing. Double-click the scale to reset it. Use the range bar to fit a period or switch Auto back on.'],
        ['Find a feature','Use Chart for appearance and layout, Smart for levels and drawings, and the three dots for analysis and workspace tools. On smaller screens the three dots also hold controls that no longer fit. Some features require a signed-in account.'],
        ['Phone & landscape','Use the bottom bar for interval, drawing tools, Twin, indicators and More. Press and hold for the crosshair. More includes markets, chart settings and replay. Rotate the device for a wider chart.']
      ]],
      ['Chart & layout',[
        ['Daily dividers','Choose Chart → Daily dividers to mark the start of each trading day. On phones use More → Chart type. The lines start off and only appear on intraday time charts with enough room between days.'],
        ['Candles, lines and volume','Open Chart → Chart type & volume to change the price style, volume, session markings and reference levels. Use Colours & background to adjust bodies, borders, wicks and the canvas.'],
        ['Indicators and values','Open Indicators, search by name and select an indicator. Use the wave icon with a number below the toolbar to see indicator values. Select a name to edit settings or the eye to hide a line. Chart → Indicator values hides the dropdown.'],
        ['One to four charts','Under Chart → Layout choose a grid. Select a pane before changing its symbol or interval. Each pane keeps its own header. Saved layouts & sync controls which settings follow across panes.'],
        ['Watchlist and market hours','Open the watchlist to change markets, arrange symbols and compare moves. Enable Range & clock bar to see market status, ranges and scale controls. Time zone changes label times.'],
        ['Focus and full screen','Chart only hides the bars. Press Shift + F to enter focus or use its exit control. Full screen uses the browser. The workspace menu can also open a chart in a separate window.']
      ]],
      ['Drawing basics',[
        ['Create and adjust','Choose a family on the left or Draw on a phone. Follow the small instructions as you place points. Select a drawing to move handles, edit prices and colours, lock it or remove it. Cancel leaves the current tool.'],
        ['Favourites, snap and repeat','Star frequently used tools in the drawing menu. The magnet cycles through off, weak and strong snapping. Keep on repeats a tool. Use Undo and Redo to step through changes.'],
        ['Manage drawings','Open On this chart with Alt + L. Find hidden items, change visibility, reorder or select several drawings. Locked objects must be unlocked before editing. A drawing for the same market can appear on other intervals.'],
        ['Try a tool','Choose Drawing tools below or search for a tool by name. Start drawing closes this guide and activates the tool. A drawing only appears when you place it on the chart.']
      ]],
      ['Smart drawings',[
        ['Find nearby levels','Open Smart to see tracked levels sorted by distance from the latest closed candle. Select a row for its analysis. ATR means the average true range over 14 bars. One ATR is a measure of recent price movement.'],
        ['Enable Smart','Select a supported drawing and choose ✦ Smart. Review the tracked edge or Fibonacci ratio, alerts and filters, then enable it. Order blocks, gaps and Smart levels start with tracking enabled.'],
        ['Read touch dots','One dot marks the deepest wick in a continuous visit. A sweep crosses the edge but closes back. A breakout closes beyond it. A held retest returns from the other side. An invalidated drawing can be hidden in Visibility & cleanup.'],
        ['Understand the percentages','Past rejection counts comparable first tests that moved away by one ATR within ten bars before a closing break. Breaks and unresolved tests count in the total. Fewer than 20 samples show counts only. Extension targets use a separate 20-bar test. These are historical observations.'],
        ['Confluence','A purple badge groups nearby levels from different drawing families on the same side, within 0.15 ATR. Open Smart on a member to see the names. The combined sample requires first touches on the same historical candle.'],
        ['Alerts and filters','Select a condition in Watch for. These Smart alerts run on a newly closed candle while that chart is open. Twin confirmation needs Twin active. Filter by interval, distance or invalidation. Reopen from the drawings list to restore.']
      ]],
      ['Analysis & Twin',[
        ['Twin','Open Twin to read the current interpretation, the level being watched and what would change the view. Review the sample behind a claim. Smart levels nearby can add context. Check the market, interval and data freshness.'],
        ['Markup and structure','Choose Markup for automatic levels, zones and market cycles. Open the structure assistant in Tools & data to explore swings. Market phase summarises current conditions. Availability varies by market.'],
        ['Explore and compare','Explore opens research views. In Tools & data, look for earlier moves of a similar shape, explanations of past moves, or Find markets to scan for conditions. Chart data & evidence shows the inputs available.'],
        ['Volume and price levels','VWAP uses reported volume. The point of control is the most active estimated price bucket. VAH and VAL bound the value area. A low-volume node is a local trough. Some feeds report tick counts.']
      ]],
      ['Replay & scripts',[
        ['Replay a session','Choose Replay, then select an earlier closed candle. Step one candle at a time or play forward at the speed you choose. Restart revisits the starting point. Exit replay before checking current prices.'],
        ['Pine Editor','Open Pine Editor in the workspace menu or Tools & data. Load or enter a script, check it, then apply it to the chart. Use the editor help for supported functions. Check for script errors before relying on its output.'],
        ['Strategy tester','Open Strategy tester, choose a rule or compatible script, then review the tested range, costs and trades. Compare returns with drawdown and sample size. Try a separate period before judging a setup.'],
        ['Alerts','Open Alerts to manage line or script conditions. Check whether an alert needs the page open. Smart drawing alerts have separate settings inside each drawing.']
      ]],
      ['Trade & risk',[
        ['Plan a long or short','Choose a position drawing, place the entry and adjust stop and target. Open settings for size and risk. R is the distance from entry to stop. A position drawing does not place an order.'],
        ['Trade and accounts','Open Trade to inspect available demo accounts, labels and risk settings. Check the selected accounts and the order preview before confirming. Account tools depend on your permissions.'],
        ['P&L and daily limits','Open P&L combines open positions on the selected account. Today shows the day result. Inspect the account details for individual trades. The loss guard can block new orders based on daily losses and planned risk. Closing remains available.']
      ]],
      ['Save & share',[
        ['Save a setup','Use Tools & data → Setups to save and reopen the current configuration. Check Saved layouts & sync for account options. Local settings depend on browser storage.'],
        ['Export and share','Use Tools & data to jump to a date, download candles as CSV, create an image or share a layout when available. Review the contents before sending anything.'],
        ['Account, updates and keys','Open the account control for profile options. The workspace menu contains the update centre, keyboard shortcuts and the return to Aureum Desk. Use Escape to dismiss a menu or cancel drawing.']
      ]]
    ];
    const tools=window.MSDraw?.lessons?.()||[];
    for(const g of DRAW_FAMILIES){
      const rows=g.tools.map(k=>tools.find(t=>t.k===k)).filter(Boolean);
      chapters.push([g.name,rows.map(t=>[t.name,t.tip,t.k,t.steps])]);
    }
    guide.innerHTML='<header><div><small>X CHARTS</small><h2 id="fd-guide-title">Tutorial</h2></div><button aria-label="Close tutorial" data-exit>×</button></header><input type="search" aria-label="Search tutorials" placeholder="Search a feature or drawing tool…"><div class="fd-guide-body"><nav aria-label="Topics"></nav><main></main></div>';
    const nav=guide.querySelector('nav'),main=guide.querySelector('main'),search=guide.querySelector('input');
    const chapterBtns=chapters.map(([name],i)=>'<button data-topic="'+i+'">'+esc(name)+'</button>');
    nav.innerHTML=chapterBtns.slice(0,8).join('')+'<small>DRAWING TOOLS</small>'+chapterBtns.slice(8).join('');
    function show(i){
      const query=search.value.trim().toLowerCase();
      for(const b of nav.querySelectorAll('button'))b.setAttribute('aria-pressed',String(!query&&Number(b.dataset.topic)===i));
      let html='';
      chapters.forEach(([name,rows],j)=>{
        if(!query&&j!==i)return;
        const matches=rows.filter(([title,desc,k])=>!query||[name,title,desc,k].join(' ').toLowerCase().includes(query));
        if(!matches.length)return;
        html+='<h3>'+esc(name)+'</h3>'+matches.map(([title,desc,k,steps])=>'<article><b>'+esc(title)+'</b><p>'+esc(desc)+'</p>'+(k?'<ol>'+steps.map(step=>'<li>'+esc(step)+'</li>').join('')+'</ol><button data-try="'+esc(k)+'">Start drawing ↗</button>':'')+'</article>').join('');
      });
      main.innerHTML=html||'<p>No results. Try “replay”, “VWAP” or “alerts”.</p>';main.scrollTop=0;
    }
    guide.onclick=e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.hasAttribute('data-exit'))guide.close();
      else if(b.dataset.topic){search.value='';show(+b.dataset.topic);}
      else if(b.dataset.try){guide.close();window.MSDraw.tool(b.dataset.try);}
    };
    search.oninput=()=>show(0);
    guide.onkeydown=e=>e.stopPropagation();
    guide.onclose=()=>guide.remove();
    (document.fullscreenElement||document.body).append(guide);show(0);guide.showModal();
  }

  const desktopFloat=()=>matchMedia('(min-width: 701px)').matches&&!handset&&!UP();
  function floatingDesktop(){
    const tutorial=document.createElement('button');
    tutorial.type='button';tutorial.id='cp-learn';tutorial.className='cp-b';
    tutorial.setAttribute('aria-haspopup','dialog');tutorial.textContent='Tutorial';tutorial.onclick=chartTutorial;
    $('#cp-acct').before(tutorial);
    const app=$('#cp-app'),bar=$('.cp-bar'),media=matchMedia('(min-width: 701px)');
    const roots=[],moved=[];
    function group(name){
      const el=document.createElement('div');el.className='fd-group fd-'+name;el.setAttribute('role','group');el.setAttribute('aria-label',name);
      roots.push(el);bar.append(el);return el;
    }
    function move(parent,selector){
      const el=$(selector);if(!el)return;
      const slot=document.createComment(selector);el.before(slot);moved.push([slot,el]);parent.append(el);
    }
    function add(parent,kind,text,path){
      const b=document.createElement('button');b.type='button';b.className='cp-b fd-action';b.dataset.fd=kind;
      b.setAttribute('aria-haspopup','dialog');b.title=text;b.setAttribute('aria-label',text);
      b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" width="17" height="17" aria-hidden="true"><path d="'+path+'"/></svg><span>'+text+'</span>';
      b.onclick=()=>floatMenu(b,kind);parent.append(b);
    }
    function update(){
      const on=desktopFloat();
      // The global desk theme also styles headers. Only the floating controls should cast a shadow.
      const phone=!on&&!UP();
      for(const el of [$('#cp-b-sym'),$('#cp-px')]){
        if(phone)el.style.setProperty('color','var(--mobile-ink, inherit)','important');
        else el.style.removeProperty('color');
      }
      for(const [prop,value] of Object.entries({
        background:on?'transparent':'color-mix(in srgb,var(--mobile-bg,var(--au-bg,#161b24)) 94%,transparent)',
        'box-shadow':on?'none':'0 3px 14px #10192a26,0 0 0 1px #8092b540',
        'border-radius':on?'0':'20px',border:'none','backdrop-filter':'none'
      })){
        if(on||phone)bar.style.setProperty(prop,value,'important');
        else bar.style.removeProperty(prop);
      }
      if(on===floating() && (!on || roots.length))return;
      closePop();app.toggleAttribute('data-float',on);
      if(!on){
        for(const [slot,el] of moved.splice(0))slot.replaceWith(el);
        for(const el of roots.splice(0))el.remove();
        return;
      }
      const market=group('market'),tools=group('tools'),account=group('account');
      for(const q of ['.cp-brand','#cp-b-sym','#cp-b-tf','#cp-px'])move(market,q);
      add(tools,'view','Chart','M5 4v3m0 9v4M2.5 7h5v9h-5zM12 2v3m0 7v5M9.5 5h5v7h-5zM19 6v5m0 7v4m-2.5-11h5v7h-5z');
      move(tools,'#cp-b-ind');
      add(tools,'smart','Smart','M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z');
      for(const q of ['#cp-b-rp','#cp-b-trade','#cp-b-room','#cp-twin'])move(tools,q);
      for(const q of ['#cp-b-wl','#cp-b-fs','#cp-learn','#cp-acct','#cp-b-in','#cp-b-more'])move(account,q);
      $('#cp-b-more').title='Workspace, analysis and tools';
      if(CELLS[S.act])phoneReadout();
    }
    media.addEventListener('change',update);update();
  }

  function wire() {
    $('#cp-b-sym').addEventListener('click', () => openPal('sym'));
    $('#cp-b-tf').addEventListener('click', (e) => floating()?floatMenu(e.currentTarget,'interval'):openTf(S.act, e.currentTarget));
    $('#cp-b-type').addEventListener('click', (e) => openType(e.currentTarget));
    $('#cp-b-pine').addEventListener('click', (e) => {
      if (window.CPS?.isOpen()) window.CPS.requestClose();
      else openInd(e.currentTarget, null, true);
    });
    $('#cp-b-ind').addEventListener('click', (e) => { if (!pop.hidden && pop.anchor === e.currentTarget && pop.classList.contains('indp')) closePop(); else openInd(e.currentTarget); });   // pressed again, it closes
    const mb = $('#cp-b-mk'); if (mb) { if (!MK) mb.hidden = true; mb.addEventListener('click', (e) => openMk(e.currentTarget)); }
    setInterval(() => { if (S.mk.on && !document.hidden) [...new Set(S.cells.slice(0, S.n).map((x) => x.k))].forEach((k) => MK && mkFree(k) && MK.want(k, mkShow())); }, 10e3);
    $('#cp-b-look').addEventListener('click', (e) => openLook(e.currentTarget));
    $('#cp-b-more').addEventListener('click', (e) => openBarMore(e.currentTarget));
    $('#cp-b-focus').addEventListener('click', () => focus(true)); $('#cp-focus-x').addEventListener('click', () => focus(false));
    $('#cp-lay').addEventListener('click', (e) => { const b = e.target.closest('[data-n]'); if (b) layout(+b.dataset.n); });
    $('#cp-b-sync').addEventListener('click', (e) => openLay(e.currentTarget)); $('#cp-st-clock').addEventListener('click', (e) => openTz(e.currentTarget));
    $('#cp-b-rp').addEventListener('click', () => { const c = act(); if (c.replay) { rp(c,'exit');return; } if(c.pick){setPick(c,false);note('Replay selection cancelled.');return;} if(CR.capture(c.bars,tfOf(c),Date.now()/1000).length<23){note('Replay needs at least 23 closed candles loaded.');return;}setPick(c,true);note('The shaded side is what the replay hides. Click the candle to start from, or press Replay again to cancel.'); });
    $('#cp-b-shot').addEventListener('click', (e) => openTools(e.currentTarget));
    $('#cp-skip').addEventListener('click', (e) => { e.preventDefault(); act().el.focus({ preventScroll: true }); });
    $('#cp-b-trade').addEventListener('click', trade);
    $('#cp-b-pop').addEventListener('click', popOut); $('#cp-b-theme').addEventListener('click', theme);
    $('#cp-b-install').addEventListener('click', () => { if (installEv) { const ev = installEv; installEv = null; instBtn(); ev.prompt(); } }); instBtn();
    $('#cp-b-fs').addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); });
    // Desktop tools live in the header. The chart keeps its full height until ranges are requested.
    const dockButton=(id,label,icon,text,run)=>{
      const btn=document.createElement('button');
      btn.type='button'; btn.className='cp-b cp-dock'; btn.id=id; btn.title=label; btn.setAttribute('aria-label',label);
      btn.innerHTML='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icon+'"/></svg>'+(text?'<span>'+text+'</span>':'');
      btn.addEventListener('click',()=>{closePop();run(btn);});
      $('#cp-b-wl').before(btn);
      return btn;
    };
    if(document.getElementById('pl-twin')){
      const research=dockButton('cp-twin','Aureum Twin · paper research','M3 4h18v16H3zM14 4v16M6 14l2-4 3 2M17 9h1M17 13h1','Twin',()=>{
        const twin=document.getElementById('au-twin');
        if(twin?.open)twin.close();
        else document.getElementById('pl-twin').click();
      });
      research.setAttribute('aria-expanded','false');
    }
    const railSwitch=dockButton('cp-rail-switch','Drawing toolbar','M3 3h18v18H3zM9 3v18M6 7h.1M6 11h.1M6 15h.1','',()=>showRail(document.body.hasAttribute('data-rail-off')));
    const stripSwitch=dockButton('cp-strip-switch','Time ranges, session clock and scale controls','M4 5h16v15H4zM8 3v4m8-4v4M4 10h16M8 15h8','Ranges',()=>showStrip(!document.body.hasAttribute('data-strip')));
    railSwitch.setAttribute('aria-controls','cp-rail');
    $('.cp-st').id='cp-status-strip';stripSwitch.setAttribute('aria-controls','cp-status-strip');
    function showRail(on){
      document.body.toggleAttribute('data-rail-off',!on);
      railSwitch.setAttribute('aria-pressed',String(on));
      ls.set('cp-draw-rail',on?'show':'hide');
    }
    function showStrip(on){
      document.body.toggleAttribute('data-strip',on);
      stripSwitch.setAttribute('aria-expanded',String(on));
      ls.set('cp-range-strip',on?'show':'hide');
    }
    showRail(ls.get('cp-draw-rail')!=='hide');
    showStrip(ls.get('cp-range-strip')==='show');
    const feedLabel=document.createElement('span');
    feedLabel.id='cp-feed-label';
    $('#cp-st-feed').before(feedLabel);
    const moveFeed=()=>{
      const f=$('#cp-st-feed');
      if (innerWidth>=1280 && !document.documentElement.hasAttribute('data-pup')) railSwitch.before(f);
      else feedLabel.after(f);
    };
    moveFeed(); addEventListener('resize',()=>{if(($('#cp-st-feed').parentNode===$('.cp-bar'))!==(innerWidth>=1280&&!document.documentElement.hasAttribute('data-pup')))moveFeed();});
    $('#cp-b-wl').addEventListener('click', () => { S.wl = !S.wl; save(); bar(); if (S.wl) wlQuotes(); });
    $('#cp-b-log').addEventListener('click', () => { S.log = !S.log; if (S.log) S.pct = false; save(); applyMode(); bar(); });
    $('#cp-b-pct').addEventListener('click', () => { S.pct = !S.pct; if (S.pct) S.log = false; save(); applyMode(); bar(); });
    $('#cp-b-auto').addEventListener('click', () => { const c = act(); c.series.priceScale().applyOptions({ autoScale: true }); fit(c); });
    drawingFamilies(); tips(); railCues(); setInterval(() => CELLS.forEach((c) => { if (c.i < S.n) ariaCell(c); }), 4000); setInterval(sayPrice, 60000); setInterval(titleTick, 2000);
    $('#cp-b-draw').addEventListener('click', () => { document.body.toggleAttribute('data-rail'); bar(); });
    phoneWire();
    $('#cp-ranges').addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if (b) range(+b.dataset.d); });
    $('#cp-b-help').addEventListener('click', (e) => { openPop('<h3>Keys</h3><dl><dt>Type a name</dt><dd>change the market (gold, nas, eurusd…)</dd><dt>Type a number</dt><dd>change the timeframe (15, 60, 4h, d)</dd><dt>Alt + T H J V R O F A X C</dt><dd>trend line, level, ray, vertical, box, ellipse, Fibonacci, arrow, text, channel</dd><dt>Alt + K N</dt><dd>cross line (a level and a time in one), triangle</dd><dt>Alt + U S</dt><dd>long and short position (entry, stop, target, reward to risk)</dd><dt>Drawing</dt><dd>pick a tool on the left, then follow the bar at the top of the chart; double-click a tool to keep it on; Esc stops</dd><dt>← →  (Shift: ten)</dt><dd>scroll the chart a candle at a time</dd><dt>+ −</dt><dd>zoom in and out</dd><dt>Home / End</dt><dd>the first candle loaded / the latest candle</dd><dt>Alt + R</dt><dd>reset the view: fit the candles and the price scale</dd><dt>Shift while drawing</dt><dd>keep the second point level, upright or at 45° from the first; a box or ellipse becomes a square or circle</dd><dt>Alt + M</dt><dd>magnet on the candle\'s open, high, low, close</dd><dt>Ctrl + Z / Y</dt><dd>undo and redo a drawing</dd><dt>Ctrl + C / V</dt><dd>copy and paste the selected drawing</dd><dt>Right-click a drawing</dt><dd>duplicate, lock, delete, style</dd><dt>Double-click a level</dt><dd>type its exact price; ↑ ↓ nudge it (Shift: ten ticks)</dd><dt>Right-click a tool</dt><dd>star it: your favourite tools stand at the foot of the chart</dd><dt>Style bar</dt><dd>drag its handle to move it; double-click the handle to send it back</dd><dt>Right-click</dt><dd>reset the view, alert at a price, delete drawings</dd><dt>Right-click the price scale</dt><dd>fit, invert, percent, log, a line or an alert at that price</dd><dt>Alt + ↑ ↓</dt><dd>the next or the one before in the watchlist</dd><dt>Right-click a market</dt><dd>in the watchlist: open it beside, flag it, write a note</dd><dt>1 2 3 4 with Alt</dt><dd>one to four charts</dd><dt>Shift + F</dt><dd>chart only: the bars step aside (Esc brings them back)</dd><dt>In replay</dt><dd>→ forward, ← back, Space play, Esc leave</dd><dt>Tab</dt><dd>to a chart: it becomes the chart in use and says its market, timeframe and last price</dd></dl><p>Drawings are kept per market and show on every chart of that market. A line can carry an alert while this page is open.</p><h3>With a screen reader</h3><p>Each chart is a region named for its market, timeframe and last price (and "in replay" during a replay). Reach it with Tab or your reader\'s list of regions (landmarks); the chart you land on becomes the chart in use, and the keys above act on it.</p><label class="say"><input type="checkbox" data-sw="say" ' + (S.say ? 'checked' : '') + '> <b>Read the price aloud each minute</b></label><p>The same switch is in the <b>Candles</b> menu (on a phone: <b>More</b>). It reads the last price of the chart in use once a minute, quietly, after anything else your reader is saying.</p><h3>Panes and windows</h3><p>Each oscillator has a pane of its own under the price: drag the line between two panes to resize them. <b>New window</b> opens the chart in use on its own, for a second screen. On Windows, <b>Install app</b> (Edge or Chrome) gives X Charts its own window, Start menu and taskbar icon.</p><p class="how">Charts drawn with TradingView Lightweight Charts™ (<a href="https://www.tradingview.com/" target="_blank" rel="noopener">tradingview.com</a>).</p>', e.currentTarget, 'help'); pop.onchange = (ev) => { const t = ev.target; if (t.dataset.sw !== 'say') return; S.say = t.checked; save(); const o = $('#cp-say'); if (o) o.textContent = ''; if (S.say) sayPrice(); }; { const dl = pop.querySelector('dl'); if (dl) { const rows = []; let cur = null; [...dl.children].forEach((n) => { if (n.tagName === 'DT') { cur = document.createElement('div'); cur.className = 'kr'; rows.push(cur); } if (cur) cur.appendChild(n); }); rows.forEach((r) => dl.appendChild(r)); } } });
    // chart keys like TradingView's (15 Dec 2026, owner: "it must have all the keys of TradingView"): ← → scroll a candle (Shift: ten), + and − zoom,
    // Home the first candle loaded, End the latest, Alt+R the view reset. Only when no menu, field or drawing has the keys.
    function navKey(e, c, tg) {
      if (!c || !c.chart || e.ctrlKey || e.metaKey || !pop.hidden || !pal.hidden) return false;
      if (tg && tg !== document.body && !(tg.closest && tg.closest('.cp-cell'))) return false;
      const ts = c.chart.timeScale(), r = ts.getVisibleLogicalRange(); if (!r) return false;
      const w = r.to - r.from, sel = window.msDrawState && window.msDrawState().sel;
      if (e.altKey) { if (e.shiftKey || e.code !== 'KeyR') return false; try { c.chart.priceScale('right').applyOptions({ autoScale: true }); } catch (x) {} fit(c); return true; }
      if (e.key === 'End') { ts.scrollToRealTime(); return true; }
      if (e.key === 'Home') { ts.setVisibleLogicalRange({ from: -2, to: -2 + w }); return true; }
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !sel) { const d = (e.shiftKey ? 10 : 1) * (e.key === 'ArrowLeft' ? -1 : 1); ts.setVisibleLogicalRange({ from: r.from + d, to: r.to + d }); return true; }
      if (e.key === '+' || e.key === '=' || e.key === '-' || e.key === '_') { const f = e.key === '+' || e.key === '=' ? 0.8 : 1.25, nw = Math.max(8, Math.min(5000, w * f)); ts.setVisibleLogicalRange({ from: r.to - nw, to: r.to }); return true; }
      return false;
    }
    document.addEventListener('keydown', (e) => {
      const tg = e.target, typing = tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT' || tg.isContentEditable);
      if (e.key === 'Escape') { if (!pop.hidden) closePop(); else if (window.CPP && window.CPP.stopPick(act())) note('Stopped.'); else if (!pal.hidden) closePal(); else if (document.body.hasAttribute('data-focus')) focus(false); else { const c = act(); if (c && c.pick) setPick(c, false); else if (c && c.replay) rp(c, 'exit'); } return; }
      if (typing || document.querySelector('dialog[open]')) return;
      const c = act();
      if(c&&c.replay&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!(tg?.closest?.('button,a,summary,[role=button]'))) { if (e.key === 'ArrowRight') { e.preventDefault(); rp(c, 'fwd'); return; } if (e.key === 'ArrowLeft') { e.preventDefault(); rp(c, 'back'); return; } if (e.key === ' ') { e.preventDefault(); rp(c, 'play'); return; } }
      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && /^Arrow(Up|Down)$/.test(e.key) && !(tg && tg.closest && tg.closest('.cp-pop, .ms-cmenu, .mv'))) { e.preventDefault(); wlStep(e.key === 'ArrowDown' ? 1 : -1); return; }
      if (e.altKey && /^Digit[1-4]$/.test(e.code)) { e.preventDefault(); layout(+e.code.slice(5)); return; }
      if (e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyF') { e.preventDefault(); focus(!document.body.hasAttribute('data-focus')); return; }
      if (navKey(e, c, tg)) { e.preventDefault(); return; }
      if (e.altKey || e.ctrlKey || e.metaKey || e.key.length !== 1) return;
      if (/[a-z]/i.test(e.key)) { e.preventDefault(); openPal('sym', S.act, e.key); } else if (/\d/.test(e.key)) { e.preventDefault(); openPal('tf', S.act, e.key); }
    });
    document.addEventListener('visibilitychange', () => { streams(); if (!document.hidden) { CELLS.forEach(poll); wlQuotes(); } else CELLS.forEach(c=>{if(c.replay){pauseReplay(c);rpText(c);}}); });
    new MutationObserver(relook).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }
  // ---- the paper trading account (4 Dec 2026, step 1c): the Desk's own script (assets/ms-paper.js) on the active chart's market.
  // Pro gives it the host the Desk gives: the market, the instrument table (copied from the Desk at build, window.MS_INST), its
  // one-minute candles, the 15-minute candles of the ATR stop, and a read of past candles for the catch-up. Play money in this
  // browser only; every order carries a stop (the engine refuses one without). Off until the member switches it on (Tools).
  const PP = { k: null, m1: [], m15: [], at1: 0, at15: 0, busy: false };
  async function ppFeed() {
    const k = S.cells[S.act] ? S.cells[S.act].k : null; if (!k || document.hidden || !(window.msPaperOn && window.msPaperOn()) || PP.busy) return;
    if (k !== PP.k) { PP.k = k; PP.m1 = []; PP.m15 = []; PP.at1 = PP.at15 = 0; }
    const t = Date.now(); PP.busy = true;
    try {
      if (t - PP.at1 > 8e3) { PP.at1 = t; 
        // the candles since the last one held (23 Dec 2026): always the last five left a hole after the tab had been hidden, and a stop hit in it was never seen
        const n = PP.m1.length ? Math.min(1500, Math.max(5, Math.ceil((t / 1000 - PP.m1[PP.m1.length - 1].time) / 60) + 3)) : 1500, b = await bars(k, '1m', 'n=' + n); if (PP.k === k && b.length) { const m = new Map((n === 1500 ? [] : PP.m1).map((x) => [x.time, x])); b.forEach((x) => m.set(x.time, x)); PP.m1 = [...m.values()].sort((a, z) => a.time - z.time).slice(-1500); } }
      if (t - PP.at15 > 60e3) { PP.at15 = t; const b = await bars(k, '15m', 'n=200'); if (PP.k === k) PP.m15 = b; }
    } catch (e) {} finally { PP.busy = false; }
  }
  // ---- price scale mode, bid / ask lines, compare (4 Dec 2026, step 1c: the Desk's % scale, compare and bid / ask lines) ----
  // one mode a chart: a compare line needs the percent scale (both lines from the first candle in view); else Log or % or plain

  // the price scale's own menu (15 Dec 2026, from the audit against TradingView): a right-click on the scale offers fit, invert, percent, log, and a line or an alert at that price
  let SMENU = null;
  function scaleMenu(c, ev) {
    const r = c.host.getBoundingClientRect(); let price = null; try { price = c.series.coordinateToPrice(ev.clientY - r.top); } catch (e) {}
    if (!SMENU) { SMENU = document.createElement('div'); SMENU.id = 'cp-smenu'; SMENU.className = 'ms-cmenu'; SMENU.setAttribute('role', 'menu'); SMENU.hidden = true; document.body.appendChild(SMENU);
      document.addEventListener('pointerdown', (e) => { if (!SMENU.hidden && !SMENU.contains(e.target)) SMENU.hidden = true; }, true); document.addEventListener('keydown', (e) => { if (e.key === 'Escape') SMENU.hidden = true; });
      SMENU.addEventListener('click', (e) => { const b = e.target.closest('button[data-sm]'); if (!b) return; SMENU.hidden = true; const k = b.dataset.sm, cc = SMENU.cell;
        if (k === 'fit') { cc.series.priceScale().applyOptions({ autoScale: true }); fit(cc); } else if (k === 'inv') { S.inv = !S.inv; save(); applyMode(); } else if (k === 'pct' || k === 'log') { const t = $('#cp-b-' + k); if (t) t.click(); }
        else if (k === 'cp') { const t = SMENU.price.toFixed(mk(cc).dec); navigator.clipboard.writeText(t).then(() => note(`Copied: ${t}`), () => note('The browser did not allow the copy.')); }
        else if ((k === 'hl' || k === 'al') && SMENU.price > 0 && window.msDrawLevel) { const rc = (window.msCharts.list || []).find((x) => x.id === 'cp' + cc.i); if (rc) window.msDrawLevel(rc, SMENU.price, k === 'al'); } }); }
    SMENU.cell = c; SMENU.price = price; const fp = price > 0 ? C.fmtPx(price, mk(c).dec) : '', on = (v) => (v ? ' <span aria-hidden="true">✓</span>' : '');
    SMENU.innerHTML = `<button type="button" role="menuitem" data-sm="fit">Fit the price to the candles</button><button type="button" role="menuitem" data-sm="inv">Invert the scale${on(S.inv)}</button><button type="button" role="menuitem" data-sm="pct">Percent scale${on(S.pct)}</button><button type="button" role="menuitem" data-sm="log">Logarithmic scale${on(S.log)}</button>`
      + (fp ? `<hr class="cm-sep"><button type="button" role="menuitem" data-sm="hl">Horizontal line at ${fp}</button><button type="button" role="menuitem" data-sm="al">Alert at ${fp}</button><button type="button" role="menuitem" data-sm="cp">Copy ${fp}</button>` : '');
    SMENU.hidden = false; const bw = SMENU.offsetWidth || 230, bh = SMENU.offsetHeight || 190; SMENU.style.transform = `translate(${Math.round(Math.max(8, Math.min(innerWidth - bw - 8, ev.clientX - bw + 6)))}px, ${Math.round(Math.max(8, Math.min(innerHeight - bh - 8, ev.clientY)))}px)`;
    const f = SMENU.querySelector('button'); if (f) f.focus({ preventScroll: true }); }
  const modeOf = (c) => (S.cells[c.i].cmp ? 2 : S.log ? 1 : S.pct ? 2 : 0);
  const applyMode = () => CELLS.forEach((c) => { try { c.chart.priceScale('right').applyOptions({ mode: modeOf(c), invertScale: !!S.inv }); } catch (e) {} });
  function baLines(c) {
    const q = Q[S.cells[c.i].k], tgt = c.over || c.series, on = S.ba && c.i < S.n && !c.replay && q && q.live && Number.isFinite(q.bid) && Number.isFinite(q.ask);
    if (c.ba && (!on || c.ba.s !== tgt)) { try { c.ba.s.removePriceLine(c.ba.b); c.ba.s.removePriceLine(c.ba.a); } catch (e) {} c.ba = null; }
    if (!on) return;
    if (!c.ba) { const o = (t, col) => ({ price: t === 'Bid' ? q.bid : q.ask, color: col, lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: t });
      c.ba = { s: tgt, b: tgt.createPriceLine(o('Bid', LK.dn)), a: tgt.createPriceLine(o('Ask', LK.up)) }; return; }
    c.ba.b.applyOptions({ price: q.bid }); c.ba.a.applyOptions({ price: q.ask });
  }
  const baAll = () => CELLS.forEach(baLines);
  const comparisonStyle = (c,k) => ({ color: '#6aa5ff', lineWidth: 2, priceLineVisible: false, lastValueVisible: true, visible:!c.replay, title: C.labelOf(k), crosshairMarkerVisible: false });
  async function cmpLoad(c) {
    if (c.cmpS) { try { c.chart.removeSeries(c.cmpS); } catch (e) {} c.cmpS = null; }
    const cell = S.cells[c.i], k = cell.cmp; if (k && k === cell.k) delete cell.cmp; applyMode(); if (!cell.cmp || c.i >= S.n || built(c)) return;   // another market's times have no place among bricks
    const key = c.key; const series=c.cmpS = c.chart.addSeries(LW.LineSeries, comparisonStyle(c,k));
    try { const B = await bars(k, cell.tf, 'n=' + Math.min(1500, Math.max(300, c.bars.length))); if (key === c.key && c.cmpS===series && S.cells[c.i].cmp === k) series.setData(B.map((b) => ({ time: b.time + tzOf(c), value: b.close }))); } catch (e) {}
  }
  async function cmpPoll(c, n = 4) { const k=S.cells[c.i].cmp,series=c.cmpS,key=c.key; if(!k||!series||c.replay)return; try { const B=await bars(k,S.cells[c.i].tf,'n='+n);if(c.cmpS!==series||c.key!==key||S.cells[c.i].cmp!==k||c.replay)return;const D=series.data(),end=D.length?D[D.length-1].time:-Infinity;for(const b of B)if(b.time+tzOf(c)>=end)series.update({time:b.time+tzOf(c),value:b.close}); } catch(e) {} }
  // the structure assistant (assets/ms-struct-assistant.js, the Desk's own): the facts of the active chart's market, read by the
  // markup module from closed D1 to M5 candles (CPM.facts), in the Desk's shape
  window.msStructFacts = () => { const c = act(), m = c && mk(c); return MK && m ? MK.facts(S.cells[S.act].k, m.label, m.dec, c.replay ? { bars: raw(c), sec: tfOf(c).sec } : null) : null; };
  // the paper account sizes a cross (EUR/GBP) through its quote currency's dollar rate, as the Desk does; this page never set it, so the size read
  // "50,000 units" (23 Dec 2026). The watchlist's price of that pair when it is there, else its latest H1 candle, read again after 10 minutes.
  const FXR = {};
  function legRate(leg) {
    if (!leg) return 1; const [k, dir] = leg, q = Q[k], r = FXR[k] || (FXR[k] = { at: 0, v: null });
    const v = q && q.live && Date.now() - q.at < 60e3 && q.px > 0 ? q.px : r.v;
    if (!(q && v === q.px) && Date.now() - r.at > (r.v ? 600e3 : 30e3)) { r.at = Date.now(); bars(k, '1h', 'n=2').then((B) => { if (B.length && B[B.length - 1].close > 0) { r.v = B[B.length - 1].close; document.dispatchEvent(new Event('ms:rate')); } }).catch(() => {}); }
    return v > 0 ? (dir > 0 ? v : 1 / v) : null;
  }
  window.msQuoteUsd = (I) => (I && I.quote ? legRate(I.quote) : null);
  // one unit of a currency in another, for the position tool (23 Dec 2026): it asked for the rate to be typed. null while a rate loads or is not known
  const RATE_CCY = /^(USD|EUR|GBP|AUD|NZD|JPY|CHF|CAD|HKD|SGD|CNH|XAG|MXN|ZAR|SEK|NOK|TRY|PLN)$/;
  const rateOf = (from, to) => { if (from === to) return 1; if (!RATE_CCY.test(from) || !RATE_CCY.test(to)) return null; const a = legRate(C.usdLeg(from)), b = legRate(C.usdLeg(to)); return a > 0 && b > 0 ? a / b : null; };
  function paperHost() {
    if (window.msPaperHost) return;
    const tz = (B) => B.map((b) => ({ time: b.time + TZ, open: b.open, high: b.high, low: b.low, close: b.close }));
    window.msPaperHost = {
      account: ACCT_U,
      canManage: user => !!user && user===ACCT_U && !GUEST && !VT && !POP && !VIEW &&
        !!CELLS[S.act] && !act().replay && !act().past,
      get key() { return S.cells[S.act] ? S.cells[S.act].k : 'xau'; }, insts: Object.fromEntries(C.MARKETS.map((m) => [m.k, (window.MS_INST || {})[m.k] || C.instOf(m.k)])), get TZ() { return TZ; },
      m1: () => (PP.k === window.msPaperHost.key ? tz(PP.m1) : []), atr: () => (PP.k === window.msPaperHost.key ? tz(PP.m15) : []),
      // (k, from, to): one window of the catch-up, marked whole (an empty window is a closed market); a failed read answers null
      since: async (k, from, to) => { try { const b = await bars(k, '1m', `from=${Math.floor(from)}&to=${Math.ceil(to || Date.now() / 1000)}`); b.whole = true; return b; } catch (e) { return null; } } };
    window.msAlertSnd = S.asnd !== false; ppFeed(); setInterval(ppFeed, 2000); setTimeout(condLoad, 5000); setTimeout(() => { if ((S.sal || []).length) farLoad(); }, 6000); setInterval(() => { if (CONDS === false || (CONDS && CONDS.some((r) => r.on))) condLoad(); }, 60e3);
    document.addEventListener('ms:paper', ppFeed);
    document.dispatchEvent(new Event('ms:paperhost'));
  }
  function start() {
    if (window.CP_EARLY) window.CP_EARLY.started = performance.now();
    $('#cp-gate').hidden = true; $('#cp-app').hidden = false;
    if (!ls.get('cp-state') || PHONE.matches || SIDE.matches || FULLV()) S.wl = false;   // a narrow screen (or a phone on its side, round 20) opens on the chart; the watchlist is one tap away
    window.msCharts = window.msCharts || { list: [], add(cx) { this.list.push(cx); document.dispatchEvent(new CustomEvent('ms:chart', { detail: cx })); } };
    // /pro?s=<market> (the Desk's Charts links, 5 Dec 2026): the chart in use opens on that market
    { let q = null; try { q = new URLSearchParams(location.search).get('s'); } catch (e) {} if (q && C.BY[q]) { const cl = S.cells[S.act]; cl.k = q; if (!C.tfOk(q, cl.tf)) cl.tf = '1h'; delete cl.cmp; save(); } }
    // Resolve the workspace geometry before the library allocates its canvases.
    // Opening with the default sidebar and then expanding triggers a second resize.
    document.body.dataset.wl = S.wl ? '1' : '0';
    $('#cp-app').toggleAttribute('data-float', desktopFloat());
    const initialLayout = C.layOf(S.lay);
    if (initialLayout) {
      const grid = $('#cp-grid');
      grid.dataset.n = initialLayout.n;
      grid.dataset.lay = initialLayout.id;
      sizeGrid(initialLayout);
    }
    for (let i = 0; i < Math.max(1, S.n); i++) mkCell(i);   // only the charts in view: layout() makes the others when they are asked for
    wire(); layout(S.lay); floatingDesktop(); wl(); wlQuotes(); clock(); paperHost(); applyMode();
    new ResizeObserver(() => { sizeCells(); CELLS.forEach((c) => { if (c.i < S.n && c.bars.length) { margins(c, true); legend(c); } sessSoon(c); if (c && c.wm) try { mark(c); } catch (e) {} }); }).observe($('#cp-grid'));   // the watermark follows the cell's width
    setInterval(clock, 1000); setInterval(wlQuotes, 60e3);
    let n = 0; setInterval(() => { n++; renew(); if (n % 60 === 0 && window.CPDisk) for (const c of CELLS) if (c.i < S.n && !c.stale && !c.replay && !c.past && c.key && S.cells[c.i].tf !== '1Y') window.CPDisk.put(c.key, c.bars); for (const c of CELLS) if (document.hidden || n % C.pollSec(tfOf(c).sec) === 0) poll(c); if (n % 20 === 0) for (const k of Object.keys(ES)) if (Date.now() - ES[k].at > 15e3 && !C.weekend(Date.now() / 1000)) { ES[k].close(); delete ES[k]; streams(); } }, 1000);
  }
  // Research readout uses only the active chart's already-loaded data and its completed test metadata.
  // Never send source code, trade rows, account values, or other chart reports to the planner.
  function companionChartReport(topic, c) {
    const cell = S.cells[c.i], label = C.labelOf(cell.k) + ' · ' + cell.tf;
    const utc = (n) => Number.isSafeInteger(n) && Math.abs(n) <= 8640000000000
      ? new Date(n * 1000).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : 'unknown time';
    if (topic === 'candles') {
      const B = raw(c);
      if (!B.length) return label + ': no candles are loaded yet.';
      return label + ': ' + B.length + ' ' + (c.replay ? 'candles available up to the replay cursor' : 'candles loaded in this chart')
        + ' · ' + utc(B[0].time) + ' to ' + utc(B[B.length - 1].time) + '. This is the loaded window, not a check of feed completeness.';
    }
    if (topic !== 'backtest') throw Error('Unsupported chart research report.');
    const r = COMPANION_CHART_RESULTS.get(c.i);
    const replayEnd = c.replay ? shown(c).at(-1)?.time : null;
    if (!r || r.market !== cell.k || r.frame !== cell.tf || r.replay !== !!c.replay ||
        (c.replay && (!Number.isFinite(replayEnd) || r.t1 > replayEnd))) {
      return label + ': no matching completed chart backtest. Run the Strategy tester on this chart first.';
    }
    let report = label + ' · Last completed historical simulation' + (r.replay ? ' (replay)' : '')
      + ' · ' + r.n + ' candles from ' + utc(r.t0) + ' to ' + utc(r.t1) + ' · ' + r.trades + ' simulated ' + (r.trades === 1 ? 'trade.' : 'trades.');
    if (r.trades && Number.isFinite(r.winRate)) report += ' Win rate ' + (r.winRate * 100).toFixed(1) + '%.';
    if (r.trades && Number.isFinite(r.total)) report += ' Net ' + r.total.toFixed(2) + ' R.';
    if (Number.isSafeInteger(r.outTrades)) report += ' Held-out segment: ' + r.outTrades + ' trades'
      + (r.outTrades && Number.isFinite(r.outMean) ? ', ' + r.outMean.toFixed(2) + ' R per trade' : '') + '.';
    if (r.trades < 30) report += ' Small sample; treat it cautiously.';
    return report + ' This is the last run, not a new test or a forecast.';
  }
  function companionBuiltInPlan(allowRunning=false){
    if(!CELLS[S.act]||!window.CPSTRAT)throw Error('X Charts is still loading.');
    if(STRAT_BUSY&&!allowRunning)throw Error('A chart backtest is already running.');
    if(STRATUI?.mode&&STRATUI.mode!=='rule')throw Error('Select “An indicator rule” in the Strategy tester first. No script or saved strategy was run.');
    const c=CELLS[S.act],market=S.cells[c.i].k,frame=S.cells[c.i].tf,B=raw(c),ST=window.CPSTRAT;
    const sp=!pop.hidden&&pop.classList.contains('strat')&&pop.chartSettingsSnapshot?pop.chartSettingsSnapshot():ST.cleanSpec(STRAT||{});
    const label=ST.RULES[sp.rule]?.name,hist=+STRATUI?.hist||0;
    if(!label||!B.length)throw Error('Load chart candles and select a built-in rule before preparing a run.');
    const scopeKey=JSON.stringify([c.i,market,frame,c.replay?.at??null,hist,sp]);
    const key=JSON.stringify([scopeKey,B.length,B[0].time,B[B.length-1].time]);
    const data=hist>B.length?'load more history (target '+hist+' candles)':B.length+' currently loaded candles';
    const summary=C.labelOf(market)+' · '+frame+' · '+label+' · '+data+' · '+sp.riskPct+'% risk · '+sp.costPct+'% commission · '+sp.slipPct+'% slippage (per fill). Historical simulation only.';
    return {c,key,scopeKey,summary};
  }
  async function runApprovedChartBacktest(plan){
    const active=plan.c,before=COMPANION_CHART_RESULTS.get(active.i);
    if(pop.hidden||!pop.classList.contains('strat'))openStrat($('#cp-b-shot'),false);
    if(pop.hidden||!pop.classList.contains('strat')||!pop.chartBacktest)throw Error('The chart Strategy tester is unavailable.');
    const r=await pop.chartBacktest(()=>{try{const current=companionBuiltInPlan(true);return current.c===active&&current.scopeKey===plan.scopeKey;}catch{return false;}});
    if(!r||r.error)throw Error(r?.error||'No new backtest result. The chart or panel may have changed.');
    if(CELLS[S.act]!==active||COMPANION_CHART_RESULTS.get(active.i)===before)throw Error('The active chart changed; no matching new result to report.');
    return 'Historical chart backtest completed. '+companionChartReport('backtest',active);
  }
  // Typed bridge. A plan returned by a provider cannot confirm a simulation.
  /* The pet's hands on the charts (22 Dec 2026, owner: "Need the pet to perform stronger and smarter actions"). Each action waits until
     the chart really shows it (new candles, the line, the indicator) and says what it saw; what does not come in time is an error in
     words. snap() and put() take a whole run back. The person's own drawings are never touched: only lines the pet drew are removed. */
  function petDriver(){
    const sleep=(ms)=>new Promise((ok)=>setTimeout(ok,ms)),fail=(m)=>{throw Object.assign(Error(m),{plain:true});};
    const until=async(test,ms,why)=>{const end=Date.now()+ms;for(;;){if(test())return;if(Date.now()>end)fail(why);await sleep(120);}};
    const nameOf=(x)=>C.labelOf(x.k)+' '+C.TF[x.tf].l;
    const ready=(i)=>{const x=S.cells[i];return until(()=>CELLS[i]&&CELLS[i].key===x.k+'|'+x.tf&&CELLS[i].studyKey===CELLS[i].key&&CELLS[i].bars.length>0,15000,'The candles of '+nameOf(x)+' did not load in time.');};
    // Start from the same saved preferences as the native Indicators menu.
    // A period in this request overrides only the first input, never the saved template.
    const newStudy=(t,n,factory=false)=>{
      const base=factory?{}:S.indDef?.[t]||{}, k=C.IND[t].p[0]?.[0];
      return C.cleanInd([{...base,t,p:{...base.p,...(n&&k?{[k]:n}:{})}}])[0];
    };
    const redo=()=>{S.ind=C.cleanInd(S.ind);save();CELLS.forEach((c)=>{if(c.i<S.n&&c.bars.length){inds(c);legend(c,null);sessSoon(c);}});if(window.msVprofRepaint)window.msVprofRepaint();bar();};
    const title=(x)=>{const d=C.IND[x.t],n=(d.p||[]).map(([k,,v])=>x.p?.[k]??v);return d.name.replace(/ \(.*$/,'')+(n.length?' '+n.join(', '):'');},px=(k,v)=>{const d=(C.BY[k]||{}).dec??2;return Number(v).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});};
    const steady=()=>{if(act().replay)fail('A replay is running, so I left the chart as it is. Say “exit replay” first.');};
    let drawn=[];
    async function draw1(list){
      const c=act(),k=S.cells[c.i].k,cx=(window.msCharts?.list||[]).find((x)=>x.id==='cp'+c.i),last=c.bars[c.bars.length-1].close,out=[];
      if(!cx||!window.MSDraw?.saturnLevel)fail('The drawing tools are not ready yet. Try again in a moment.');
      for(const l of list){
        const p=+Number(l.price).toFixed((C.BY[k]||{}).dec??5);
        if(!(p>last/3&&p<last*3)){out.push(l.name+' '+px(k,p)+' is far from the price ('+px(k,last)+'), so I did not draw it');continue;}
        const has=()=>window.MSDraw.saved(k).some((d)=>d.type==='h'&&Math.abs(d.price-p)<1e-9);
        if(has()){out.push(l.name+' '+px(k,p)+' was already there');continue;}
        window.MSDraw.saturnLevel(cx,p);if(!has())fail('The line at '+px(k,p)+' was not kept.');
        drawn.push([k,p]);out.push(l.name+' '+px(k,p));
      }
      window.MSDraw.unselect();   // no edit bar over the page for a line the member did not click
      return out;
    }
    const D={
      // one or more charts: [{k, tf}]
      async charts(a){
        const L=a.list.map((x,i)=>({k:x.k||S.cells[a.list.length>1?i:S.act].k,tf:x.tf||S.cells[a.list.length>1?i:S.act].tf})).slice(0,4);
        for(const x of L){if(!C.BY[x.k])fail('I do not have that market on the charts.');if(!C.tfOk(x.k,x.tf))fail(C.labelOf(x.k)+' has no '+C.TF[x.tf].l+' chart here.');}
        if(L.length>1)layout(L.length);
        const at=L.map((x,i)=>L.length>1?i:S.act);
        L.forEach((x,i)=>{market1(at[i],x.k);tf1(at[i],x.tf);});bar();wl();
        const res=await Promise.allSettled(at.map(ready)),bad=res.flatMap((r,i)=>r.status==='rejected'?[nameOf(L[i])]:[]);
        const ok=L.filter((x,i)=>res[i].status==='fulfilled').map(nameOf);
        if(!ok.length)fail('The candles of '+bad.join(' and ')+' did not load in time.');
        return 'Showing '+ok.join(', ')+'.'+(bad.length?' '+bad.join(' and ')+' did not load in time.':'')+(PHONE.matches&&L.length>C.PHONE_MAX?' A phone shows the first '+C.PHONE_MAX+'.':'');
      },
      async ind(a,factory){
        await ready(S.act);const said=[];
        for(const w of a.list){
          if(!C.IND[w.t])fail('That indicator is not on this page.');
          const x=newStudy(w.t,w.n,factory),same=S.ind.find((y)=>y.t===x.t&&JSON.stringify(y.p)===JSON.stringify(x.p));
          if(same&&!same.off){said.push(title(same)+' was already on');continue;}
          if(same)delete same.off;else{if(S.ind.length>=8){said.push(title(x)+' was left out: 8 indicators are the most');continue;}S.ind.push(x);}
          redo();const real=S.ind.find((y)=>y.t===x.t&&JSON.stringify(y.p)===JSON.stringify(x.p));
          await until(()=>act().rows?.some((r)=>r.x===real||(r.x.t===x.t&&JSON.stringify(r.x.p)===JSON.stringify(x.p))),4000,title(x)+' did not appear on the chart.');
          const row=act().rows?.find(r=>r.x===real);
          if(row?.vals?.length&&row.vals.every(line=>line.hid)){said.push(title(x)+' is installed with hidden lines');continue;}
          said.push('added '+title(x)+(w.n&&!Object.values(x.p).includes(w.n)?' ('+w.n+' is out of its range)':''));
        }
        return 'Indicators: '+said.join(', ')+'.';
      },
      async unind(a){
        const gone=S.ind.filter((x)=>!a.list||a.list.some((w)=>w.t===x.t&&(!w.n||Object.values(x.p).includes(w.n))));
        if(!gone.length)return a.list?'That indicator is not on the chart.':'There are no indicators on the chart.';
        S.ind=S.ind.filter((x)=>!gone.includes(x));redo();return 'Removed '+gone.map(title).join(', ')+'.';
      },
      // Saturn's planner (batch 124): the panel in use, closed candles of any timeframe, several drawings at once, and a rule as a script
      async panel(a){if(!(a.n>=1&&a.n<=S.n))fail('There is no panel '+a.n+'.');setAct(a.n-1);await ready(S.act);return 'Panel '+a.n+' is selected.';},
      async rows(a){if(!C.BY[a.k]||!C.TF[a.tf]||!C.tfOk(a.k,a.tf))return null;return (await bars(a.k,a.tf,'n='+Math.min(5000,Math.max(50,a.n|0)))).map((b)=>({time:b.time,open:b.open,high:b.high,low:b.low,close:b.close}));},
      async shapes(a){await ready(S.act);if(a.k!==S.cells[S.act].k&&a.add.length)fail('The market changed, so I drew nothing.');const r=window.MSDraw?.apply?.(a.k,a.add,a.drop);if(!r)fail('This chart does not take drawings now.');return r;},
      async script(a){
        await ready(S.act);if(!window.CPS?.put)fail('Your own indicators are not ready yet. Try again in a moment.');
        if(S.ind.length>=8)fail('Eight indicators are the most. Remove one first.');
        const q=window.CPS.put(a.name,a.code);if(!q)fail('Your script library is full. Delete one first.');
        const bad=window.CPS.error(shown(act())||[],q.id,null,tfOf(act()).sec,chartPineContext(act()));
        if(bad){if(q.own)window.CPS.del(q.id);fail('The rule did not run: '+bad);}
        const was=S.ind.find((x)=>x.sid===q.id);if(was){delete was.off;}else S.ind.push({t:'custom',sid:q.id,p:{}});
        CELLS.forEach((c)=>{c.indSig=null;});redo();
        try{await until(()=>act().rows?.some((r)=>r.x.sid===q.id),5000,'The rule did not appear on the chart.');}catch(e){if(!was){S.ind=S.ind.filter((x)=>x.sid!==q.id);redo();}if(q.own)window.CPS.del(q.id);throw e;}
        return {id:q.id,own:q.own,shown:!was};
      },
      async unscript(a){if(a.id.shown){S.ind=S.ind.filter((x)=>x.sid!==a.id.id);CELLS.forEach((c)=>{c.indSig=null;});redo();}if(a.id.own&&window.CPS?.get(a.id.id)?.code===a.code)window.CPS.del(a.id.id);return 'Removed.';},
      async saved(a){return (window.MSDraw?.saved?.(a.k)||[]).map((d)=>JSON.stringify(d));},
      async hide(a){if(!window.MSDraw?.hide)fail('The drawing tools are not ready.');window.MSDraw.hide(a.on);return 'ok';},
      async level(a){await ready(S.act);return 'On '+C.labelOf(S.cells[S.act].k)+': '+(await draw1([{name:'line at',price:a.price}])).join('; ')+'.';},
      // yesterday's or last week's high and low, from closed daily candles; the week starts on Sunday evening
      async mark(a){
        await ready(S.act);steady();const k=S.cells[S.act].k,B=(await bars(k,'1d','n=30')).sort((x,y)=>x.time-y.time),L=[];
        if(k!==S.cells[S.act].k)fail('The market changed while I was reading it.');
        if(B.length<8)fail('I could not read the daily candles of '+C.labelOf(k)+'.');
        const hl=(x,n)=>{L.push({name:n+' high',price:Math.max(...x.map((b)=>b.high))},{name:n+' low',price:Math.min(...x.map((b)=>b.low))});};
        const day=C.prevDay(B,Date.now()/1000,C.CRYPTO.has(k));
        if(a.what!=='week'){if(!day)fail('I could not read the day before of '+C.labelOf(k)+'.');hl([day],'previous day');}
        if(a.what!=='day'){const w=C.prevWeek(B,Date.now()/1000,C.CRYPTO.has(k));if(!w.length)fail('I could not read last week of '+C.labelOf(k)+'.');hl(w,'last week');}
        return 'Marked on '+C.labelOf(k)+': '+(await draw1(L)).join('; ')+'. Days run on UTC.';
      },
      async recolour(a){
        await ready(S.act);const k=S.cells[S.act].k,mine=drawn.filter((x)=>x[0]===k);let n=0;
        for(const x of mine)if(paint(k,x[1],a.colour)){x[2]=a.colour;n++;}
        if(!n)fail('I have drawn no lines on this chart on this visit, so nothing was recoloured. Say which drawing you mean.');
        return 'Made the '+(n===1?'line':n+' lines')+' I drew '+a.said+'. Say “undo” to put the colour back.';
      },
      async clearSaturnLines(a){
        if(a.k!==S.cells[S.act].k || (a.panel!=null && a.panel!==S.act+1))fail('The active chart changed. Ask me again on the chart you want.');
        const result=window.MSDraw?.clearSaturn?.(a.k);
        if(!result)fail('I could not verify clearing the saved drawings. Check the chart before trying again.');
        drawn=drawn.filter(([k])=>k!==a.k);
        return result;
      },
      async unmark(){const n=drawn.length;clearLines([]);return n?'Removed the '+n+(n===1?' line':' lines')+' I drew. Your own drawings are untouched.':'I have drawn no lines on this visit. Your own drawings are untouched.';},
      async replay(a){
        const c=act();if(a.off){if(!c.replay)return 'No replay is running.';rp(c,'exit');return 'Replay closed. You are back on live candles.';}
        await ready(c.i);if(c.replay)rp(c,'exit');
        const d=new Date();d.setUTCHours(0,0,0,0);const from=d.getTime()/1000-a.days*86400,b=c.bars.slice(0,-2).find((x,i)=>i>=22&&x.time>=from);
        if(!b||c.bars[0].time>from)fail('The loaded candles do not reach back that far on this timeframe. Try a higher one, such as 1h.');
        if(!startReplay(c,b.time)||!c.replay)fail('The replay did not start.');
        return 'Replay started on '+nameOf(S.cells[c.i])+' at '+new Date(b.time*1000).toISOString().slice(0,16).replace('T',' ')+' UTC. Step with the arrow keys or press play.';
      },
      // Explore's tools: four switches, and panels that open beside their button
      async tool(a){
        await ready(S.act);
        if(Object.hasOwn(a,'id')){
          const draw=window.MSDraw;
          if(Object.hasOwn(a,'k')||typeof a.id!=='string'||!['','hr','h','v','cl','extended','t','ray','fe','ft','f','c','pf','p','r','o','tri','a','pl','x','m','pr','dr','w','b','lp','sp','brush'].includes(a.id))
            fail('Choose one supported drawing tool.');
          if(!draw?.tool||!draw.state)fail('The drawing tools are not ready.');
          const id=a.id||null;
          draw.tool(id);
          if(draw.state()?.tool!==id)fail('The drawing tool did not switch. Try again on the chart.');
          return 'ok';
        }
        if(a.k==='picture'){picture();return 'The picture of your chart is ready to save.';}
        if(a.k==='ghost'&&GUEST)fail('Your ghost needs a sign-in.');
        const I=await ideas();if(!I)fail('That tool did not load. Check your connection and try again.');
        const N={traps:'The trap spotter',odds:'Honest odds',ghost:'Your ghost',mood:'The mood light'}[a.k];
        if(N){if(!!a.on===I.on(a.k))return N+(a.on?' is already on.':' is already off.');I.set(a.k,!!a.on);return N+(a.on?' is on.':' is off.')+(a.on&&a.k==='traps'?' Tap a name at the right of the chart to see how often it was a trap.':a.on&&a.k==='odds'?' Tap a dot on the chart to see its odds.':'');}
        I.panel(a.k,$('.cp-bar'));return {twin:'Draw a shape and I look for when price really did it.',futures:'Set your stop and your target to see which came first in the past.',days:'Pick a famous day and live it candle by candle.',story:'Your clip of today is being drawn.'}[a.k]||'Opened.';
      },
      async sight(a){
        await ready(S.act);const h=ideaHost();if(a.k==='markup')return h.markup(!!a.on);
        if(a.k==='zoom'){h.zoom(a.on?1:-1);return a.on?'Closer.':'Further out.';}h.fit();return 'At the latest candle.';
      },
      async layout(a){
        const Y=window.CPSYNC;if(!Y||GUEST||VIEW)fail('Saved layouts need your own charts and a sign-in.');
        if(a.save){const r=Y.saveLayout(a.name,JSON.parse(JSON.stringify(S)));if(typeof r==='string')fail(r);return 'Saved this layout as “'+r.name+'”. Say “open layout '+r.name+'” on any device.';}
        const x=Y.layouts().find((y)=>y.name.toLowerCase()===a.name.toLowerCase());
        if(!x)return Y.layouts().length?'No layout has that name. You have: '+Y.layouts().map((y)=>y.name).join(', ')+'.':'You have no saved layouts yet. Say “save this layout as London”.';
        applyState(withLists(x.state));save();await Promise.all(inLay().map(ready));return 'Opened your layout “'+x.name+'”.';
      }
    };
    const switches=()=>{let x={};try{x=JSON.parse(ls.get('cp-ideas')||'{}')||{};}catch{}return ['traps','odds','ghost','mood'].filter((k)=>x[k]).join(',');};
    // one of the lines drawn here, given a colour (or its own back)
    function paint(k,p,colour){
      const d=window.MSDraw.saved(k).find((d)=>d.type==='h'&&!d.lock&&!d.alert&&window.MSDraw.isSaturn?.(d)&&Math.abs(d.price-p)<1e-9);if(!d)return false;
      if(d.cc===colour)return true;const o={...d};if(colour)o.cc=colour;else delete o.cc;
      return !!window.MSDraw.apply?.(k,[o],[JSON.stringify(d)]);
    }
    function clearLines(keepList){
      for(const [k,p] of drawn.slice(keepList.length)){const i=window.MSDraw.saved(k).findIndex((d)=>d.type==='h'&&!d.lock&&!d.alert&&window.MSDraw.isSaturn?.(d)&&Math.abs(d.price-p)<1e-9);if(i>=0)window.msAlertRemove(k,i);}
      drawn=keepList.slice();
    }
    // Colour preferences belong to the whole workspace. Keep their undo separate
    // from candle data, indicators and drawings, and never replace a manual edit.
    const lookHistory=[];
    let lastLook;
    function chartLook(command){
      const bad=text=>({ok:false,text}), good=text=>({ok:true,text});
      const invalid=()=>bad('Choose a chart preset, grid setting or six-digit colour.');
      const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
      if(!record(command)||!Object.hasOwn(command,'action'))return invalid();
      const action=command.action;
      if(!['apply','undo','reset','list','inspect'].includes(action)||
        Object.keys(command).some(k=>k!=='action'&&(action!=='apply'||!['preset','patch'].includes(k))))return invalid();
      if(action==='list')return good('Chart presets: '+C.PRESETS.map(p=>p.name).join(', ')+'. Try “use the Eclipse chart preset”.');
      if(!S.n||!CELLS[S.act]||typeof LK==='undefined'||!LK)return bad('Wait for X Charts to finish loading.');
      const colour=k=>{
        const raw=String(LK[k]||'');
        return (typeof hexOf==='function'?hexOf(raw):raw).toLowerCase();
      };
      const phoneDefault=typeof phoneCanvas==='function'&&phoneCanvas();
      if(action==='inspect')return good('Chart background '+colour('bg')+', grid lines '+(LK.grid?'on':phoneDefault&&!S.col?.bg?'horizontal only':'off')+
        '. Rising candles use body '+colour('up')+', border '+colour('bUp')+', wick '+colour('wUp')+
        '. Falling candles use body '+colour('dn')+', border '+colour('bDn')+', wick '+colour('wDn')+'.');
      const context=()=>JSON.stringify([ACCT_U,S.n,S.lay,S.theme,typeof lookLayoutRevision==='undefined'?0:lookLayoutRevision]);
      const scope=context(), cells=S.cells, previous=S.col, before=C.cleanCol(previous), signature=JSON.stringify(before);
      if(!lastLook||lastLook.scope!==scope||lastLook.cells!==cells||lastLook.ref!==previous||lastLook.signature!==signature)lookHistory.length=0;
      let next, label;
      if(action==='undo'){
        if(!lookHistory.length)return bad('No matching Saturn colour change to undo in this layout.');
        next=lookHistory[lookHistory.length-1];
        label='Restored the previous chart colours and grid';
      }else if(action==='reset'){
        next={};label='Reset the chart colours and grid';
      }else{
        const patch=Object.hasOwn(command,'patch')?command.patch:{};
        if(!record(patch))return invalid();
        const entries=Object.entries(patch), preset=Object.hasOwn(command,'preset');
        if(!preset&&!entries.length)return invalid();
        for(const [key,value] of entries){
          if(key==='grid'?typeof value!=='boolean':!C.COL_KEYS.includes(key)||!C.hexOk(value))return invalid();
        }
        if(preset){
          const p=C.PRESETS.find(x=>x.id===command.preset);
          if(!p)return invalid();
          next={...p.col,grid:!!before.grid};
          label='Applied '+p.name+(entries.length?' with your changes':'');
        }else{
          next={...before};
          // Adding a background or wick can switch the theme's default palette.
          // Retain every other candle colour as it was actually rendered.
          if(entries.some(([k])=>k!=='grid'))for(const k of C.COL_KEYS){
            if(k!=='bg'&&!Object.hasOwn(patch,k)&&!next[k]&&C.hexOk(colour(k)))next[k]=colour(k);
          }
          label=entries.length===1&&entries[0][0]==='grid'?'Turned grid lines '+(patch.grid?'on':'off'):'Updated the chart colours';
        }
        for(const [k,v] of entries)next[k]=v;
        // A phone without an explicit background always displays horizontal guides.
        if(Object.hasOwn(patch,'grid')&&!patch.grid&&phoneDefault&&!next.bg){
          const lagoon=C.PRESETS.find(p=>p.id==='lagoon').col;
          next.bg=lagoon.bg;
          for(const k of ['bUp','wUp','bDn','wDn'])next[k] ||= next[k.endsWith('Up')?'up':'dn']||lagoon[k];
          next.up ||= lagoon.up;
          next.dn ||= lagoon.dn;
        }
      }
      next=C.cleanCol(next);
      const expected=JSON.stringify(next);
      if(expected===signature)return good('Those chart settings are already in place.');
      let saving=false;
      try{
        S.col=next;
        relook();
        if(context()!==scope||S.cells!==cells||JSON.stringify(C.cleanCol(S.col))!==expected||
          !!LK.grid!==!!next.grid||C.COL_KEYS.some(k=>next[k]&&colour(k)!==next[k]))throw Error('Chart appearance changed');
        saving=true;
        save();
      }catch{
        if(context()===scope&&S.cells===cells&&S.col===next){
          S.col=previous;
          try{relook();}catch{}
          if(saving)try{save();}catch{}
        }
        return bad('I couldn’t verify the change. Check Colours on the chart.');
      }
      if(action==='undo')lookHistory.pop();
      else{lookHistory.push(before);if(lookHistory.length>10)lookHistory.shift();}
      lastLook={scope,cells,ref:S.col,signature:expected};
      if(typeof pop!=='undefined'&&pop&&!pop.hidden&&pop.classList?.contains('lookp'))closePop();
      const candleChange=C.COL_KEYS.some(k=>k!=='bg'&&before[k]!==next[k]);
      const type=S.syn?.type?S.type:S.cells[S.act]?.type||S.type;
      const hint=!candleChange?'':type==='hollow'?' Rising bodies stay hollow.':
        ['line','area','bars','step','baseline','volc','hilo','kagi','pnf'].includes(type)?' Switch to candles to see body, border and wick colours.':'';
      return good(label+(S.n>1?' across all '+S.n+' chart panels.':'.')+hint);
    }
    // A setup replaces studies, colours and chart types across all panels.
    // Never restore it over later manual changes or a different workspace.
    let setupUndo = null;
    function chartSetup(command){
      const fail=text=>({ok:false,text});
      if(!command||typeof command!=='object'||Array.isArray(command)||!Object.hasOwn(command,'action'))return fail('Choose a setup command.');
      const {action,name,to}=command;
      const valid=n=>typeof n==='string'&&!!n.trim()&&n.trim().length<=24&&!/[\u0000-\u001f\u007f<>\u202a-\u202e\u2066-\u2069]/.test(n);
      const fields=['list','undo'].includes(action)?['action']:action==='rename'?['action','name','to']:['action','name'];
      if(!['save','load','inspect','rename','list','undo'].includes(action)||Object.keys(command).length!==fields.length||
         fields.some(f=>!Object.hasOwn(command,f)||(f!=='action'&&!valid(command[f]))))
        return fail('Choose one setup name of 1 to 24 characters.');
      if((typeof VT!=='undefined'&&VT)||(typeof POP!=='undefined'&&POP)||(typeof VIEW!=='undefined'&&VIEW))
        return fail('Open your own main X Charts workspace to use saved setups.');
      const sets=S.sets||[], names=sets.map(x=>x.name), key=n=>n.trim().normalize('NFC').toLowerCase();
      if(action==='list')return {ok:true,names,text:names.length?'Saved setups include '+names.join(', ')+'.':'No saved chart setups yet. Say “save chart setup as London”.'};
      const matches=action==='undo'?[]:sets.filter(x=>key(x.name)===key(name));
      if(matches.length>1)return fail('Several setups match that name. Check them under Tools.');
      const found=matches[0];
      if(!found&&['inspect','rename','load'].includes(action))return fail('No saved setup matches that name. Ask for your chart setups.');
      if(action==='inspect'){
        const studies=found.ind.map(x=>{
          const def=C.IND[x.t],values=(def?.p||[]).map(([key,,fallback,,,,options])=>{
            const value=x.p?.[key]??fallback;
            return options?.[value]??value;
          }).filter(v=>v!=null&&v!=='');
          return (def?.name||x.t)+(values.length?' ('+values.join(', ')+')':'')+(x.off?' (hidden)':'');
        });
        const preset=C.PRESETS.find(p=>C.COL_KEYS.every(k=>p.col[k]===found.col[k]));
        return {ok:true,text:'“'+found.name+'” uses '+found.type+', '+(preset?preset.name:'custom')+' colours and '+
          (found.col.grid?'a grid':'no grid')+'. '+(studies.length?'Indicators include '+studies.join(', ')+'.':'No indicators.')};
      }
      if(!S.cells?.[S.act]||!CELLS[S.act])return fail('Wait for X Charts to finish loading.');
      const closeMenu=()=>{if(typeof pop!=='undefined'&&pop&&!pop.hidden&&pop.classList?.contains('tools'))closePop();};
      if(action==='save'||action==='rename'){
        const target=(action==='rename'?to:name).trim();
        if(sets.some(x=>key(x.name)===key(target)&&(action==='save'||x!==found)))return fail('That name is already in use. Choose another name.');
        if(action==='save'&&sets.length>=8)return fail('All eight setup slots are in use. Manage them under Tools first.');
        if(action==='rename'&&found.name===target)return fail('That setup already has this name.');
        const next=sets.slice();
        if(action==='save'){
          const [item]=C.cleanSets([{name:target,ind:S.ind,col:S.col,type:ty(act())}]);
          if(!item||item.name!==target||item.ind.length!==S.ind.length)return fail('I couldn’t keep every indicator in this setup.');
          next.push(item);
        }else next[sets.indexOf(found)]={...found,name:target};
        const original=S.sets;
        try{S.sets=next;save();}catch{S.sets=original;return fail('I couldn’t save the setup. Check Tools.');}
        closeMenu();
        return {ok:true,names:next.map(x=>x.name),text:(action==='save'?'Saved this setup as “':'Renamed the setup to “')+target+'”.'};
      }
      const capture=()=>({ind:S.ind,col:S.col,type:S.type,types:S.cells.map(x=>x.type)});
      const scope=()=>JSON.stringify([ACCT_U,S.n,S.lay,S.syn?.type,S.theme,S.cells.map(x=>[x.k,x.tf]),
        typeof lookLayoutRevision==='undefined'?0:lookLayoutRevision]);
      const matchesView=pin=>pin&&pin.scope===scope()&&pin.cells===S.cells&&pin.col===S.col&&pin.ind===S.ind&&pin.state===JSON.stringify(capture());
      if(action==='undo'&&!matchesView(setupUndo)){
        setupUndo=null;
        return fail('No matching setup change to undo. I left the charts unchanged.');
      }
      const cells=S.cells, identity=scope(), prior=capture(), reverting=action==='undo';
      const target=reverting?setupUndo.before:C.cleanSets([found])[0];
      if(!target||(!reverting&&target.ind.length!==found.ind.length))return fail('I couldn’t load the whole setup. Check it under Tools.');
      const types=reverting?target.types:S.cells.map(()=>undefined);
      if(!reverting&&JSON.stringify(prior)===JSON.stringify({ind:target.ind,col:target.col,type:target.type,types}))return {ok:true,unchanged:true,text:'That setup is already on the charts.'};
      try{
        useSet(target,reverting?types:undefined);
        if(identity!==scope()||cells!==S.cells||S.type!==target.type||S.cells.some((x,i)=>x.type!==types[i])||
           JSON.stringify(S.col)!==JSON.stringify(target.col)||JSON.stringify(S.ind)!==JSON.stringify(target.ind))throw Error('setup changed');
      }catch{
        setupUndo=null;
        if(cells===S.cells&&identity===scope())try{useSet(prior,prior.types);}catch{}
        return fail('I couldn’t verify the setup. Check your charts under Tools.');
      }
      setupUndo=reverting?null:{scope:identity,cells,ind:S.ind,col:S.col,state:JSON.stringify(capture()),before:{...prior,ind:JSON.parse(JSON.stringify(prior.ind)),col:{...prior.col}}};
      closeMenu();
      return {ok:true,text:reverting?'Restored the previous indicators, colours and chart types.':
        'Loaded “'+found.name+'” on '+(S.n>1?'all '+S.n+' panels':'this chart')+'. Say “undo chart setup” to restore the previous view.'};
    }
    // Numbered study controls belong to the exact list that was shown in chat.
    // Track both references and values because the native editor can edit in place.
    const studyHistory=[];
    let studyMarker,studyRevision=0;
    function chartStudy(command){
      const bad=text=>({ok:false,text}), invalid=()=>bad('Choose one indicator and a supported setting.');
      const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
      if(!record(command)||!Object.hasOwn(command,'action'))return invalid();
      const {action,t,period,patch}=command;
      const generic=['list','undo','favourites'].includes(action);
      const library=['favourite','unfavourite','forgetDefault'].includes(action);
      const indexed=Object.hasOwn(command,'index')||Object.hasOwn(command,'revision');
      const kind=['settings','inspect','up','down','hide','show','edit'].includes(action);
      const keys=['action',...(!generic?['t','period']:[]),...(kind?['index','revision']:[]),...(action==='edit'?['patch']:[])];
      if(!generic&&!library&&!kind&&!['saveDefault','applyDefault','reset','edit'].includes(action)||
        Object.keys(command).some(k=>!keys.includes(k))||indexed&&!kind||
        (!generic&&(!Object.hasOwn(command,'t')||typeof t!=='string'||!Object.hasOwn(C.IND,t)))||
        (Object.hasOwn(command,'period')&&(!Number.isInteger(period)||period<1))||
        (action==='edit'&&!Object.hasOwn(command,'patch')))return invalid();
      if(!Array.isArray(S.ind)||!S.cells?.[S.act]||!CELLS[S.act])return bad('Wait for the chart to load.');
      if((typeof VT!=='undefined'&&VT)||(typeof VIEW!=='undefined'&&VIEW)||(typeof POP!=='undefined'&&POP))
        return bad('Open your own X Charts workspace to manage indicators.');
      const scope=()=>JSON.stringify([ACCT_U,S.n,S.lay,S.act,S.cells.map(x=>[x.k,x.tf]),typeof lookLayoutRevision==='undefined'?0:lookLayoutRevision]);
      const state=()=>JSON.stringify([S.ind,S.favInd||[],S.indDef||{}]);
      const remember=()=>{studyMarker={scope:scope(),cells:S.cells,ind:S.ind,fav:S.favInd,defs:S.indDef,state:state()};studyRevision++;};
      if(!studyMarker||studyMarker.scope!==scope()||studyMarker.cells!==S.cells||studyMarker.ind!==S.ind||
          studyMarker.fav!==S.favInd||studyMarker.defs!==S.indDef||studyMarker.state!==state()){
        studyHistory.length=0;remember();
      }
      const label=x=>{
        const d=C.IND[x.t],name=d.mine?(typeof indName==='function'?indName(x):d.name):x.t.toUpperCase();
        return name+(x.p?.n!=null?' '+x.p.n:'');
      };
      const done=(text,selected)=>({ok:true,text,canUndo:studyHistory.length>0,...(selected===undefined?{}:{selected}),favourites:[...(S.favInd||[])],items:S.ind.map((x,index)=>({
        index,revision:studyRevision,t:x.t,label:label(x),off:!!x.off,custom:!!C.IND[x.t].mine,...(x.p?.n!=null?{period:x.p.n}:{})
      }))});
      const fav=S.favInd||[],defs=S.indDef||{};
      if(action==='list')return done(S.ind.length?'Indicators on the charts include '+S.ind.map(x=>label(x)+(x.off?' (hidden)':'')).join(', ')+'.':'No indicators are on the charts.');
      if(action==='favourites')return done(fav.length?'Favourite indicators include '+fav.map(k=>C.IND[k]?.name||k).join(', ')+'.':'No favourites yet. Try “favourite RSI”.');
      const d=C.IND[t];
      if(d?.mine&&(!indexed||action==='edit'))return bad('Choose that custom indicator from the chart indicator list.');
      if(indexed&&(!Object.hasOwn(command,'index')||!Object.hasOwn(command,'revision')||command.revision!==studyRevision||!Number.isInteger(command.index)))
        return bad('The indicator list changed. Ask for it again.');
      const matches=S.ind.map((x,i)=>x.t===t&&(period===undefined||period===x.p?.n)&&(!indexed||command.index===i)?i:-1).filter(i=>i>=0);
      if(action!=='undo'&&(!library||period!==undefined)&&matches.length!==1)
        return bad(matches.length?'Several indicators match. Choose one from the chart indicator list.':'I couldn’t find that indicator on the charts.');
      const i=matches[0],x=S.ind[i],name=x?label(x):d?.name;
      if(action==='inspect'){
        const inputs=d.p.map(([k,title,def,,,,options])=>title+' '+(options?.[x.p[k]]??x.p[k]??def));
        const levels=x.lvs||d.lv;
        if(levels?.length)inputs.push('levels '+levels.join(' and '));
        if(C.SRC_OK.has(t))inputs.push('source '+(x.src||'close'));
        if(x.c?.some(Boolean))inputs.push('colours '+x.c.map(v=>v||'default').join(', '));
        if(x.lw||x.w)inputs.push('width '+(x.lw||[x.w]).map(v=>v||x.w||'default').join(', '));
        if(x.lt||x.ls)inputs.push('style '+(x.lt||[x.ls]).map(v=>(v??x.ls)||'solid').join(', '));
        return done(name+(x.off?' is hidden.':' is enabled.')+(inputs.length?' '+inputs.join(', ')+'.':''),i);
      }
      if(action==='settings'){
        const anchor=CELLS[S.act].el&&$('.cp-ch',CELLS[S.act].el);
        if(!anchor)return bad('Wait for the chart controls to load.');
        openInd(anchor,i);
        if(pop.hidden||!pop.classList.contains('ind1')||!pop.querySelector('[data-icopy][data-j="'+i+'"]'))return bad('Check the indicator panel. I couldn’t verify its selection.');
        return done('Opened settings for '+name+'.',i);
      }
      let next=S.ind,nextFav=fav,nextDefs=defs,text;
      if(action==='undo'){
        if(!studyHistory.length)return bad('No matching indicator change to undo in this layout.');
        [next,nextFav,nextDefs]=JSON.parse(studyHistory[studyHistory.length-1]);
        text='Restored the previous indicator settings.';
      }else if(library){
        if(action==='forgetDefault'){
          if(!Object.hasOwn(defs,t))return bad('There is no saved default for '+name+'.');
          nextDefs={...defs};delete nextDefs[t];text='Cleared your saved default for '+name+'.';
        }else{
          const add=action==='favourite';
          if(fav.includes(t)===add)return done('Your favourite indicators are already set that way.');
          nextFav=add?[...fav,t]:fav.filter(k=>k!==t);
          text=add?'Added '+d.name+' to favourites.':'Removed '+d.name+' from favourites.';
        }
      }else if(action==='saveDefault'){
        const saved=C.cleanDefs({[t]:x})[t];
        if(!saved)return invalid();
        nextDefs={...defs,[t]:saved};text='Saved '+name+' as your default for new '+t.toUpperCase()+' indicators.';
      }else{
        next=S.ind.slice();
        if(action==='up'||action==='down'){
          const j=i+(action==='up'?-1:1);
          if(!next[j])return bad('That indicator is already at the edge of the list.');
          [next[i],next[j]]=[next[j],next[i]];text='Moved '+name+' '+action+'.';
        }else if(action==='hide'||action==='show'){
          next[i]={...x};if(action==='hide')next[i].off=true;else delete next[i].off;
          next[i]=C.cleanInd([next[i]])[0];
          text=(action==='hide'?'Hid ':'Enabled ')+name+'.';
        }else if(action==='reset'||action==='applyDefault'){
          if(action==='applyDefault'&&!Object.hasOwn(defs,t))return bad('There is no saved default for '+name+'.');
          next[i]=C.cleanInd([action==='reset'?{t}:defs[t]])[0];
          if(!next[i]||next[i].t!==t)return invalid();
          text=action==='reset'?'Reset '+name+' to its original settings.':'Applied your saved default to '+name+'.';
        }else{
          if(!record(patch)||!Object.keys(patch).length||Object.keys(patch).some(k=>!['c','w','ls','src','p','lvs'].includes(k)))return invalid();
          const has=k=>Object.hasOwn(patch,k),y={...x,p:{...x.p}};
          if(has('p')){
            if(!record(patch.p)||!Object.keys(patch.p).length)return invalid();
            for(const [key,value] of Object.entries(patch.p)){
              const param=d.p.find(row=>row[0]===key);
              if(!param||!Number.isFinite(value)||value<(param[3]??1)||value>(param[4]??500))return invalid();
              y.p[key]=value;
            }
            if(y.p.f!=null&&y.p.s!=null&&y.p.f>=y.p.s)return bad('The fast period must be shorter than the slow period.');
          }
          if(has('src')){
            if(!C.SRC_OK.has(t)||!C.SRC_LIST.includes(patch.src))return invalid();
            y.src=patch.src;
          }
          if(has('lvs')){
            const v=patch.lvs;
            if(!d.lv||!Array.isArray(v)||v.length!==d.lv.length||!Array.from(v).every((n,j)=>Number.isFinite(n)&&Math.abs(n)<=10000&&(!j||n>v[j-1])))return invalid();
            y.lvs=v;
          }
          if(has('c')||has('w')||has('ls')){
            if(has('c')&&!C.hexOk(patch.c)||has('w')&&![1,2,3].includes(patch.w)||has('ls')&&!['solid','dot','dash'].includes(patch.ls))return invalid();
            const lines=d.vp?[{hist:true}]:d.out([],y.p,y);
            if(!lines?.length||lines.length>12)return invalid();
            const styled=o=>!o.hist&&!o.dots;
            if((has('w')||has('ls'))&&!lines.some(styled))return invalid();
            if(has('c'))y.c=lines.map(()=>patch.c);
            if(has('w')){y.w=patch.w;y.lw=lines.map((o,j)=>styled(o)?patch.w:x.lw?.[j]??null);}
            if(has('ls')){y.ls=patch.ls;y.lt=lines.map((o,j)=>styled(o)?(patch.ls==='solid'?'':patch.ls):x.lt?.[j]??null);}
          }
          const clean=C.cleanInd([y])[0];
          if(!clean||Object.entries(patch.p||{}).some(([k,v])=>clean.p[k]!==v))return invalid();
          next[i]=clean;text='Updated '+name+'.'+(x.off?' It is still hidden.':'');
        }
      }
      const expected=JSON.stringify([next,nextFav,nextDefs]);
      if(expected===studyMarker.state)return done('Those indicator settings are already in place.');
      const prior=studyMarker;
      const changed=JSON.stringify(next)!==JSON.stringify(S.ind);
      try{
        S.ind=next;S.favInd=nextFav;S.indDef=nextDefs;
        if(changed)redo();else save();
        if(scope()!==prior.scope||S.cells!==prior.cells||state()!==expected)throw Error('indicator changed');
      }catch{
        studyHistory.length=0;studyMarker=null;
        if(scope()===prior.scope&&S.cells===prior.cells){
          S.ind=prior.ind;S.favInd=prior.fav;S.indDef=prior.defs;
          try{if(changed)redo();else save();}catch{}
        }
        return bad('I couldn’t verify that indicator change. Check the Indicators panel.');
      }
      if(action==='undo')studyHistory.pop();
      else{studyHistory.push(prior.state);if(studyHistory.length>10)studyHistory.shift();}
      remember();
      if(typeof pop!=='undefined'&&pop&&!pop.hidden&&pop.classList?.contains('indp'))closePop();
      return done(text,action==='up'?i-1:action==='down'?i+1:i);
    }
    // The two lists have different numbering. Only a still-current review
    // can activate a choice or remove a background copy.
    let salVersion=0,salView,salBusy=false;
    let markView,markRevision=0;
    async function chartMarks(cmd){
      const bad=summary=>({ok:false,summary});
      const action=cmd?.action,read=action==='status';
      if(!['status','remove','focus'].includes(action)||!Object.hasOwn(cmd,'action')||
        Object.keys(cmd).some(k=>!(read?['action']:['action','index','revision']).includes(k))||
        !read&&(!Object.hasOwn(cmd,'index')||!Object.hasOwn(cmd,'revision')||!Number.isSafeInteger(cmd.index)||cmd.index<1||
          typeof cmd.revision!=='string'))return bad('Choose a mark from the current list.');
      const c=act(),user=ACCT_U,cell=S.cells[S.act],draw=window.MSDraw;
      let hint;
      try{hint=JSON.parse(window.localStorage?.getItem('ms-acct')||'null')?.u;}catch{}
      if(!user||hint&&hint!==user||GUEST||VT||VIEW||POP||!WIDE.matches||!c||S.act!==c.i||S.act>=S.n||!cell)
        return bad('Open your own signed-in laptop chart to manage Saturn marks.');
      const cx=window.msCharts?.list?.find(x=>x.id==='cp'+c.i),mk=cell.k;
      const snapshot=()=>{
        if(!cx||cx.market()!==mk||!draw?.saturnMarks)return null;
        const data=draw.saturnMarks(cx);
        if(!data)return null;
        const {rows,snapshot}=data;
        if(!markView||markView.user!==user||markView.chart!==cx||markView.cell!==cell||markView.panel!==S.act||
          markView.mk!==mk||markView.tf!==cell.tf||markView.snapshot!==snapshot||markView.rows.length!==rows.length||
          rows.some((r,i)=>r.shape!==markView.rows[i].shape)){
          markView={user,chart:cx,cell,panel:S.act,mk,tf:cell.tf,snapshot,rows};markRevision++;
        }
        return rows;
      };
      const unavailable=()=>bad('I could not verify the saved marks. Reload this chart and check again.');
      let rows=snapshot();
      if(!rows)return unavailable();
      const market=C.labelOf(mk);
      let summary=rows.length?market+' · '+rows.length+' saved Saturn '+(rows.length===1?'mark':'marks')+'.':'No saved Saturn marks on '+market+'.';
      if(!read){
        const row=rows[cmd.index-1];
        if(!row||cmd.revision!==String(markRevision))return bad('The chart or marks changed. Refresh Saturn marks first.');
        const problem=draw.actSaturnMark(cx,row.shape,action);
        if(problem)return bad(problem);
        if(action==='remove'){
          if(row.shape.type==='h'){
            const at=drawn.findIndex(([k,p])=>k===mk&&p===row.shape.price);
            if(at>=0)drawn.splice(at,1);
          }
          rows=snapshot();
          if(!rows||rows.some(r=>r.shape===row.shape))return unavailable();
          summary='Removed '+row.label+' on '+market+'. Use chart Undo to restore it.';
        }else summary='Selected '+row.label+' on '+market+'.';
      }
      return {ok:true,summary,revision:String(markRevision),items:rows.map(({label,removable},i)=>({index:i+1,label,removable}))};
    }
    // Use the same layout tracks, watchlist ordering and screen-reader region as the laptop controls.
    let desktopView,desktopRevision=0;
    async function chartDesktop(cmd){
      const bad=text=>({ok:false,text}),invalid=()=>bad('Choose one desktop chart action with a valid size or direction.');
      const fields={status:[],reset:[],size:['axis','index','value'],sidebar:['value'],readout:['on'],step:['value'],tutorial:[]};
      const action=cmd?.action;
      if(typeof action!=='string'||!Object.hasOwn(fields,action)||!Object.hasOwn(cmd,'action')||
        Object.keys(cmd).some(k=>!['action','revision',...fields[action]].includes(k))||fields[action].some(k=>!Object.hasOwn(cmd,k)))return invalid();
      const c=act(),L=C.layOf(S.lay),user=ACCT_U;
      let hint;
      try{hint=JSON.parse(window.localStorage?.getItem('ms-acct')||'null')?.u;}catch{}
      if(!user||hint&&hint!==user||GUEST||VT||VIEW||POP||!WIDE.matches||!L||L.n!==S.n||!c||S.act!==c.i||S.act>=S.n||!S.cells[S.act])
        return bad('Open your own signed-in laptop chart to use these controls.');
      const layout=L.id,tracks=ax=>C.cleanSizes(S.gs)[layout]?.[ax]||C.tracks(L[ax]);
      const percent=ax=>{
        const t=tracks(ax),sum=t.reduce((a,b)=>a+b,0);
        return t.map(n=>Math.round(1000*n/sum)/10);
      };
      const stamp=()=>{
        const order=S.wsort==='up'||S.wsort==='dn'?wlOrder():S.watch;
        const data=JSON.stringify([S.act,S.n,layout,S.gs?.[layout],S.wlw,S.wl,S.say,S.syn?.k,S.wsort,order,
          S.cells.slice(0,S.n).map(x=>[x.k,x.tf]),typeof lookLayoutRevision==='undefined'?0:lookLayoutRevision]);
        if(!desktopView||desktopView.user!==user||desktopView.state!==S||desktopView.cell!==c||desktopView.data!==data){
          desktopView={user,state:S,cell:c,data};desktopRevision++;
        }
        return String(desktopRevision);
      };
      const done=text=>({ok:true,text,columns:percent('c'),rows:percent('r'),sidebar:S.wlw||308,readout:!!S.say,revision:stamp()});
      if(Object.hasOwn(cmd,'revision')&&cmd.revision!==stamp())return bad('The chart layout or watchlist changed. Check desktop controls again.');
      if(action==='status')return done('Chart sizes · columns '+percent('c').join('%, ')+'% · rows '+percent('r').join('%, ')+'% · sidebar '+(S.wlw||308)+' px'+(S.wl?'':' (hidden)')+' · minute price readout '+(S.say?'on.':'off.'));
      if(document.querySelector('dialog[open]'))return bad('Finish the open dialog before changing the chart.');
      if(action==='tutorial'){
        chartTutorial();
        return $('#cp-tutorial')?.open?done('Opened the X Charts tutorial.'):bad('I could not open the chart tutorial.');
      }
      if(action==='step'){
        if(cmd.value!==1&&cmd.value!==-1)return invalid();
        const ids=S.syn?.k?Array.from({length:S.n},(_,i)=>i):[S.act];
        if(ids.some(i=>!CELLS[i]||!S.cells[i]||CELLS[i].replay||CELLS[i].past))return bad('Exit replay on the affected charts before switching markets.');
        const order=wlOrder();
        if(!order.length)return bad('Add a market to this watchlist first.');
        const i=order.indexOf(S.cells[S.act].k),d=cmd.value;
        const k=order[i<0?(d===1?0:order.length-1):(i+d+order.length)%order.length];
        if(!Object.hasOwn(C.BY,k))return bad('Check this watchlist before switching markets.');
        wlStep(d);
        if(!ids.every(j=>S.cells[j]?.k===k))return bad('I could not verify the selected market. Check the chart.');
        return done('Selected '+C.labelOf(k)+(ids.length>1?' on '+ids.length+' linked charts':' from the watchlist')+'.');
      }
      if(action==='readout'){
        if(typeof cmd.on!=='boolean')return invalid();
        const output=$('#cp-say');
        if(!output)return bad('The screen reader price region is unavailable.');
        if(cmd.on&&(c.replay||c.past))return bad('Exit replay before enabling the live price readout.');
        S.say=cmd.on;save();output.textContent='';
        if(cmd.on)sayPrice();
        return done(cmd.on?'Price readout enabled for screen readers every minute.':'Screen reader price readout turned off.');
      }
      const grid=$('#cp-grid'),grip=$('#cp-wl-grip');
      if(!grid||grid.querySelector('.cp-gut.on')||grip?.classList.contains('on'))return bad('Finish resizing the chart before changing the layout.');
      if(action==='sidebar'){
        if(!grip||cmd.value!==null&&(!Number.isInteger(cmd.value)||cmd.value<240||cmd.value>560))return bad('Use a sidebar width from 240 to 560 pixels.');
        if(cmd.value===null)delete S.wlw;else S.wlw=cmd.value;
        const w=S.wlw||308;
        document.body.style.setProperty('--wlw',w+'px');grip.setAttribute('aria-valuenow',String(w));save();
        return done('Sidebar width '+(cmd.value===null?'reset to ':'set to ')+w+' px.'+(S.wl?'':' The sidebar is still hidden.'));
      }
      const sizes={...(S.gs||{})};
      let text='Reset panel sizes for this layout.';
      if(action==='reset')delete sizes[layout];
      else{
        const ax=cmd.axis==='row'?'r':cmd.axis==='column'?'c':null;
        if(!ax||!Number.isInteger(cmd.index)||!Number.isInteger(cmd.value))return invalid();
        const t=tracks(ax),i=cmd.index-1,limit=100-12*(t.length-1);
        if(t.length<2||i<0||i>=t.length)return bad('Choose a '+cmd.axis+' in a layout with at least two '+cmd.axis+'s.');
        if(cmd.value<12||cmd.value>limit)return bad('Use 12% to '+limit+'% so every '+cmd.axis+' has space.');
        // Redistribute the remaining width or height proportionally. Freeze
        // any track at the native 12% minimum before splitting the rest.
        const size=[];size[i]=cmd.value;
        let free=100-cmd.value,others=t.map((_,j)=>j).filter(j=>j!==i);
        while(others.length){
          const sum=others.reduce((v,j)=>v+t[j],0),small=others.filter(j=>free*t[j]/sum<12);
          if(!small.length){for(const j of others)size[j]=free*t[j]/sum;break;}
          for(const j of small){size[j]=12;free-=12;}
          others=others.filter(j=>!small.includes(j));
        }
        sizes[layout]={...sizes[layout],[ax]:size.map(n=>n/10)};
        text='Set '+cmd.axis+' '+cmd.index+' to '+cmd.value+'% of the chart '+(ax==='c'?'width.':'height.');
      }
      const previous=S.gs;
      const apply=value=>{if(value)S.gs=value;else delete S.gs;sizeGrid(L);gutters();sizeCells();save();};
      try{apply(Object.keys(sizes).length?sizes:null);}
      catch{try{apply(previous);}catch{}return bad('I could not verify the panel sizes. Check this layout.');}
      return done(text);
    }
    async function chartScriptAlerts(cmd,signal){
      const bad=text=>({ok:false,text}),invalid=()=>bad('Choose a script alert from the list.');
      const stale=()=>bad('The chart or script alert list changed. Review the alerts again.');
      const action=cmd?.action,fields={list:[],backgroundList:[],sound:['on'],enable:['index'],disable:['index'],background:['index'],stopBackground:['index']};
      if(typeof action!=='string'||!Object.hasOwn(fields,action)||Object.keys(cmd).some(k=>!['action','revision',...fields[action]].includes(k)))return invalid();
      const A=window.CPSA,P=window.CPS,c=act(),cell=S.cells[S.act],user=ACCT_U;
      const hint=()=>{try{return JSON.parse(window.localStorage?.getItem('ms-acct')||'null')?.u||null;}catch{return null;}};
      const initial=hint(),token=c?.token,k=cell?.k,tf=cell?.tf;
      const current=()=>!signal?.aborted&&user&&user===ACCT_U&&(!initial||initial===user)&&initial===hint()&&
        !GUEST&&!VT&&!VIEW&&!POP&&P&&P===window.CPS&&A&&A===window.CPSA&&c&&cell&&S.act===c.i&&S.act<S.n&&
        act()===c&&S.cells[S.act]===cell&&c.token===token&&cell.k===k&&cell.tf===tf&&!c.replay&&!c.past;
      if(!current())return bad('Use your signed-in X Charts workspace outside replay for script alerts.');
      if(salBusy)return bad('Finish the current script alert action first.');
      const local=()=>{
        const rows=[],ids=new Set(),seen=new Set(),enabled=new Set((S.sal||[]).map(A.idOf));
        if(!c.stale&&c.key===k+'|'+tf&&c.studyKey===c.key&&shown(c)?.length>=5&&!built(c)){
          for(const x of S.ind){
            if(!x.sid||seen.has(x.sid)||x.htf||!C.IND[x.t]?.mine||!P.get(x.sid))continue;
            seen.add(x.sid);
            for(const choice of A.choices(salRun(c,x,null).a)){
              const q={s:x.sid,k,tf,w:choice.w},id=A.idOf(q);
              ids.add(id);
              rows.push({q,x,label:choice.label,on:enabled.has(id)});
            }
          }
        }
        for(const q of S.sal||[])if(!ids.has(A.idOf(q)))rows.push({q,label:q.w.replace(/^c:/,''),on:true,away:true});
        return rows;
      };
      const same=(r,q)=>r.s===q.s&&r.k===q.k&&r.tf===q.tf;
      const snapshot=(remote,rows)=>JSON.stringify([S.act,k,tf,token,S.ind,S.sal,S.asnd,remote,remote?rows:
        rows.map(({q,label})=>[q,label]),...S.ind.filter(x=>x.sid).map(x=>{const sc=P.get(x.sid);return [sc?.name,sc?.code,sc?.ran,sc?.at];})]);
      const reviewed=(remote,rows)=>current()&&salView&&salView.user===user&&salView.initial===initial&&salView.c===c&&salView.cell===cell&&
        salView.state===S&&salView.revision===cmd.revision&&snapshot(remote,rows)===salView.key;
      const show=(remote,text)=>{
        const rows=remote?FAR.scripts:local();
        const revision=String(++salVersion);
        salView={user,initial,c,cell,state:S,revision,key:snapshot(remote,rows)};
        const items=rows.map((r,j)=>{
          const q=remote?r:r.q;
          const label=C.labelOf(q.k)+' '+q.tf+' · '+(remote?r.name:P.get(q.s)?.name||'Unavailable script')+' · '+
            (remote?r.w.map(w=>w.replace(/^c:/,'')).join(', '):r.label);
          const watching=!!FAR?.scripts.some(v=>same(v,q)&&v.on&&v.w.includes(q.w));
          return {index:j+1,label,on:r.on,away:!!r.away,canBackground:!!(!remote&&r.on&&r.x&&farOk(r.x,cell)&&!watching&&window.MXPush?.scripts)};
        });
        return {ok:true,text:text||(items.length?'Choose a script alert.':'No script alerts available. Add a script with alerts to a ready candle chart.'),items,revision,sound:S.asnd!==false,backgroundList:remote};
      };
      let sent=false;
      const request=async body=>{
        let timer,abort;
        try{
          if(!current())throw Error();
          const timeout=new Promise((_,reject)=>{
            abort=()=>reject(Error());timer=setTimeout(abort,6500);
            signal?.addEventListener('abort',abort,{once:true});
          });
          if(body)sent=true;
          const result=await Promise.race([window.MXPush.scripts(body),timeout]);
          if(!current()||!Array.isArray(result?.scripts)||!result.scripts.every(r=>r.id&&r.s&&r.k&&r.tf&&typeof r.on==='boolean'&&Array.isArray(r.w)))throw Error();
          FAR=result;
          return result.scripts;
        }finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
      };
      const sync=async body=>{
        const rows=await request(body);
        if(body.op==='script-off'?rows.some(r=>r.id===body.id):
          !rows.some(r=>same(r,body)&&r.on&&r.h===body.h&&JSON.stringify(r.w)===JSON.stringify(body.w)))throw Error();
      };
      salBusy=true;
      try{
        if(action==='list')return show(false);
        if(action==='sound'){
          if(typeof cmd.on!=='boolean')return invalid();
          S.asnd=window.msAlertSnd=cmd.on;save();
          return show(false,'Alert sound is '+(cmd.on?'on.':'off.'));
        }
        const remote=action==='stopBackground';
        if(remote||action==='backgroundList'){
          const rows=await request();
          if(action==='backgroundList')return show(true,rows.length?'Background script alerts on this account.':'No background script alerts.');
          if(!reviewed(true,rows))return stale();
          if(!Number.isSafeInteger(cmd.index)||!rows[cmd.index-1])return invalid();
          await sync({op:'script-off',id:rows[cmd.index-1].id});
          return show(true,'Stopped background monitoring. Local alerts are unchanged.');
        }
        const rows=local();
        if(!reviewed(false,rows))return stale();
        if(!Number.isSafeInteger(cmd.index)||!rows[cmd.index-1])return invalid();
        const {q,x,on,away}=rows[cmd.index-1],id=A.idOf(q),enable=action==='enable';
        if(action==='background'){
          if(!on||!x||!farOk(x,cell)||!window.MXPush?.scripts||!window.msConfirm)return bad('Enable a Pine alert on a supported chart of five minutes or longer first.');
          const body=farBody(c,x);
          if(!body.w.includes(q.w)||salOf(c).filter(y=>y.s===q.s).length>12)return bad('Use at most 12 choices for one background script.');
          let abort,approved;
          try{
            const cancelled=new Promise(resolve=>{abort=()=>resolve(false);signal?.addEventListener('abort',abort,{once:true});});
            approved=await Promise.race([window.msConfirm('Keep a private copy of '+body.name+', its libraries and settings on the site for '+C.labelOf(k)+' '+tf+'? All enabled choices for this script will be watched while the chart is closed. Changes will sync.',
              {title:'Background script alerts',ok:'Start monitoring'}),cancelled]);
          }finally{signal?.removeEventListener('abort',abort);}
          if(!reviewed(false,local()))return stale();
          if(approved!==true)return show(false,'No changes made.');
          if(JSON.stringify(body)!==JSON.stringify(farBody(c,x)))return stale();
          await sync(body);
          return show(false,'Background monitoring is on for '+body.name+'.'+(FAR.devices===0?' Enable notifications in your profile to receive alerts.':''));
        }
        if(enable===on)return show(false,'That script alert is already '+(on?'enabled.':'disabled.'));
        if(away&&enable)return invalid();
        const next=(S.sal||[]).filter(y=>A.idOf(y)!==id);
        if(enable){
          next.push(q);
          if(A.clean(next).length!==next.length)return bad('Check the script alert limit and choice.');
        }
        // Refresh before sending script code. Never infer consent from a local selection.
        let existing=FAR?.scripts.find(r=>same(r,q)),offline=false;
        if(window.MXPush?.scripts){
          try{existing=(await request()).find(r=>same(r,q));}
          catch{if(existing)throw Error();offline=true;}
        }else if(existing)return bad('The background alert service is unavailable.');
        if(!reviewed(false,local()))return stale();
        if(existing){
          const w=next.filter(y=>same(y,q)).map(y=>y.w);
          if(!w.length)await sync({op:'script-off',id:existing.id});
          else{
            if(!x||!farOk(x,cell)||!existing.on||w.length>12)return bad('Stop background monitoring for this script before changing these choices.');
            await sync({...farBody(c,x),w});
          }
          if(!reviewed(false,local()))return stale();
        }
        delete salSeen()[id];S.sal=next;save();
        if(enable)CELLS.forEach(v=>{if(v.i<S.n&&v.bars.length)inds(v);});
        return show(false,(enable?'Enabled':'Disabled')+' script alert '+cmd.index+'.'+(offline?' Background status could not be checked.':''));
      }catch{return bad(sent?'I could not verify the background change. Check background script alerts before retrying.':'I could not verify the script alerts. Check the Alerts panel.');}
      finally{salBusy=false;}
    }
    // A script selector names a local library entry. A delayed action may not
    // move to another chart, edited script, saved input set or signed-in member.
    let scriptView,scriptVersion=0,deletingScript=false;
    function validStudyNumber(f,v){
      if(!Number.isFinite(v)||f.kind==='int'&&!Number.isSafeInteger(v)||f.min!=null&&v<f.min||f.max!=null&&v>f.max)return false;
      if(!(f.step>0))return true;
      const n=(v-(f.min??f.def??0))/f.step;
      return Number.isFinite(n)&&Math.abs(n-Math.round(n))<=1e-7;
    }
    async function chartScripts(command,signal){
      const bad=text=>({ok:false,text}),stale=()=>bad('The chart or scripts changed. List your scripts again.');
      const invalid=()=>bad('Choose a saved script by its exact name or number.');
      const P=window.CPS,c=act(),cell=S.cells[S.act],user=ACCT_U;
      const hint=()=>{try{return JSON.parse(window.localStorage?.getItem('ms-acct')||'null')?.u||null;}catch{return null;}};
      const initial=hint();
      const current=()=>!signal?.aborted&&!!user&&ACCT_U===user&&(!initial||initial===user)&&hint()===initial&&
        !GUEST&&!VT&&!POP&&!VIEW&&P&&window.CPS===P&&cell&&c&&c.i===S.act&&S.act<S.n&&act()===c&&S.cells[S.act]===cell;
      if(!current())return bad('Open your own signed-in X Charts workspace to use saved scripts.');
      if(deletingScript)return bad('Finish the current script confirmation first.');
      const action=command?.action,bare=action==='list'||action==='new';
      if(!['list','inspect','new','edit','settings','apply','input','check','remove','delete'].includes(action))return invalid();
      const has=k=>Object.hasOwn(command,k);
      if((bare?(has('name')||has('index')):has('name')===has('index'))||
        Object.keys(command).some(k=>!['action','revision','name','index'].includes(k)&&!(action==='input'&&['field','value'].includes(k))))return invalid();
      const clean=v=>String(v??'').normalize('NFC').replace(/\s+/g,' ').trim();
      const key=v=>clean(v).toLowerCase();
      const stamp=()=>{
        const list=P.list();
        const data=JSON.stringify([S.act,S.n,cell.k,cell.tf,c.token,c.replay?.at,c.past?.tf,S.ind,S.sal,
          list.map(q=>[q.id,q.at,q.name,q.lang,q.osc])]);
        if(!scriptView||scriptView.user!==user||scriptView.hint!==initial||scriptView.P!==P||scriptView.c!==c||
          scriptView.cell!==cell||scriptView.state!==S||scriptView.data!==data||
          list.some((q,j)=>q.code!==scriptView.saved[j]?.code||q.ran!==scriptView.saved[j]?.ran)){
          scriptView={user,hint:initial,P,c,cell,state:S,data,saved:list.map(({code,ran})=>({code,ran}))};
          scriptVersion++;
        }
        return String(scriptVersion);
      };
      const revision=stamp();
      if((has('revision')||action==='delete')&&command.revision!==revision)return stale();
      const done=(text,id)=>{
        const items=P.list().map((q,j)=>{
          const copies=S.ind.filter(x=>x.sid===q.id);
          return {index:j+1,name:clean(q.name)||'Untitled script',lang:q.lang,active:!!copies.length,hidden:!!copies.length&&copies.every(x=>x.off)};
        });
        const selected=id?P.list().findIndex(q=>q.id===id)+1:0;
        return {ok:true,text,items,revision:stamp(),...(selected?{selected}:{})};
      };
      const list=P.list();
      if(action==='list')return done(list.length?'Choose a saved script.':'No saved scripts yet.');
      if(P.isOpen?.())return bad('Finish or close the current script editor first.');
      let q;
      if(!bare){
        if(has('index')){
          if(!Number.isSafeInteger(command.index)||command.index<1)return invalid();
          q=list[command.index-1];
        }else{
          if(typeof command.name!=='string'||!key(command.name))return invalid();
          const found=list.filter(v=>key(v.name)===key(command.name));
          if(found.length>1)return bad('Several scripts have that name. Choose one by number.');
          q=found[0];
        }
        if(!q||!/^[a-z0-9]{4,40}$/i.test(q.id)||list.filter(v=>v.id===q.id).length!==1)return invalid();
      }
      const id=q?.id,name=clean(q?.name)||'Untitled script';
      if(action==='edit'||action==='new'){
        openInd($('#cp-b-ind'),null,id?{sid:id}:true);
        return P.isOpen?.()?done(id?'Opened '+name+' in the script editor.':'Opened the script editor.',id):bad('The script editor did not open.');
      }
      const copies=S.ind.filter(x=>x.sid===id),x=copies[0];
      if(copies.length>1&&!['delete','inspect'].includes(action))return bad('More than one copy is on the chart. Select the copy under My indicators.');
      if(action==='settings'){
        if(!x)return bad('Add this script to the chart first.');
        openInd($('#cp-b-ind'),S.ind.indexOf(x));
        return !pop.hidden?done('Opened settings for '+name+'.',id):bad('The settings did not open.');
      }
      const redraw=()=>{CELLS.forEach(v=>{v.indSig=null;});redo();};
      if(action==='delete'){
        if(!window.msConfirm)return bad('Delete confirmation is unavailable.');
        let abort,approved;
        deletingScript=true;
        try{
          const cancel=new Promise(resolve=>{
            abort=()=>resolve(false);signal?.addEventListener('abort',abort,{once:true});
          });
          approved=await Promise.race([window.msConfirm('Delete “'+name+'” from this device and remove all chart copies and its script alerts?',
            {title:'Delete saved script',ok:'Delete',danger:true}),cancel]);
        }finally{signal?.removeEventListener('abort',abort);deletingScript=false;}
        if(!current()||stamp()!==revision||P.isOpen?.())return stale();
        if(approved!==true)return done('No changes made.',id);
        if(P.del(id,true)===false||P.get(id))return bad('The script was not deleted.');
        S.ind=S.ind.filter(y=>y.sid!==id);
        if(S.sal)S.sal=S.sal.filter(y=>y.s!==id);
        redraw();
        void farGone(id);
        return done('Deleted '+name+' from your script library.');
      }
      const prior=S.ind;
      const update=next=>{
        S.ind=next;
        try{redraw();}catch(e){S.ind=prior;try{redraw();}catch{}throw e;}
      };
      if(action==='remove'){
        if(!x)return done(name+' is already off the chart.',id);
        update(S.ind.filter(y=>y.sid!==id));
        return done('Removed '+name+' from the chart. It is still in your library.',id);
      }
      const fallback=q.ran?' Using the last working version. The saved edit has not passed.':'';
      const B=shown(c)||[],ready=c.key===cell.k+'|'+cell.tf&&c.studyKey===c.key&&B.length>0;
      const sec=tfOf(c).sec,ctx=chartPineContext(c);
      const fields=()=>P.inputs(B,id,sec,ctx,x?.in)||[];
      const val=f=>x?.in&&Object.hasOwn(x.in,f.k)?x.in[f.k]:f.def;
      if(action==='inspect'){
        const info=ready&&copies.length<=1?fields().map(f=>clean(f.label||f.k)+' = '+clean(val(f))+(f.active===false?' (inactive)':'')).join(' · '):'';
        return done(name+' · '+q.lang+' · '+(copies.length>1?copies.length+' copies':x?x.off?'hidden':'on chart':'in library')+'.'+fallback+(info?'\n'+info:''),id);
      }
      if(!ready)return bad('Wait for the active chart candles to load.');
      if(q.lang==='python'&&action==='check')return bad('Run this Python script in the editor to check it.');
      if(q.lang==='python'?!window.CPPY:!window.MS_SCRIPT)return bad('The chart script engine is not ready.');
      const error=inputs=>P.error(B,id,inputs,sec,ctx);
      if(action==='input'){
        if(!x)return bad('Apply the saved script before changing its inputs.');
        if(typeof command.field!=='string'||!key(command.field))return bad('Name one script input.');
        const L=fields().filter(f=>key(f.k)===key(command.field)||key(f.label)===key(command.field));
        if(L.length!==1)return bad('Choose one input from this script’s settings.');
        const f=L[0],k=f.k;
        if(f.active===false||typeof k!=='string'||['__proto__','constructor','prototype'].includes(k))return bad('That input is not editable.');
        let v=command.value;
        const type=C.fieldOf(f,val(f)),wrong=()=>bad('Choose a valid value for '+clean(f.label||k)+' in the script settings.');
        if(type==='list'){
          const match=f.options.filter(o=>o===v||typeof o==='string'&&typeof v==='string'&&key(o)===key(v));
          if(match.length!==1)return wrong();
          v=match[0];
        }else if(type==='number'){
          if(!validStudyNumber(f,v))return wrong();
        }else if(type==='tick'){if(typeof v!=='boolean')return wrong();}
        else if(type==='date'){if(!Number.isSafeInteger(v)||!Number.isFinite(new Date(v).getTime()))return wrong();}
        else{
          if(typeof v!=='string'||v.length>256||/[\x00-\x1f]/.test(v))return wrong();
          if(type==='colour'&&!C.colParts(v)||type==='times'&&!C.sesParts(v)||type==='zone'&&!C.zoneOk(v)||
            type==='frame'&&!['','1','5','15','30','60','240','D','W','M'].includes(v))return wrong();
        }
        const inputs={...x.in,[k]:v};
        const next=C.cleanInd(S.ind.map(y=>y===x?{...x,in:inputs}:y));
        if(next.find(y=>y.sid===id)?.in?.[k]!==v||error(inputs))return wrong();
        update(next);
        return done('Updated '+clean(f.label||k)+' for '+name+'.'+fallback,id);
      }
      if(error(x?.in))return bad('The script did not run. Open its editor to review the error.');
      if(action==='check')return done('Checked '+name+' against the chart candles.'+fallback,id);
      if(!x&&S.ind.length>=8)return bad('Eight indicators at most. Remove one first.');
      const osc=P.paneOf(B,id,sec,ctx);
      if(osc&&S.ind.filter(y=>y.sid!==id&&C.IND[y.t]?.on==='osc').length>=4)return bad('Four separate indicator panes at most. Remove one first.');
      const item={...(x||{sid:id,p:{}}),t:osc?'customosc':'custom'};
      delete item.off;
      update(x?S.ind.map(y=>y===x?item:y):S.ind.concat(item));
      return done('Applied '+name+' to the chart.'+fallback+(q.lang==='python'?' Python results load in the background.':''),id);
    }
    // Keep the reviewed rule and the exact numbered list in this driver, never in a chat transcript.
    let ruleVersion=0,ruleView,ruleBusy=false;
    async function chartRules(command,signal){
      const bad=text=>({ok:false,text}),good=text=>({ok:true,text});
      const invalid=()=>bad('Check the condition, indicator settings and alert timeframe.');
      const stale=()=>bad('The chart or condition alerts changed. Review them again.');
      const uncertain=()=>bad('I could not verify the change. Check your condition alerts before retrying.');
      const action=command?.action,options=['all','tf','every','days'],row=['index','revision'];
      const fields={list:[],history:[],editor:options,screener:['all','tf'],preview:options,create:[...options,'revision'],pause:row,resume:row,delete:row};
      if(typeof action!=='string'||!Object.hasOwn(fields,action)||
        Object.keys(command).some(k=>k!=='action'&&!fields[action].includes(k)))return invalid();
      const R=window.CPR,c=act(),i=S.act,cell=S.cells[i],user=ACCT_U;
      const hint=()=>{
        try{return JSON.parse(window.localStorage?.getItem('ms-acct')||'null')?.u||null;}catch{return null;}
      };
      const scope=()=>JSON.stringify([user,hint(),i,cell?.k,cell?.tf,c?.token]);
      const key=scope(),current=()=>!signal?.aborted&&user&&user===ACCT_U&&!GUEST&&!VT&&!POP&&!VIEW&&
        c&&cell&&S.act===i&&i<S.n&&c.i===i&&act()===c&&S.cells[i]===cell&&!c.replay&&!c.past&&key===scope();
      if(!R||!current()||hint()&&hint()!==user)return bad('Open your signed-in X Charts workspace outside replay to manage condition alerts.');
      if(ruleBusy)return bad('Wait for the current condition alert action to finish.');
      const has=k=>Object.hasOwn(command,k),now=()=>Math.floor(Date.now()/1000);
      const expired=r=>!!r.end&&r.end<=now();
      const label=r=>C.labelOf(r.k)+' '+r.tf+' · '+R.words(r);
      const remember=data=>{
        ruleView={...data,revision:String(++ruleVersion),key,c,cell};
        return ruleView.revision;
      };
      const reviewed=()=>ruleView&&ruleView.c===c&&ruleView.cell===cell&&ruleView.key===key&&command.revision===ruleView.revision;
      const fingerprint=rows=>JSON.stringify(rows.map(r=>[r.id,R.clean(r),r.on,r.fired,expired(r)]));
      const show=(rows,text)=>{
        const items=rows.map((r,j)=>({index:j+1,label:label(r)+(r.every?' · repeating':' · once')+
          (r.end?' · ends '+new Date(r.end*1000).toISOString().slice(0,10)+' UTC':''),on:r.on&&!expired(r),expired:expired(r)}));
        CONDS=rows;
        return {ok:true,text:text||(items.length?'Choose a condition alert.':'No condition alerts yet.'),items,revision:remember({list:fingerprint(rows)})};
      };
      // A timeout after POST is ambiguous. Never retry automatically or reuse the review token.
      let sent=false;
      const request=async body=>{
        let timer,abort;
        try{
          if(!current())throw Error();
          if(body)sent=true;
          const deadline=new Promise((_,reject)=>{
            abort=()=>reject(Error());
            timer=setTimeout(abort,6500);
            signal?.addEventListener?.('abort',abort,{once:true});
          });
          const rows=await Promise.race([condApi(body),deadline]);
          if(!Array.isArray(rows)||new Set(rows.map(r=>r.id)).size!==rows.length||
            !rows.every(r=>typeof r.id==='string'&&r.id&&typeof r.on==='boolean'&&R.clean(r)))throw Error();
          return rows;
        }finally{clearTimeout(timer);signal?.removeEventListener?.('abort',abort);}
      };
      ruleBusy=true;
      try{
        if(action==='history'){
          openLog($('#cp-b-shot'));
          return good('Opened alert history.');
        }
        let rule;
        const scan=action==='screener';
        if(action==='preview'||action==='create'||has('all')){
          const tf=command.tf===undefined?cell.tf:command.tf,days=command.days;
          if(has('days')&&![1,7,30,90].includes(days)||has('every')&&typeof command.every!=='boolean')return invalid();
          rule=R.clean({k:scan?'xau':cell.k,tf,all:command.all,every:command.every});
          if(!rule)return invalid();
          // CPR.clean also supplies defaults and clamps chart inputs. Reject altered explicit parameters.
          const same=(x,y)=>{
            if(!x||!y||x.t!==y.t||Object.keys(x).some(k=>!Object.hasOwn(y,k)))return false;
            if(x.t==='num')return x.v===y.v;
            if(x.t==='px')return true;
            return x.i===y.i&&(!Object.hasOwn(x,'o')||x.o===y.o)&&(!Object.hasOwn(x,'p')||
              x.p&&typeof x.p==='object'&&!Array.isArray(x.p)&&Object.keys(x.p).every(k=>Object.hasOwn(y.p,k)&&x.p[k]===y.p[k]));
          };
          if(!command.all.every((q,j)=>Object.keys(q).every(k=>['a','op','b'].includes(k))&&
            q.op===rule.all[j].op&&same(q.a,rule.all[j].a)&&same(q.b,rule.all[j].b)))return invalid();
          const spec=JSON.stringify([rule,days]);
          if(action==='preview'){
            const text='Review '+label(rule)+(rule.every?' · each time':' · once')+
              (days?' · for '+days+(days===1?' day':' days'):' · no expiry')+'. Checked on closed candles. Nothing created yet.';
            return {ok:true,text,revision:remember({spec})};
          }
          if(action==='create'){
            if(!reviewed()||ruleView.spec!==spec)return stale();
            if(days)rule.end=now()+86400*days;
          }
        }
        if(action==='editor'||scan){
          if(!rule&&Object.keys(command).length!==1)return invalid();
          const prefill=rule?{...rule,g:'all',till:command.days?String(command.days):''}:undefined;
          openCond($('#cp-b-shot'),scan,prefill);
          return good(scan?'Opened the market screener'+(rule?' and started the scan.':'.'):'Opened the condition alert editor. Nothing created yet.');
        }
        if(action!=='list'&&action!=='create'&&(!reviewed()||!ruleView.list||!Number.isSafeInteger(command.index)||command.index<1))return stale();
        const before=await request();
        if(!current())return stale();
        if(action==='list')return show(before);
        let body,verify,text;
        if(action==='create'){
          const identical=r=>JSON.stringify(R.clean(r))===JSON.stringify(rule);
          if(before.some(r=>identical(r)||rule.end&&r.end&&Math.abs(r.end-rule.end)<60&&identical({...r,end:rule.end})))
            return show(before,'This condition alert already exists. Check its status below.');
          if(before.length>=R.MAX_RULES)return bad('Remove a condition alert before creating another.');
          body={op:'rule',rule};
          verify=rows=>rows.some(r=>identical(r)&&r.on);
          text='Created condition alert for '+label(rule)+'.';
        }else{
          const r=before[command.index-1],remove=action==='delete',enable=action==='resume';
          if(!r||!reviewed()||fingerprint(before)!==ruleView.list)return stale();
          if(!remove&&enable===(r.on&&!expired(r)))return show(before,'That condition alert is already '+(enable?'active.':'inactive.'));
          if(remove||expired(r)){
            if(!window.msConfirm)return bad('The confirmation is unavailable. No changes made.');
            let abort,approved;
            try{
              const cancelled=new Promise(resolve=>{
                abort=()=>resolve(false);
                signal?.addEventListener?.('abort',abort,{once:true});
              });
              const ask=window.msConfirm((remove?'Delete this condition alert? ':'Resume without an expiry date? ')+label(r),
                {title:remove?'Delete condition alert':'Resume expired alert',ok:remove?'Delete':'Resume',danger:remove});
              approved=await Promise.race([ask,cancelled]);
            }finally{signal?.removeEventListener?.('abort',abort);}
            if(!current())return stale();
            if(approved!==true)return show(before,'No changes made.');
            const fresh=await request();
            if(!current()||fingerprint(fresh)!==ruleView.list)return stale();
          }
          body=remove?{op:'rule-off',id:r.id}:{op:'rule-on',id:r.id,on:enable};
          verify=rows=>remove?!rows.some(x=>x.id===r.id):rows.some(x=>x.id===r.id&&x.on===enable&&(!enable||!expired(x)));
          text=(remove?'Deleted':enable?'Resumed':'Paused')+' condition alert for '+label(r)+'.';
        }
        ruleView=null;
        const rows=await request(body);
        return current()&&verify(rows)?show(rows,text):uncertain();
      }catch{return sent?uncertain():bad('I could not open or read the condition alerts. Try again.');}
      finally{ruleBusy=false;}
    }
    // Row buttons belong to one ordered view. A quote can change the order even when membership is unchanged.
    let listView,listRevision=0,confirmingList=false;
    // Fetch first so a late or empty response cannot replace the current comparison.
    async function chartData(command,signal){
      const bad=text=>({ok:false,text}),good=text=>({ok:true,text});
      const {action,market}=command||{};
      const c=act(),i=S.act,cell=S.cells[i],user=ACCT_U;
      const personal=()=>!!user&&user===ACCT_U&&!GUEST&&!VT&&!POP&&!VIEW;
      if(!personal()||!c||!cell||c.i!==i||i>=S.n)return bad('Open your own X Charts panel first.');
      const key=cell.k+'|'+cell.tf,token=c.token,previous=cell.cmp,old=c.cmpS;
      if(action==='comparison')return good(previous?'Comparison with '+C.labelOf(previous)+(old?.data()?.length&&!c.replay?' is on.':' is configured but not visible.'):'There is no comparison overlay.');
      if(action==='removeOverlay'){
        if(!previous&&!old)return good('There is no comparison overlay.');
        try{
          delete cell.cmp;save();
          if(old)c.chart.removeSeries(old);
          c.cmpS=null;applyMode();
          return good('Removed the comparison overlay.');
        }catch{
          if(previous)cell.cmp=previous;
          try{save();}catch{}
          return bad('Check the comparison on your chart.');
        }
      }
      if(c.key!==key||c.studyKey!==key||!c.bars?.length)return bad('Wait for this chart to finish loading.');
      if(action==='csv'){
        const count=raw(c).length;
        if(!count)return bad('No candles are available to export.');
        try{
          exportCsv();
          return good('Requested a CSV download of '+count+' raw candles for '+C.labelOf(cell.k)+' in UTC.'+(c.replay?' Only candles through the replay position are included.':''));
        }catch{return bad('I could not start the CSV download.');}
      }
      if(action!=='overlay'||typeof market!=='string')return bad('Name one comparison market.');
      const norm=x=>String(x||'').toLowerCase().replace(/[ ./_-]/g,'');
      const query=norm(market),alias={gold:'xau',silver:'xag',bitcoin:'btc',ethereum:'eth',nasdaq:'nas100',euro:'eurusd',cable:'gbpusd'};
      const wanted=Object.hasOwn(alias,query)?alias[query]:query;
      const matches=C.MARKETS.filter(x=>x.k===wanted||norm(x.label)===wanted||norm(x.name)===wanted);
      if(!wanted||matches.length!==1)return bad('Use an exact market symbol for the comparison.');
      const k=matches[0].k;
      if(k===cell.k)return bad('Choose a different market to compare.');
      if(!C.tfOk(k,cell.tf)||built(c)||c.replay||c.past)return bad('Choose a supported candle timeframe outside replay for the comparison.');
      if(previous===k&&old?.data()?.length)return good(C.labelOf(k)+' is already on this chart.');
      const current=()=>!signal?.aborted&&personal()&&S.act===i&&i<S.n&&act()===c&&S.cells[i]===cell&&cell.k+'|'+cell.tf===key&&
        c.token===token&&c.key===key&&c.studyKey===key&&!c.replay&&!c.past&&!built(c)&&cell.cmp===previous&&c.cmpS===old;
      let timeout,B;
      try{
        B=await Promise.race([bars(k,cell.tf,'n='+Math.min(1500,Math.max(300,c.bars.length))),
          new Promise(resolve=>{timeout=setTimeout(()=>resolve(null),8000);})]);
      }catch{}finally{clearTimeout(timeout);}
      if(!current())return bad('The active chart changed. Try the comparison again.');
      if(!Array.isArray(B)||!B.length||!B.every((b,j)=>Number.isFinite(b?.time)&&Number.isFinite(b.close)&&(!j||b.time>B[j-1].time)))
        return bad('No usable comparison candles arrived. I left the chart unchanged.');
      let series;
      try{
        series=c.chart.addSeries(LW.LineSeries,comparisonStyle(c,k));
        series.setData(B.map(b=>({time:b.time+tzOf(c),value:b.close})));
        if(!series.data().length)throw Error();
        cell.cmp=k;save();
        if(old)c.chart.removeSeries(old);
        c.cmpS=series;applyMode();
        return good('Overlaid '+C.labelOf(k)+' on '+C.labelOf(cell.k)+' using the percentage scale.');
      }catch{
        if(series)try{c.chart.removeSeries(series);}catch{}
        if(previous)cell.cmp=previous;else delete cell.cmp;
        try{save();}catch{}
        return bad('I could not draw the comparison line.');
      }
    }
    async function chartLists(command){
      const bad=text=>({ok:false,text}), invalid=()=>bad('Choose one watchlist action and check the name or row number.');
      const stale=()=>bad('The watchlists changed. Ask for the list again.');
      if(!command||typeof command!=='object'||Array.isArray(command)||!Object.hasOwn(command,'action'))return invalid();
      const {action}=command, fields={list:[],create:['name'],copy:['name'],rename:['name'],switch:['index','name'],delete:[],sort:['sort'],move:['from','to'],
        inspect:['from'],flag:['from','color'],note:['from','note'],here:['from'],beside:['from']};
      const has=k=>Object.hasOwn(command,k);
      if(typeof action!=='string'||!Object.hasOwn(fields,action)||Object.keys(command).some(k=>!['action','revision',...fields[action]].includes(k))||
        (action==='switch'?has('index')===has('name'):!fields[action].every(has)))return invalid();
      const personal=()=>!VT&&!POP&&!(typeof VIEW!=='undefined'&&VIEW)&&!(typeof GUEST!=='undefined'&&GUEST)&&!!ACCT_U;
      if(!personal())return bad('Open your signed-in X Charts workspace to manage watchlists.');
      if(!Array.isArray(S.watch))return bad('Wait for the watchlist to load.');
      const W=S.wls||{a:0,l:[{n:'Watchlist',k:S.watch}]},active=W.l[W.a];
      const order=wlOrder(), sort=S.wsort||'manual';
      const mark=()=>{
        const data=JSON.stringify([S.wls,S.watch,S.wsort,wlOrder(),S.wf,S.act,S.n,S.lay,S.syn,
          S.cells?.slice(0,S.n).map(x=>[x.k,x.tf,x.cmp]),typeof lookLayoutRevision==='undefined'?0:lookLayoutRevision]);
        if(!listView||listView.user!==ACCT_U||listView.state!==S||listView.watch!==S.watch||listView.lists!==S.wls||
           listView.active!==S.wls?.l[S.wls.a]||listView.data!==data){
          listView={user:ACCT_U,state:S,watch:S.watch,lists:S.wls,active:S.wls?.l[S.wls.a],data};
          listRevision++;
        }
        return String(listRevision);
      };
      const revision=mark();
      if(has('revision')&&command.revision!==revision)return stale();
      const done=text=>{
        const current=S.wls||W;
        return {ok:true,text,revision:mark(),sort:S.wsort||'manual',rows:wlOrder().map(k=>C.BY[k]?.label||k),
          items:current.l.map(({n,k},index)=>({name:n,index,count:index===current.a?S.watch.length:k.length,active:index===current.a}))};
      };
      if(action==='list')return done('Your current watchlist is '+active.n+'.');
      if(confirmingList)return bad('Finish the watchlist confirmation first.');
      let name='',matches=[];
      if(has('name')){
        if(typeof command.name!=='string'||/[\x00-\x1f\x7f]/.test(command.name))return invalid();
        name=command.name.replace(/\s+/g,' ').trim();
        if(!name||name.length>24)return bad('Use a watchlist name of 1 to 24 characters.');
        const key=n=>n.normalize('NFC').toLowerCase();
        matches=W.l.map((x,i)=>key(x.n)===key(name)?i:-1).filter(i=>i>=0);
        if(action!=='switch'&&matches.length)return bad('A watchlist already has that name.');
      }
      const prior=JSON.stringify({wls:S.wls,watch:S.watch,wsort:S.wsort,wf:S.wf}),editing=WLED;
      let charts;
      try{
        if(action==='switch'){
          if(matches.length>1)return bad('Several watchlists have that name. Choose one by number.');
          const i=has('index')?command.index:matches[0];
          if(!Number.isInteger(i)||i<0||i>=W.l.length)return bad('I could not find that watchlist.');
          if(i!==W.a)openWl(i);
          return done('The current watchlist is '+W.l[i].n+'.');
        }
        if(action==='create'||action==='copy'){
          if(W.l.length>=C.MAX_LISTS)return bad('You already have '+C.MAX_LISTS+' watchlists.');
          if(action==='copy'&&S.watch.length>C.MAX_WATCH)return bad('This watchlist is too large to copy.');
          const L=lists().l;
          L.push({n:name,k:action==='copy'?S.watch.slice():[]});openWl(L.length-1);
          return done((action==='copy'?'Copied the current watchlist to ':'Created and selected ')+name+'.');
        }
        if(action==='rename'){
          lists().l[W.a].n=name;save();wl();
          return done('Renamed the current watchlist to '+name+'.');
        }
        if(action==='delete'){
          if(W.l.length===1)return bad('Keep at least one watchlist.');
          if(typeof window.msConfirm!=='function')return bad('The delete confirmation is unavailable.');
          confirmingList=true;
          let approved;
          try{approved=await window.msConfirm('Delete the list "' +active.n+'"? The markets themselves stay in X Charts.',
            {title:'Delete this list',ok:'Delete',danger:true});}
          catch{return bad('The confirmation could not open. Nothing deleted.');}
          finally{confirmingList=false;}
          if(approved!==true)return bad('Nothing deleted.');
          if(!personal()||W!==S.wls||W.l[W.a]!==active||mark()!==revision)return stale();
          W.l.splice(W.a,1);W.a=0;S.watch=W.l[0].k.slice();WLED=false;save();wl();wlQuotes();
          return done('Deleted '+active.n+'. The current watchlist is '+W.l[0].n+'.');
        }
        if(action==='sort'){
          const labels={az:'A to Z',za:'Z to A',up:'best daily change first',dn:'worst daily change first',manual:'manual order'};
          if(typeof command.sort!=='string'||!Object.hasOwn(labels,command.sort))return invalid();
          if(command.sort!==sort){
            if(command.sort==='manual')delete S.wsort;else S.wsort=command.sort;
            save();wl();
          }
          return done('Watchlist order is '+labels[command.sort]+'.');
        }
        const from=command.from,to=command.to==='top'?1:command.to==='bottom'?order.length:command.to;
        const validRow=i=>Number.isInteger(i)&&i>=1&&i<=order.length;
        if(!validRow(from)||action==='move'&&!validRow(to))return invalid();
        const displayed=$('#cp-wl-list')?.querySelectorAll?.('li[data-k]');
        if(displayed?.length&&JSON.stringify([...displayed].map(n=>n.dataset.k))!==JSON.stringify(order))return stale();
        const k=order[from-1];
        if(!Object.hasOwn(C.BY,k))return stale();
        const label=C.BY[k].label||k, meta=S.wf?.[k]||{};
        if(action==='inspect')return done(label+' · '+(meta.c?FLAGS[meta.c-1]+' flag':'No flag')+' · '+(meta.n?'Note: '+meta.n:'No note'));
        // These are market annotations, shared by all watchlists containing this symbol.
        if(action==='flag'){
          const c=command.color;
          if(!Number.isInteger(c)||c<0||c>FLAGS.length)return invalid();
          if((meta.c||0)!==c)flag(k,{c});
          if((S.wf?.[k]?.c||0)!==c)throw Error();
          return done((c?'Set the '+FLAGS[c-1].toLowerCase()+' flag for ':'Cleared the flag for ')+label+'.');
        }
        if(action==='note'){
          const v=command.note;
          if(typeof v!=='string'||v.length>140||/[\x00-\x1f\x7f]/.test(v)||(v!==''&&!v.trim()))
            return bad('Use a single line of up to 140 characters for the note.');
          const n=v.replace(/\s+/g,' ').trim();
          if((meta.n||'')!==n)flag(k,{n});
          if((S.wf?.[k]?.n||'')!==n)throw Error();
          return done((n?'Saved':'Cleared')+' the note for '+label+'.');
        }
        if(action==='here'||action==='beside'){
          const side=action==='beside',i=S.act,n=S.n;
          if(!Number.isInteger(i)||!Number.isInteger(n)||i<0||i>=n||!S.syn||!S.cells?.[i]||!CELLS[i])return stale();
          const dest=side?(n<4?n:(i+1)%n):i;
          const targets=side?[dest]:S.syn.k?Array.from({length:n},(_,j)=>j):[i];
          // Native market changes exit replay and can affect every linked panel. Preflight all targets.
          for(const j of new Set([i,...targets])){
            if(j<n&&(!S.cells[j]||!CELLS[j]))return stale();
            if(CELLS[j]?.replay||CELLS[j]?.past)return bad('Leave replay on the affected charts before switching markets.');
          }
          charts={act:i,n,lay:S.lay,cells:S.cells.map(x=>({...x}))};
          if(side)beside(k);else setMarket(i,k);
          if(S.act!==dest||S.n!==Math.max(n,dest+1)||targets.some(j=>S.cells[j]?.k!==k||!CELLS[j]))throw Error();
          return done('Selected '+label+(targets.length>1?' on '+n+' linked charts':' on chart '+(dest+1))+'.');
        }
        if(from===to)return done('That market is already in row '+to+'.');
        if(!wlMove(k,to-1))return stale();
        return done('Moved '+(C.BY[k]?.label||k)+' to row '+to+'. The watchlist is now in manual order.');
      }catch{
        const restored=JSON.parse(prior);
        delete S.wls;delete S.wsort;delete S.wf;Object.assign(S,restored);WLED=editing;
        if(charts){
          Object.assign(S,charts);
          try{layout(charts.lay||charts.n);}catch{}
        }
        try{save();wl();wlQuotes();}catch{}
        return bad(charts?'I could not verify the market change. Check your chart panels.':'I could not update the watchlist. Check it before trying again.');
      }
    }
    // Only the local chart batch accepts multi-input studies. Normalize once
    // so confirmation, matching and rendering use exactly the same parameters.
    // Each entry declares its ordered, single-letter parameter keys and
    // the number of native outputs that must actually be visible.
    const batchStudies={
      lsma:['LSMA','n',1],alma:['ALMA','n',1],env:['Envelope','nk',3],
      gator:['Alligator','abc',3],piv:['Pivot points','a',5],ppo:['PPO','fsg',3],
      trix:['TRIX','n',1],tsi:['TSI','abg',2],uo:['Ultimate oscillator','abc',1],
      cmo:['CMO','n',1],crsi:['Connors RSI','abc',1],copp:['Coppock','abn',1],
      kst:['KST','n',2],rvgi:['RVGI','n',2],elder:['Elder ray','n',2],vortex:['Vortex','n',2],
      bbp:['Bollinger %B','nk',1],bbw:['Bollinger width','nk',1],sd:['Standard deviation','n',1],
      mass:['Mass index','n',1],ad:['A/D','',1],cho:['Chaikin oscillator','fs',1],
      pvt:['PVT','',1],tpo:['Market profile','n',0],force:['Force index','n',1],eom:['Ease of movement','n',1]
    };
    function studyGroup(list,extended,editing=false){
      if(!Array.isArray(list)||!list.length||list.length>8)return null;
      const specs=[],period=n=>Number.isInteger(n)&&n>=2&&n<=500;
      for(const item of list){
        if(!item||typeof item!=='object'||Array.isArray(item))return null;
        const keys=Reflect.ownKeys(item);
        const exact=(...params)=>keys.length===params.length+1&&params.every(k=>Object.hasOwn(item,k));
        if(!Object.hasOwn(item,'t')||keys.some(k=>!Object.getOwnPropertyDescriptor(item,k)?.enumerable||
            !Object.hasOwn(Object.getOwnPropertyDescriptor(item,k),'value')))return null;
        const t=item.t;
        if(['rsi','ema','sma'].includes(t)&&exact('n')&&(item.n===1||period(item.n))){
          specs.push({t,p:{n:item.n},lines:1,label:t.toUpperCase()+' '+item.n});
        }else if(!extended)return null;
        else if(['wma','hma','smma','dema','tema','atr','adx','cci','willr','mfi','donch','vwma','roc','mom'].includes(t)&&exact('n')&&period(item.n)){
          specs.push({t,p:{n:item.n},lines:t==='adx'?3:t==='donch'?2:1,label:(t==='donch'?'Donchian':t.toUpperCase())+' '+item.n});
        }else if((t==='st'||t==='kc')&&exact('n','k')&&period(item.n)&&Number.isFinite(item.k)&&
            item.k>=1&&item.k<=10&&Number.isInteger(item.k*10)){
          const {n,k}=item;
          specs.push({t,p:{n,k},lines:t==='st'?1:3,label:(t==='st'?'SuperTrend ':'Keltner Channel ')+n+'/'+k});
        }else if(t==='ichi'&&exact('a','b','c')&&[item.a,item.b,item.c].every(period)&&item.a<item.b&&item.b<item.c){
          const {a,b,c}=item;
          specs.push({t,p:{a,b,c},lines:4,label:'Ichimoku '+[a,b,c].join('/')});
        }else if(t==='stoch'&&exact('n','d')&&period(item.n)&&period(item.d)){
          const {n,d}=item;
          specs.push({t,p:{n,d},lines:2,label:'Stochastic '+n+'/'+d});
        }else if(t==='saved'&&(exact('name')||exact('name','inputs'))&&typeof item.name==='string'&&item.name.length<=40&&
            item.name.trim()&&!/[\u0000-\u001f\u007f]/.test(item.name)){
          const name=savedStudyKey(item.name);
          if(specs.some(x=>x.name===name))return null;
          const inputs=exact('name')?[]:studyInputList(item.inputs);
          if(!inputs)return null;
          const note=inputs.length?' ('+inputs.map(x=>x.field+' '+x.value).join(', ')+')':'';
          specs.push({t,name,inputs,note,label:'Saved indicator '+name+note});
        }else if(t==='vprof'&&exact('rows','va')&&Number.isInteger(item.rows)&&item.rows>=10&&item.rows<=200&&
            Number.isInteger(item.va)&&item.va>=10&&item.va<=99&&!specs.some(x=>x.t===t)){
          const {rows,va}=item;
          specs.push({t,p:{rows,va},lines:0,label:'Volume profile '+rows+' rows, '+va+'% value area'});
        }else if(t==='obv'&&exact()){
          specs.push({t,p:{},lines:1,label:'OBV'});
        }else if(typeof t==='string'&&Object.hasOwn(batchStudies,t)){
          const [name,params,lines]=batchStudies[t],p={};
          if(!exact(...params))return null;
          for(const key of params){
            const value=item[key];
            if(t==='piv'){
              if(![0,1,2].includes(value))return null;
            }else if(key==='k'){
              const [min,max]=t==='env'?[0.1,50]:[1,10];
              if(!Number.isFinite(value)||value<min||value>max||!Number.isInteger(value*10))return null;
            }else if(!period(value))return null;
            p[key]=value;
          }
          if((t==='ppo'||t==='cho')&&p.f>=p.s||
             (t==='tsi'||t==='copp')&&p.a<=p.b||
             t==='gator'&&!(p.a>p.b&&p.b>p.c)||
             t==='uo'&&!(p.a<p.b&&p.b<p.c))return null;
          const label=t==='piv'?name+' '+['day','week','month'][p.a]:
            name+(params?' '+Object.values(p).join('/'):'')+(t==='env'?'%':'');
          specs.push({t,p,lines,label});
        }else if(t==='macd'&&exact('f','s','g')&&[item.f,item.s,item.g].every(period)&&item.f<item.s){
          const {f,s,g}=item;
          specs.push({t,p:{f,s,g},lines:3,label:'MACD '+[f,s,g].join('/')});
        }else if(t==='bb'&&exact('n','k')&&period(item.n)&&Number.isFinite(item.k)&&Number.isInteger(item.k*(editing?10:1))&&item.k>=1&&item.k<=10){
          const {n,k}=item;
          specs.push({t,p:{n,k},lines:3,label:'Bollinger Bands '+n+'/'+k});
        }else if(editing&&t==='vwap'&&exact('a','k')&&[0,1,2].includes(item.a)&&
            Number.isFinite(item.k)&&item.k>=0.1&&item.k<=10&&Number.isInteger(item.k*10)){
          const {a,k}=item;
          specs.push({t,p:{a,k},lines:3,label:'VWAP '+['day','week','month'][a]+', bands '+k});
        }else if(t==='vwap'&&exact('a')&&[0,1,2].includes(item.a)){
          // The optional band width and visibility remain the member's own.
          specs.push({t,p:{a:item.a},lines:1,label:'VWAP '+['day','week','month'][item.a]});
        }else return null;
      }
      return specs;
    }
    const savedStudyKey=name=>String(name??'').normalize('NFC').trim().replace(/\s+/g,' ').toLowerCase();
    function studyInputList(list){
      if(!Array.isArray(list)||!list.length||list.length>6||Reflect.ownKeys(list).length!==list.length+1)return null;
      const clean=[];
      for(let i=0;i<list.length;i++){
        const entry=Object.getOwnPropertyDescriptor(list,i)?.value;
        if(!entry||typeof entry!=='object'||Array.isArray(entry)||Reflect.ownKeys(entry).length!==2)return null;
        const raw=Object.getOwnPropertyDescriptor(entry,'field')?.value,value=Object.getOwnPropertyDescriptor(entry,'value')?.value;
        if(typeof raw!=='string'||raw.length>60||/[\u0000-\u001f\u007f]/.test(raw)||!Number.isFinite(value)&&typeof value!=='boolean')return null;
        const field=savedStudyKey(raw);
        if(!field||['__proto__','prototype','constructor'].includes(field)||clean.some(x=>x.field===field))return null;
        clean.push({field,value});
      }
      return clean;
    }
    // Resolve labels separately on each panel. Only native input keys are
    // persisted, and each requested setting must address a different key.
    function studyOverrides(fields,requested){
      const values={};
      for(const {field,value} of requested){
        // A label switch belongs to the saved script only. Keep explicit
        // "show labels" distinct from "display labels" when both exist.
        const toggle=typeof value==='boolean'&&['labels','show labels','display labels'].includes(field);
        const matches=fields.filter(f=>{
          const key=savedStudyKey(f.k),label=savedStudyKey(f.label);
          if(!toggle)return key===field||label===field;
          if(f.kind!=='bool')return false;
          return [key,label].some(name=>{
            const normalized=name.replace(/^(show|display)[_ ]?labels$/,'$1 labels');
            return normalized===field||field==='labels'&&(normalized==='show labels'||normalized==='display labels');
          });
        });
        if(matches.length!==1)return {error:matches.length?'More than one input matches “'+field+'”. Use its exact key.':
          'I couldn’t find “'+field+'”. Check the saved indicator’s input names.'};
        const f=matches[0],k=f.k;
        if(typeof k!=='string'||!k.trim()||k.length>60||Object.hasOwn(values,k)||f.active===false||
            ['__proto__','prototype','constructor'].includes(k))return {error:'Choose a different editable input for “'+field+'”.'};
        const type=C.fieldOf(f,f.def);
        if(type==='list'){
          if(!f.options.includes(value))return {error:'Choose a listed value for “'+field+'”.'};
        }else if(type==='tick'){
          if(typeof value!=='boolean')return {error:'Set “'+field+'” to on or off.'};
        }else if(type!=='number')return {error:'Use the indicator settings to edit “'+field+'”.'};
        else if(!validStudyNumber(f,value)){
          const low=Number.isFinite(f.min),high=Number.isFinite(f.max);
          const range=low&&high?' from '+f.min+' to '+f.max:low?' of at least '+f.min:high?' no higher than '+f.max:'';
          const step=f.step>0&&Number.isFinite(f.step)?' in steps of '+f.step:'';
          return {error:'“'+field+'” needs a '+(f.kind==='int'?'whole number':'number')+range+step+'.'};
        }
        values[k]=value;
      }
      return {values};
    }
    // A carried request names a study. Only the signed-in chart resolves the
    // name to a local record. Keep its source and identity out of chat.
    function resolveSavedStudies(specs,targets){
      const P=window.CPS,user=ACCT_U,checks=[],jobs=[];
      const hint=()=>JSON.parse(window.localStorage?.getItem('ms-acct')||'null')?.u||null;
      const initial=hint();
      const allowed=()=>user&&user===ACCT_U&&(!initial||initial===user)&&initial===hint()&&
        !GUEST&&!VT&&!VIEW&&!POP&&P&&P===window.CPS&&!deletingScript&&window.MS_SCRIPT;
      if(!allowed())return {error:'Open your signed-in X Charts workspace and wait for the script library.'};
      const records=P.list();
      for(const spec of specs){
        if(spec.t!=='saved')continue;
        const matches=records.filter(q=>savedStudyKey(q.name)===spec.name);
        if(matches.length!==1)return {error:matches.length?'Several saved indicators have that name. Give each a unique title.':'No saved indicator matched that name. Ask to list your saved scripts.'};
        const {id,code,name,lang,ran,at,osc}=matches[0];
        const copies=S.ind.filter(x=>x.sid===id);
        if(typeof id!=='string'||!/^[a-z0-9]{4,40}$/i.test(id)||records.filter(q=>q.id===id).length!==1||copies.length>1)
          return {error:'Choose a unique saved indicator and keep only one chart copy.'};
        const python=lang==='python';
        if(python&&(!window.CPPY||!P.preparePython||copies[0]?.htf))
          return {error:'Load the Python engine and use the chart timeframe for grouped Python indicators.'};
        if(typeof code!=='string'||!code.trim()||ran||P.drawn(id)?.code!==code)
          return {error:'Check the latest saved edit in the script editor before combining it with other indicators.'};
        if(/\b(?:strategy|library|OnTick|OrderSend)\s*\(|\bCTrade\b/i.test(code))
          return {error:'Choose a saved indicator. Strategies and libraries cannot be added as a group.'};
        checks.push(()=>{
          const list=P.list(),found=list.filter(q=>q.id===id||savedStudyKey(q.name)===spec.name);
          const q=found[0];
          return found.length===1&&q.id===id&&q.name===name&&q.at===at&&q.code===code&&q.ran===ran&&
            q.lang===lang&&q.osc===osc&&P.drawn(id)?.code===code;
        });
        let pane;
        for(const c of targets){
          const slot=S.cells[c.i],B=shown(c),sec=tfOf(c).sec,ctx=chartPineContext(c);
          const invalid={error:'Check the saved indicator and candles on each chart before retrying.'};
          if(c.replay||c.stale||c.fresh===false||!slot||c.key!==slot.k+'|'+slot.tf||c.studyKey!==c.key||!B||B.length<5)return invalid;
          let over=copies[0]?.in;
          if(spec.inputs.length){
            const fields=P.inputs(B,id,sec,ctx,over);
            const changes=studyOverrides(fields,spec.inputs);
            if(changes.error)return changes;
            const settings=JSON.stringify(changes.values);
            if(spec.settings&&spec.settings!==settings)return {error:'The input names refer to different settings across these panels.'};
            spec.settings=settings;
            spec.over=over={...over,...changes.values};
          }
          if(!python&&P.error(B,id,over,sec,ctx))return invalid;
          if(spec.inputs.length&&!python){
            const confirmed=studyOverrides(P.inputs(B,id,sec,ctx,over),spec.inputs);
            if(confirmed.error)return confirmed;
            if(JSON.stringify(confirmed.values)!==spec.settings)return invalid;
          }
          if(python){
            jobs.push(async()=>{
              const bars=srcBars(scriptBars(c,B).B,copies[0]?.src);
              const result=await P.preparePython(bars,id,over);
              if(typeof result?.osc!=='boolean'||pane!==undefined&&pane!==result.osc)throw Error();
              pane=result.osc;
              spec.t=pane?'customosc':'custom';
            });
            continue;
          }
          const separate=P.paneOf(B,id,sec,ctx,over);
          if(typeof separate!=='boolean'||pane!==undefined&&pane!==separate)
            return {error:'The saved indicator needs different panes on these charts.'};
          pane=separate;
        }
        Object.assign(spec,{t:pane?'customosc':'custom',sid:id,p:{},title:name,label:'Saved indicator '+name+spec.note});
      }
      return {jobs,current:()=>!!allowed()&&checks.every(check=>check())};
    }
    // Indicator changes affect every panel, so restore only a matching snapshot.
    // Prepare before changing the workspace. Late worker results may warm
    // the native cache but never resume an abandoned chart request.
    async function prepareStudyGroup(library,targets,signal,ready,commit){
      const stopped={ok:false,text:'Stopped before applying the indicator group.'};
      const stale={ok:false,text:'The chart or saved indicators changed. Check the panels before retrying.'};
      let timer,stop;
      try{
        if(signal?.aborted)return stopped;
        const snapshots=targets.map(c=>({c,key:c.key,token:c.token}));
        const limit=new Promise(resolve=>{
          stop=()=>resolve(stopped);
          signal?.addEventListener('abort',stop,{once:true});
          timer=setTimeout(()=>resolve({ok:false,text:'Python took too long. No indicators in this group were applied.'}),20000);
        });
        const failure=await Promise.race([Promise.all(library.jobs.map(run=>run())).then(()=>null),limit]);
        if(failure)return failure;
        if(signal?.aborted)return stopped;
        if(!ready()||!library.current()||snapshots.some(({c,key,token},i)=>CELLS[i]!==c||c.token!==token||
            c.key!==key||c.studyKey!==key||c.stale||c.replay||c.fresh===false))return stale;
        return commit();
      }catch{return {ok:false,text:'Couldn’t verify the Python plots on every chart. Check the script and its inputs.'};}
      finally{clearTimeout(timer);if(stop)signal?.removeEventListener('abort',stop);}
    }
    // Keep conversational input edits attached to the rendered script and
    // the original panels. Refocusing a panel is fine. Never reopen a
    // market, replay the original command, or carry script IDs into chat.
    function savedAdjustment(name,after,group,targets,undone){
      const {library,permitted}=group;
      const plans=targets.map(c=>S.cells[c.i]);
      const {sameGrid,loaded}=bindPanelGrid(plans,()=>!window.document?.hidden&&library.current()&&(!permitted||permitted()));
      const ready=()=>sameGrid()&&loaded();
      return (inputs,signal,active)=>{
        const stale={ok:false,text:'The chart or saved indicator changed. Name the indicator again to edit it.'};
        try{
          const current=()=>!undone()&&!signal?.aborted&&(!active||active())&&ready();
          if(!current()||JSON.stringify(S.ind)!==after)return stale;
          const next=studyGroup([{t:'saved',name,inputs}],true);
          if(!next)return {ok:false,text:'Choose one to six distinct numeric or on/off inputs.'};
          const {k:market,tf:frame}=plans[S.act],layout=targets.length;
          const state={market,frame,layout,activeChart:S.act+1};
          const pending=applyStudyGroup(next,state,current,targets,ready,signal,group);
          const describe=result=>result.ok?{...result,text:'Showing '+next[0].label+
            (layout>1?' on all '+layout+' panels.':'.')}:result;
          return pending?.then?pending.then(describe):describe(pending);
        }catch{return stale;}
      };
    }
    const nativeStudyFields={
      bb:{width:'k'},bbp:{width:'k'},bbw:{width:'k'},kc:{multiplier:'k'},st:{multiplier:'k'},
      macd:{fast:'f',slow:'s',signal:'g'},ppo:{fast:'f',slow:'s',signal:'g'},cho:{fast:'f',slow:'s'},
      ichi:{conversion:'a',base:'b','span b':'c'},stoch:{smoothing:'d'},env:{percent:'k'},
      gator:{jaw:'a',teeth:'b',lips:'c'},tsi:{long:'a',short:'b',signal:'g'},
      uo:{short:'a',middle:'b',long:'c'},crsi:{'rsi length':'a','streak length':'b','rank length':'c'},
      copp:{'long roc':'a','short roc':'b'},vprof:{rows:'rows','value area':'va'},
      piv:{anchor:'a'},vwap:{anchor:'a',multiplier:'k'}
    };
    function nativeKeys(t,p){
      const keys=Object.create(null);
      if(Object.hasOwn(p,'n'))keys.length='n';
      return Object.assign(keys,nativeStudyFields[t]);
    }
    function nativePatch(keys,inputs){
      const edits=studyInputList(inputs),patch=Object.create(null);
      if(!edits)return null;
      for(const {field,value} of edits){
        const key=keys[field==='period'?'length':field];
        if(!key||Object.hasOwn(patch,key))return null;
        patch[key]=value;
      }
      return patch;
    }
    // Corrections edit the exact native slots rendered by the last
    // request. Keep the original group order even when chart order differs.
    function nativeStudyChoices(specs,wanted,after,undone,permitted){
      const slots=[],studies=[];
      for(const [j,{t,p,label}] of specs.entries()){
        const index=wanted[j].index;
        if(slots.includes(index))continue;
        const keys=nativeKeys(t,p);
        if(!Object.keys(keys).length)continue;
        slots.push(index);studies.push({t,p,label,keys});
      }
      if(!slots.length||typeof ACCT_U==='undefined'||!ACCT_U)return null;
      permitted ||= panelPermission(()=>true);
      const plans=S.cells.slice(0,S.n),targets=CELLS.slice(0,S.n);
      if(plans.length!==S.n||targets.length!==S.n||targets.some((c,j)=>c?.i!==j||!plans[j]))return null;
      const {sameGrid,loaded}=bindPanelGrid(plans,permitted);
      const ready=()=>sameGrid()&&loaded();
      const nativeChoices=studies.map(({t,label,keys},index)=>({name:label,t,fields:Object.keys(keys),adjust(inputs,signal,active){
        return applyEdits([{index,inputs}],signal,active);
      }}));
      const adjustNativeGroup=(edits,signal,active)=>applyEdits(edits,signal,active,2);
      return studies.length>1?{nativeChoices,adjustNativeGroup}:{nativeChoices};
      function applyEdits(changes,signal,active,minimum=1){
        const stale={ok:false,text:'The chart or its indicators changed. Check the current settings first.'};
        const invalid={ok:false,text:'Choose each indicator once and specify its settings together.'};
        try{
          const current=()=>!undone()&&!signal?.aborted&&(!active||active())&&ready();
          if(!current()||JSON.stringify(S.ind)!==after)return stale;
          if(!Array.isArray(changes)||changes.length<minimum||changes.length>Math.min(8,studies.length)||
             Reflect.ownKeys(changes).length!==changes.length+1)return invalid;
          const indices=new Set(),proposed=studies.map(x=>({t:x.t,...x.p}));
          for(let i=0;i<changes.length;i++){
            const change=Object.getOwnPropertyDescriptor(changes,i)?.value;
            if(!change||typeof change!=='object'||Array.isArray(change)||Reflect.ownKeys(change).length!==2)return invalid;
            const index=Object.getOwnPropertyDescriptor(change,'index')?.value;
            if(!Number.isInteger(index)||index<0||index>=studies.length||indices.has(index))return invalid;
            indices.add(index);
            const {keys,label}=studies[index];
            const patch=nativePatch(keys,Object.getOwnPropertyDescriptor(change,'inputs')?.value);
            if(!patch)return {ok:false,text:label+' supports these settings once each: '+Object.keys(keys).join(', ')+'.'};
            Object.assign(proposed[index],patch);
          }
          // Validate the final configuration, then render once for the entire request.
          const next=studyGroup(proposed,true,true);
          if(!next){
            const failed=[...indices].find(i=>!studyGroup([proposed[i]],true,true));
            if(failed===undefined)return invalid;
            const {t,keys}=studies[failed];
            if(t==='vprof')return {ok:false,text:'Use 10 to 200 rows and a value area from 10 to 99 percent, both whole numbers.'};
            if(t==='vwap')return {ok:false,text:'Choose day, week or month and a bands multiplier from 0.1 to 10 in tenths.'};
            if(t==='piv')return {ok:false,text:'Choose the previous day, week or month.'};
            if(t==='env')return {ok:false,text:'Use a whole length from 2 to 500 and a percentage from 0.1 to 50 in tenths.'};
            const order={ichi:'conversion below base below span B',gator:'jaw above teeth above lips',
              tsi:'long above short',uo:'short below middle below long',copp:'long ROC above short ROC'}[t];
            if(order)return {ok:false,text:'Use whole periods from 2 to 500, with '+order+'.'};
            if(keys.fast)return {ok:false,text:'Use whole periods from 2 to 500, with fast below slow.'};
            if(keys.width||keys.multiplier)return {ok:false,text:'Use a whole length from 2 to 500 and a '+(keys.width?'width':'multiplier')+' from 1 to 10 in tenths.'};
            return {ok:false,text:'Choose a whole number from '+(['ema','sma','rsi'].includes(t)?1:2)+' to 500 for the period.'};
          }
          const {k:market,tf:frame}=plans[S.act],layout=plans.length;
          const state={market,frame,layout,activeChart:S.act+1};
          const result=applyStudyGroup(next,state,current,targets,ready,signal,null,{slots,permitted,indices});
          if(!result.ok)return result;
          const names=[...indices].map(i=>next[i].label);
          return {...result,text:'Showing '+names.join(', ')+(layout>1?' on all '+layout+' panels.':'.')};
        }catch{return stale;}
      }
    }
    function applyStudyGroup(specs,state,attach,verifyCells,undoReady,signal,originalGroup,nativeEdit){
      const reject=text=>({ok:false,text});
      try{
        const i=S.act,cell=CELLS[i],token=cell?.token,{market,frame,layout,activeChart}=state||{};
        const current=()=>cell&&S.act===i&&CELLS[i]===cell&&cell.token===token&&!cell.replay&&
          i+1===activeChart&&S.n===layout&&S.cells[i]?.k===market&&S.cells[i]?.tf===frame&&
          cell.key===market+'|'+frame&&cell.studyKey===cell.key&&cell.bars.length>=5;
        if(state?.ready===false||!current())return reject('Open the original ready chart and exit replay first.');
        const before=JSON.stringify(S.ind),next=JSON.parse(before),wanted=[];
        const saved=specs.some(x=>x.t==='saved');
        const targets=verifyCells||(saved?CELLS.slice(0,S.n):[cell]);
        if(saved&&(targets.length!==S.n||targets.some((c,j)=>!c||c!==CELLS[j]||c.i!==j)))return reject('Wait for every chart to load.');
        const library=saved?resolveSavedStudies(specs,targets):null;
        if(library?.error)return reject(library.error);
        if(library?.jobs.length)return prepareStudyGroup(library,targets,signal,
          ()=>current()&&undoReady()&&attach()&&JSON.stringify(S.ind)===before,commit);
        return commit();
        function commit(){
          for(const {t,p,lines,sid,over} of specs){
            const same=x=>x?.t===t&&(!sid||x.sid===sid)&&(!over||JSON.stringify(x.in)===JSON.stringify(over))&&Object.keys(p).every(k=>x.p?.[k]===p[k]);
            if(sid){
              const existing=next.find(x=>x.sid===sid);
              if(existing){existing.t=t;if(over)existing.in=over;}
            }
            if(nativeEdit){
              const index=nativeEdit.slots[wanted.length],item=next[index];
              if(item?.t!==t||item.off)return reject('The original indicator is no longer visible.');
              // Retain other slots for later follow-ups without writing their
              // settings or requiring every optional plot to be enabled.
              if(!nativeEdit.indices.has(wanted.length)){
                wanted.push({index,untouched:true});
                continue;
              }
              const changed=!same(item);
              Object.assign(item.p,p);
              if(!same(item))return reject('I could not preserve the other indicator settings.');
              if(t==='vwap'&&lines===3){
                // Only an explicit band edit reveals the optional upper and lower plots.
                const on=[...(item.on||[])];
                on[1]=on[2]=true;
                next[index]=C.cleanInd([{...item,on}])[0];
              }
              wanted.push({index,same,lines,changed});
              continue;
            }
            let index=next.findIndex(x=>same(x)&&!x.off);
            // msInd displays only the first enabled profile. Reconfigure that
            // slot in place so its colours survive and undo can restore it.
            if(t==='vprof'){
              const active=next.findIndex(x=>x.t===t&&!x.off);
              if(active>=0)index=active;
              else if(index<0){
                index=next.findIndex(same);
                if(index<0)index=next.findIndex(x=>x.t===t);
              }
              if(index>=0)next[index].p={...p};
            }
            if(index<0)index=next.findIndex(same);
            if(index<0){
              if(next.length>=8)return reject('The chart has no free indicator slots. Nothing changed.');
              const base=sid?{sid,in:over}:S.indDef?.[t]||{};
              const study=C.cleanInd([{...base,t,p:{...base.p,...p}}])[0];
              if(!same(study))return reject('I could not preserve the requested indicator settings.');
              index=next.push(study)-1;
            }else delete next[index].off;
            wanted.push({index,same,lines});
          }
          // Compare against the final slots so two moving periods can cross or swap.
          if(nativeEdit&&wanted.some(({index,same,changed})=>changed&&next.some((x,j)=>j!==index&&same(x))))
            return reject('That indicator already exists with those settings. Choose different settings.');
          const after=JSON.stringify(C.cleanInd(next));
          if(JSON.stringify(next)!==after)return reject('I could not preserve the exact indicator settings.');
          function swap(expected,replacement,complete,ready=current){
            if(!ready()||library&&!library.current()||JSON.stringify(S.ind)!==expected)return false;
            let committed=false;
            try{
              if(expected!==replacement){S.ind=JSON.parse(replacement);redo();}
              if(ready()&&(!library||library.current())&&JSON.stringify(S.ind)===replacement)committed=complete()===true;
              return committed;
            }finally{
              if(!committed&&expected!==replacement&&JSON.stringify(S.ind)===replacement){
                S.ind=JSON.parse(expected);redo();
              }
            }
          }
          const visible=target=>wanted.every(({index,same,lines,untouched})=>{
            if(untouched)return true;
            const x=S.ind[index],row=target.rows?.find(r=>r.x===x);
            if(!same(x)||x.off)return false;
            if(x.t==='vprof'){
              const cx=window.msCharts?.list?.find(v=>v.id==='cp'+target.i&&v.chart===target.chart);
              return !!cx&&window.msVprofVerify?.(cx,x.p.rows,x.p.va)===true;
            }
            if(!row||row.bad||!row.vals)return false;
            if(x.sid)return row.vals.some((line,k)=>line&&!line.hid&&C.lineOn(x,k,line)&&line.v?.some(Number.isFinite));
            for(let k=0;k<lines;k++){
              const line=row.vals[k];
              if(!line||line.hid||!C.lineOn(x,k,line)||!line.v?.some(Number.isFinite))return false;
            }
            return true;
          });
          if(!swap(before,after,()=>targets.every(visible)&&attach())){
            if(saved)return reject('A saved indicator did not show a usable plot on every chart. Check its inputs and visibility.');
            if(nativeEdit)return reject('I couldn’t verify the new settings on every chart. Check the candles and indicator visibility.');
            return reject('I could not verify both the indicators and drawing. Check the chart.');
          }
          let done=false;
          // A standalone study receipt owns only the change it made. Require
          // the exact post-edit list, including styles, before restoring it.
          if(undoReady){
            const receipt={ok:true},scripts=specs.filter(x=>x.sid);
            if(!scripts.length){
              const choices=nativeStudyChoices(specs,wanted,after,()=>done,nativeEdit?.permitted||(verifyCells&&undoReady));
              if(choices)Object.assign(receipt,choices);
            }else{
              // Every edit gets new callbacks bound to the just-rendered state.
              // Retain the original library guard even for unselected scripts.
              const group=originalGroup||{titles:scripts.map(x=>x.title),library,permitted:verifyCells&&undoReady};
              const adjust=name=>savedAdjustment(name,after,group,targets,()=>done);
              if(group.titles.length>1)receipt.savedChoices=group.titles.map(name=>({name,adjustSaved:adjust(name)}));
              if(scripts.length===1)receipt.adjustSaved=adjust(scripts[0].title);
            }
            if(before!==after)receipt.undo=()=>{
              if(done)return false;
              try{done=swap(after,before,()=>true,undoReady);return done;}catch{return false;}
            };
            return receipt;
          }
          return {ok:true,undo(detach){
            if(done||typeof detach!=='function')return false;
            try{done=swap(after,before,detach);return done;}catch{return false;}
          }};
        }
      }catch{return reject('The chart changed or could not refresh. Check the drawing and indicators.');}
    }
    function panelPermission(guard){
      const user=ACCT_U;
      return ()=>{
        let hint;
        try{hint=JSON.parse(window.localStorage?.getItem('ms-acct')||'null')?.u;}catch{}
        return !!user&&user===ACCT_U&&(!hint||hint===user)&&!GUEST&&!VT&&!VIEW&&!POP&&WIDE.matches&&
          !document.hidden&&typeof guard==='function'&&guard();
      };
    }
    function bindPanelGrid(plans,permitted){
      const n=plans.length;
      const layoutId=S.lay,revision=()=>typeof lookLayoutRevision==='number'?lookLayoutRevision:0,version=revision();
      const panels=plans.map(({k,tf},i)=>({slot:S.cells[i],cell:CELLS[i],key:k+'|'+tf,token:CELLS[i].token}));
      const sameGrid=()=>permitted()&&Number.isInteger(S.act)&&S.act>=0&&S.act<n&&act()===CELLS[S.act]&&
        S.n===n&&S.lay===layoutId&&revision()===version&&
        panels.every(({slot,cell,key,token},i)=>S.cells[i]===slot&&CELLS[i]===cell&&cell.i===i&&
          slot.k+'|'+slot.tf===key&&cell.token===token&&cell.key===key&&!cell.replay&&!cell.past&&!cell.pick);
      const loaded=()=>panels.every(({cell,key})=>cell.fresh===true&&!cell.stale&&cell.studyKey===key&&
        Array.isArray(cell.bars)&&cell.bars.length>=5);
      return {panels,sameGrid,loaded};
    }
    // Follow-ups are bound to the actual cells and account. Only the public
    // market names, intervals and focus are exposed to the request parser.
    const visibleGrids=new WeakMap();
    function chartVisiblePanels(){
      try{
        const permitted=panelPermission(()=>true);
        if(!permitted()||!Number.isInteger(S.n)||S.n<2||S.n>4)return null;
        const plans=Array.from({length:S.n},(_,i)=>({k:S.cells[i].k,tf:S.cells[i].tf}));
        if(!plans.every(({k,tf})=>typeof k==='string'&&typeof tf==='string'&&Object.hasOwn(C.BY,k)&&
            Object.hasOwn(C.TF,tf)&&C.tfOk(k,tf)))return null;
        const {sameGrid,loaded}=bindPanelGrid(plans,permitted);
        if(!sameGrid()||!loaded())return null;
        const panels=Object.freeze(plans.map(({k:market,tf:frame})=>Object.freeze({market,frame})));
        const snapshot=Object.freeze({panels,activeChart:S.act+1});
        visibleGrids.set(snapshot,()=>S.act+1===snapshot.activeChart&&sameGrid()&&loaded());
        return snapshot;
      }catch{return null;}
    }
    function currentStudyGrid(state,active){
        const i=S.act,slot=S.cells[i],permitted=panelPermission(()=>S.act===i&&active());
        if(!permitted()||!Number.isInteger(S.n)||S.n<1||S.n>4||state?.ready===false||
           state?.activeChart!==i+1||state.layout!==S.n||state.market!==slot.k||state.frame!==slot.tf)return null;
        const plans=S.cells.slice(0,S.n),{panels,sameGrid,loaded}=bindPanelGrid(plans,permitted);
        if(!sameGrid()||!loaded())return null;
        return {panels,sameGrid,loaded,permitted};
    }
    // One snapshot covers the entire request. Keep source slot numbers private:
    // removing one indicator must never shift the target of the next action.
    function chartStudyVisibility(state,active=()=>true){
      try{
        const grid=currentStudyGrid(state,active);
        if(!grid)return null;
        const {panels,sameGrid,loaded}=grid;
        const before=JSON.stringify(S.ind),slots=[],choices=[];
        for(const [index,x] of S.ind.entries()){
          if(x.sid||!C.IND[x.t]||C.IND[x.t].mine)continue;
          const item=x.t==='vwap'?{t:x.t,a:x.p.a}:{t:x.t,...x.p};
          const spec=studyGroup([item],true,true)?.[0];
          if(!spec||choices.length===8)return null;
          slots.push(index);
          choices.push({t:x.t,name:spec.label});
        }
        if(!choices.length)return null;
        const ready=()=>sameGrid()&&loaded();
        const reject=text=>({ok:false,text});
        const invalid=()=>reject('Choose each indicator once and group its settings, or specify add, replace, hide, show or remove.');
        const stale=()=>reject('The chart or indicator list changed. Ask me again on the current chart.');
        const usable=row=>row&&!row.bad&&row.vals?.some((line,k)=>line&&!line.hid&&C.lineOn(row.x,k,line)&&line.v?.some(Number.isFinite));
        function swap(expected,replacement,required,profile,plots=[]){
          if(!ready()||JSON.stringify(S.ind)!==expected)return false;
          let committed=false;
          try{
            S.ind=JSON.parse(replacement);redo();
            committed=ready()&&JSON.stringify(S.ind)===replacement&&panels.every(({cell},j)=>{
              // Stale rows would leave a removed or hidden plot on the page.
              if(!cell.rows?.every(row=>S.ind.includes(row.x)&&!row.x.off))return false;
              if(!required[j].every(i=>usable(cell.rows.find(r=>r.x===S.ind[i]))))return false;
              for(const {index,lines} of plots){
                const row=cell.rows.find(r=>r.x===S.ind[index]);
                for(let k=0;k<lines;k++){
                  const line=row?.vals?.[k];
                  if(!line||line.hid||!C.lineOn(row.x,k,line)||!line.v?.some(Number.isFinite))return false;
                }
              }
              if(!profile)return true;
              const cx=window.msCharts?.list?.find(v=>v.id==='cp'+cell.i&&v.chart===cell.chart);
              if(!cx||typeof window.msVprofVerify!=='function')return false;
              const enabled=S.ind.filter(x=>x.t==='vprof'&&!x.off);
              if(enabled.length>1)return false;
              if(enabled.length)return window.msVprofVerify(cx,enabled[0].p.rows,enabled[0].p.va)===true;
              // The verifier also synchronously clears the disabled canvas.
              window.msVprofVerify(cx,profile.rows,profile.va);
              return !cx.vpc?.isConnected;
            });
            return committed;
          }finally{
            if(!committed&&JSON.stringify(S.ind)===replacement){S.ind=JSON.parse(expected);redo();}
          }
        }
        // Preflight every block against its projected input without drawing or
        // changing the live chart. Slot names always refer to the original list.
        function plan(changes,expected,positions,used){
          if(!Array.isArray(changes)||!changes.length||changes.length>8||
            Reflect.ownKeys(changes).length!==changes.length+1)return invalid();
          const source=JSON.parse(expected),actions=new Map(),edits=new Map(),groups={add:[],edit:[],replace:[],hide:[],show:[],remove:[]};
          let profile;
          for(let i=0;i<changes.length;i++){
            const change=Object.getOwnPropertyDescriptor(changes,i)?.value;
            if(!change||typeof change!=='object'||Array.isArray(change))return invalid();
            const index=Object.getOwnPropertyDescriptor(change,'index')?.value;
            const action=Object.getOwnPropertyDescriptor(change,'action')?.value;
            const adding=action==='add';
            if(typeof action!=='string'||!Object.hasOwn(groups,action)||
               Reflect.ownKeys(change).length!==(action==='edit'||action==='replace'?3:2))return invalid();
            if(!adding&&(!Number.isInteger(index)||index<0||index>=slots.length||used.has(index)))return invalid();
            // New slots follow all original slots. Keep those original indices
            // stable until the final pass even when a request removes studies.
            const slot=adding?source.length:positions.indexOf(slots[index]);
            if(slot<0)return invalid();
            if(!adding)used.add(index);
            if(adding)source.push(null);
            else if(source[slot].t==='vprof')profile=source[slot].p;
            actions.set(slot,action);
            if(adding||action==='replace'){
              const study=Object.getOwnPropertyDescriptor(change,'study')?.value;
              const spec=studyGroup([study],true,true)?.[0];
              if(!spec||!spec.p||!C.IND[spec.t]||C.IND[spec.t].mine)return invalid();
              const old=source[slot];
              if(!adding&&old.t===spec.t&&Object.keys(spec.p).every(k=>old.p[k]===spec.p[k]))
                return reject('That indicator already has those settings. No indicators changed.');
              if(spec.t==='vprof')profile=spec.p;
              edits.set(slot,spec);
              groups[action].push(adding?spec.label:choices[index].name+' with '+spec.label);
            }else if(action==='edit'){
              const {t,p,off}=source[slot];
              const patch=nativePatch(nativeKeys(t,p),Object.getOwnPropertyDescriptor(change,'inputs')?.value);
              if(!patch)return invalid();
              const item=t==='vwap'?{t,a:p.a,...patch}:{t,...p,...patch};
              const spec=studyGroup([item],true,true)?.[0];
              if(!spec)return reject('Check the settings for '+choices[index].name+'. No indicators changed.');
              edits.set(slot,spec);
              groups.edit.push(spec.label+(off?' (hidden)':''));
            }else groups[action].push(choices[index].name);
          }
          if(source.length-groups.remove.length>8)return reject('The chart can hold eight indicators. Remove another one first.');
          const required=[],next=[],plots=[],retained=[];
          for(const [i,originalStudy] of source.entries()){
            let x=originalStudy;
            const action=actions.get(i);
            if(action==='remove')continue;
            if(action==='hide')x.off=true;
            if(action==='show')delete x.off;
            if(edits.has(i)){
              const spec=edits.get(i);
              spec.index=next.length;
              if(action!=='edit'){
                // New studies use their own defaults and start visible.
                const base=S.indDef?.[spec.t]||{};
                x={...base,t:spec.t,p:{...base.p,...spec.p}};
                delete x.off;
              }else Object.assign(x.p,spec.p);
              if(x.t==='vwap'&&spec.lines===3){
                x.on=[...(x.on||[])];
                x.on[1]=x.on[2]=true;
              }
              if(!x.off&&!C.IND[x.t].vp)plots.push(spec);
            }
            if(!x.off&&!C.IND[x.t].vp)required.push({from:i,to:next.length,verify:action==='show'||edits.has(i)});
            retained.push(positions[i]??-1);
            next.push(x);
          }
          if(groups.add.length&&next.filter(x=>!x.off&&C.IND[x.t].on==='osc').length>4)
            return reject('The chart can show four oscillator panes. Hide or remove another oscillator first.');
          const clean=C.cleanInd(next);
          if(clean.length!==next.length)return invalid();
          for(const {t,p,index} of edits.values()){
            const same=x=>x.t===t&&Object.keys(p).every(k=>x.p[k]===p[k]);
            if(!same(clean[index])||clean.some((x,j)=>j!==index&&same(x)))
              return reject('That indicator already exists with those settings. No indicators changed.');
          }
          const after=JSON.stringify(clean);
          if(after===expected)return reject('Those indicators already have the requested settings and visibility.');
          const words={add:'Added',edit:'Updated',replace:'Replaced',hide:'Hidden',show:'Shown',remove:'Removed'};
          const text=Object.keys(groups).filter(k=>groups[k].length).map(k=>words[k]+' '+groups[k].join(', ')+'.').join(' ');
          return {expected,after,required,profile,plots,text,retained,edits};
        }
        function commit({expected,after,required,profile,plots,text,edits}){
          if(!ready()||JSON.stringify(S.ind)!==expected)return stale();
          // A drawing may have run since planning. Check every panel's
          // current plots again, including any unrelated visible studies.
          const original=panels.map(({cell})=>cell.rows.filter(r=>r.x.t!=='vprof'&&usable(r)).map(r=>S.ind.indexOf(r.x)));
          const visible=original.map(list=>required.filter(x=>x.verify||list.includes(x.from)).map(x=>x.to));
          if(!swap(expected,after,visible,profile,plots))return reject('I couldn’t verify the indicator changes on every panel. Check the chart.');
          let done=false;
          const refresh=edits.size?readExistingStudies(state,()=>!done&&ready(),Array.from(edits.values(),x=>x.index)):null;
          return {ok:true,text,...refresh,undo(){
            if(done)return false;
            try{done=swap(after,expected,original,profile);return done;}catch{return false;}
          }};
        }
        let applied=false;
        const initialPositions=()=>S.ind.map((_,i)=>i);
        function apply(changes){
          try{
            if(applied||!ready()||JSON.stringify(S.ind)!==before)return stale();
            const used=new Set(),step=plan(changes,before,initialPositions(),used);
            if(!step.after)return step;
            if(!used.size)return invalid();
            const result=commit(step);
            if(result.ok)applied=true;
            return result;
          }catch{return stale();}
        }
        function prepareSequence(groups){
          try{
            if(applied||!ready()||JSON.stringify(S.ind)!==before||!Array.isArray(groups)||!groups.length||
               groups.length>8||Reflect.ownKeys(groups).length!==groups.length+1)return null;
            const used=new Set(),steps=[];
            let expected=before,positions=initialPositions(),count=0;
            for(let i=0;i<groups.length;i++){
              const changes=Object.getOwnPropertyDescriptor(groups,i)?.value;
              if(!Array.isArray(changes)||(count+=changes.length)>8)return null;
              const step=plan(changes,expected,positions,used);
              if(!step.after)return null;
              steps.push(step);
              expected=step.after;
              positions=step.retained;
            }
            if(!used.size)return null;
            let cursor=0;
            return steps.map((step,i)=>()=>{
              if(cursor!==i||(!i&&applied))return stale();
              cursor=-1;
              try{
                const result=commit(step);
                if(result.ok){applied=true;cursor=i+1;}
                return result;
              }catch{return stale();}
            });
          }catch{return null;}
        }
        return {choices,apply,prepareSequence};
      }catch{return null;}
    }
    // A fresh request may refer to studies added with the chart controls.
    // Snapshot the visible slots without applying defaults or replaying an add.
    function chartExistingStudies(state,active=()=>true){
      return readExistingStudies(state,active);
    }
    function readExistingStudies(state,active,editedSlots){
      try{
        const grid=currentStudyGrid(state,active);
        if(!grid)return null;
        const {panels,permitted}=grid;
        const wanted=[],specs=[];
        for(const [index,x] of S.ind.entries()){
          if(x.off||x.sid||!C.IND[x.t]?.p?.length)continue;
          if(x.t==='vprof'){
            if(!panels.every(({cell})=>{
              const cx=window.msCharts?.list?.find(v=>v.id==='cp'+cell.i&&v.chart===cell.chart);
              return cx&&window.msVprofVerify?.(cx,x.p.rows,x.p.va)===true;
            }))continue;
          }else if(!panels.every(({cell})=>{
            const row=cell.rows?.find(r=>r.x===x);
            return row&&!row.bad&&row.vals?.some((v,k)=>v&&!v.hid&&C.lineOn(x,k,v)&&v.v?.some(Number.isFinite));
          }))continue;
          // VWAP bands are opt-in. Reading or moving the anchor must not reveal them.
          const item=x.t==='vwap'?{t:x.t,a:x.p.a}:{t:x.t,...x.p};
          const spec=studyGroup([item],true,true)?.[0];
          if(!spec||specs.length===8)return null;
          specs.push(spec);
          wanted.push({index});
        }
        const result=nativeStudyChoices(specs,wanted,JSON.stringify(S.ind),()=>false,permitted);
        if(!editedSlots||!result)return result;
        const editedIndices=editedSlots.map(slot=>wanted.findIndex(x=>x.index===slot));
        return editedIndices.every(i=>i>=0)&&result.nativeChoices.length===wanted.length?{...result,editedIndices}:null;
      }catch{return null;}
    }
    const localDriver=Object.freeze({
      chartLists,chartData,chartRules,chartScripts,chartScriptAlerts,chartDesktop,chartMarks,
      chartStudy,chartExistingStudies,chartStudyVisibility,
      chartSetup,
      chartLook,
      can:(what)=>Object.hasOwn(D,what),
      async do(a,options){await until(()=>CELLS[S.act],10000,'X Charts has not finished loading.');if(!Object.hasOwn(D,a.do))fail('I can’t do that on the charts.');return a.do==='ind'?D.ind(a,options?.factory===true):D[a.do](a);},
      // Local panel navigation and review only. No broker write is exposed to the planner.
      chartBox(command){
        const fail=text=>({ok:false,text}),units='Choose Small (0.5×), Normal (1×), Large (2×) or Very large (4×). X Charts scales its automatic box using the median true range and rounds the price.';
        if(!command||typeof command!=='object'||Array.isArray(command))return fail(units);
        const {action,type,mult}=command;
        if(!['inspect','set'].includes(action)||Object.keys(command).some(k=>!['action','type',...(action==='set'?['mult']:[])].includes(k))||
          (action==='set'&&![0.5,1,2,4].includes(mult)))return fail(units);
        const c=act(),cell=S.cells[S.act];
        if(!c||c!==CELLS[S.act]||!cell||!c.bars?.length||c.key!==cell.k+'|'+cell.tf||!window.CPT)return fail('Wait for the active chart to finish loading.');
        const id=ty(c);
        if(type!==undefined&&type!==id)return fail('Select the requested chart type first. I left the chart unchanged.');
        if(id==='lbreak')return fail('Line break uses the previous three lines. A box size change would not alter them.');
        if(!built(c))return fail('Select Renko, range bars, Kagi or point and figure first.');
        const describe=()=>{
          const v=boxOf(c);
          if(!(v>0&&Number.isFinite(v)))throw Error('box');
          return window.CPT.NAMES[id][0]+' box size on this chart is '+C.fmtPx(v,mk(c).dec)+' at '+(S.bx||1)+'×. The multiplier applies to all price-built charts that use boxes.';
        };
        const redraw=()=>{redrawAll();CELLS.forEach(x=>{if(x.i<S.n&&x.bars.length&&built(x))fit(x);});};
        const previous=S.bx,change=action==='set'&&(previous||1)!==mult;
        try{
          if(change){S.bx=mult;redraw();}
          const text=describe();
          if(change){
            if(typeof pop!=='undefined'&&!pop.hidden&&pop.classList.contains('typem'))closePop();
            save();
          }
          return {ok:true,text};
        }catch{
          if(change){
            if(previous===undefined)delete S.bx;else S.bx=previous;
            try{redraw();}catch{}
          }
          return fail('I could not verify the chart box size. Check the chart type menu.');
        }
      },
      chartIntervals:(()=>{
        // Only interval preferences are undoable here. Selecting uses the native
        // switcher, which requests candles asynchronously on the linked panels.
        const history=[];
        let marker;
        const fail=text=>({ok:false,text});
        const done=text=>({ok:true,text,favourites:S.favTf.slice(),custom:S.myTf.slice()});
        const snapshot=()=>JSON.stringify([S.favTf,S.myTf]);
        const scope=()=>JSON.stringify([ACCT_U,S.n,S.lay,typeof lookLayoutRevision==='undefined'?0:lookLayoutRevision]);
        const closeIntervals=()=>{if(typeof pop!=='undefined'&&pop&&!pop.hidden&&pop.classList?.contains('tfp'))closePop();};
        return command=>{
          if(!command||typeof command!=='object'||Array.isArray(command)||!Object.hasOwn(command,'action'))return fail('Choose a timeframe command.');
          const {action,tf}=command,hasTf=['pin','unpin','create','remove','select'].includes(action);
          if((!hasTf&&!['list','undo'].includes(action))||Object.keys(command).some(k=>k!=='action'&&!(hasTf&&k==='tf'))||
            (hasTf&&(!Object.hasOwn(command,'tf')||typeof tf!=='string'||C.parseTf(tf)!==tf)))return fail('Use a valid chart interval such as 15m or 1h.');
          const cell=S.cells[S.act];
          if(!cell||!C.BY[cell.k]||!Array.isArray(S.favTf)||!Array.isArray(S.myTf))return fail('Wait for the chart to load.');
          if(action==='list'){
            const list=items=>items.map(id=>id+(C.tfOk(cell.k,id)?'':' (unavailable here)')).join(', ')||'none';
            return done('Favourite timeframes are '+list(S.favTf)+'. Custom timeframes are '+list(S.myTf)+'.');
          }
          if((typeof VT!=='undefined'&&VT)||(typeof VIEW!=='undefined'&&VIEW)||(typeof POP!=='undefined'&&POP))
            return fail('Open your own main X Charts workspace to change saved timeframes.');
          const fav=S.favTf,custom=S.myTf;
          if(action==='select'){
            if(!fav.includes(tf)&&!custom.includes(tf))return fail('That interval is no longer in your saved timeframes.');
            const indices=S.syn.tf?inLay():[S.act];
            if(!indices.includes(S.act)||indices.length!==(S.syn.tf?S.n:1))return fail('Wait for all linked panels to load.');
            for(const i of indices){
              const x=S.cells[i],c=CELLS[i];
              if(!x||!c||!C.BY[x.k]||c.key!==x.k+'|'+x.tf||!c.bars?.length)return fail('Wait for the current candles to load.');
              if(c.replay||c.past)return fail('Leave replay on the linked panels before switching timeframes.');
              if(!C.tfOk(x.k,tf))return fail('That interval is unavailable for '+C.labelOf(x.k)+'.');
            }
            if(indices.every(i=>S.cells[i].tf===tf))return done(tf+' is already selected.');
            const original=S.cells.map(x=>({k:x.k,tf:x.tf})),active=S.act;
            try{
              setTf(active,tf);
              if(S.act!==active||S.cells.length!==original.length||original.some((x,i)=>S.cells[i].k!==x.k||
                S.cells[i].tf!==(indices.includes(i)?tf:x.tf)))throw Error('interval');
              closeIntervals();
              return done('Selected '+tf+(indices.length>1?' on all '+indices.length+' linked charts':'')+'. Candles may still be loading.');
            }catch{return fail('I couldn’t verify the new interval. Check the chart timeframes.');}
          }
          const before=snapshot(),context=scope(),cells=S.cells;
          if(!marker||marker.scope!==context||marker.cells!==cells||marker.fav!==fav||marker.custom!==custom||marker.after!==before)history.length=0;
          let f=fav.slice(),m=custom.slice(),text;
          if(action==='undo'){
            if(!history.length)return fail('No matching Saturn timeframe preference change to undo.');
            [f,m]=JSON.parse(history[history.length-1]);
            text='Restored the previous favourites and custom timeframes.';
          }else if(action==='remove'){
            if(!m.includes(tf))return fail('That interval is not in your custom timeframes.');
            m=m.filter(t=>t!==tf);f=f.filter(t=>t!==tf);
            text='Removed '+tf+' from saved timeframes. Open charts keep their interval.';
          }else if(action==='unpin'){
            if(!f.includes(tf))return fail('That timeframe is not a favourite.');
            f=f.filter(t=>t!==tf);text='Unpinned '+tf+' from favourite timeframes.';
          }else{
            if(!C.tfOk(cell.k,tf))return fail('That interval is unavailable for '+C.labelOf(cell.k)+'.');
            if(action==='pin'){
              if(f.includes(tf))return {...done(tf+' is already pinned.'),unchanged:true};
              if(f.length>=8)return fail('Eight favourites are already pinned. Unpin one first.');
              f.push(tf);text='Pinned '+tf+' to favourite timeframes.';
            }else{
              if(!C.TF[tf].own)return fail(tf+' is already a standard timeframe. You can pin it instead.');
              if(m.includes(tf))return {...done(tf+' is already in your custom timeframes.'),unchanged:true};
              text='Added '+tf+' to custom timeframes.';
            }
            if(C.TF[tf].own&&!m.includes(tf)){
              if(m.length>=C.MY_TF)return fail('Your custom timeframe list is full. Remove one first.');
              m.push(tf);
            }
          }
          const after=JSON.stringify([f,m]);
          try{
            S.favTf=f;S.myTf=m;favAll();save();
            if(context!==scope()||cells!==S.cells||snapshot()!==after)throw Error('interval preferences');
            closeIntervals();
          }catch{
            if(scope()===context&&cells===S.cells&&S.favTf===f&&S.myTf===m){
              S.favTf=fav;S.myTf=custom;
              try{favAll();save();}catch{}
            }
            return fail('I couldn’t verify the saved timeframes. Check the timeframe menu.');
          }
          if(action==='undo')history.pop();
          else{history.push(before);if(history.length>10)history.shift();}
          marker={scope:context,cells,fav:f,custom:m,after};
          return done(text);
        };
      })(),
      tradeAvailable:()=>canTrade(),
      async saturnTrade(command,guard){
        const fail=text=>({ok:false,text});
        if(!canTrade())return fail('Demo trading is unavailable for this account.');
        if(!command||!['show','draft','close','cancel','modify','half','breakeven','bulk','preview','adjust','discard','account','inspect','label','findLabel','pick'].includes(command.action))
          return fail('Choose a demo ticket or open orders.');
        const i=S.act,cell=CELLS[i],token=cell?.token,user=ACCT_U,layout=S.n;
        const market=S.cells[i]?.k,frame=S.cells[i]?.tf,review=command.action!=='show';
        const reviewCurrent=()=>!document.hidden&&canTrade()&&user===ACCT_U&&
          S.act===i&&S.n===layout&&cell&&cell===CELLS[i]&&token===cell.token&&
          S.cells[i]?.k===market&&S.cells[i]?.tf===frame&&
          (!review||(!cell.replay&&!cell.past&&!cell.stale&&cell.fresh&&cell.key===market+'|'+frame&&
            cell.studyKey===cell.key&&cell.bars?.length>0));
        const current=()=>guard.current()&&!guard.signal.aborted&&reviewCurrent();
        if(command.market&&market!==command.market)return fail('Select the requested market in X Charts first. No order was sent.');
        if(!current())return fail('Return to the active chart with current data and exit replay before reviewing a demo order.');
        const request=review?{...command,market}:{action:command.action,tab:command.tab};
        const panel=await need('cp-trade','CPTrade');
        if(!current())return fail('The chart changed. Open the intended market and ask again.');
        if(!panel?.saturn)return fail('The demo trading panel did not load. Try opening Trade on the chart.');
        mountTrade(panel);
        if(!current())return fail('The chart changed before review. No order was sent.');
        if(guard.draftCurrent&&(!guard.draftCurrent()||!['adjust','preview'].includes(command.action)))
          return fail('The ticket changed. Say “show my draft” to review it again.');
        if(command.picked===true && (typeof guard.pickCurrent!=='function'||!['cancel','modify','close','breakeven','half'].includes(command.action)))
          return fail('Refresh the chart tickets before choosing one.');
        return panel.saturn(request,{current,reviewCurrent,signal:guard.signal,pickCurrent:guard.pickCurrent});
      },
      // Load the grid together, then allow drawings only while every panel
      // still represents the candles that were requested.
      chartVisiblePanels,
      async chartBatchPanels(targets,guard,snapshot){
        const bad=text=>({ok:false,text});
        const changed='The chart grid changed. Check the panels and ask again.';
        try{
          const permitted=panelPermission(guard);
          if(!permitted())return bad('Open your signed-in laptop workspace to arrange charts.');
          if(!Array.isArray(targets)||targets.length<2||targets.length>4||!CELLS[S.act]||S.act>=S.n)
            return bad('Choose two to four chart panels.');
          const n=targets.length,base=S.cells[S.act].tf,plans=[];
          for(const item of targets){
            if(!item||!Object.hasOwn(item,'market')||!Object.hasOwn(item,'frame')||Object.keys(item).length!==2||
                typeof item.market!=='string'||!Object.hasOwn(C.BY,item.market))return bad('Check each market before opening the grid.');
            const k=item.market;
            let tf=item.frame;
            if(tf===null){
              // Preserve the market's visible interval even if panels reorder.
              const visible=S.cells.slice(0,S.n).filter(x=>x?.k===k&&Object.hasOwn(C.TF,x.tf)&&C.tfOk(k,x.tf));
              const existing=visible.length>1?visible.find(x=>x===S.cells[plans.length]):visible[0];
              if(!existing&&visible.length>1)return bad('Specify the timeframe for '+k.toUpperCase()+' because multiple panels match.');
              tf=existing?.tf??(C.tfOk(k,base)?base:'1h');
            }
            if(typeof tf!=='string'||!Object.hasOwn(C.TF,tf)||!C.tfOk(k,tf)||!S.cells[plans.length])
              return bad('Check each timeframe before opening the grid.');
            plans.push({k,tf});
          }
          if(snapshot===undefined&&new Set(plans.map(x=>x.k+'|'+x.tf)).size!==n)return bad('Choose a different market or timeframe for each panel.');
          if(CELLS.slice(0,Math.max(n,S.n)).some(c=>c.replay||c.past||c.pick))
            return bad('Leave replay on the affected panels before switching charts.');
          if(!permitted())return bad(changed);
          if(snapshot!==undefined){
            const matches=visibleGrids.get(snapshot);
            if(!matches||!matches()||snapshot.panels.length!==n||
                plans.some(({k,tf},i)=>k!==snapshot.panels[i].market||tf!==snapshot.panels[i].frame))return bad(changed);
          }else{
            layout(n);
            if(S.n!==n||!permitted())return bad(changed);
            plans.forEach(({k,tf},i)=>{market1(i,k);tf1(i,tf);});
            bar();wl();
          }
          const {panels,sameGrid,loaded}=bindPanelGrid(plans,permitted);
          let active=S.act,expired=false;
          const unchanged=()=>S.act===active&&sameGrid();
          await until(()=>{
            if(!unchanged())fail(changed);
            return loaded();
          },15000,'Still waiting for fresh candles on every requested panel. No drawings added.');
          const valid=()=>{
            try{if(!expired&&unchanged()&&loaded())return true;}catch{}
            expired=true;return false;
          };
          if(!valid())return bad(changed);
          const current=i=>Number.isInteger(i)&&i===active&&valid();
          const select=i=>{
            if(!Number.isInteger(i)||i<0||i>=n||!valid())return false;
            try{setAct(i);active=i;return current(i);}catch{expired=true;return false;}
          };
          // A later drawing undo can follow a manual panel switch. Keep
          // execution-time select strict so it still stops on interruptions.
          const refocus=i=>{
            try{
              if(!Number.isInteger(i)||i<0||i>=n||!sameGrid()||!loaded())return false;
              if(S.act!==i)setAct(i);
              return S.act===i&&sameGrid()&&loaded();
            }catch{return false;}
          };
          // Indicators share one workspace list. Check all rendered copies
          // in the same transaction so a hidden or stale panel rolls it back.
          const studies=(list,signal)=>{
            try{
              const specs=studyGroup(list,true);
              if(!specs)return bad('Choose up to eight supported studies with exact settings.');
              if(!valid())return bad(changed);
              const {k:market,tf:frame}=plans[active];
              const state={market,frame,layout:n,activeChart:active+1};
              // Undo is shared by every panel and never needs to move focus.
              const pending=applyStudyGroup(specs,state,valid,panels.map(p=>p.cell),()=>sameGrid()&&loaded(),signal);
              const describe=result=>{
                if(!result.ok)return bad(list.some(x=>x.t==='saved')||result.text.includes('indicator slots')?result.text:
                  'Couldn’t verify the indicators on every panel. Check candles and line visibility.');
                const labels=[...new Set(specs.map(spec=>spec.label))];
                return {...result,text:'Showing '+labels.join(', ')+' on all '+n+' panels.'};
              };
              return pending?.then?pending.then(describe):describe(pending);
            }catch{return bad(changed);}
          };
          return {ok:true,text:'Showing '+plans.map(nameOf).join(', ')+'.',select,current,studies,refocus};
        }catch(e){return bad(e?.plain?e.message:'Couldn’t verify the requested chart grid. Check the panels first.');}
      },
      chartBatchCaption(list){return studyGroup(list,true)?.map(x=>x.label).join(' + ')||'';},
      // Only the local chart handoff may request an indicator-only batch.
      // Keep the same visibility checks and rollback as a combined drawing.
      chartBatchStudies(list,state,signal,active){
        const reject=text=>({ok:false,text});
        const specs=studyGroup(list,true);
        if(!specs)return reject('Choose up to eight supported studies with exact settings.');
        const i=S.act,c=CELLS[i],slot=S.cells[i],token=c?.token;
        const current=()=>c&&slot&&i>=0&&i<S.n&&c.i===i&&CELLS[i]===c&&S.cells[i]===slot&&
          c.token===token&&c.fresh===true&&!c.stale&&!c.past&&!c.replay&&
          state?.ready!==false&&state?.activeChart===i+1&&state.layout===S.n&&
          state.market===slot.k&&state.frame===slot.tf&&c.key===slot.k+'|'+slot.tf&&
          c.studyKey===c.key&&Array.isArray(c.bars)&&c.bars.length>=5;
        if(!current())return reject('Wait for fresh candles on the requested panel and exit replay first.');
        const scope=()=>JSON.stringify([typeof ACCT_U==='undefined'?null:ACCT_U,S.act,S.n,S.lay,
          S.cells.slice(0,S.n).map(x=>[x.k,x.tf]),typeof lookLayoutRevision==='undefined'?0:lookLayoutRevision]);
        const original=scope();
        const undoReady=()=>{
          if(!current()||scope()!==original||c.pick)return false;
          const hint=JSON.parse(window.localStorage?.getItem('ms-acct')||'null')?.u;
          return (!hint||hint===ACCT_U)&&!window.document?.hidden;
        };
        const pending=applyStudyGroup(specs,state,()=>current()&&(!active||active()),null,undoReady,signal);
        const describe=result=>{
          if(!result.ok)return reject(list.some(x=>x.t==='saved')||result.text.includes('indicator slots')?result.text:
            specs.some(x=>x.t==='vprof')?'I couldn’t verify the group. Check visible candles, volume and indicator visibility.':
            'I could not verify every indicator. Check the available candles, chart and line visibility.');
          const labels=[...new Set(specs.map(spec=>spec.label))];
          return {...result,text:'Showing '+labels.join(', ')+'.'};
        };
        return pending?.then?pending.then(describe):describe(pending);
      },
      withStudies(list,state,attach){
        const specs=studyGroup(list,false);
        if(!specs||typeof attach!=='function')return {ok:false,text:'Choose RSI, EMA or SMA with a period from 1 to 500.'};
        return applyStudyGroup(specs,state,attach);
      },
      snap:()=>({s:JSON.stringify(S),lines:drawn.map((x)=>x.slice()),x:switches()}),
      async put(b){clearLines(b.lines.map((x)=>x.slice()));for(const [k,p,colour] of b.lines)paint(k,p,colour);if(typeof b.x==='string'&&b.x!==switches()){const I=await ideas();if(I)for(const k of ['traps','odds','ghost','mood'])if(I.on(k)!==b.x.includes(k))I.set(k,b.x.includes(k));}if(b.s!==JSON.stringify(S)||act().replay){applyState(JSON.parse(b.s));save();await Promise.all(inLay().map(ready));}}
    });
    return localDriver;
  }
  // what assets/saturn-control.js reads, and the few view moves no button makes. View only: no order, account or saved data is changed here
  // Keep asynchronous moves on the exact chart and feed that requested them.
  function navigationGuard(){
    const index=S.act,c=CELLS[index],token=c.token,replay=c.replay,{k,tf}=S.cells[index];
    return (allowReplayChange=false)=>S.act===index&&CELLS[index]===c&&c.token===token&&
      S.cells[index]?.k===k&&S.cells[index]?.tf===tf&&(allowReplayChange||c.replay===replay);
  }
  const HANDS=Object.freeze({
    navigationGuard,
    state(){
      const c=CELLS[S.act],x=S.cells[S.act];if(!c||!x)return null;const B=shown(c),r=B.length?c.chart.timeScale().getVisibleLogicalRange():null,R=c.replay;
      return {n:S.n,lay:S.lay,act:S.act,k:x.k,label:C.labelOf(x.k),tf:x.tf,type:ty(c),vol:!!S.vol,sess:!!S.sess,brk:!!S.brk,xn:!!S.xn,lvl:!!S.lvl,lg:S.lg!==false,wm:S.wm!==false,ba:!!S.ba,pct:!!S.pct,log:!!S.log,wl:!!S.wl,tz:S.tz||'',syn:{...S.syn},range:c.rng,
        fromTime:r&&B.length?B[Math.max(0,Math.min(B.length-1,Math.ceil(r.from)))].time:null,lastTime:B.length?B[B.length-1].time:null,toTime:r&&B.length?B[Math.max(0,Math.min(B.length-1,Math.floor(r.to)))].time:null,
        sec:tfOf(c).sec,hole:HANDS.hole(),watch:S.watch.slice(),ind:S.ind.length,indOff:S.ind.filter((y)=>y.off).length,bars:B.length,from:r?r.from:null,to:r?r.to:null,replay:R?{time:R.bars[R.start].time,at:R.at,start:R.start,end:R.bars.length-1,playing:R.play!=null,speed:R.speed}:null};
    },
    scroll(d){   // answers how many candles it asked the chart to move (0 at the end of the loaded ones); the caller reads the chart again
      const c=CELLS[S.act],ts=c.chart.timeScale(),r=ts.getVisibleLogicalRange(),n=shown(c).length;if(!r||!n)return 0;const w=r.to-r.from;
      const by=d==='end'?n+4-r.to:d==='start'?-2-r.from:d<0?Math.min(0,Math.max(d,-r.from-2)):Math.max(0,Math.min(d,n+4-r.to));
      if(Math.abs(by)>=.5)ts.setVisibleLogicalRange({from:r.from+by,to:r.from+by+w});return Math.abs(by)>=.5?by:0;},
    goDate:(text)=>goDate(text),
    zoom(f){const c=CELLS[S.act],ts=c.chart.timeScale(),r=ts.getVisibleLogicalRange();if(!r)return false;const w=Math.max(8,Math.min(5000,(r.to-r.from)*f));if(Math.abs(w-(r.to-r.from))<1)return false;ts.setVisibleLogicalRange({from:r.to-w,to:r.to});return true;},
    hole(){   // [last candle before, first after] the latest stretch of over five days that is not loaded, or null
      const c=CELLS[S.act],B=c.bars,gap=Math.max(5*86400,4*tfOf(c).sec);for(let i=B.length-1;i>0;i--)if(B[i].time-B[i-1].time>gap)return [B[i-1].time,B[i].time];return null;},
    replayAt(t){const c=CELLS[S.act],R=c.replay;if(!R)return false;const j=R.bars.findIndex((x)=>x.time>=t);if(j<21||j>=R.bars.length-1)return false;pauseReplay(c);R.at=R.start=j;draw(c);fit(c);rpText(c);return true;},
    async fill(a,b){   // asks for the candles from a to b that are not held, hole by hole; true when none is left (a hole is over five days without a candle)
      const c=CELLS[S.act],current=navigationGuard(),f=tfOf(c),k=S.cells[c.i].k,gap=Math.max(5*86400,4*f.sec),now=Date.now()/1000,end=(now-a)/f.sec<=10000?now:Math.min(b,now);   // up to the live candles when that is near enough to load
      if(end<now&&!c.replay){const h=HANDS.hole();if(h){c.bars=c.bars.filter((x)=>x.time>=h[1]);draw(c);}}   // an older block loaded before would leave a second hole
      for(let n=0;n<30;n++){
        const W=c.bars.filter((x)=>x.time>=a&&x.time<=end);let lo=null,hi=null,prev=a;
        for(const x of W){if(x.time-prev>gap){lo=prev;hi=x.time-1;}prev=x.time;}
        if(end-prev>gap){lo=prev;hi=end;}
        if(lo==null)return true;
        if(c.replay||C.CRYPTO.has(k)||f.id==='1Y'||(end-a)/f.sec>10000)return false;
        let past=[];try{past=(await bars(k,f.id,'from='+Math.floor(lo)+'&to='+Math.floor(hi))).filter((x)=>x.time>=a&&x.time<=hi);}catch(e){}
        if(!current())return false;const had=c.bars.length;if(past.length){c.bars=C.merge(past,c.bars);draw(c);keep(c.key,c.bars);}
        if(c.bars.length===had)return false;
      }
      return false;
    },
    async span(a,b){   // the candles from a up to b (UTC seconds)
      const c=CELLS[S.act],current=navigationGuard();if(built(c))return false;
      await HANDS.fill(a,b-1);if(!current())return false;
      const B=shown(c);if(!B.length)return false;
      const i=B.findIndex((x)=>x.time>=a),j=B.findLastIndex((x)=>x.time<b);if(i<0||j<i)return false;
      c.chart.timeScale().setVisibleLogicalRange({from:i-.5,to:Math.max(j+.5,i+8)});c.series.priceScale().applyOptions({autoScale:true});return true;},
    layout:(id)=>layout(id),
    market(name){const n=(t)=>String(t||'').toLowerCase().replace(/[^a-z0-9]/g,''),w=n(name),k={gold:'xau',silver:'xag',bitcoin:'btc',ethereum:'eth',nasdaq:'nas100',euro:'eurusd',cable:'gbpusd'}[w]||w,m=C.MARKETS.find((x)=>x.k===k||n(x.label)===w||n(x.name)===w);return m?{k:m.k,label:m.label}:null;},
    watch(k,on){const has=S.watch.includes(k);if(on&&!has)S.watch.push(k);else if(!on&&has)S.watch=S.watch.filter((y)=>y!==k);else return;save();wl();},
    indHidden(off){S.ind.forEach((x)=>{if(off)x.off=true;else delete x.off;});S.ind=C.cleanInd(S.ind);save();indsAgain();},
    close(){closePop();if(!pal.hidden)closePal();}
  });
  window.AureumPageCompanion=Object.freeze({
    hands:HANDS,
    markStudy(){
      const c=CELLS[S.act],cell=S.cells[S.act];
      if(!c||!cell||c.studyKey!==cell.k+'|'+cell.tf)return false;
      const bars=raw(c),prior=bars.slice(-14,-2);
      if(prior.length!==12||!c.series?.createPriceLine)return false;
      clearStudy(c);
      const series=c.series,lines=[];
      c.studyRemove=()=>{for(const l of lines)try{series.removePriceLine(l);}catch{}c.studyRemove=null;};
      try{
        for(const [price,title] of [[Math.max(...prior.map(x=>x.high)),'12-bar high'],[Math.min(...prior.map(x=>x.low)),'12-bar low']]){
         lines.push(series.createPriceLine({price,title,color:LK.faint,lineWidth:2,lineStyle:2,axisLabelVisible:true}));
        }
        c.studyTimer=setTimeout(()=>clearStudy(c),15000);
        return true;
      }catch{clearStudy(c);return false;}
    },
    study(){
      const c=CELLS[S.act],cell=S.cells[S.act];
      if(!c||!cell||c.studyKey!==cell.k+'|'+cell.tf)return null;
      const bars=c.replay?c.replay.bars.slice(Math.max(0,c.replay.at-2000),c.replay.at+1):c.bars;
      return window.AureumCompanionAvatar?.sweepStudy?.(bars,C.labelOf(cell.k)+' '+cell.tf)||null;
    },
    prepareBacktest(){
      const plan=companionBuiltInPlan();let used=false;
      return Object.freeze({summary:plan.summary,async run(){
        if(used)throw Error('This review has already been used.');
        used=true;
        const now=companionBuiltInPlan();
        if(now.c!==plan.c||now.key!==plan.key)throw Error('Chart, replay position or setup changed. Prepare the backtest again.');
        return runApprovedChartBacktest(plan);
      }});
    },
    // the chart as a picture with the prices its candles really show, for "look at my chart" (25 Dec 2026)
    picture(){
      const c=CELLS[S.act],x=S.cells[S.act];if(!c||!x)return null;const B=shown(c),r=B.length?c.chart.timeScale().getVisibleLogicalRange():null;if(!r)return null;
      const V=B.slice(Math.max(0,Math.floor(r.from)),Math.max(1,Math.ceil(r.to)+1));if(V.length<5)return null;
      let canvas=null;try{canvas=photo(c,1).cv;}catch{}if(!(canvas instanceof HTMLCanvasElement))return null;
      return {canvas,chart:{market:C.labelOf(x.k),tf:tfOf(c).l,hi:Math.max(...V.map(b=>b.high)),lo:Math.min(...V.map(b=>b.low)),last:V[V.length-1].close}};
    },
    readReport(topic){return ['candles','backtest'].includes(topic)&&CELLS[S.act]?companionChartReport(topic,CELLS[S.act]):null;},
    context(){if(!CELLS[S.act])return {page:'X Charts',ready:false};return {page:'X Charts',market:S.cells[S.act].k,frame:S.cells[S.act].tf,layout:S.n,activeChart:S.act+1,indicators:S.ind.map(x=>x.t),capabilities:['configure market/frame','layout','chartResearchReport: candles or backtest','runChartBacktest: prepare a built-in historical test for explicit confirmation']};},
    pet:petDriver(),
    async execute(a){
      if(!CELLS[S.act])throw Error('X Charts has not finished loading.');
      if(a.type==='runChartBacktest')throw Error('Prepare the backtest for manual confirmation first.');
      if(a.type==='chartResearchReport'){
        if(Object.keys(a).some(k=>!['type','topic'].includes(k)))throw Error('Unexpected chart report field.');
        return companionChartReport(a.topic,CELLS[S.act]);
      }
      if(a.type==='configure'){
        const v=a.settings;if(!v||Object.keys(v).some(k=>!['market','frame'].includes(k)))throw Error('This page supports market and timeframe changes only.');
        const market=v.market||S.cells[S.act].k,frame=v.frame||S.cells[S.act].tf;
        if(!C.BY[market]||!C.TF[frame]||!C.tfOk(market,frame))throw Error('Unsupported chart market/timeframe.');
        if(v.market&&v.market!==S.cells[S.act].k)setMarket(S.act,v.market);
        if(v.frame&&v.frame!==S.cells[S.act].tf)setTf(S.act,v.frame);
        return 'Chart selection updated: '+C.labelOf(S.cells[S.act].k)+' · '+S.cells[S.act].tf+'. Historical candles are loading.';
      }
      if(a.type==='layout'&&[1,2,3,4].includes(a.count)){layout(a.count);return 'Chart layout updated to '+S.n+' charts.';}
      return null;
    }
  });
  window.cpState = () => ({ n: S.n, act: S.act, type: ty(act()), lay: S.lay, sync: { ...S.syn }, tz: S.tz, cells: CELLS.map((c) => ({ k: S.cells[c.i].k, tf: S.cells[c.i].tf, bars: c.bars.length, shown: shown(c).length, replay: !!c.replay, inds: c.inds.length, last: c.bars.length ? c.bars[c.bars.length - 1].close : null, hidden: c.el.hidden })), phone: PHONE.matches, standalone: standalone(), pop: POP, theme: S.theme || '', panes: CELLS.map((c) => { try { return c.chart.panes().length; } catch (e) { return 0; } }), streams: Object.keys(ES), watch: S.watch.slice(), ind: S.ind.map((x) => x.t) });
  // the account menu (5 Dec 2026, owner: "when i sign in from a normal account and go to charts pro im unable to log off or go to main
  // dashboard"): every signed-in visitor gets the desk, their profile and sign out at the right of the bar, on a phone too. Signing
  // out is the Desk's own (/?signout=1): the server clears the session cookie, the browser forgets the account and its broker keys.
  const plusHost = () => window.CPP && window.CPP.mount({ C, S, act, shown, tfOf, tzOf, paneH, openPop: (h, a, k) => { openPop(h, a, k); return pop; }, closePop, placePop, keepFocus, note, save, loadHistory, guest: GUEST, view: !!VIEW, user: ACCT_U, own: ACCT_OWN, repaint: () => CELLS.forEach((c) => { if (c.i < S.n) sessSoon(c); }) });
  // ---- Explore (23 Dec 2026, owner: "Do all"): assets/cp-ideas.js, cp-story.js, cp-live.js and the pet's word reader, each fetched when it is first asked for.
  //      Their addresses are in <template id="cp-more-src"> so that the build versions them ----
  const NEED = {};
  const need = (file, name) => (window[name] ? Promise.resolve(window[name]) : NEED[file] || (NEED[file] = new Promise((ok) => {
    const t = $('#cp-more-src'), at = t && [...t.content.querySelectorAll('script')].find((x) => x.getAttribute('src').includes('/' + file + '.js')); const e = document.createElement('script'); e.src = at ? at.getAttribute('src') : '/assets/' + file + '.js';
    e.onload = () => ok(window[name] || null); e.onerror = () => { delete NEED[file]; e.remove(); note('That part did not load. Check your connection and try again.'); ok(null); }; document.head.append(e); })));
  const ideas = async () => { const I = await need('cp-ideas', 'CPI'); if (I) I.mount(ideaHost()); return I; };
  const explore = (anchor) => { onCandles(act()); openPop('<h3>Explore</h3><p>Opening…</p>', anchor, 'menu exp'); ideas().then((I) => { if (I && !pop.hidden) I.open(anchor); }); };
  let IDEA_H = null;
  // ---- trading from the chart (24 Dec 2026): assets/cp-trade.js, the owner only, demo accounts only; the server checks both again (api/_chart-trade.js) ----
  const canTrade = () => ACCT_OWN && !VT;
  function mountTrade(T) { const owner=ACCT_U; T.mount({ C, S, act, shown, note, allowed:()=>owner===ACCT_U&&canTrade(), tf: (c) => tfOf(c).sec, cells: () => CELLS.filter((c) => c.i < S.n) }); }
  function trade() { if (!canTrade()) return; need('cp-trade', 'CPTrade').then((T) => { if (T&&canTrade()) { mountTrade(T); T.toggle(); } }); }
  // the owner's broker practice accounts: assets/cp-broker.js, checked again by each broker's own api/ file
  function broker(id) { if (ACCT_U !== 'owner' || !canTrade()) return; need('cp-broker', 'CPBroker').then((T) => { if (!T) return; T.mount({ C, S, act, shown, allowed: () => ACCT_U === 'owner' && canTrade() }); T.toggle(id); }); }
  // order flow for the crypto markets: assets/cp-footprint.js, reading only, Kraken's public trades
  function flow() { need('cp-footprint', 'CPFlow').then((T) => { if (T) T.toggle({ coin: () => S.cells[S.act].k, tfSec: () => tfOf(act()).sec }); }); }
  function ideaHost() {
    if (IDEA_H) return IDEA_H; const inLogical = (c, f) => { const ts = c.chart.timeScale(), r = ts.getVisibleLogicalRange(); if (r) ts.setVisibleLogicalRange(f(r)); };
    return (IDEA_H = { C, S, act, shown, raw, tfOf, tzOf, paneH, bars, note, need, loadHistory, keepFocus, guest: GUEST, view: !!VIEW, user: ACCT_U, own: ACCT_OWN, closePop, placePop, openPop: (h, a, k) => { openPop(h, a, k); return pop; }, shell: (c) => $('.cp-plot', c.el) || c.el,
      repaint: () => CELLS.forEach((c) => { if (c.i < S.n) sessSoon(c); }), place: (B, t, sec) => window.CPP.place(B, t, sec), trades: () => window.CPP.mine().then((T) => { window.CPI.mine(T); IDEA_H.repaint(); return T; }),
      past: goPast, leave: (c) => { if (c.replay) rp(c, 'exit'); }, run: (c) => { if (c.replay) { c.replay.speed = 2; rp(c, 'play'); } }, pet: window.AureumPageCompanion.pet, barAfter: (el) => $('.cp-bar').after(el),
      markup: (on) => { if (on && !mkFree(S.cells[S.act].k)) return 'Without an account the structure markup works on gold.'; S.mk.on = on; save(); bar(); mkAll(); return on ? 'The structure is marked: breaks and zones on closed candles.' : 'The markup is off.'; },
      theme: (v) => { if ((v === 'light') !== isLight()) theme(); }, zoom: (d) => inLogical(act(), (r) => { const w = (r.to - r.from) * (d > 0 ? 0.6 : 1.6); return { from: r.to - w, to: r.to }; }), fit: () => { const c = act(); c.series.priceScale().applyOptions({ autoScale: true }); fit(c); },
      // the live room: what the owner's chart shows, and the same put on a watcher's
      sight() { const c = act(), x = S.cells[c.i], B = shown(c), n = B.length, r = n ? c.chart.timeScale().getVisibleLogicalRange() : null, at = (v) => B[Math.max(0, Math.min(n - 1, Math.round(v)))].time, k = c.past ? c.past.k : x.k;
        return { k, tf: c.past ? c.past.tf : x.tf, from: r && !c.replay ? at(r.from) : null, to: r && !c.replay ? at(r.to) : null, gap: r ? Math.round((r.to - (n - 1)) * 10) / 10 : 0, type: ty(c), mk: !!S.mk.on, ind: S.ind.filter((q) => !q.sid && !q.off), draws: window.MSDraw ? window.MSDraw.saved(k).slice(-200).map(forLink) : [] }; },
      follow(v) { const c = act(); if (!c || !C.BY[v.k] || !C.tfOk(v.k, v.tf)) return; if (S.cells[c.i].k !== v.k) market1(c.i, v.k); if (S.cells[c.i].tf !== v.tf) tf1(c.i, v.tf); bar();
        const sig = JSON.stringify([v.ind, v.type, v.mk]); if (follow.sig !== sig) { follow.sig = sig; const t = C.normState({ ...JSON.parse(JSON.stringify(S)), ind: v.ind, type: v.type }); S.ind = t.ind; S.type = t.type; S.mk.on = v.mk; relook(); CELLS.forEach((q) => { if (q.i < S.n && q.bars.length) { inds(q); legend(q, null); } }); mkAll(); bar(); }
        const ds = v.k + JSON.stringify(v.draws); if (follow.ds !== ds) { follow.ds = ds; window.MSDraw.view({ [v.k]: v.draws }); window.MSDraw.reload([v.k]); }
        clearTimeout(follow.t); const put = (n) => { const B = c.bars; if (c.key !== v.k + '|' + v.tf || !B.length || !c.fresh) { if (n < 40) follow.t = setTimeout(() => put(n + 1), 250); return; } if (v.from == null) return; if (v.from < B[0].time && !c.noOld && n < 40) { older(c).then(() => { follow.t = setTimeout(() => put(n + 1), 60); }); return; }
          const ix = (t) => { let a = 0, z = B.length - 1; while (a < z) { const m = (a + z + 1) >> 1; if (B[m].time <= t) a = m; else z = m - 1; } return a; }; const from = ix(v.from), to = v.gap > 0 ? B.length - 1 + v.gap : ix(v.to); if (to > from) c.chart.timeScale().setVisibleLogicalRange({ from, to }); }; put(0); } });
  }
  const follow = {};
  // the switches kept on this device come back with the page
  const ideasOn = () => { let x = {}; try { x = JSON.parse(ls.get('cp-ideas') || '{}') || {}; } catch (e) {} if (x.odds || x.ghost || x.mood || x.traps) ideas(); };
  function acctMenu(A) { const box = $('#cp-acct'), b = $('#cp-b-acct'), m = $('#cp-acct-m'); if (!box || !b || !m) return; const nm = A.name || A.u || 'You';
    document.body.append(m);   // out of the bar: its blur makes it the frame of anything fixed inside it, and it clips
    box.hidden = false; b.querySelector('.cp-acct-n').textContent = nm; b.querySelector('.cp-av').textContent = nm.trim().charAt(0).toUpperCase();
    b.setAttribute('aria-label','Account: '+nm);
    fetch('/api/profile',{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null).then(profile=>{
      const photo=profile?.photo;
      if(typeof photo!=='string'||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(photo))return;
      const image=new Image();
      image.alt='';
      image.onload=()=>{b.querySelector('.cp-av').replaceChildren(image);b.classList.add('has-photo');};
      image.src=photo;
    }).catch(()=>{ /* The initial remains visible offline. */ });
    m.querySelector('.cp-acct-who').textContent = `Signed in as ${nm}`;
    const set = (on) => { if (on) { const r = b.getBoundingClientRect(); m.style.top = Math.round(r.bottom + 6) + 'px'; m.style.right = Math.max(8, Math.round(innerWidth - r.right)) + 'px'; } m.hidden = !on; b.setAttribute('aria-expanded', on ? 'true' : 'false'); if (on) { const f = m.querySelector('[role=menuitem]'); if (f) f.focus({ preventScroll: true }); } };   // fixed, placed under the button: the bar clips what hangs below it
    b.addEventListener('click', (e) => { e.stopPropagation(); set(m.hidden); });
    document.addEventListener('click', (e) => { if (!m.hidden && !box.contains(e.target) && !m.contains(e.target)) set(false); });
    addEventListener('resize', () => { if (!m.hidden) set(false); });
    const keys = (e) => { if (e.key === 'Escape' && !m.hidden) { e.stopPropagation(); set(false); b.focus(); } if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !m.hidden) { e.preventDefault(); const it = [...m.querySelectorAll('[role=menuitem]')], k = it.indexOf(document.activeElement); it[(k + (e.key === 'ArrowDown' ? 1 : it.length - 1)) % it.length].focus({ preventScroll: true }); } }; box.addEventListener('keydown', keys); m.addEventListener('keydown', keys);
    // sign out is the Desk's own (the link opens /?signout=1): this page only reads, the Desk clears the session and this browser's keys
  }
  // the account's copy of the charts (assets/cp-sync.js): read before the charts are drawn, at most 2.5 s; later news is taken as it comes
  const takeIn = (keys) => { const D = window.MSDraw;  if (D && keys.some((k) => /^(d:|sty|fav|tpl|sets)/.test(k))) D.reload(C.MARKETS.map((m) => m.k)); };
  async function joinAccount() {
    const beforeSync = performance.now();
    try {
      const changed = await window.CPSYNC.start(ACCT_U, { markets: () => C.MARKETS.map((m) => m.k), narrow: () => PHONE.matches,
        took: (keys) => { takeIn(keys); if (keys.includes('state') && !POP) { try { applyState(JSON.parse(ls.get('cp-state'))); note('Your charts were updated from another device.'); } catch (e) {} } } });
      if (changed) { takeIn(['d:']); if (!POP) { try { adopt(JSON.parse(ls.get('cp-state') || 'null')); } catch (e) {} applyTheme(); LK = look(); } }
    } catch (e) {}
    if (window.CP_EARLY) window.CP_EARLY.syncWait = performance.now() - beforeSync;
  }
  async function openView() {
    if (LIVE) { VIEW = { live: true, name: 'Live room', v: { state: {}, draws: {} } }; const wlOn = S.wl; adopt({ ...JSON.parse(JSON.stringify(S)), n: 1, lay: '1x1', act: 0, ind: [] }); S.wl = wlOn; window.MSDraw.view({}); return; }
    try { const x = await window.CPSYNC.open(VT); VIEW = x; const wlOn = S.wl, tz = S.tz; adopt({ ...x.v.state, tz }); S.wl = wlOn; applyTheme(); LK = look(); window.MSDraw.view(x.v.draws || {}); }
    catch (e) { note(e.status === 404 ? 'This link does not exist or was removed. These are your own charts.' : 'The shared view could not be read. These are your own charts.'); }
  }
  // a guest's first visit: three things to try (assets/cp-guest.js). Somebody who already has charts here is not new
  function newHere(fresh) {
    if (!fresh && !ls.get('cp-new')) return;
    window.CPGuest.mount({ host: document.body, run: (k) => { closePop();
      if (k === 'mk') { goldMk(); return; } if (k === 'ind') { openInd(PHONE.matches ? document.querySelector('#cp-tabs [data-tab="ind"]') : $('#cp-b-ind')); return; }
      const c = act(); if (c.replay) return; const B = CR.capture(c.bars, tfOf(c), Date.now() / 1000), back = Math.max(8, Math.min(60, Math.round(86400 / tfOf(c).sec))); if (B.length < 40) { note('The candles are still loading. Try again in a moment.'); return; }
      if (c.pick) setPick(c, false); startReplay(c, B[Math.max(21, B.length - 1 - back)].time); bar(); } });
    const card=$('.cp-new');
    if(card){
      const tips=document.createElement('button');
      tips.type='button';tips.className='cp-b cp-dock';tips.textContent='Tips';
      tips.setAttribute('aria-label','Show starter tips');
      const setTips=(on)=>{card.toggleAttribute('data-tucked',!on);tips.setAttribute('aria-expanded',String(on));};
      setTips(false);
      tips.onclick=()=>{closePop();setTips(card.hasAttribute('data-tucked'));};
      card.addEventListener('click',()=>{if(!card.isConnected)tips.remove();else setTips(false);});
      $('#cp-b-in').before(tips);
      const watch=new MutationObserver(()=>{if(!card.isConnected){tips.remove();watch.disconnect();}});
      watch.observe(document.body,{childList:true});
    }

  }
  // signed-in members only (the candle service is the site's own; the page asks who is here before it starts)
  ((window.CP_EARLY && window.CP_EARLY.me) || fetch('/api/me', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).catch(() => null)).then(async (j) => {
    if (j && j.account && window.CPS) { const A = j.account; window.CPS.setWho(A.u === 'owner' && A.role === 'owner' ? 'owner' : A.name || A.u); window.CPS.setAccount?.(A.u, A.name || A.u); }
    if (j && j.account) { acctMenu(j.account); ACCT_U = String(j.account.u || ''); ACCT_OWN = ACCT_U === 'owner' || j.account.role === 'owner'; $('#cp-b-trade').hidden = !canTrade(); }
    if (j && !j.account) { GUEST = true; document.documentElement.dataset.role = 'public'; try { localStorage.removeItem('ms-acct'); } catch (e) {} const si = $('#cp-b-in'); if (si) si.hidden = false; }
    if (j) { if (VT) await openView(); else if (window.CPSYNC && j.account && ACCT_U) await joinAccount(); const fresh = !ls.get('cp-state'); plusHost(); start(); ideasOn(); if (LIVE) { if (GUEST) { note('Sign in to watch the live room.'); setTimeout(() => signPrompt($('.cp-bar'), 'Live room'), 300); } else need('cp-live', 'CPLive').then((L) => L && L.watch(ideaHost())); } else if (VIEW) viewBar(); else if (GUEST && !POP && window.CPGuest) newHere(fresh); } else { $('#cp-gate-t').textContent = 'The sign-in check could not be reached'; const g = $('#cp-gate'), rt = $('#cp-gate-r'); if (rt) { rt.hidden = false; rt.onclick = () => location.reload(); } g.dataset.ready = '1'; }
  });
})();
