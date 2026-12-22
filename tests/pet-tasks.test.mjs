import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url);
const T = req('../assets/pet-tasks.js'), D = req('../assets/pet-desk.js');

const NOW = Date.parse('2026-12-22T09:00:00Z');
function world(over = {}) {
  let mem = {}, alerts = [];
  return { now: () => NOW, load: () => structuredClone(mem), save: (m) => { mem = m; }, alerts: () => structuredClone(alerts), saveAlerts: (a) => { alerts = a; },
    price: async () => 3600, events: async () => [{ key: 'USD|CPI m/m', at: '2026-12-22T13:30:00Z' }], canGo: () => true, theme() {}, look() {}, tint() {}, view() {}, chart: async () => null, ...over };
}
const say = async (q, w, last) => T.run(T.plan(q, last), w);
const kinds = (q, last) => T.plan(q, last)?.map((s) => s.do).join();

test('tasks are recognised, and questions are left for the answers', () => {
  assert.equal(kinds('open gold 15m chart'), 'chart');
  assert.equal(kinds('can you show me the eurusd chart please'), 'chart');
  assert.equal(kinds('show eurusd h4'), 'chart');
  assert.equal(kinds('alert me when gold drops below 3550'), 'alert');
  assert.equal(kinds('remind me in 30 minutes to check gold'), 'remind');
  assert.equal(kinds('buy gold now'), 'noorder');
  assert.equal(kinds('dark mode'), 'theme');
  assert.equal(kinds('open my journal'), 'go');
  assert.equal(kinds('open gold 1h chart and remind me in 10 minutes to look again'), 'chart,remind');
  for (const q of ['gold price', 'open trades', 'how did we do today', 'brief me', 'what should we do next', 'show the latest chart backtest', 'show chart layout', 'open Charts Pro', 'write me a pine script']) assert.equal(T.plan(q), null, q);
});

test('a chart opens on the right market and frame', async () => {
  assert.equal((await say('open gold 15m chart', world())).go, '/pro?s=xau&tf=15m');
  assert.equal((await say('chart it daily', world(), { market: 'xag' })).go, '/pro?s=xag&tf=1d');
});

test('alerts take their side from the price and fire once', async () => {
  const w = world();
  assert.match((await say('alert me when gold reaches 3650', w)).text, /at or above 3,650\.0/);
  assert.match((await say('alert me if it drops below 3550', w, { market: 'xau' })).text, /at or below 3,550\.0/);
  assert.match((await say('alert me when gold drops below 3700', w)).text, /already below/);
  assert.equal(w.alerts().length, 2);
  assert.deepEqual(await T.tick(w, true), []);
  const hit = await T.tick({ ...w, price: async () => 3660 }, true);
  assert.equal(hit.length, 1);
  assert.equal(w.alerts().length, 1);
});

test('reminders: in, before a release, listed, fired and cancelled', async () => {
  const w = world();
  assert.match((await say('remind me in 30 minutes to check gold', w)).text, /check gold/);
  await say('remind me 10 minutes before CPI', w);
  assert.equal(w.load().reminders[1].at, Date.parse('2026-12-22T13:20:00Z'));
  assert.match((await say('my reminders', w)).text, /1\. .*check gold/);
  const due = await T.tick({ ...w, now: () => NOW + 31 * 6e4 }, false);
  assert.deepEqual(due.map((x) => x.text), ['Reminder: check gold']);
  assert.match((await say('cancel reminder 1', w)).text, /Cancelled 1/);
  assert.match((await say('remind me to stretch', w)).text, /When\?/);
});

test('the list, the remembered sizing and sums', async () => {
  const w = world();
  await say('add review the week to my list', w);
  assert.match((await say('my list', w)).text, /1\. review the week/);
  assert.match((await say('done 1', w)).text, /Ticked off/);
  await say('my account is 10k', w); await say('I risk 1%', w);
  const ask = T.fill(D.parse('size for 50 pip stop on eurusd'), w.load());
  assert.equal(ask.account, 10000); assert.equal(ask.pct, 1);
  assert.match((await say('what is (3650-3600)*2', w)).text, /= 100/);
  assert.equal(T.sum('process.exit()'), null);
  assert.match((await say('rr entry 3600 stop 3590 target 3630', w)).text, /Buy setup: 3\.00R/);
  assert.match((await say('rr entry 3600 stop 3610 target 3630', w)).text, /opposite sides/);
});

test('it never places an order', async () => {
  for (const q of ['buy gold now', 'sell eurusd', 'close my gold position', 'place a market order']) assert.match((await say(q, world())).text, /never place/, q);
});

test('a task is checked before it is called done, retried once, and one failure does not stop the others', async () => {
  const full = world({ save() { throw new Error('QuotaExceededError'); } });
  assert.match((await say('remind me in 30 minutes to check gold', full)).text, /^Not done/);
  const silent = world({ saveAlerts() {} }); assert.match((await say('alert me when gold drops below 3550', silent)).text, /^Not done/);
  let asked = 0; const slow = world({ price: async () => (asked++ ? 3600 : null), wait: async () => {} });
  assert.match((await say('alert me when gold hits 3550', slow)).text, /^Alert set/); assert.equal(asked, 2);
  const r = await say('open gold 1h chart and remind me in 10 minutes to look again', world({ chart: async () => { throw new Error('x'); } }));
  assert.match(r.text, /chart did not change/); assert.match(r.text, /Reminder set/);
  assert.match((await say('dark mode', world({ shows: () => false }))).text, /did not take it/);
});
test('undo takes back the last kept change, once', async () => {
  const w = world(); await say('alert me when gold drops below 3550', w); await say('remind me in 30 minutes to check gold', w);
  assert.match((await say('undo that', w)).text, /^Undone/); assert.deepEqual(w.load().reminders || [], []); assert.equal(w.alerts().length, 1);
  assert.match((await say('undo', w)).text, /nothing to undo/);
});
