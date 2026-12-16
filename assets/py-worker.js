/* Python indicators and strategies, run in the browser (16 Dec 2026, owner: "Python in the browser first"). A Web Worker, so a loop that
   never ends stops the worker and not the page. Pyodide (CPython for WebAssembly) is loaded from jsDelivr at a pinned version the first
   time a Python script runs; it is not loaded on any other page visit. The script's own code runs in this worker only, without DOM access. Same-origin network access may still be possible: run only trusted code. Contract: the script defines signals(bars); bars is a list of dicts with time,
   open, high, low, close (oldest first); signals returns one value per candle: 1 buy, -1 sell, 0 nothing (read on the candle's close). */
import { loadPyodide } from 'https://cdn.jsdelivr.net/npm/pyodide@314.0.8/pyodide.mjs';
const INDEX = 'https://cdn.jsdelivr.net/npm/pyodide@314.0.8/';
// the harness: runs the user's code in its own namespace, calls signals on the bars, returns the values as JSON text
const HARNESS = [
  'import json, math, itertools',
  '_ns = {}',
  'exec(_USER_CODE, _ns)',
  '_bars = json.loads(_BARS_JSON)',
  "if _MODE == 'indicator':",
  "    _f = _ns.get('indicator')",
  "    if not callable(_f):",
  "        raise ValueError('Define indicator(bars) that returns {\"plots\": [{\"title\": ..., \"values\": [...]}]}.')",
  '    _r = _f(_bars)',
  '    _plots = []',
  "    if not isinstance(_r, dict) or not isinstance(_r.get('plots'), (list, tuple)) or len(_r['plots']) > 8:",
  "        raise ValueError('Return a dictionary containing at most eight plots.')",
  "    for _p in (_r.get('plots', []) if isinstance(_r, dict) else []):",
  "        _vals = []",
  "        for _v in itertools.islice(_p['values'], len(_bars) + 1):",
  "            _vals.append(None if _v is None else (float(_v) if math.isfinite(float(_v)) else None))",
  "        if len(_vals) != len(_bars):",
  "            raise ValueError('Each plot must return exactly one value per candle.')",
  "        _plots.append({'title': str(_p.get('title', 'Line'))[:40], 'values': _vals, 'hist': bool(_p.get('hist', False)), 'color': _p.get('color')})",
  '    _result = json.dumps({"plots": _plots, "overlay": bool(_r.get("overlay", True)) if isinstance(_r, dict) else True})',
  'else:',
  "    _f = _ns.get('signals')",
  "    if not callable(_f):",
  "        raise ValueError('Define a function signals(bars) that returns one value per candle.')",
  '    _out = list(itertools.islice(_f(_bars), len(_bars) + 1))',
  '    if len(_out) != len(_bars):',
  "        raise ValueError('Return exactly one signal per candle.')",
  '    if any(type(v) not in (int, float) or v not in (-1, 0, 1) for v in _out):',
  '        raise ValueError("Signals must be -1, 0 or 1.")',
  '    _result = json.dumps(_out)',
  '_result',
].join('\n');
let runtime = null;
self.onmessage = async (e) => {
  const d = e.data || {};
  let py = null;
  try {
    if (typeof d.code !== 'string' || d.code.length > 20000 || !Array.isArray(d.bars) || d.bars.length < 2 || d.bars.length > 100000) throw new Error('Python input exceeds runtime limits.');
    if (!runtime) runtime = loadPyodide({ indexURL: INDEX }).catch((err) => { runtime = null; throw err; });
    py = await runtime;
    py.globals.set('_USER_CODE', String(d.code || ''));
    py.globals.set('_BARS_JSON', JSON.stringify(Array.isArray(d.bars) ? d.bars : []));
    py.globals.set('_MODE', d.mode === 'indicator' ? 'indicator' : 'signals');
    const text = await py.runPythonAsync(HARNESS);
    const got = JSON.parse(String(text));
    self.postMessage({ id: d.id, ok: true, values: Array.isArray(got) ? got : null, plots: got && got.plots ? got.plots : null, overlay: got && got.overlay === false ? false : true });
  } catch (err) {
    const lines = String((err && err.message) || err || 'The script failed.').split('\n').map((x) => x.trim()).filter(Boolean);
    self.postMessage({ id: d.id, ok: false, error: lines.slice(-2).join(' ').slice(0, 400) });
  }
};
