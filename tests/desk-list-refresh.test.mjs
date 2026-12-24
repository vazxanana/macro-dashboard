// node --test tests/desk-list-refresh.test.mjs: the desk lists on screen read their file again every two minutes and redraw only for news (23 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const js = fs.readFileSync(new URL('../assets/desk-trades.js', import.meta.url), 'utf8');
const cut = (a, b) => js.slice(js.indexOf(a), js.indexOf(b));
function desk(file) {
  const draws = [], st = { state: 'done', rows: [{ id: 'a', t: 1, log: ['x'], marks: [1] }], file: { at: 'T1' }, open: { a: true }, kind: 'all' };
  const env = { reads: 0, answer: file, shown: true, tick: null };
  const root = { document: {}, msData: { json: () => { env.reads++; return env.answer instanceof Error ? Promise.reject(env.answer) : Promise.resolve(env.answer); } } };
  const body = js.match(/^  function isReplay\(k\).*$/m)[0] + '\n' + cut('  function isPaper(k)', '  function visible()') + cut('  function load(k, silent)', '  // TRADES_ONLY (5 Dec 2026)');
  new Function('root', 'DESKS', 'GONE', 'st', '$', 'document', 'draw', 'fullLabels', 'tradeOnly', 'SOP', 'rememberVisibleHistory', 'setInterval', body)(
    root, { eg: { file: 'eg/desk.json' }, obsidian2: { file: 'obsidian/v2.json', version: 2 } }, {}, (k) => (k === 'eg' ? st : { state: 'idle' }), (id) => (id === 'v-eg' && env.shown ? { offsetParent: {} } : null), { hidden: false },
    () => draws.push(st.rows.map((r) => r.id).join()), (r) => r, (r) => r, { kept: (b, f) => f() }, () => {}, (f, ms) => { env.tick = f; env.ms = ms; });
  return { env, st, draws, go: async () => { env.tick(); for (let i = 0; i < 12; i++) await null; } };
}
const next = { at: 'T2', records: [{ id: 'b', t: 5 }, { id: 'a', t: 1 }] };
test('a new file brings the new trade in; an opened log stays; the same file draws nothing', async () => {
  const d = desk({ at: 'T1', records: [] }); assert.equal(d.env.ms, 120000);
  await d.go(); assert.deepEqual(d.draws, [], 'nothing new');
  d.env.answer = next; await d.go(); assert.deepEqual(d.draws, ['b,a']); assert.deepEqual(d.st.rows[1].log, ['x']); assert.equal(d.st.file.at, 'T2');
});
test('a desk that is not on screen is not read, and a read that fails keeps the list', async () => {
  const d = desk(next); d.env.shown = false; await d.go(); assert.equal(d.env.reads, 0);
  d.env.shown = true; d.env.answer = new Error('off'); await d.go(); assert.equal(d.st.state, 'done'); assert.deepEqual(d.draws, []);
  // the first read answers, the one that follows it fails
  let n = 0; const e = desk(null); Object.defineProperty(e.env, 'answer', { get: () => (n++ < 1 ? next : new Error('off')) }); await e.go(); assert.equal(e.st.state, 'done'); assert.equal(e.st.rows[0].id, 'a');
});
