/* Runs a Python strategy or indicator in the worker (assets/py-worker.js) and returns one signal per candle (16 Dec 2026).
   window.CPPY.run(code, bars) -> Promise<number[]> (1, -1 or 0 for each candle). Rejects with a short reason: the script's own error,
   a wrong count of values, or a run past the time limit (the worker is then stopped and started again next time). Candles are copied into the worker. This is a trusted-code runner, not a security sandbox. */
(function (root) {
  'use strict';
  var LIMIT = 15000, MAX_CODE = 20000, MAX_BARS = 100000, MAX_PLOTS = 8, W = null, seq = 0, pend = new Map();
  function fail(msg) { pend.forEach(function (p) { clearTimeout(p.t); p.no(new Error(msg)); }); pend.clear(); }
  function worker() {
    if (W) return W;
    W = new Worker('/assets/py-worker.js', { type: 'module' });
    W.onmessage = function (e) {
      var d = e.data || {}, p = pend.get(d.id); if (!p) return;
      pend.delete(d.id); clearTimeout(p.t);
      if (d.ok) p.ok(d); else p.no(new Error(d.error || 'The script failed.'));
    };
    W.onerror = function () { try { W.terminate(); } catch (x) {} W = null; fail('The Python runtime could not start. Check the connection and try again.'); };
    return W;
  }
  // mode 'signals' (default): one value per candle; mode 'indicator': { plots: [{ title, values, hist, color }], overlay }, each plot one value a candle
  function run(code, bars, mode) {
    if (!Array.isArray(bars) || bars.length < 2) return Promise.reject(new Error('No candles to run the script on.'));
    if (bars.length > MAX_BARS) return Promise.reject(new Error('Python supports at most '+MAX_BARS+' candles per run.'));
    if (typeof code !== 'string' || code.length > MAX_CODE) return Promise.reject(new Error('Python source must be text of at most '+MAX_CODE+' characters.'));
    if (!String(code || '').trim()) return Promise.reject(new Error('Write the script first.'));
    return new Promise(function (ok, no) {
      var id = ++seq, t = setTimeout(function () {
        if (W) { try { W.terminate(); } catch (x) {} W = null; } fail('The script ran past ' + Math.round(LIMIT / 1000) + ' seconds and was stopped. Look for a loop that never ends.');
      }, LIMIT);
      pend.set(id, { ok: function (d) {
        if (mode === 'indicator') {
          var P = Array.isArray(d.plots) ? d.plots : null; if (!P || P.length > MAX_PLOTS) return no(new Error('indicator must return {"plots": [...]}.'));
          for (var i = 0; i < P.length; i++) if (!P[i] || !Array.isArray(P[i].values) || P[i].values.length !== bars.length || !P[i].values.every(function(v){return v===null || (typeof v==='number' && Number.isFinite(v));})) return no(new Error('Each plot needs one value per candle: "' + String((P[i] && P[i].title) || 'Line').slice(0, 40) + '" gave ' + (P[i] && Array.isArray(P[i].values) ? P[i].values.length : 'no list') + ' for ' + bars.length + ' candles.'));
          return ok({ plots: P, overlay: d.overlay !== false });
        }
        var vals = d.values;
        if (!Array.isArray(vals) || vals.length !== bars.length) return no(new Error('signals must return one value per candle: it gave ' + (Array.isArray(vals) ? vals.length : 'no list') + ' for ' + bars.length + ' candles.'));
        if (!vals.every(function (v) { return v === -1 || v === 0 || v === 1; })) return no(new Error('Signals must be -1, 0 or 1.'));
        ok(vals);
      }, no: no, t: t });
      try { worker().postMessage({ id: id, code: String(code), bars: bars, mode: mode === 'indicator' ? 'indicator' : 'signals' }); } catch (x) { clearTimeout(t); pend.delete(id); no(new Error('The Python runtime could not start.')); }
    });
  }
  root.CPPY = { run: run, limit: LIMIT };
})(window);
