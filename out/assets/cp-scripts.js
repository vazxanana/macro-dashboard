/* X Charts: members' own indicators in Pine Script and MetaTrader code (4 Dec 2026, owner: "the charts and chart pro
   should be one"). The Desk's feature, on Pro: the same interpreter (assets/ms-script.js, window.MS_SCRIPT: parsed and walked
   with a step budget, never eval), the same store in this browser (localStorage "ms-scripts-<member>", twenty scripts subject to browser storage capacity), so a script written on the Desk shows on Pro and the other way round. Display only: a script draws lines,
   it never places, changes or refuses an order, and nothing is sent anywhere.
   window.CPS = { setWho(name), list(), get(id), calc(B, id, over), inputs(B, id), edit(id | null, bars, done(rec)), del(id) } */
(function () {
  'use strict';
  if (typeof window === 'undefined') return;
  const MAX = 20, MANAGED_SOURCE_LIMIT = 20000, PINE_EXEC_LIMIT = 1000000, COLS = ['#e0a84a', '#6aa5ff', '#c78bff', '#4fd1b5', '#ff8fa3', '#9ad36a'];
  let who = 'guest', account='', author='', mem = null; const cache = new Map();
  const key = () => 'ms-scripts-' + who;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const canPublish=()=>['macro','owner','fred'].includes(account);
  const supportsLocalSource=(lang,code)=>typeof code==='string'&&(lang==='pine'||code.length<=MANAGED_SOURCE_LIMIT);
  async function pineApi(body,signal) {
    const response=await fetch('/api/tester',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal});
    const data=await response.json();
    if(!response.ok)throw Error(data.error||'Pine publishing request failed.');
    return data;
  }
  function linkFor(token){
    if(typeof token!=='string'||!/^[omf]\.[A-Za-z0-9_-]{24}\.[A-Za-z0-9_-]{22}$/.test(token))throw Error('The publication link was not confirmed by the server.');
    return location.origin+'/pro#pine-published='+token;
  }
  function list() {
    if (mem) return mem;
    try { const L = JSON.parse(localStorage.getItem(key()) || '[]'); mem = Array.isArray(L) ? L.filter((q) => q && typeof q.id === 'string' && supportsLocalSource(q.lang,q.code)).slice(0, MAX) : []; } catch (e) { mem = []; }
    return mem;
  }
  function save(L, requireDisk = false) {
    const next = L.slice(0, MAX);
    let persisted = false;
    try { localStorage.setItem(key(), JSON.stringify(next)); persisted = true; }
    catch (e) { if (requireDisk) return false; }
    mem = next; cache.clear(); wants.clear(); heavy.clear(); return persisted;
  }
  // another tab saved a script (X Charts again, or Astraea): read the list anew, or the next save here would put the old one back
  if (typeof addEventListener === 'function') addEventListener('storage', (e) => { if (e.key !== key() && e.key !== null) return; mem = null; cache.clear(); wants.clear(); heavy.clear(); try { window.dispatchEvent(new CustomEvent('cps-ready', { detail: {} })); } catch (x) {} });
  const get = (id) => list().find((q) => q.id === id) || null;
  // what the chart runs: the saved code, or the last one that ran (`ran`) while the saved one stops (saveDraft)
  const drawn = (id) => { const q = get(id); return q && q.ran ? { ...q, code: q.ran } : q; };
  // a script's lines on candles B, in Pro's indicator form ({ t, v, hist, dots, dash, col })
  // r = the run of a script on candles with the member's own input values (x.in); the same run lists the inputs the code declares
  const candleIds = new WeakMap(), heavy = new Map(); let nextCandleId = 0;
  // a library saved as a script of its own serves the scripts that import it
  const libraries = (code) => /^\s*import\s/m.test(code) && window.AstraeaHTF?.savedLibraries ? window.AstraeaHTF.savedLibraries(code, list().filter((q) => q.lang === 'pine').map((q) => q.code)) : {};
  // the site's shelf of open-source libraries (assets/pine-shelf.js): waited for before a run that cannot be made again, else the charts redraw when one lands
  const stock = async (code) => { try { await window.PineShelf?.stock(code, list().filter((q) => q.lang === 'pine').map((q) => q.code)); } catch (e) {} };
  if (typeof addEventListener === 'function') addEventListener('pine-shelf', () => { feedGen++; cache.clear(); wants.clear(); heavy.clear(); try { window.dispatchEvent(new CustomEvent('cps-ready', { detail: {} })); } catch (x) {} });
  function run(sc, B, baseSec, options) {
    if (sc.lang === 'pine') options = { ...options, librarySources: { ...libraries(sc.code), ...options?.librarySources } };
    if (!window.CPC) throw Error('The X Charts runtime is still loading. Try again.');
    return window.CPC.runChartStrategy(window.MS_SCRIPT, window.AstraeaHTF, sc, B, baseSec, sc.lang==='pine'?{open:true,rows:rowsFor(sc,B,baseSec,options),...options}:options);
  }
  // The candles a script asks for with request.security (other timeframes, other markets): asked for once per market, timeframe and
  // stretch of history, in the background. Until they land the script runs on the chart's own candles folded up; then the charts redraw.
  const feeds = new Map(), wants = new Map(); let feedGen = 0;
  // the same candles, waited for: the strategy tester runs once, so it starts with everything the script asks for
  async function rows(sc, B, baseSec, options) {
    const H = window.AstraeaHTF, load = window.CPS.loadRows; if (!load || !options?.market || B.length < 5) return undefined;
    const list = H.openRequirements(sc.code, B, window.MS_SCRIPT, baseSec, options); if (!list.length) return undefined;
    const frames = {}; for (const q of list) Object.assign(frames, load.frames(options.market, q.symbol));
    return H.loadRequests(list, B, baseSec, frames, (sym, id, fs, from, to) => load(sym === 'self' ? options.market : sym, id, fs, from, to), 50000, options.market);
  }
  function rowsFor(sc, B, baseSec, options) {
    const H = window.AstraeaHTF, load = window.CPS && window.CPS.loadRows; if (!load || !options || !options.market || !H.openRequirements || B.length < 5) return undefined;
    const wk = [options.market, baseSec, sc.code.length, sc.code, JSON.stringify(options.inputs || 0)].join('|');
    let list = wants.get(wk); if (!list) { if (wants.size > 30) wants.clear(); wants.set(wk, list = H.openRequirements(sc.code, B, window.MS_SCRIPT, baseSec, options)); }
    if (!list.length) return undefined;
    const last = B[B.length - 1].time, out = {};
    for (const q of list) {
      const sec = q.sec, step = Math.max(sec, 60), k = [options.market, baseSec, q.symbol, sec, B[0].time, Math.floor((last + baseSec) / step)].join('|'), had = feeds.get(k);
      const put = (v) => { const id = q.symbol + ':' + v.sec; if (!out[id] || out[id].length < v.rows.length) out[id] = v.rows; };
      if (had && had.rows) put(had);
      else { const older = [...feeds.entries()].reverse().find(([o, v]) => v.rows && o.startsWith([options.market, baseSec, q.symbol, sec, B[0].time].join('|') + '|')); if (older) put(older[1]); }
      if (had) continue;
      if (feeds.size > 60) feeds.delete(feeds.keys().next().value);
      const slot = { rows: null }; feeds.set(k, slot);
      H.loadRequests([q], B, baseSec, load.frames(options.market, q.symbol), (sym, id, fs, from, to) => load(sym === 'self' ? options.market : sym, id, fs, from, to), 20000, options.market)
        .then((got) => { slot.rows = got[q.symbol + ':' + sec] || got[q.symbol + ':3600'] || null; slot.sec = got[q.symbol + ':' + sec] ? sec : 3600; if (!slot.rows) return; feedGen++; cache.clear(); try { window.dispatchEvent(new CustomEvent('cps-ready', { detail: {} })); } catch (e) {} }, () => {});
    }
    return out;
  }
  function res(B, id, over, baseSec, context) {
    const sc = drawn(id); if (!sc || sc.lang === 'python' || !window.MS_SCRIPT || !B || !B.length) return null;
    if (!candleIds.has(B)) candleIds.set(B, ++nextCandleId);
    const last = B[B.length - 1], iv = over && Object.keys(over).length ? over : null;
    const k = [id, sc.at, candleIds.get(B), baseSec, feedGen, context?.market, context?.pointValue, context?.mintick, context?.indicatorDisplayDecimals, B.length, B[0].time, last.time, last.open, last.high, last.low, last.close, last.volume, iv ? JSON.stringify(iv) : ''].join('|'); let r = cache.get(k);
    // a heavy script is not worked out again on every tick: on the same candles its last answer stands for a while (at least 20 times
    // what a run costs), and a new candle always runs it
    const hk=[id,sc.at,feedGen,context?.market,baseSec,iv?JSON.stringify(iv):'',context?.pointValue,context?.mintick].join('|'),hv=heavy.get(hk),now=Date.now(),mark=[B.length,B[0].time,B[0].close,B[B.length>>1].close,B[Math.max(0,B.length-2)].close,last.time].join('|');
    if(!r&&hv&&hv.mark===mark&&hv.ms>25&&now-hv.at<Math.min(15000,hv.ms*20))return hv.r;
    if (!r) { const t0=Date.now(); try { r = run(sc,B,baseSec,{...context,...(iv?{inputs:iv}:{})}); } catch (e) { r = { plots: [], hlines: [], inputs: [], error: String(e?.message || e) }; } if (cache.size > 40) cache.clear(); cache.set(k, r); if(heavy.size>40)heavy.clear(); heavy.set(hk,{r,mark,ms:Date.now()-t0,at:Date.now()}); }
    return r;
  }
  const inputs = (B, id, baseSec, context, over) => { const q = drawn(id); if (q && q.lang === 'python') return pyInputs(q.code); const current = res(B,id,over,baseSec,context), r = current?.error && over ? res(B,id,null,baseSec,context) : current; return r && r.inputs ? r.inputs : []; };
  // the clock each time range of a script was read on (assets/ms-script.js, time() with a session): { '0200-0800': 'America/New_York' }
  const zones = (B, id, over, baseSec, context) => { const r = res(B, id, over, baseSec, context); return (r && r.zones) || {}; };
  // Python (21 Dec 2026, owner: "Python on X Charts"): the script runs in the Python worker (assets/py-run.js), never on this page; the first
  // run loads the runtime. calc answers from a cache per candle set (not per tick: a Python line moves on to a new candle, not inside one)
  // and asks the worker in the background; when the answer comes the charts redraw (event "cps-ready"). An error is kept for the editor.
  const PY_EX = ['# bars: list of dicts with time, open, high, low, close (oldest first).', '# Return {"plots": [{"title": ..., "values": [one per candle, None for a gap]}]}.', '# "overlay": False draws in a pane of its own.',
    '# INPUTS are the settings: change them on the chart, read them inside indicator().', 'INPUTS = {"Fast": 20, "Slow": 50, "Fast colour": "#2962ff"}', '',
    'def indicator(bars):', '    closes = [b["close"] for b in bars]', '    def sma(n):', '        return [None if i < n - 1 else sum(closes[i - n + 1:i + 1]) / n for i in range(len(closes))]', '    return {"plots": [{"title": "Fast", "values": sma(INPUTS["Fast"]), "color": INPUTS["Fast colour"]}, {"title": "Slow", "values": sma(INPUTS["Slow"])}]}'].join('\n');
  let pyGen = 0;   // how many Python answers have landed: part of the chart's indicator signature, so its lines are made again when one lands
  // A Python script's settings (24 Dec 2026): a plain INPUTS = {"Length": 20, "Line": "#2962ff"} at the start of a line. The member's own values are
  // put over it after the code has loaded, so the script reads INPUTS["Length"] inside indicator(bars)
  function pyInputs(code) {
    const m = /^INPUTS[ \t]*=[ \t]*\{([^{}]*)\}/m.exec(String(code || '')); if (!m) return [];
    const L = [], re = /(["'])((?:(?!\1)[^\\\n]){1,40})\1\s*:\s*(?:(True|False)|(-?\d+(?:\.\d+)?)|(["'])((?:(?!\5)[^\\\n]){0,256})\5)\s*(?=,|#|$)/g, body = m[1].replace(/[ \t]+$/gm, ''); let q;
    while ((q = re.exec(body)) && L.length < 200) if (!L.some((x) => x.k === q[2])) L.push({ k: q[2], kind: q[3] ? 'bool' : q[4] ? (q[4].includes('.') ? 'float' : 'int') : 'string', def: q[3] ? q[3] === 'True' : q[4] ? +q[4] : q[6], min: null, max: null, step: null });
    return L;
  }
  function pyCode(code, over) {
    const own = pyInputs(code).filter((q) => over && typeof over[q.k] === typeof q.def && over[q.k] !== q.def); if (!own.length) return code;
    return code + '\n\nINPUTS.update({' + own.map((q) => JSON.stringify(q.k) + ': ' + (q.kind === 'bool' ? (over[q.k] ? 'True' : 'False') : JSON.stringify(q.kind === 'int' ? Math.round(over[q.k]) : over[q.k]))).join(', ') + '})\n';
  }
  const pyCache = new Set(), pyPend = new Set(), pyErr = new Map(), okCol = (c) => (typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c) ? c : null);
  let pyOwner = 0;
  function resetPython() {
    pyOwner++; pyCache.clear(); pyPend.clear(); pyErr.clear();
  }
  // Time boundaries alone match many markets. Compare the exact worker
  // snapshot, including edited candles inside the window and input overrides.
  function samePythonBars(a, b) {
    if (a.length !== b.length) return false;
    for (let i = b.length - 1; i >= 0; i--) {
      const x = a[i], y = b[i];
      if (x.time !== y.time || x.open !== y.open || x.high !== y.high || x.low !== y.low ||
          x.close !== y.close || x.volume !== (Number.isFinite(y.volume) ? y.volume : undefined)) return false;
    }
    return true;
  }
  function pythonJob(B, sc, over) {
    const code = pyCode(sc.code, over);
    const matches = k => k.id === sc.id && k.at === sc.at && k.code === code && k.source === sc.code &&
      k.name === sc.name && k.osc === sc.osc && samePythonBars(k.bars, B);
    for (const k of pyCache) if (matches(k)) {
      pyCache.delete(k); pyCache.add(k);
      return k;
    }
    for (const k of pyPend) if (matches(k)) return k;
    if (!window.CPPY?.run) return null;
    const bars = B.map(({time,open,high,low,close,volume}) => ({time,open,high,low,close,...(Number.isFinite(volume)?{volume}:{})}));
    const k = {id:sc.id, at:sc.at, name:sc.name, osc:sc.osc, source:sc.code, code, bars, owner:pyOwner};
    pyPend.add(k);
    let task;
    try { task = window.CPPY.run(code, bars, 'indicator'); }
    catch (e) { task = Promise.reject(e); }
    k.ready = Promise.resolve(task).then(r => {
      if (!Array.isArray(r?.plots) || r.plots.some(p => !Array.isArray(p?.values) || p.values.length !== bars.length ||
          p.values.some(v => v !== null && !Number.isFinite(v)))) throw Error('Invalid Python indicator plot.');
      k.oscResult = typeof r.overlay === 'boolean' ? !r.overlay : !!k.osc;
      k.lines = r.plots.map((p, i) => ({ t: String(p.title || k.name).slice(0, 40), v: p.values, hist: p.hist ? 1 : 0, dots: 0, dash: 0, col: okCol(p.color) || (i ? COLS[(i + 3) % COLS.length] : null) }));
    }).catch(e => {
      k.lines = Object.assign([], {error:String(e?.message || e || 'Python indicator failed.')});
    }).then(() => {
      if (k.owner !== pyOwner) return;
      pyPend.delete(k); pyGen++;
      if (pyCache.size >= 40) pyCache.delete(pyCache.keys().next().value);
      pyCache.add(k);
      const current = drawn(k.id);
      if (current?.lang !== 'python' || current.code !== k.source || current.at !== k.at) return;
      if (k.lines.error) pyErr.set(k.id, k.lines.error); else pyErr.delete(k.id);
      try { window.dispatchEvent(new CustomEvent('cps-ready', { detail: { id: k.id } })); } catch (e) {}
    });
    return k;
  }
  function pyCalc(B, sc, over) {
    return pythonJob(B, sc, over)?.lines || [];
  }
  async function preparePython(B, id, over) {
    const sc = drawn(id);
    if (sc?.lang !== 'python' || sc.ran || !Array.isArray(B) || B.length < 2) throw Error('Check the saved Python indicator and candles.');
    const k = pythonJob(B, sc, over);
    if (!k) throw Error('The Python runner did not load.');
    await k.ready;
    const q = drawn(id);
    if (k.owner !== pyOwner || q?.lang !== 'python' || q.ran || q.code !== k.source || q.at !== k.at ||
        q.name !== k.name || q.osc !== k.osc || pyCode(q.code, over) !== k.code || !samePythonBars(k.bars, B))
      throw Error('The chart or Python indicator changed.');
    if (k.lines.error || !k.lines.some(line => line.v.some(Number.isFinite))) throw Error('The Python indicator has no usable plot.');
    return {osc:k.oscResult};
  }
  // own pane or on the price, as the script itself says (a script saved without a run does not know yet)
  const paneOf = (B, id, baseSec, context, over) => { const r = res(B, id, over, baseSec, context), q = get(id); return r && !r.error ? oscOf(r) : !!(q && q.osc); };
  const oscOf = (r) => !r.overlay && Boolean(!r.strategy || r.plots.some((p) => !p.hidden) || r.hlines.length || r.drawings?.length);
  function calc(B,id,over,baseSec,context) {
    { const sc0 = drawn(id); if (sc0 && sc0.lang === 'python') return B && B.length ? pyCalc(B, sc0, over) : []; }
    const r = res(B,id,over,baseSec,context); if (!r) return [];
    if (r.error) return Object.assign([], { error: r.error });   // the chart says so beside the script's name
    if (r.plots.some((p) => p.v.length !== B.length)) return [];
    const sc = drawn(id), out = r.plots.filter(p=>!p.hidden).map((p, i) => ({ t: p.title || sc.name, v: p.v, hist: p.hist ? 1 : 0, dots: p.dots ? 1 : 0, dash: 0, width: sc.lang==='pine'?p.w:undefined, plot: p, look: p.look,cols: sc.lang==='pine'?p.cols:null,col: p.color || (i ? COLS[(i + 3) % COLS.length] : null) }));
    (r.hlines || []).forEach((h) => h.hidden || out.push({ t: h.title || 'Level', v: B.map(() => h.price), hist: 0, dots: 0, dash: h.dash && h.dash !== 'dashed' ? 0 : 1, ...(h.dash ? { look: { k: 'line', dash: h.dash }, width: h.w } : {}), col: h.color || 'rgba(127,127,127,.7)', dim: 1 }));
    if(sc.lang==='pine'&&r.strategy)out.strategy=r.strategy;
    if(sc.lang==='pine'&&r.tiles)out.tiles=r.tiles;
    // what the script can tell (assets/cp-script-alerts.js)
    if (sc.lang === 'pine' && !r.error && window.CPSA) { const a = window.CPSA.of(r, sc.code); if (a) out.alerts = a; }
    // the numbers as the script asked for them: indicator(format=, precision=)
    if (r.precision != null || r.format) for (const o of out) if (!(o.look && o.look.over)) { o.dp = r.precision; o.fmt = r.format; }
    if (sc.lang === 'pine' && Array.isArray(r.drawings)) out.drawings = window.CPPineDraw&&window.CPPineDraw.rowsOf ? window.CPPineDraw.rowsOf(r, B) : r.drawings;
    // a plot the chart's own line cannot show is painted (o.row); the line stays, unseen, for the scale and the legend
    for (const o of out) { if (o.plot && out.drawings) o.row = out.drawings.find((d) => d.plot === o.plot); if (o.row) { o.hist = 0; o.row.col = o.plot.color || o.col || o.row.col; } if (o.look && o.look.last) o.v = o.v.map((q, i) => (i < o.v.length - o.look.last ? null : q)); delete o.plot; }
    return out;
  }
  // the editor: a dialog of its own (name, language, the code, an example, Check, Save)
  const K = () => window.PineKeep || null; let keepT = 0;
  let dlg = null, lastDraft = null, ED = { id: null, lang: 'pine', bars: [], done: null };
  const desk = typeof matchMedia==='function' ? matchMedia('(min-width: 1000px) and (pointer: fine)') : null;
  const barsOf = () => typeof ED.bars === 'function' ? ED.bars() : ED.bars;
  const secOf = () => typeof ED.baseSec === 'function' ? ED.baseSec() : ED.baseSec;
  const contextOf = () => typeof ED.context === 'function' ? ED.context() : ED.context;
  function build() {
    dlg = document.createElement('dialog'); dlg.className = 'cp-sc sc-ed'; dlg.setAttribute('aria-labelledby', 'cp-sc-h');
    dlg.innerHTML = `<form method="dialog" class="cp-sc-c"><h3 id="cp-sc-h" class="cp-sr">Pine Editor</h3>
      <div class="cp-sc-top"><label class="nm"><span class="cp-sr">Script title</span><input id="cp-sc-name" maxlength="40" placeholder="Untitled script" autocomplete="off"></label><button type="button" class="ic" data-sc="files" title="My scripts: open another, start a new one" aria-label="My scripts" aria-expanded="false" aria-controls="cp-sc-files"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.5 8l4.5 4.5L14.5 8"/></svg></button><div class="sc-files" id="cp-sc-files" hidden></div>
      <div class="lrow"><div class="lang" role="group" aria-label="Language"><button type="button" data-lang="pine" aria-pressed="true">Pine</button><button type="button" data-lang="mql" aria-pressed="false" title="MetaTrader (MQL4 / MQL5)">MetaTrader</button><button type="button" data-lang="python" aria-pressed="false">Python</button></div></div><button type="button" class="x" data-sc="x" aria-label="Close"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg></button></div>
      <div class="acts sc-top-actions"><button type="button" data-sc="add" class="pri">Add to chart</button><button type="button" data-sc="save" title="Ctrl+S">Save</button><button type="button" data-sc="run" title="Check compatibility: does this script run here?">Check</button><span class="gap"></span><button type="button" class="ic" data-sc="find" title="Find and replace (Ctrl+F)" aria-label="Find and replace"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8.5 14a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11zM12.6 12.6L17 17"/></svg><span>Find</span></button><button type="button" class="ic" data-sc="history" title="Earlier versions and deleted scripts" aria-label="History" aria-expanded="false" aria-controls="cp-sc-history"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 10a6.5 6.5 0 1 0 2-4.7L3.5 7.2M3.5 3.5v3.7h3.7M10 6.5V10l2.6 1.6"/></svg><span>History</span></button><button type="button" class="ic" data-sc="more" title="More" aria-label="More" aria-expanded="false" aria-controls="cp-sc-more"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 10h.01M10 10h.01M15.5 10h.01"/></svg></button>
        <div class="sc-more" id="cp-sc-more" hidden><button type="button" data-sc="ex">Load an example</button><button type="button" data-sc="exs">Strategy example</button><hr><button type="button" data-sc="import">Open source file</button><button type="button" data-sc="download">Download source</button><button type="button" data-sc="account" hidden>Save to account library</button><button type="button" data-sc="astraea" hidden>Test in Astraea</button><hr><button type="button" data-sc="publish">Publish script</button><button type="button" data-sc="about">About this editor</button></div></div>
      <input type="file" id="cp-sc-file" accept=".pine,.txt,.py,.mq4,.mq5" aria-label="Source file" hidden>
      <section class="sc-publish" hidden aria-label="Script publishing"><strong>Publish script</strong><p data-sc-publish-info></p><label data-sc-consent><input type="checkbox"> I understand that anyone with the link can read and copy this code. Revoking the link cannot recall copies.</label><div class="sc-publish-actions"><button type="button" data-sc="publish-now" class="pri" disabled>Publish unlisted</button><button type="button" data-sc="publisher-close">Back to editor</button></div><div class="sc-published" hidden><label>My unlisted links<select data-sc-publications aria-label="My unlisted links"><option value="">No links loaded</option></select></label><p data-sc-list-status role="status"></p><input data-sc-publish-link type="url" aria-label="Published script link" readonly hidden><div class="sc-publish-actions"><button type="button" data-sc="copy-link" hidden>Copy link</button><button type="button" data-sc="revoke" hidden>Revoke selected link</button><button type="button" data-sc="refresh-links">Refresh links</button></div></div><p data-sc-publish-result role="status"></p></section>
      <div class="code"><pre class="gut" aria-hidden="true"></pre><textarea id="cp-sc-code" rows="14" wrap="off" spellcheck="false" autocapitalize="off" autocorrect="off" autocomplete="off" aria-label="Code" placeholder="//@version=5\nindicator(&quot;My line&quot;, overlay=true)\nplot(ta.ema(close, 20))"></textarea></div>
      <section class="sc-history" id="cp-sc-history" aria-label="Earlier versions" hidden></section>
      <p class="msg" id="cp-sc-msg" role="status" aria-live="polite"></p>
      <section id="cp-sc-console" class="sc-console" aria-label="Pine Console" hidden><strong>Last Pine compatibility check</strong><p data-sc-diagnostic style="white-space:pre-line"></p><div class="sc-fix"><button class="go" type="button" data-sc="go" hidden></button><button type="button" data-sc="repair" hidden>Fix with AI</button></div><p data-sc-repair-status role="status"></p><textarea aria-label="AI repair preview" data-sc-repair-preview rows="10" readonly spellcheck="false" hidden></textarea><div data-sc-repair-actions hidden><button type="button" data-sc="apply-repair">Use proposed draft</button><button type="button" data-sc="discard-repair">Discard proposal</button></div><button type="button" data-sc="undo-repair" hidden>Restore original source</button></section>
      <div class="sc-status"><button type="button" data-sc="console" aria-expanded="false" aria-controls="cp-sc-console">Console</button><span data-sc-state></span><span data-sc-cursor></span></div>
      <p class="how" hidden>Paste a script from TradingView: Pine v1 to v6 indicators and strategies, with other timeframes, drawings, tables and colours. What needs data this site has no feed for reads na and is named after a check. MetaTrader code runs a subset. The code runs here in your browser with a step budget, never against an order. Private Pine source is kept on this device (the site gets a copy only of a script you let it watch with this page closed), subject to your browser's storage capacity. Account saves and publication are separate.</p></form>`;
    document.body.appendChild(dlg);
    function layout() {
      const dock = desk?.matches && !ED.modal;
      dlg.classList.toggle('sc-docked',dock);
      const app = document.getElementById('cp-app');
      (dock && app ? app : document.body).appendChild(dlg);
      if (dock) dlg.show(); else dlg.showModal();
    }
    function syncLayout() { if (dlg.open) { dlg.close(); layout(); dlg._fit(); gut.k=''; gut(); } }
    // A close event from relayout is queued by dialog.close(); only handle explicit exits.
    const close = () => {
      if (!dlg.open) return;
      resetRepair();
      lastDraft = {id:ED.id,lang:ED.lang,name:$('#cp-sc-name').value,code:$('#cp-sc-code').value,dirty:!!ED.dirty};
      clearTimeout(keepT); keepDraft();
      dlg.close();
      $('#cp-sc-code').blur(); document.getElementById('cp-b-pine')?.setAttribute('aria-expanded','false');
      if(ED.anchor?.isConnected&&!ED.anchor.hidden) ED.anchor.focus();
    };
    desk?.addEventListener('change',syncLayout);
    dlg.addEventListener('cancel', (ev) => {ev.preventDefault(); close();});
    dlg._open = layout; dlg._close = close;
    // while the keyboard is up for the code (the visible height under 80 % of the window), the name and the language step aside
    // (class "kb") so the code keeps its room; they come back with the keyboard down or the focus elsewhere
    const vv = window.visualViewport; dlg._fit = () => { if (!vv || !dlg.open) return; dlg.style.setProperty('--cp-vvh', Math.round(vv.height) + 'px'); dlg.style.setProperty('--cp-vvt', Math.round(vv.offsetTop) + 'px');
      dlg.classList.toggle('kb', vv.height < innerHeight * 0.8 && document.activeElement === dlg.querySelector('#cp-sc-code')); };
    if (vv) { vv.addEventListener('resize', dlg._fit); vv.addEventListener('scroll', dlg._fit); dlg.addEventListener('focusin', dlg._fit); dlg.addEventListener('focusout', () => setTimeout(dlg._fit, 0)); }
    const $ = (s) => dlg.querySelector(s);
    function toggleConsole(open) {
      $('#cp-sc-console').hidden=!open;
      $('[data-sc=console]').setAttribute('aria-expanded',String(open));
    }
    function hideRepairPreview(){
      $('[data-sc-repair-preview]').value='';
      $('[data-sc-repair-preview]').hidden=$('[data-sc-repair-actions]').hidden=true;
      ED.repairProposal=null;
    }
    function resetRepair(){
      ED.repairRequest?.abort();ED.repairRequest=null;ED.pineFailure=null;
      hideRepairPreview();
      $('[data-sc=repair]').hidden=true;$('[data-sc=repair]').disabled=false;
      $('[data-sc-repair-status]').textContent='';
      ED.repairUndo=null;$('[data-sc=undo-repair]').hidden=true;
    }
    function diagnostic(text,bad,line,sourceFailure) {
      resetRepair();
      const panel=$('[data-sc-diagnostic]'),jump=$('#cp-sc-console .go'),toggle=$('[data-sc=console]');
      // The engine may echo user source. Keep only this draft's last check in
      // memory and render it as bounded text, never as HTML or account logs.
      const printable=typeof text==='string'?text:'';
      panel.textContent=printable?printable.slice(0,1000)+(printable.length>1000?'…':''):'No result for this draft. Press Check or Add to chart.';
      panel.classList.toggle('bad',Boolean(bad));
      toggle.textContent=bad?'Console (error)':'Console';
      const valid=Number.isSafeInteger(line)&&line>=1&&line<=$('#cp-sc-code').value.split('\n').length;
      jump.hidden=!valid;jump.dataset.ln=valid?String(line):'';jump.textContent=valid?'Go to line '+line:'';
      if(bad&&ED.lang==='pine'&&sourceFailure&&canPublish()){
        ED.pineFailure={source:$('#cp-sc-code').value,detail:String(sourceFailure.message||'Unspecified Pine compatibility error').slice(0,800),line:valid?line:null};
        $('[data-sc=repair]').hidden=false;
      }
    }
    async function repairPineDraft(){
      const session=ED, failure=session.pineFailure, code=$('#cp-sc-code'),actor=account,personal=who;
      if(!canPublish()||!failure||session.repairRequest||!dlg.open||session.lang!=='pine'||failure.source!==code.value)return;
      const controller=new AbortController(),button=$('[data-sc=repair]'),status=$('[data-sc-repair-status]');
      session.repairRequest=controller;button.disabled=true;hideRepairPreview();
      const current=()=>ED===session&&session.pineFailure===failure&&dlg.open&&actor===account&&personal===who&&code.value===failure.source&&!controller.signal.aborted;
      try{
        if(failure.source.length>MANAGED_SOURCE_LIMIT){
          status.textContent='Hosted AI repairs accept up to 20,000 characters. This full source was not sent or changed. Use More, Download source to keep it.';return;
        }
        const pinKind=/^\s*strategy\s*\(/m.test(failure.source)?'strategy':'indicator';
        status.textContent='Checking whether a hosted code-repair provider is configured…';
        const availability=await pineApi({action:'aiStatus'},controller.signal);
        if(!current())return;
        const provider=availability?.sourceRepairProvider;
        if(availability?.sourceRepairConfigured!==true||!['Google Gemini','NVIDIA','Requesty','OpenRouter'].includes(provider)){
          status.textContent='No hosted provider is configured to repair existing source. Nothing was sent to a provider.';return;
        }
        const notice='Send the full Pine source and its error to '+provider+' for a repair draft? This may use API credits. Nothing will be applied or run.';
        const accepted=await (window.msConfirm?window.msConfirm(notice,{title:'Share source for an AI fix',ok:'Send source'}):Promise.resolve(confirm(notice)));
        if(!current())return;
        if(!accepted){status.textContent='Cancelled. Your source was not sent.';return;}
        status.textContent='Requesting a fix for review…';
        const prompt='Repair this Pine compatibility error with the smallest change. Preserve the script version, indicator or strategy type, inputs and intended behaviour. Do not remove unsupported logic silently. Return the entire revised script for review. '+(failure.line?'Reported line: '+failure.line+'. ':'')+'Diagnostic: '+failure.detail;
        const reply=await pineApi({action:'aiCode',operation:'debug',language:'pine',kind:pinKind,prompt,source:failure.source,shareSource:true,chartRepairProvider:provider},controller.signal);
        if(!current())return;
        const candidate=reply?.code;
        const validKind=pinKind==='strategy'?/^\s*strategy\s*\(/m.test(candidate??''):/^\s*(?:indicator|study)\s*\(/m.test(candidate??'')&&!/^\s*strategy\s*\(/m.test(candidate??'');
        if(reply?.requiresReview!==true||reply.provider!==provider||reply.language!=='pine'||reply.operation!=='debug'||reply.kind!==pinKind||typeof candidate!=='string'||!candidate.trim()||candidate.length>MANAGED_SOURCE_LIMIT||!validKind){
          status.textContent='The provider did not return a valid replacement draft. Your original is unchanged.';return;
        }
        if(candidate===failure.source){status.textContent='The provider did not suggest a code change. Your original is unchanged.';return;}
        session.repairProposal={actor,personal,original:failure.source,code:candidate};
        const preview=$('[data-sc-repair-preview]');preview.value=candidate;preview.hidden=$('[data-sc-repair-actions]').hidden=false;
        status.textContent='Proposed fix only. Nothing was saved, run or applied. '+(typeof reply.explanation==='string'?reply.explanation.slice(0,600):'');
      }catch(e){if(current())status.textContent=typeof e.message==='string'&&e.message.length<=500?e.message:'The repair request could not complete. Your source is unchanged.';}
      finally{if(ED===session&&session.repairRequest===controller){session.repairRequest=null;button.disabled=false;}}
    }
    function applyPineRepair(){
      const preview=ED.repairProposal,code=$('#cp-sc-code');
      if(!preview||!dlg.open||ED.lang!=='pine'||preview.actor!==account||preview.personal!==who||code.value!==preview.original){
        hideRepairPreview();$('[data-sc-repair-status]').textContent='The editor changed. Press Check again before requesting another fix.';return;
      }
      code.value=preview.code;change();
      ED.repairUndo=preview;$('[data-sc=undo-repair]').hidden=false;
      msg('Proposed draft loaded. Press Check before saving or adding to chart.');code.focus();
    }
    const msg = (t, bad, line, plain) => { const m = $('#cp-sc-msg'); m.textContent = t || ''; m.classList.toggle('bad', !!bad); bad = line || 0;
      if (line && !plain) { const b = document.createElement('button'); b.type = 'button'; b.className = 'go'; b.dataset.sc = 'go'; b.dataset.ln = line; b.textContent = 'Go to line ' + line; m.append(' ', b); }
      if (gut.bad !== bad) { gut.bad = bad; gut.n = -1; } gut(); };
    // Paint only visible line numbers; the editor always keeps the complete source.
    const gut = () => {
      const ta=$('#cp-sc-code'),g=$('.gut');if(!ta||!g)return;
      const src=ta.value;
      if(gut.source!==src){gut.source=src;gut.total=1;for(let i=src.indexOf('\n');i>=0;i=src.indexOf('\n',i+1))gut.total++;}
      const n=gut.total, cs=getComputedStyle(ta), lh=parseFloat(cs.lineHeight)||19;
      const first=Math.min(n,Math.max(1,Math.floor(ta.scrollTop/lh)-5)),last=Math.min(n,first+Math.ceil(ta.clientHeight/lh)+12);
      const range=[first,last,lh,gut.bad,n].join('|');
      if(gut.range!==range){
        gut.range=range;
        const spacer=height=>{const div=document.createElement('i');div.style.display='block';div.style.height=height+'px';return div;};
        const children=[spacer((first-1)*lh)];
        for(let i=first;i<=last;i++){const el=document.createElement('span');el.textContent=String(i);if(i===gut.bad)el.className='bad';children.push(el,document.createTextNode('\n'));}
        children.push(spacer((n-last)*lh));g.replaceChildren(...children);
      }
      const k=cs.fontSize+cs.lineHeight+cs.paddingTop+String(n).length;
      if(gut.k!==k){gut.k=k;g.style.fontSize=cs.fontSize;g.style.lineHeight=cs.lineHeight;g.style.paddingTop=cs.paddingTop;g.style.minWidth=Math.max(2,String(n).length)+'ch';ta.style.paddingLeft=(g.offsetWidth+10)+'px';}
      g.scrollTop=ta.scrollTop;
      window.CPPineSyntax?.sync(ta,ED.lang==='pine');
    };
    dlg._line = (n) => toLine(n);
    const toLine = (ln) => { const ta = $('#cp-sc-code'), ls = ta.value.split('\n'); ln = Math.max(1, Math.min(ls.length, ln | 0)); let a0 = 0; for (let i = 0; i < ln - 1; i++) a0 += ls[i].length + 1;
      try { ta.focus(); ta.setSelectionRange(a0, a0 + ls[ln - 1].length); const lh = parseFloat(getComputedStyle(ta).lineHeight) || 19; ta.scrollTop = Math.max(0, (ln - 1) * lh - ta.clientHeight / 3); ta.scrollLeft = 0; } catch (e2) {} gut(); };
    // is this script drawn on the chart beside the editor?
    const isOn = () => !ED.modal && !!ED.id && !!window.CPS.onChart?.(ED.id);
    const addName = () => { const b = $('.sc-top-actions [data-sc=add]'), t = isOn() ? 'Update chart' : 'Add to chart'; if (b.textContent !== t) b.textContent = t; };
    dlg.addEventListener('pointerenter', addName);
    function updateCursor() {
      const ta = $('#cp-sc-code'), pos = ta.selectionStart ?? 0, before = ta.value.slice(0,pos);
      $('[data-sc-cursor]').textContent = 'Ln '+before.split('\n').length+', Col '+(pos-before.lastIndexOf('\n'));
      $('[data-sc-state]').textContent=ED.dirty?'Unsaved changes':ED.id?'Saved on this device':'New draft'; $('[data-sc-state]').dataset.state=ED.dirty?'dirty':ED.id?'saved':'new'; addName();
    }
    const change = () => { ED.dirty = true; msg(''); diagnostic(''); updateCursor(); clearTimeout(keepT); keepT = setTimeout(keepDraft, 600); };
    // the unsaved code stays on this device until it is saved (assets/pine-keep.js); one offered and not taken yet is in the History
    function keepDraft() { if (!K() || !ED.dirty) return; void K().draft(who, 'charts|' + (ED.id || 'new'), { s: ED.id || 'new', name: $('#cp-sc-name').value.trim(), lang: ED.lang, code: $('#cp-sc-code').value }); }
    addEventListener('pagehide', () => { if (dlg.open) keepDraft(); });
    // puts kept code in the editor, as an unsaved change; what stood there unsaved goes into the History first
    async function bring(v, id) { const now = $('#cp-sc-code').value; if (ED.dirty && now.trim() && now !== v.code) await K().keep(who, 'draft', { s: ED.id || 'new', name: $('#cp-sc-name').value.trim(), lang: ED.lang, code: now }); if (id !== undefined) ED.id = id; $('#cp-sc-code').value = v.code; if (v.name) $('#cp-sc-name').value = v.name; setLang(v.lang || 'pine'); change(); gut(); msg('Brought back as an unsaved change. Save keeps it.'); showHistory(false); $('#cp-sc-code').focus(); }
    dlg._offer = async (open, any) => { dlg.querySelector('.pine-kept')?.remove(); if (!K() || ED.dirty) return; const state = ED, d = any ? await K().lastDraft(who, 'charts|') : await K().readDraft(who, 'charts|' + (open || 'new')); if (!d || state !== ED || !dlg.open || d.code === $('#cp-sc-code').value) return; const live = d.s !== 'new' && get(d.s); if (live && live.code === d.code) { void K().draft(who, d.place, null); return; }
      if (ED.dirty) { void K().keep(who, 'draft', d); return; } void K().keep(who, 'draft', d); K().notice($('.code'), d, (q) => bring(q, live ? d.s : null), () => { if (!ED.dirty) void K().draft(who, d.place, null); }); };
    async function showHistory(on) { const el = $('.sc-history'), b = $('[data-sc=history]'); el.hidden = !on; b.setAttribute('aria-expanded', String(on)); if (!on) return; el.textContent = 'Reading…'; const state = ED, L = await K().list(who); if (state !== ED || el.hidden) return;
      const now = $('#cp-sc-code').value, s = ED.id || 'new', live = new Set(list().map((q) => q.id)), KIND = { save: 'Saved', draft: 'Not saved', deleted: 'Deleted' }, seen = new Set(), gone = L.filter((v) => v.s !== 'new' && !live.has(v.s) && !seen.has(v.s) && seen.add(v.s)), mine = L.filter((v) => v.s === s);
      const row = (v, del) => { const d = K().delta(now, v.code), n = v.code.split('\n').length; return `<li><span>${esc(del ? v.name || 'Untitled script' : KIND[v.kind] + ' ' + K().when(v.at))}<small>${del ? 'Deleted ' + K().when(v.at) + ', ' : ''}${n} line${n === 1 ? '' : 's'}${del ? '' : v.code === now ? ', the same as the editor' : `, ${d.add} added and ${d.cut} removed against the editor`}</small></span>${!del && v.code === now ? '' : `<button type="button" data-hb="${v.key}">Bring back</button>`}${del ? `<button type="button" data-hx="${esc(v.s)}">Delete for good</button>` : ''}</li>`; };
      el.innerHTML = `<h4>Versions of this script</h4>${mine.length ? `<ul>${mine.map((v) => row(v)).join('')}</ul>` : '<p>None yet: each save from now on is kept here.</p>'}${gone.length ? `<h4>Deleted scripts</h4><ul>${gone.map((v) => row(v, true)).join('')}</ul>` : ''}<p>The last ${K().EACH} of each script, on this device only. A deleted script stays 30 days.</p>`;
      el.onclick = (e) => { const x = e.target.closest('button'); if (!x) return; if (x.dataset.hx) { void K().forget(who, x.dataset.hx).then(() => showHistory(true)); return; } const v = L.find((q) => String(q.key) === x.dataset.hb); if (v) void bring(v, live.has(v.s) ? undefined : null); }; }
    if (K()) $('[data-sc=history]').addEventListener('click', () => void showHistory($('.sc-history').hidden)); else $('[data-sc=history]').hidden = true; dlg._history = showHistory;
    dlg._cursor=updateCursor;
    ['select','keyup','click'].forEach(ev=>$('#cp-sc-code').addEventListener(ev,updateCursor));
    $('#cp-sc-name').addEventListener('input',change);
    $('#cp-sc-code').addEventListener('input',change);
    $('#cp-sc-code').addEventListener('scroll', gut); $('#cp-sc-code').addEventListener('input', gut);
    $('.gut').addEventListener('click', (ev) => { const sp = ev.target.closest('span'); if (sp) toLine(+sp.textContent); });
    const setLang = (l) => { $('[data-sc=console]').hidden=l!=='pine'; if(l!=='pine')toggleConsole(false); diagnostic(''); ED.lang = l === 'mql' ? 'mql' : l === 'python' ? 'python' : 'pine'; dlg.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === ED.lang))); updateCursor(); };
    const consent = $('[data-sc-consent] input');
    consent.addEventListener('change',()=>{ $('[data-sc=publish-now]').disabled=!consent.checked || !canPublish() || !!ED.loadingLinks || !!ED.publishing; });
    const links=$('[data-sc-publications]'), listStatus=$('[data-sc-list-status]');
    const link=$('[data-sc-publish-link]'), undo=$('[data-sc=revoke]'), copy=$('[data-sc=copy-link]');
    function renderPublications(selected){
      const records=ED.publications||[];
      links.replaceChildren();
      for(const row of records){
        const option=document.createElement('option');
        option.value=row.token;
        const date=new Date(row.publishedAt);
        option.textContent=row.name+(isNaN(date.getTime())?'':' · '+date.toLocaleString())+' · '+row.token.slice(-4);
        links.appendChild(option);
      }
      if(!records.length){const option=document.createElement('option');option.value='';option.textContent='No published links';links.appendChild(option);}
      if(records.some(row=>row.token===selected))links.value=selected;
      links.disabled=!records.length||!!ED.publishing;
      link.value=links.value?linkFor(links.value):'';
      link.hidden=undo.hidden=copy.hidden=!link.value;
      undo.disabled=!!(ED.publishing||ED.loadingLinks);
    }
    function publicationRows(data){
      if(!Array.isArray(data))throw Error('The publication list was not confirmed by the server.');
      return data.filter(row=>{
        if(row?.visibility!=='unlisted'||typeof row.name!=='string')return false;
        try {linkFor(row.token);return true;} catch(e){return false;}
      });
    }
    async function refreshPublications(){
      const session=ED;
      if(!canPublish()||session.loadingLinks||session.publishing)return;
      session.loadingLinks=true;$('[data-sc=publish-now]').disabled=undo.disabled=true;listStatus.textContent='Loading your unlisted links…';
      try{
        const data=await pineApi({action:'pinePublications'});
        if(ED!==session||!dlg.open)return;
        session.publications=publicationRows(data.publications);
        renderPublications(links.value);
        listStatus.textContent=session.publications.length?'':'No unlisted links yet.';
      }catch(e){if(ED===session)listStatus.textContent=String(e.message||e);}
      finally{if(ED===session){session.loadingLinks=false;undo.disabled=!!session.publishing;$('[data-sc=publish-now]').disabled=!consent.checked||!!session.publishing;}}
    }
    links.addEventListener('change',()=>renderPublications(links.value));
    const publisher = async (revoke=false) => {
      const session=ED,panel=$('.sc-publish'),result=$('[data-sc-publish-result]'),publish=$('[data-sc=publish-now]');
      if(!canPublish()||session.publishing||session.loadingLinks||(!revoke&&!consent.checked))return;
      const source=$('#cp-sc-code').value,name=($('#cp-sc-name').value.trim()||'Untitled Pine script').slice(0,40);
      if(!revoke&&(ED.lang!=='pine'||!source.trim()||source.length>MANAGED_SOURCE_LIMIT)){result.textContent='Enter a complete Pine script of up to 20,000 characters.';return;}
      const selected=session.publications?.find(row=>row.token===links.value);
      if(revoke&&(!selected||!confirm('Revoke the selected link for "'+selected.name+'"? Existing copies will not be deleted.')))return;
      ED.publishing=true;publish.disabled=undo.disabled=links.disabled=true;consent.checked=false;
      result.textContent=revoke?'Revoking link…':'Publishing an unlisted copy…';
      try{
        const data=await pineApi(revoke?{action:'pineUnpublish',token:selected.token}:{action:'pinePublish',visibility:'unlisted',name,source});
        if(ED!==session||!dlg.open)return;
        if(revoke){
          if(data.revoked!==true)throw Error('The server did not confirm revocation.');
          session.publications=session.publications.filter(row=>row.token!==selected.token);
          result.textContent='Selected link revoked.';
          renderPublications();
        }
        else {
          const publication=publicationRows([data.publication])[0];
          if(!publication)throw Error('The server did not confirm an unlisted publication.');
          session.publications=[publication,...(session.publications||[]).filter(row=>row.token!==publication.token)];
          renderPublications(publication.token);
          result.textContent='Published an unlisted snapshot. Later edits to your private draft do not change this link.';
          if(!panel.hidden){link.focus();link.select();}
        }
        listStatus.textContent=session.publications.length?'':'No unlisted links yet.';
      }catch(e){if(ED===session)result.textContent=String(e.message||e);}
      finally{if(ED===session){session.publishing=false;renderPublications(links.value);publish.disabled=!consent.checked;}}
    };
    let stop = null;   // where the last check stopped: { line }, or null
    const pyCheck = () => { stop = null; if (!window.CPPY) { msg('The Python runner did not load. Reload the page.', true); return Promise.resolve(null); }
      if (!barsOf() || barsOf().length < 5) { msg('Open a chart with candles first, then check again.', true); return Promise.resolve(null); }
      msg('Running it in Python… the first run loads the runtime (about 10 MB).');
      const bars = barsOf().map((b) => ({ time: b.time, open: b.open, high: b.high, low: b.low, close: b.close }));
      return window.CPPY.run($('#cp-sc-code').value, bars, 'indicator').then((r) => { msg(`It runs: ${r.plots.length} line${r.plots.length === 1 ? '' : 's'}, drawn ${r.overlay ? 'on the price chart' : 'in a pane of its own under the price'}. It runs in your browser only.`); return r; },
        (e) => { const text = String((e && e.message) || e); stop = { line: lineOf(text), text, runner: /^(?:The Python (?:worker|runtime|queue)|Python cancelled)/.test(text) }; msg(text, true, stop.line); return null; }); };
    const check = (stay) => { stop = null;
      // a Pine error is told once, in the console: the line above it only says where to look
      const report=(text,bad,line,error)=>{const pine=ED.lang==='pine',short=pine&&bad;msg(short?`The check stopped${line?' at line '+line:''}. Details below.`:text,bad,line,short);if(pine){diagnostic(text,bad,line,error);if(bad)toggleConsole(true);}};
      if (ED.lang === 'python') { pyCheck(); return null; }
      if (!window.MS_SCRIPT) { report('The indicator engine is still loading. Try again in a moment.', true); return null; }
      if(ED.lang==='pine'&&$('#cp-sc-code').value.length>PINE_EXEC_LIMIT){report('This draft exceeds the current Pine execution budget (1,000,000 characters). You can still save or download the full source.',true);return null;}
      if (!barsOf() || barsOf().length < 5) { report('Open a chart with candles first, then check again.', true); return null; }
      const logs = (r) => { const L = r.logs || []; if (L.length) { const D = $('[data-sc-diagnostic]'); D.textContent += `\n\nLog, the last ${Math.min(30, L.length)} message${L.length === 1 ? '' : 's'}:\n` + L.slice(-30).map((q) => `${new Date(q.time * 1000).toISOString().slice(0, 16).replace('T', ' ')} UTC  ${q.level === 'info' ? '' : q.level + ': '}${q.text}`).join('\n'); toggleConsole(true); } };
      try { const r = run({lang: ED.lang, code: $('#cp-sc-code').value}, barsOf(), secOf(), contextOf()), nl = r.plots.length, nh = r.hlines.length, nd = r.drawings?.length || 0;
        if (r.strategy) { report(`It runs as a strategy: ${r.strategy.trades.length} trade${r.strategy.trades.length === 1 ? '' : 's'} on these candles. Test it from Tools, Strategy tester.`); logs(r); return r; }
        report(`It runs: ${nl} line${nl === 1 ? '' : 's'}${nh ? ` and ${nh} level${nh === 1 ? '' : 's'}` : ''}${nd ? ` · ${nd} drawing${nd === 1 ? '' : 's'}` : ''}, drawn ${r.overlay ? 'on the price chart' : 'in a pane of its own under the price'}.${r.notes && r.notes.length ? ' ' + r.notes.join(' ') : ''}${r.alertDefs || (r.historicalAlerts || []).length ? ' It has alerts: switch them on in Alerts once it is on the chart.' : ''}`); logs(r); return r; }
      catch (e) { report('AureumDesk compatibility check: '+String((e && e.message) || e)+'. Save keeps your original code.', true, e && e.line, e); stop = { line: e && e.line }; if (e && e.line && !stay) toLine(e.line);
        return null; } };
    $('#cp-sc-file').addEventListener('change',async (ev)=>{
      const input=ev.currentTarget,file=input.files?.[0];input.value='';
      if(!file)return;
      const current=ED,editor=$('#cp-sc-code'),before=editor.value;
      if(current.dirty&&before.trim()&&!await (window.msConfirm?window.msConfirm('Replace the unsaved editor text with this file?',{title:'Open source file',ok:'Replace'}):Promise.resolve(confirm('Replace the unsaved editor text?'))))return;
      try{
        const code=await file.text();
        if(ED!==current||!dlg.open||editor.value!==before)return;
        if(!code.length){msg('The selected file is empty. The original remains intact.',true);return;}
        if(/\.pine$/i.test(file.name))setLang('pine');else if(/\.py$/i.test(file.name))setLang('python');else if(/\.mq[45]$/i.test(file.name))setLang('mql');
        editor.value=code;editor.scrollTop=0;change();msg('Full source opened locally. Nothing was sent or executed.');
      }catch{msg('The browser could not open this file. The original remains intact.',true);}
    });
    // the two menus: More, and My scripts (drawn when it opens)
    const MENU = { more: '.sc-more', files: '.sc-files' };
    const menu = (k, on, back) => { const m = $(MENU[k]), b = $(`[data-sc=${k}]`); if (m.hidden === !on) return; if (on) for (const o in MENU) if (o !== k) menu(o, false); if (on && k === 'files') drawFiles(m); m.hidden = !on; b.setAttribute('aria-expanded', String(on)); if (on) (m.querySelector('[aria-current]') || m.querySelector('button')).focus(); else if (back) b.focus(); };
    function drawFiles(m) { const L = list().sort((a, b) => (b.at || 0) - (a.at || 0)), kind = { pine: 'Pine', mql: 'MetaTrader', python: 'Python' };
      m.innerHTML = `<button type="button" data-new="">New script</button><button type="button" data-new="copy"${$('#cp-sc-code').value.trim() ? '' : ' disabled'}>Make a copy</button><hr>${L.length ? L.map((q) => { const n = q.code.split('\n').length; return `<button type="button" data-file="${esc(q.id)}"${q.id === ED.id ? ' aria-current="true"' : ''}><b>${esc(q.name)}</b><small>${kind[q.lang] || 'Pine'}, ${n} line${n === 1 ? '' : 's'}${q.at && K() ? ', saved ' + K().when(q.at) : ''}${q.ran ? ', the chart keeps an older version' : ''}</small></button>`; }).join('') : '<p>No saved scripts yet.</p>'}<p>${L.length} of ${MAX} saved on this device.</p>`; }
    // another script in the same window: unsaved code stays kept (assets/pine-keep.js) and is offered when its script is opened again
    async function swapTo(id, copy) { const o = ED, name = $('#cp-sc-name').value.trim(), code = $('#cp-sc-code').value, lang = o.lang; if (id && id === o.id) return;
      if (o.dirty && !copy && code.trim() && !K() && !await (window.msConfirm ? window.msConfirm('Your unsaved changes would be lost.', { title: 'Open another script', ok: 'Open it', danger: true }) : Promise.resolve(confirm('Your unsaved changes would be lost. Go on?')))) return; if (ED !== o) return;
      edit(id || null, o.bars, o.done, o.baseSec, { context: o.context, anchor: o.modal ? null : o.anchor }); if (copy) { $('#cp-sc-name').value = `${(name || 'Untitled script').slice(0, 35)} copy`; $('#cp-sc-code').value = code; setLang(lang); change(); gut(); dlg._help?.help(); } }
    document.addEventListener('pointerdown', (ev) => { for (const k in MENU) if (!ev.target.closest?.(`${MENU[k]}, [data-sc=${k}]`)) menu(k, false); });
    for (const k in MENU) $(MENU[k]).addEventListener('keydown', (ev) => { const L = [...$(MENU[k]).querySelectorAll('button:not([hidden], :disabled)')], i = L.indexOf(document.activeElement), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: L.length - 1 }[ev.key];
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); menu(k, false, true); } else if (to !== undefined) { ev.preventDefault(); L[(to + L.length) % L.length].focus(); } else if (ev.key === 'Tab') menu(k, false, true); });
    dlg.addEventListener('click', (ev) => { const t = ev.target.closest('button'); if (!t) return;
      if (MENU[t.dataset.sc]) { menu(t.dataset.sc, $(MENU[t.dataset.sc]).hidden, true); return; } if (t.closest('.sc-more')) menu('more', false, true);
      if (t.closest('.sc-files')) { menu('files', false, true); void swapTo(t.dataset.file, t.dataset.new === 'copy'); return; }
      if (t.dataset.sc === 'about') { $('.how').hidden = !$('.how').hidden; return; }
      if (t.dataset.lang) { setLang(t.dataset.lang); change(); return; }
      const a = t.dataset.sc; if (a === 'x') { close(); return; }
      if (a === 'console') { toggleConsole($('#cp-sc-console').hidden); return; }
      if (a === 'publish' || a === 'publisher-close') {
        const panel=$('.sc-publish'); panel.hidden=a!=='publish';
        if(!panel.hidden){
          const allow=canPublish()&&ED.lang==='pine';
          $('[data-sc-publish-info]').textContent = allow ? 'Author: '+author+'. Visibility: unlisted link. Publishing makes a separate, read-only snapshot of your Pine source.' : 'Unlisted Pine publishing requires an authorised signed-in account. Your draft is still private.';
          $('[data-sc-consent]').hidden=$('[data-sc=publish-now]').hidden=!allow;
          $('.sc-published').hidden=!canPublish();
          if(canPublish()){renderPublications(links.value);void refreshPublications();}
          consent.checked=false;$('[data-sc=publish-now]').disabled=true;
          $('[data-sc=publisher-close]').focus();
        }
        else $('[data-sc=more]').focus();
        return;
      }
      if(a==='refresh-links'){void refreshPublications();return;}
      if(a==='copy-link'){
        if(!link.value)return;
        link.focus();link.select();
        const result=$('[data-sc-publish-result]');
        if(navigator.clipboard?.writeText)navigator.clipboard.writeText(link.value).then(()=>{result.textContent='Link copied.';},()=>{result.textContent='Link selected. Copy it with your keyboard.';});
        else result.textContent='Link selected. Copy it with your keyboard.';
        return;
      }
      if (a === 'publish-now' || a === 'revoke') { void publisher(a === 'revoke'); return; }
      if (a === 'go') { toLine(+t.dataset.ln); return; }
      if(a==='repair'){void repairPineDraft();return;}
      if(a==='apply-repair'){applyPineRepair();return;}
      if(a==='undo-repair'){
        const undo=ED.repairUndo,code=$('#cp-sc-code');
        if(undo&&undo.actor===account&&undo.personal===who&&code.value===undo.code){
          code.value=undo.original;change();msg('Original source restored. Nothing was saved or run.');code.focus();
        }
        return;
      }
      if(a==='discard-repair'){hideRepairPreview();$('[data-sc-repair-status]').textContent='Proposal discarded. Your original is unchanged.';return;}
      if (a === 'ex') { const ta = $('#cp-sc-code'), ex = (window.MS_SCRIPT && window.MS_SCRIPT.EXAMPLES) || {}, cur = ta.value.trim();
        // round 19: the example replaced the code at once, and code typed for an hour was gone; it now asks when there is code of one's own
        const put = () => { ta.value = ED.lang === 'python' ? PY_EX : ex[ED.lang] || ''; ta.scrollTop = 0; change(); };
        if (!cur || cur === PY_EX.trim() || Object.values(ex).some((x) => String(x).trim() === cur)) { put(); return; }
        (window.msConfirm ? window.msConfirm('Replace your code with the example? Your code is not kept.', { title: 'Load an example', ok: 'Replace', danger: true }) : Promise.resolve(confirm('Replace your code with the example?'))).then((ok) => { if (ok) put(); });
        return; }
      if (a === 'exs') { const ta = $('#cp-sc-code'), E = (window.MS_SCRIPT && window.MS_SCRIPT.STRATEGY_EXAMPLE) || {}, cur = ta.value.trim();
        const put = () => { ta.value = E[ED.lang] || E.pine || ''; ta.scrollTop = 0; if (!$('#cp-sc-name').value.trim()) $('#cp-sc-name').value = 'EMA cross strategy'; change(); msg('A strategy: it places no order. Run it from Tools, Strategy tester.'); gut(); };
        if (!cur) { put(); return; } (window.msConfirm ? window.msConfirm('Replace your code with the strategy example? Your code is not kept.', { title: 'Load an example', ok: 'Replace', danger: true }) : Promise.resolve(confirm('Replace your code with the example?'))).then((ok) => { if (ok) put(); }); return; }
      if(a==='import'){$('#cp-sc-file').click();return;}
      if(a==='download'){
        const code=$('#cp-sc-code').value;
        if(!code.length){msg('There is no source to download.',true);return;}
        const name=$('#cp-sc-name').value.trim().replace(/[^a-z0-9_-]+/gi,'-').slice(0,60)||'aureum-script';
        const url=URL.createObjectURL(new Blob([code],{type:'text/plain;charset=utf-8'}));
        const link=document.createElement('a');link.href=url;link.download=name+({pine:'.pine',python:'.py',mql:'.mq5'}[ED.lang]||'.txt');
        link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);msg('Full source downloaded. Nothing was sent to the server.');return;
      }
      if (a === 'run') { if (ED.lang !== 'pine') { check(); return; } const state = ED; void stock($('#cp-sc-code').value).then(() => { if (ED === state && dlg.open) check(); }); return; }
      if(a==='astraea'){
        const code=$('#cp-sc-code').value; if(ED.lang!=='pine'||!code.trim()){msg('Astraea tests Pine scripts. Write or open one first.',true);return;}
        if(!K()?.hand(who,{id:ED.id||'',name:$('#cp-sc-name').value.trim(),code})){msg('The browser has no room to hand the script over. Use More, Download source, then Open a file in Astraea.',true);return;}
        window.open('/tester#pine-from-charts','_blank','noopener'); msg('Opened in Astraea, in a new tab. This copy stays as it is.'); return;
      }
      if(a==='account'){
        if(!['macro','owner','fred'].includes(account)||ED.lang!=='pine')return;
        const code=$('#cp-sc-code').value;
        const budget=96*1024;if(code.length>budget||new TextEncoder().encode(JSON.stringify({source:code})).byteLength>budget){msg('Private account saves use a 96 KiB encoded-size budget. Save locally or download the full source.',true);return;}
        if(!code.trim()||!/^\s*(?:strategy|indicator|study)\s*\(/m.test(code)){msg('Enter a complete Pine script.',true);return;}
        const title=code.match(/\b(?:strategy|indicator|study)\s*\(\s*["']([^"']+)["']/);
        const name=($('#cp-sc-name').value.trim()||title?.[1]||'Pine strategy').slice(0,60);
        if(!confirm('Save a new private account script named '+name+'? This preserves the source without executing it.'))return;
        t.disabled=true;msg('Saving to your private account…');
        fetch('/api/tester',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'pineSave',name,source:code})})
        .then(async response=>{const data=await response.json();if(!response.ok)throw Error(data.error||'Account save failed.');msg('Saved '+data.revisions[0].name+' v'+data.revisions[0].revision+'. Open Astraea Pine history or refresh X Charts strategy library. Compatibility not checked.');})
        .catch(e=>msg(e.message,true)).finally(()=>{t.disabled=false;});
        return;
      }
      if (a === 'source' || a === 'save' || a === 'add') { void saveDraft(a === 'add', t); return; }
    });
    async function saveDraft(add, control) {
      const state=ED, code=$('#cp-sc-code').value, inputName=$('#cp-sc-name').value.trim(), lang=ED.lang;
      if(!code.trim()){msg('Enter source code to save.',true);return;}
      if(!supportsLocalSource(lang,code)){msg('This language uses a 20,000-character local limit. More, Download source keeps the full draft.',true);return;}
      if(lang==='pine'){await stock(code);if(state!==ED||!dlg.open||code!==$('#cp-sc-code').value)return;}
      let r = null, broken = null; const live = !add && isOn();
      // Save on a script that is on the chart: the chart follows, or keeps the last version that ran
      if(live && lang!=='python'){ r = check(true); if(!r) broken = stop; }
      if(add){
        control.disabled=true;
        try { r = lang==='python' ? await pyCheck() : check(); }
        finally { control.disabled=false; }
        if(!r||state!==ED||!dlg.open||code!==$('#cp-sc-code').value||lang!==ED.lang)return;
      }
      const L=list().slice(),id=ED.id||'s'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),k=L.findIndex(x=>x.id===id);
      if(k<0&&L.length>=MAX){msg('Script library full. Delete one first.',true);return;}
      const title=code.match(/\b(?:strategy|indicator|study)\s*\(\s*["']([^"']+)["']/);
      const before=L[k];
      const rec={id,name:(inputName||r?.name||title?.[1]||'Untitled script').slice(0,40),lang,code,osc:r?oscOf(r):L[k]?.osc||false,at:Date.now(),sourceOnly:!r};
      if((broken || live && lang==='python') && before && before.lang===lang){ const ran=before.ran||before.code; if(ran!==code&&ran.length<=200000) rec.ran=ran; }
      if(k>=0)L[k]=rec;else L.push(rec);
      if(!save(L,true)&&!(rec.ran&&delete rec.ran&&save(L,true))){msg('The browser could not save this script. Your draft is still open. Use More, Download source before closing the page.',true);return;}
      if(K()){const from='charts|'+(ED.id||'new');clearTimeout(keepT);dlg.querySelector('.pine-kept')?.remove();void (async()=>{if(before&&before.code!==code)await K().keep(who,'save',{...before,s:id});await K().keep(who,'save',{...rec,s:id});await K().draft(who,from,null);if(!$('.sc-history').hidden)await showHistory(true);})();}
      ED.id=id; ED.dirty=false; updateCursor(); $('#cp-sc-name').value=rec.name;
      if(live && lang==='python'){   // saved at once; the chart keeps the last version until this one has run
        const r2=await pyCheck(), bad=!r2&&stop&&!stop.runner?stop:null, now=get(id), here=state===ED&&dlg.open; if(!now||now.at!==rec.at)return;
        if(bad&&now.ran){ if(here)msg(`Saved. The new code stops${bad.line?` at line ${bad.line}`:''}, so the chart keeps the last version that ran. ${bad.text}`,true,bad.line); return; }
        const {ran,...rest}=now, next={...rest,osc:r2?!r2.overlay:now.osc,sourceOnly:!r2,at:Date.now()}; save(list().map(q=>q.id===id?next:q));
        const ok=state.done?.(next)!==false; if(r2&&here)msg(ok?'Saved, and the chart is updated.':'Saved, but there is no room on the chart.',!ok); return; }
      if(live){ const at=broken?.line?` at line ${broken.line}`:'';
        if(broken){ msg(`Saved. The new code stops${at}, so ${rec.ran?'the chart keeps the last version that ran':'the chart cannot draw it'}.`,true); window.CPS.redraw?.(id); return; }
        if(r){ const ok=ED.done?.(rec)!==false; msg(ok?'Saved, and the chart is updated.':'Saved, but there is no room on the chart.',!ok); return; } window.CPS.redraw?.(id); }
      if(!add){msg('Saved privately on this device. Compatibility not checked.');return;}
      const had=isOn();
      if(ED.done?.(rec)===false){msg('Script saved, but there is no room on the chart.',true);return;}
      msg(r.strategy?`Saved and ${had?'updated on':'added to'} the charts. Markers are simulated; no live orders.`:`Saved and ${had?'updated on':'added to'} the charts.`); addName();
      if(ED.modal) close();
    }
    dlg.addEventListener('keydown', (ev) => {
      const ta=ev.target;
      if(ev.key==='Escape'&&!ED.modal){ev.stopPropagation();ev.preventDefault();if(!$('.sc-publish').hidden){$('.sc-publish').hidden=true;$('[data-sc=more]').focus();}else close();return;}
      if((ev.metaKey||ev.ctrlKey)&&ev.key.toLowerCase()==='s'){
        ev.preventDefault();ev.stopPropagation();void saveDraft(false,$('[data-sc=save]'));return;
      }
      if(!ta||ta.id!=='cp-sc-code'||ev.key!=='Tab'||ev.shiftKey||ev.ctrlKey||ev.metaKey||ev.altKey)return;
      ev.preventDefault();const a0=ta.selectionStart,b0=ta.selectionEnd;
      ta.setRangeText('    ',a0,b0,'end'); change();
    });
    dlg.addEventListener('input', (ev) => { const ta = ev.target; if (ta && ta.id === 'cp-sc-code' && window.MS_SCRIPT && !ED.id && ED.lang !== 'python' && !/^\s*def\s+\w+\s*\(/m.test(ta.value) && ta.value.length > 40) { const g = window.MS_SCRIPT.guess(ta.value); if (g !== ED.lang) setLang(g); } });
    if (window.PineHelp && $('#cp-sc-code').after) dlg._help = window.PineHelp.attach($('#cp-sc-code'), $('.code'), () => ED.lang === 'pine', (src) => window.AstraeaHTF?.writingFault?.(src, window.MS_SCRIPT, contextOf()));   // suggestions and the help line (assets/pine-help.js)
    if (dlg._help) $('[data-sc=find]').addEventListener('click', () => dlg._help.find()); else $('[data-sc=find]').hidden = true;
    dlg._setLang = setLang; dlg._msg = msg; dlg._resetConsole = () => { toggleConsole(false); diagnostic(''); }; dlg._gut = gut; addEventListener('resize', () => { if (dlg.open) { gut.k = ''; gut(); } });
  }
  const lineOf = (text) => { const m = [...String(text).matchAll(/\bline (\d+)/g)].pop(); return m ? +m[1] : 0; };
  // opened from a script that stopped on the chart: what it said, and the caret on the line (the chart may draw an older version: no line then)
  function stopped(text) { const n = drawn(ED.id)?.ran ? 0 : lineOf(text); dlg._msg('On this chart the script stops: ' + text, true, n); if (n) dlg._line(n); }
  function edit(id, bars, done, baseSec, options={}) {
    if (!dlg) build();
    if (options.stopped && dlg.open && ED.id === id) { stopped(options.stopped); return; }
    if(dlg.open) dlg._close();
    const q = id ? get(id) : options.retain ? lastDraft : null;
    ED = { id: q?.id || null, lang: q?.lang || 'pine', bars: bars || [], done, baseSec, context:options.context,modal: !options.anchor, anchor:options.anchor || document.activeElement, dirty:!!q?.dirty };
    dlg.querySelector('#cp-sc-name').value = q?.name || '';
    const textarea=dlg.querySelector('#cp-sc-code'); textarea.value=q?.code||'';textarea.scrollTop=0;textarea.scrollLeft=0;textarea.setSelectionRange(0,0);dlg._help?.help();
    dlg._setLang(ED.lang);dlg._msg('');dlg._resetConsole();
    dlg.querySelector('#cp-sc-h').textContent = 'Pine Editor';for(const b of ['account','astraea'])dlg.querySelector(`[data-sc=${b}]`).hidden=!['macro','owner','fred'].includes(account);
    dlg.querySelector('.sc-publish').hidden=true;
    dlg.querySelector('[data-sc-publish-result]').textContent='';
    dlg.querySelector('[data-sc-publish-link]').hidden=true;
    dlg.querySelector('[data-sc=revoke]').hidden=true;
    dlg.querySelector('[data-sc-list-status]').textContent='';
    document.getElementById('cp-b-pine')?.setAttribute('aria-expanded','true');
    dlg._open(); dlg._fit(); dlg._gut.k='';dlg._gut();dlg._cursor();
    if (!matchMedia('(pointer: coarse)').matches) textarea.focus();
    if (options.stopped) stopped(options.stopped);
    void dlg._history(false); void dlg._offer(ED.id, !id && options.retain && !q);
  }
  function del(id, requireDisk = false) {
    const q = get(id), owner = who, keep = K();
    const persisted = save(list().filter(x => x.id !== id), requireDisk);
    if (requireDisk && !persisted) return false;
    if (q && keep) void keep.keep(owner, 'deleted', { ...q, s: id, at: Date.now() })
      .then(() => keep.draft(owner, 'charts|' + id, null)).catch(() => {});
    return true;
  }
  let viewer=null, openedHash='';
  async function viewPublication(){
    const match=/^#pine-published=([omf]\.[A-Za-z0-9_-]{24}\.[A-Za-z0-9_-]{22})$/.exec(location.hash);
    if(!match){openedHash='';viewer?.close();return;}
    if(openedHash===match[1])return;
    openedHash=match[1];
    if(!viewer){
      viewer=document.createElement('dialog');viewer.className='cp-sc sc-public-view';viewer.setAttribute('aria-labelledby','cp-sc-view-title');
      viewer.innerHTML='<div class="cp-sc-c"><div class="cp-sc-top"><h3 id="cp-sc-view-title">Shared Pine script</h3><button type="button" class="x" aria-label="Close">×</button></div><p role="status">Loading the unlisted snapshot…</p><pre hidden></pre><button type="button" data-copy hidden>Select source to copy</button></div>';
      viewer.querySelector('.x').onclick=()=>viewer.close();
      viewer.querySelector('[data-copy]').onclick=()=>{const range=document.createRange(),selection=getSelection();range.selectNodeContents(viewer.querySelector('pre'));selection.removeAllRanges();selection.addRange(range);};
      document.body.appendChild(viewer);
    }
    const token=match[1], title=viewer.querySelector('h3'), status=viewer.querySelector('p'),pre=viewer.querySelector('pre'),copy=viewer.querySelector('[data-copy]');
    title.textContent='Shared Pine script';status.textContent='Loading the unlisted snapshot…';pre.hidden=copy.hidden=true;pre.textContent='';
    if(!viewer.open)viewer.showModal();
    try{
      const data=await pineApi({action:'pinePublicationRead',token}),record=data.publication;
      if(openedHash!==token||!viewer.open)return;
      if(record?.token!==token||record.visibility!=='unlisted'||typeof record.source!=='string')throw Error('This link did not return a confirmed Pine snapshot.');
      title.textContent=String(record.name||'Shared Pine script');status.textContent='Unlisted · Read-only. Nothing has been added to the chart or run.';
      pre.textContent=record.source;pre.hidden=copy.hidden=false;
    }catch(e){if(openedHash===token)status.textContent=String(e.message||e);}
  }
  if(typeof location!=='undefined'&&typeof addEventListener==='function'){
    if(location.hash)void viewPublication();
    addEventListener('hashchange',()=>void viewPublication());
  }
  const pyError = (id) => pyErr.get(id) || '';
  // a script written by Saturn's planner: the same code is used again, a full library is said; the member can open and edit it like any other
  function put(name, code) { const L = list(), old = L.find((q) => q.lang === 'pine' && q.code === code); if (old) return { id: old.id, own: false }; if (L.length >= MAX) return null;
    const rec = { id: 's' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), name: String(name).slice(0, 40), lang: 'pine', code, osc: false, at: Date.now() }; save(L.concat(rec)); return get(rec.id) ? { id: rec.id, own: true } : null; }
  window.CPS = { put, rows, libraries, stock, setAccount(u,name){if(account!==String(u||''))resetPython();account=String(u||'');author=String(name||'');}, isOpen:()=>Boolean(dlg?.open),requestClose:()=>dlg?._close(), pyError, preparePython, pyStamp: () => pyGen, drawn, paneOf, lineOf, setWho(w) { const n = String(w || 'guest'); if (n !== who) { dlg?._close();lastDraft=null;resetPython();who = n; mem = null; cache.clear(); } }, list, get, calc, inputs, zones, pyInputs, pyCode, error: (B,id,over,sec,ctx) => res(B,id,over,sec,ctx)?.error || '', edit, del, esc };
})();
