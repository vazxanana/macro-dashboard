/* Pyodide runs only reviewed Python in this same-origin Worker. A Worker keeps
   the UI responsive; it is not isolation for untrusted scripts. */
import { loadPyodide } from 'https://cdn.jsdelivr.net/npm/pyodide@314.0.8/pyodide.mjs';
const INDEX = 'https://cdn.jsdelivr.net/npm/pyodide@314.0.8/';
const HARNESS = [
  'import json, math',
  'from itertools import islice',
  '_ns = {}',
  'exec(_USER_CODE, _ns)',
  '_bars = json.loads(_BARS_JSON)',
  '_n = len(_bars)',
  "if _MODE == 'indicator':",
  "    _f = _ns.get('indicator')",
  "    if not callable(_f):",
  "        raise ValueError('Define indicator(bars) that returns one plot value per candle.')",
  '    _r = _f(_bars)',
  "    if not isinstance(_r, dict) or 'plots' not in _r:",
  "        raise ValueError('The indicator must return a dictionary of plots.')",
  "    _limit = min(16, 200000 // _n)",
  "    _source = list(islice(iter(_r['plots']), _limit + 1))",
  "    if len(_source) > _limit:",
  "        raise ValueError('The indicator returned too many plots or values.')",
  '    _plots = []',
  '    for _p in _source:',
  "        if not isinstance(_p, dict) or 'values' not in _p:",
  "            raise ValueError('A plot must include its values.')",
  "        _raw = list(islice(iter(_p['values']), _n + 1))",
  '        if len(_raw) != _n:',
  "            raise ValueError('Each plot needs one value per candle.')",
  '        _vals = []',
  '        for _v in _raw:',
  '            if _v is None:',
  '                _vals.append(None)',
  '            elif type(_v) in (int, float):',
  '                _val = float(_v)',
  '                if math.isinf(_val):',
  "                    raise ValueError('Plot values must be finite numbers or null.')",
  '                _vals.append(None if math.isnan(_val) else _val)',
  '            else:',
  "                raise ValueError('Plot values must be finite numbers or null.')",
  "        _color = _p.get('color')",
  "        _plots.append({'title': str(_p.get('title', 'Line'))[:40], 'values': _vals, 'hist': bool(_p.get('hist', False)), 'color': _color[:7] if isinstance(_color, str) and len(_color) == 7 else None})",
  "    _result = json.dumps({'plots': _plots, 'overlay': bool(_r.get('overlay', True))}, allow_nan=False)",
  'else:',
  "    _f = _ns.get('signals')",
  "    if not callable(_f):",
  "        raise ValueError('Define a function signals(bars) that returns one value per candle.')",
  "    _out = list(islice(iter(_f(_bars)), _n + 1))",
  '    if len(_out) != _n:',
  "        raise ValueError('signals must return one value per candle.')",
  '    if any(type(v) not in (int, float) or v not in (-1, 0, 1) for v in _out):',
  '        raise ValueError("Signals must be -1, 0 or 1.")',
  '    _result = json.dumps(_out, allow_nan=False)',
  '_result',
].join('\n');
let runtime = null;
let busy = false;
self.onmessage = async (e) => {
  const d = e.data || {};
  if (busy) { self.postMessage({ id: d.id, ok: false, error: 'The Python worker is busy.' }); return; }
  busy = true;
  let py, globals;
  try {
    if (typeof d.code !== 'string' || d.code.length > 1000000 || !Array.isArray(d.bars) || d.bars.length < 2 || d.bars.length > 50000)
      throw new Error('Python received invalid or oversized inputs.');
    if (!runtime) runtime = loadPyodide({ indexURL: INDEX }).catch(() => { runtime = null; throw new Error('The Python runtime could not load. Check the connection and try again.'); });
    py = await runtime;
    self.postMessage({ id: d.id, ready: true });
    // Disposable harness namespace limits accidental cross-run state, not imports,
    // browser access, or intentional interactions by the script.
    globals = py.runPython('dict()');
    globals.set('_USER_CODE', d.code);
    globals.set('_BARS_JSON', JSON.stringify(d.bars));
    globals.set('_MODE', d.mode === 'indicator' ? 'indicator' : 'signals');
    const text = await py.runPythonAsync(HARNESS, { globals });
    const got = JSON.parse(String(text));
    self.postMessage({ id: d.id, ok: true, values: Array.isArray(got) ? got : null, plots: got && got.plots ? got.plots : null, overlay: got && got.overlay === false ? false : true });
  } catch (err) {
    const lines = String((err && err.message) || err || 'The script failed.').split('\n').map((x) => x.trim()).filter(Boolean);
    self.postMessage({ id: d.id, ok: false, error: lines.slice(-2).join(' ').slice(0, 400) || 'The script failed.' });
  } finally {
    try { if (globals) globals.destroy(); } finally { busy = false; }
  }
};
