// node --test tests/py-runtime.test.mjs: the Python runtime in the browser (16 Dec 2026, "Python in the browser first"). Offline: the
// worker's pinned Pyodide version and its harness, the runner's checks (one value per candle, the time limit), the tester's code box,
// and the policy rule that lets a marked page load Pyodide from jsDelivr with 'wasm-unsafe-eval' and nothing else.
// The version 314.0.8 was published 13 Nov 2026 (npm), more than two weeks before this change.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const worker = rd('assets/py-worker.js'), run = rd('assets/py-run.js'), tester = rd('tester.html');

test('the worker loads Pyodide from jsDelivr at one pinned version, never "latest" or a range', () => {
  assert.match(worker, /import \{ loadPyodide \} from 'https:\/\/cdn\.jsdelivr\.net\/npm\/pyodide@314\.0\.8\/pyodide\.mjs';/);
  assert.match(worker, /const INDEX = 'https:\/\/cdn\.jsdelivr\.net\/npm\/pyodide@314\.0\.8\/';/);
  assert.doesNotMatch(worker, /latest|pyodide@\^|pyodide@~|pyodide@3\b/);
});

test('the harness runs the user code in its own namespace and answers in JSON; a missing signals() is said in words', () => {
  assert.match(worker, /exec\(_USER_CODE, _ns\)/);
  assert.match(worker, /Define a function signals\(bars\) that returns one value per candle\./);
  assert.match(worker, /json\.dumps\(\[0 if v is None else int\(v\) for v in _out\]\)/);
});

test('the runner: one value per candle or a clear error, the signs only, and a time limit that stops the worker', () => {
  assert.match(run, /signals must return one value per candle/);
  assert.match(run, /v > 0 \? 1 : v < 0 \? -1 : 0/);
  assert.match(run, /var LIMIT = 15000/);
  assert.match(run, /W\.terminate\(\)/);
  assert.match(run, /new Worker\('\/assets\/py-worker\.js', \{ type: 'module' \}\)/);
});

test('the tester has the code box, marks its runtime for the policy, and keeps the code when saved', () => {
  assert.match(tester, /<script src="\/assets\/py-run\.js" data-py-runtime><\/script>/);
  assert.match(tester, /id="pycode"/);
  assert.match(tester, /window\.CPPY\.run\(PYCODE, B\)/);
  assert.match(tester, /spec = isPy\(\) \? Object\.assign\(\{\}, S, \{ rule: PY, py: PYCODE \}\)/);
});

test('the policy: a marked page may load Pyodide from jsDelivr and compile WebAssembly, and no other page gets that', async () => {
  const mod = await import('../cloudflare/build-page-scripts.mjs');
  const marked = mod.scriptPolicy('tester.html', '<script src="/assets/py-run.js" data-py-runtime></script><script>1</script>');
  assert.match(marked, /script-src 'self' https:\/\/cdn\.jsdelivr\.net 'wasm-unsafe-eval' 'sha256-/);
  assert.doesNotMatch(marked, /unsafe-eval'(?! )|'unsafe-eval'/, 'no JavaScript eval is allowed');
  const plain = mod.scriptPolicy('plain.html', '<script>1</script>');
  assert.doesNotMatch(plain, /jsdelivr|wasm-unsafe-eval/);
});

// a Python indicator draws no line until its worker answers; the chart's indicator signature counts the answers, so the lines are made
// again when one lands (21 Dec 2026: before, the answer's line had no series and the draw failed on setData / update of undefined)
test('Charts Pro remakes indicator lines when a Python answer lands, and skips a line with no series rather than failing', () => {
  const cp = rd('assets/charts-pro.js'), sc = rd('assets/cp-scripts.js');
  assert.match(cp, /tfOf\(c\)\.sec \+ '\|' \+ \(window\.CPS && window\.CPS\.pyStamp \? window\.CPS\.pyStamp\(\) : 0\);/);
  assert.match(cp, /if \(!m\) \{ n\+\+; continue; \}/);
  assert.match(sc, /pyPend\.delete\(k\); pyGen\+\+;/); assert.match(sc, /pyStamp: \(\) => pyGen/);
  assert.match(cp, /window\.addEventListener\('cps-ready', \(\) => redrawAll\(\)\);/);
});
