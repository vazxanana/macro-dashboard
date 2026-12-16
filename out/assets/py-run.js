/* Runs a Python strategy or indicator in the worker (assets/py-worker.js) and returns one signal per candle (16 Dec 2026).
   window.CPPY.run(code, bars) -> Promise<number[]> (1, -1 or 0 for each candle). Rejects with a short reason: the script's own error,
   a wrong count of values, or a run past the time limit (the worker is then stopped and started again next time). Nothing is sent
   anywhere: the candles are copied into the worker and the answer comes back. */
(function (root) {
  'use strict';
  var LIMIT = 15000, W = null, seq = 0, pend = new Map();
  function fail(msg) { pend.forEach(function (p) { clearTimeout(p.t); p.no(new Error(msg)); }); pend.clear(); }
  function worker() {
    if (W) return W;
    W = new Worker('/assets/py-worker.js', { type: 'module' });
    W.onmessage = function (e) {
      var d = e.data || {}, p = pend.get(d.id); if (!p) return;
      pend.delete(d.id); clearTimeout(p.t);
      if (d.ok) p.ok(d.values); else p.no(new Error(d.error || 'The script failed.'));
    };
    W.onerror = function () { try { W.terminate(); } catch (x) {} W = null; fail('The Python runtime could not start. Check the connection and try again.'); };
    return W;
  }
  function run(code, bars) {
    if (!Array.isArray(bars) || bars.length < 2) return Promise.reject(new Error('No candles to run the script on.'));
    if (!String(code || '').trim()) return Promise.reject(new Error('Write the script first.'));
    return new Promise(function (ok, no) {
      var id = ++seq, t = setTimeout(function () {
        pend.delete(id); if (W) { try { W.terminate(); } catch (x) {} W = null; } fail('The script ran past ' + Math.round(LIMIT / 1000) + ' seconds and was stopped. Look for a loop that never ends.');
      }, LIMIT);
      pend.set(id, { ok: function (vals) {
        if (!Array.isArray(vals) || vals.length !== bars.length) return no(new Error('signals must return one value per candle: it gave ' + (Array.isArray(vals) ? vals.length : 'no list') + ' for ' + bars.length + ' candles.'));
        ok(vals.map(function (v) { return v > 0 ? 1 : v < 0 ? -1 : 0; }));
      }, no: no, t: t });
      try { worker().postMessage({ id: id, code: String(code), bars: bars }); } catch (x) { clearTimeout(t); pend.delete(id); no(new Error('The Python runtime could not start.')); }
    });
  }
  root.CPPY = { run: run, limit: LIMIT };
})(window);
