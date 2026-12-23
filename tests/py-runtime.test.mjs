// node --test tests/py-runtime.test.mjs: the Python runtime in the browser (16 Dec 2026, "Python in the browser first"). Offline: the
// worker's pinned Pyodide version and its harness, the runner's checks (one value per candle, the time limit), the tester's code box,
// and the policy rule that lets a marked page load Pyodide from jsDelivr with 'wasm-unsafe-eval' and nothing else.
// The version 314.0.8 was published 13 Nov 2026 (npm), more than two weeks before this change.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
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
  assert.match(worker, /v not in \(-1, 0, 1\)/);
});

test('the runner: one value per candle or a clear error, the signs only, and a time limit that stops the worker', () => {
  assert.match(run, /signals must return one value per candle/);
  assert.match(run, /Signals must be -1, 0 or 1/);
  assert.match(run, /var LIMIT = 15000/);
  assert.match(run, /old\.terminate\(\)/);
  assert.match(run, /new Worker\(workerPath,\s*\{\s*type:\s*'module'\s*\}\)/);
  assert.match(run, /workerPath = '\/assets\/py-worker\.js'/);
});

test('the tester has the code box, marks its runtime for the policy, and keeps the code when saved', () => {
  assert.match(tester, /<script src="\/assets\/py-run\.js" data-py-runtime><\/script>/);
  assert.match(tester, /id="pycode"/);
  assert.match(tester, /var controller=strategyPythonController=new AbortController\(\)/,'the active controller is registered for the Cancel control');
  assert.match(tester, /window\.CPPY\.run\(code, B, 'signals', controller\.signal\)/,'this run uses its own abort signal');
  assert.match(tester, /candles\(market,tf,requestedBars,[\s\S]{0,160}\{signal:controller\.signal\}/,'the same signal cancels candle loading');
  assert.match(tester, /strategyPythonController\.abort\(\)/);
  assert.match(tester, /isPy\(\) \? \{ rule: PY, py: PYCODE \} : \{\}/);
});

test('the policy: a marked page may load Pyodide from jsDelivr and compile WebAssembly, and no other page gets that', async () => {
  const mod = await import('../cloudflare/build-page-scripts.mjs');
  const marked = mod.scriptPolicy('tester.html', '<script src="/assets/py-run.js" data-py-runtime></script><script>1</script>');
  assert.match(marked, /script-src 'self' https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js\/ https:\/\/cdn\.jsdelivr\.net 'wasm-unsafe-eval' 'sha256-/);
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

function harness() {
  let seq = 0;
  const timers = new Map(), workers = [];
  class Worker {
    constructor(url, options) { this.url = url; this.options = options; this.sent = []; workers.push(this); }
    postMessage(data) { this.sent.push(data); }
    terminate() { this.terminated = true; }
    reply(data, index = this.sent.length - 1) { this.onmessage({ data: { id: this.sent[index].id, ...data } }); }
  }
  const window = {};
  vm.runInNewContext(run, { window, Worker, setTimeout(fn, ms) { timers.set(++seq, { fn, ms }); return seq; }, clearTimeout(id) { timers.delete(id); } });
  return { api: window.CPPY, timers, workers, fire() {
    assert.equal(timers.size, 1);
    const [id, value] = [...timers.entries()][0]; timers.delete(id); value.fn();
  } };
}
const candle = Object.freeze({time: 1, open: 1, high: 3, low: 1, close: 2, volume: 7, privateData:'not a candle field'});
const bars = [candle, {...candle, time: 2}];
const code = 'def signals(bars): return [0, 1]';

test('FIFO gives only the active request a timer and snapshots only candle fields', async () => {
  const h = harness(), a = h.api.run(code, bars), b = h.api.run(code, bars, 'indicator');
  const w = h.workers[0];
  assert.equal(w.sent.length, 1);
  assert.equal(Object.hasOwn(w.sent[0].bars[0], 'privateData'), false);
  assert.equal(w.sent[0].bars[0].volume, 7);
  assert.deepEqual([...h.timers.values()].map(t => t.ms), [45000]);
  w.reply({ ready: true }); w.reply({ ready: true });
  assert.deepEqual([...h.timers.values()].map(t => t.ms), [15000]);
  w.reply({ ok: true, values: [0, 1] }); assert.deepEqual(await a, [0, 1]);
  assert.equal(w.sent.length, 2);
  assert.deepEqual([...h.timers.values()].map(t => t.ms), [45000]);
  w.reply({ ready: true }); w.reply({ ok: true, plots: [{ title:'SMA', values:[null,2], color:'#113355' }], overlay:false });
  const result = await b;
  assert.equal(result.overlay, false); assert.equal(result.plots[0].color, '#113355'); assert.equal(h.timers.size, 0);
});

test('execution timeout and stale errors do not stop the next queued request', async () => {
  const h = harness(), a = h.api.run(code,bars), b = h.api.run(code,bars);
  const old = h.workers[0]; old.reply({ready:true}); h.fire();
  await assert.rejects(a, /past 15 seconds/);
  assert.equal(old.terminated, true);
  old.onerror(); old.reply({ok:false,error:'stale'});
  const next = h.workers[1]; assert.equal(next.terminated, undefined);
  next.reply({ready:true}); next.reply({ok:true,values:[0,0]});
  assert.deepEqual(await b,[0,0]);
});

test('startup failure, clone error and cancellation recover and clear every timer', async () => {
  const h = harness(), a = h.api.run(code,bars), b = h.api.run(code,bars);
  h.fire(); await assert.rejects(a,/did not become ready/);
  h.workers[1].onmessageerror(); await assert.rejects(b,/stopped unexpectedly/);
  const c = h.api.run(code,bars), d = h.api.run(code,bars);
  h.api.cancel();
  await Promise.all([ assert.rejects(c,/cancelled/),assert.rejects(d,/cancelled/) ]);
  assert.equal(h.timers.size,0); assert.equal(h.workers[2].terminated,true);
  const e = h.api.run(code,bars), w = h.workers[3];
  w.reply({ready:true});w.reply({ok:true,values:[0,1]});
  assert.deepEqual(await e,[0,1]);
});

test('bounded queue and input reject before loading extra workers', async () => {
  const h = harness();
  await assert.rejects(h.api.run('x'.repeat(1000001),bars),/1,000,000/);
  await assert.rejects(h.api.run(code,[{},{}]),/finite/);
  await assert.rejects(h.api.run(code,Array(50001).fill(candle)),/50,000/);
  assert.equal(h.workers.length,0);
  const jobs = Array.from({length:32},()=>h.api.run(code,bars));
  await assert.rejects(h.api.run(code,bars),/queue is full/);
  assert.equal(h.workers.length,1);
  h.api.cancel();
  await Promise.all(jobs.map(p=>assert.rejects(p,/cancelled/)));
});

test('engine rejects invalid results and recovers its queue', async () => {
  const h = harness();
  const a = h.api.run(code,bars,'indicator'), b = h.api.run(code,bars);
  const w = h.workers[0];
  w.reply({ready:true});w.reply({ok:true,plots:[{values:[3,Infinity]}]});
  await assert.rejects(a,/finite numbers/);
  const w2 = h.workers[1];
  w2.reply({ready:true});w2.reply({ok:true,values:[0,true]});
  await assert.rejects(b,/must be -1, 0 or 1/);
  assert.equal(h.timers.size,0);
});

test('worker trims bounded Python iterators, checks length and releases its globals', async () => {
  const sent = []; let released = 0, calls = 0;
  const fixturePyodide = {
    runPython(src) {
      assert.equal(src,'dict()'); const vals = {};
      return { vals, set(key, value){ vals[key] = value; }, destroy(){ released++; } };
    },
    async runPythonAsync(src, {globals}) {
      calls++;
      const defs = Object.entries(globals.vals).map(([k,v])=>k+' = '+JSON.stringify(v));
      const result = spawnSync('python3',['-I','-c',defs.join('\n')+'\n'+src+'\nprint(_result)'],{encoding:'utf8',timeout:3000});
      if (result.status !== 0) throw new Error(result.stderr || 'Python fixture did not run');
      return result.stdout.trim();
    }
  };
  const self = { postMessage(d) { sent.push({...d}); } };
  vm.runInNewContext(worker.replace(/^import .*;$/m,''),{self,loadPyodide:async()=>fixturePyodide});
  await self.onmessage({data:{id:1,code,bars,mode:'signals'}});
  assert.deepEqual(Array.from(sent.pop().values),[0,1]);
  await self.onmessage({data:{id:2,code:'from itertools import repeat\ndef signals(bars): return repeat(1)',bars}});
  assert.match(sent.pop().error,/one value per candle/);
  await self.onmessage({data:{id:3,code:'from itertools import repeat\ndef indicator(bars): return {"plots": repeat({"values": [0, 1]})}',bars,mode:'indicator'}});
  assert.match(sent.pop().error,/too many plots/);
  await self.onmessage({data:{id:4,code:'def indicator(bars): return {"plots": [{"values": [float("nan"),2]}]}',bars,mode:'indicator'}});
  assert.equal(sent.pop().plots[0].values[0], null);
  assert.equal(calls,4); assert.equal(released,4);
});
