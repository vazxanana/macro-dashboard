// The same-origin worker is a responsiveness boundary, not a security sandbox.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../assets/py-run.js', import.meta.url), 'utf8');
const bars = [0, 60].map(time => ({time,open:100,high:101,low:99,close:100}));

function harness(navigator) {
  const window = {navigator,document:{currentScript:{src:'https://example.invalid/assets/py-run.js?v=0123456789'}}}, workers = [], timers = new Map();
  let id = 0;
  class Worker {
    constructor(url) { this.url = url; workers.push(this); }
    postMessage(msg) { this.msg = msg; }
    terminate() { this.stopped = true; }
    respond(data) { this.onmessage({ data: { id: this.msg.id, ...data } }); }
  }
  vm.runInNewContext(source, {
    window, Worker,
    setTimeout(fn, ms) { timers.set(++id, { fn, ms }); return id; },
    clearTimeout(k) { timers.delete(k); }
  });
  return { run: window.CPPY.run, cancel: window.CPPY.cancel, timers, workers };
}

test('Python gives cold startup a separate timeout before timing the script', async () => {
  const x = harness(), result = x.run('reviewed script', bars);
  assert.equal(x.workers[0].url,'/assets/py-worker.js?v=0123456789');
  assert.deepEqual([...x.timers.values()].map(t => t.ms), [45000]);
  x.workers[0].respond({ ready: true });
  assert.deepEqual([...x.timers.values()].map(t => t.ms), [15000]);
  const check = assert.rejects(result, /script ran past 15 seconds/);
  Array.from(x.timers.values())[0].fn();
  await check;
  assert.equal(x.workers[0].stopped, true);
  const again = x.run('another reviewed script', bars);
  x.workers[1].respond({ ready: true });
  x.workers[1].respond({ ok: true, values: [0, 1] });
  assert.deepEqual(await again, [0, 1]);
  assert.equal(x.timers.size, 0);
});

test('cancel terminates outstanding Python and a fresh test can recover', async () => {
  const x = harness(), result = x.run('reviewed script', bars);
  const check = assert.rejects(result, /Python cancelled/);
  x.cancel();
  await check;
  assert.equal(x.workers[0].stopped, true);
  const again = x.run('new reviewed script', bars);
  const reject = assert.rejects(again, /Signals must be/);
  x.workers[1].respond({ ready: true });
  x.workers[1].respond({ ok: true, values: [0, true] });
  await reject;
});

test('aborting one queued Python strategy preserves an unrelated active indicator and next run', async () => {
  const x = harness(), controller = new AbortController();
  const indicator = x.run('indicator', bars, 'indicator');
  const strategy = x.run('strategy', bars, 'signals', controller.signal);
  const next = x.run('next strategy', bars);
  const rejected = assert.rejects(strategy, /Python cancelled/);
  controller.abort();
  await rejected;
  const w = x.workers[0];
  assert.equal(w.stopped, undefined);
  w.respond({ ready: true });
  w.respond({ ok: true, plots: [] });
  assert.equal((await indicator).plots.length, 0);
  assert.equal(w.msg.code, 'next strategy');
  w.respond({ ready: true });
  w.respond({ ok: true, values: [0, 1] });
  assert.deepEqual(await next, [0, 1]);
  assert.equal(x.timers.size, 0);
});

test('scoped abort of an active run starts the next job in a new worker', async () => {
  const x = harness(), controller = new AbortController();
  const first = x.run('first', bars, undefined, controller.signal);
  const next = x.run('next', bars);
  const rejected = assert.rejects(first, /Python cancelled/);
  controller.abort();
  await rejected;
  assert.equal(x.workers[0].stopped, true);
  assert.equal(x.workers[1].msg.code, 'next');
  x.workers[0].respond({ ready: true });
  x.workers[0].respond({ ok: true, values: [1, 0] });
  x.workers[1].respond({ ready: true });
  x.workers[1].respond({ ok: true, values: [0, 1] });
  assert.deepEqual(await next, [0, 1]);
  assert.equal(x.timers.size, 0);
});

test('pre-aborted Python never starts a worker; abort after success leaves later runs alone', async () => {
  const x = harness(), stopped = new AbortController(), live = new AbortController();
  stopped.abort();
  await assert.rejects(x.run('ignored', bars, undefined, stopped.signal), /Python cancelled/);
  assert.equal(x.workers.length, 0);
  const p = x.run('first', bars, undefined, live.signal), w = x.workers[0];
  w.respond({ ready: true });
  w.respond({ ok: true, values: [0, 0] });
  await p;
  const next = x.run('next', bars);
  live.abort();
  assert.equal(w.stopped, undefined);
  w.respond({ ready: true });
  w.respond({ ok: true, values: [1, 0] });
  assert.deepEqual(await next, [1, 0]);
});

test('scoped abort does not terminate a second active worker in parallel mode', async () => {
  const x = harness({ hardwareConcurrency: 8, deviceMemory: 8 });
  const controller = new AbortController();
  const first = x.run('first', bars, 'signals', controller.signal);
  const indicator = x.run('indicator', bars, 'indicator');
  const next = x.run('next strategy', bars);
  const rejected = assert.rejects(first, /Python cancelled/);
  controller.abort();
  await rejected;
  const [ended, live, replacement] = x.workers;
  assert.equal(ended.stopped, true);
  assert.equal(live.stopped, undefined);
  assert.equal(replacement.msg.code, 'next strategy');
  live.respond({ ready: true });
  live.respond({ ok: true, plots: [] });
  assert.equal((await indicator).plots.length, 0);
  replacement.respond({ ready: true });
  replacement.respond({ ok: true, values: [0, 1] });
  assert.deepEqual(await next, [0, 1]);
  assert.equal(x.timers.size, 0);
});
