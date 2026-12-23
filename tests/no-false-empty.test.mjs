// node --test tests/no-false-empty.test.mjs: a download that fails is never read as "nothing is open" (23 Dec 2026)
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
const h = fs.readFileSync('market-structure.html', 'utf8');
const lost = /window\.msLost = (\(\) => .+?);\n/.exec(h)[1];
const keep = h.slice(h.indexOf('{ const list = (v, k) =>'), h.indexOf('\n    if (!trades && !COUNCIL.retry)'));
const isLost = (o) => vm.runInNewContext(`(${lost})()`, { PUB: false, window: {}, ...o });

test('lost = asked for and never got; a guest page and a page still loading are not lost', () => {
  assert.equal(isLost({ COUNCIL: { at: 1 } }), true); assert.equal(isLost({ COUNCIL: { at: 0 } }), false); assert.equal(isLost({ COUNCIL: { at: 1, trades: [] } }), false);
  assert.equal(isLost({ COUNCIL: { at: 1 }, PUB: true }), false); assert.equal(isLost({ COUNCIL: { at: 1, trades: [] }, window: { MS_OBS_LOST: true } }), true);
});
test('a failed or misshapen refresh keeps what the page had read', () => {
  const run = (got, had) => { const c = { COUNCIL: had, once: (x) => x, research: null, config: null, coach: null, snap: null, replay: null, mirror: null, health: null, specs: null, trades: null, ...got };
    vm.runInNewContext(keep, c); return c; };
  const had = { trades: [1], research: [2], health: { ok: 1 } };
  for (const bad of [null, {}, 'x']) { const c = run({ trades: bad, research: bad, health: bad === 'x' ? [] : null }, had); assert.deepEqual([c.trades, c.research, c.health], [[1], [2], { ok: 1 }]); }
  const c = run({ trades: [], research: [3], health: { ok: 0 } }, had); assert.deepEqual([c.trades, c.research, c.health], [[], [3], { ok: 0 }]);   // a real empty list is believed
  assert.equal(run({}, {}).trades, null);
});
test('every place that says "nothing" asks first whether it knows', () => {
  for (const [fn, end] of [['function today() {', "P.answer(window.MS_TODAY)"], ['function drawToday() {', 'answer(T)'], ['function renderCalendar() {', 'CAL.picked'], ['  function msg() {', "'Reading the open trades…'"]]) {
    const i = h.lastIndexOf(fn), j = h.indexOf(end, i); assert.ok(i > 0 && h.slice(i, j).includes('msLost()'), fn); }
  for (const say of ['No trade of ours is open right now.</li>', "'No trade of ours is open';"]) { const i = h.indexOf(say); assert.ok(h.slice(i - 1800, i).includes('msLost()'), say); }
  assert.equal(h.match(/unread\(C, owner\)/g).length, 3); assert.doesNotMatch(h, /Waiting for the first Trader run|everything else works/);
});
