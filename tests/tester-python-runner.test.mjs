// The same-origin worker is a responsiveness boundary, not a security sandbox.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../assets/py-run.js', import.meta.url), 'utf8');
const bars = [0, 60].map(time => ({time,open:100,high:101,low:99,close:100}));

function harness() {
  const window = {document:{currentScript:{src:'https://example.invalid/assets/py-run.js?v=0123456789'}}}, workers = [], timers = new Map();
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
