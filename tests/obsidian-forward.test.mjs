// node --test tests/obsidian-forward.test.mjs: the Obsidian live set's forward record (research/edge/obsidian-forward, 2 Dec 2026)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { START, RULES, MIN, CHECK, trades, dayT, reading, build } from '../research/edge/obsidian-forward/run.mjs';

const R = (o) => ({ id: 'x' + Math.random(), kind: 'obsidian-f1', market: 'nas100', t: START + 3600, endT: START + 7200, entry: 27000, stop: 26950, status: 'target', R: 3, ...o });
test('only the frozen rules, from the start, closed, outside the late Nasdaq hours, after the pre-set cost', () => {
  const T = trades([R({}), R({ t: START - 1 }), R({ kind: 'obsidian-q1' }), R({ status: 'open' }), R({ R: null }), R({ t: START + 20 * 3600 }), R({ market: 'usdcad' }),
    R({ kind: 'obsidian-g1', market: undefined, entry: 3600, stop: 3590, R: -1 }), R({ kind: 'obsidian-j2', market: 'usdjpy', entry: 159.7, stop: 159.538, R: 0.5 })]);
  assert.equal(T.length, 3);
  assert.equal(T.find((x) => x.rule === 'f1').net, +(3 - 0.000054 * 27000 / 50).toFixed(4));
  assert.equal(T.find((x) => x.rule === 'g1').net, -1.02); assert.equal(T.find((x) => x.rule === 'j2').net, 0.45);
  assert.deepEqual(RULES, ['g1', 'g2', 'g3', 'j1', 'j2', 'f1', 'l8', 'l9']); assert.equal(new Date(START * 1000).toISOString(), '2026-12-03T00:00:00.000Z');
});
test('readings follow the pre-registered checkpoints, and the first final one stands', () => {
  const mk = (n, f) => Array.from({ length: n }, (_, i) => ({ net: f(i), gross: f(i), day: 'd' + Math.floor(i / 4), t: i }));
  assert.equal(reading(mk(MIN - 1, () => 1)).reading, 'too few');
  assert.match(reading(mk(60, () => 1)).reading, /counting/);
  assert.equal(reading(mk(150, (i) => (i % 3 ? 1 : -0.5))).reading, 'holds so far');
  assert.equal(reading(mk(150, () => -0.1)).reading, 'fails so far');
  assert.equal(reading(mk(300, (i) => (i % 3 ? 1 : -0.5))).reading, 'confirmed forward');
  assert.equal(reading(mk(300, (i) => (i < 150 ? 1 + (i % 2) : -3))).reading, 'fails');
  assert.equal(reading(mk(400, (i) => (i < 300 ? -0.2 : 9))).reading, 'fails', 'later trades never rewrite a checkpoint');
  assert.deepEqual(CHECK, [150, 300]); assert.equal(dayT(mk(6, () => 1)), null);
});
test('the committed first reading is the runner\'s, the pre-registration fixes what the code does, and the workflow refreshes it', () => {
  const res = JSON.parse(fs.readFileSync(new URL('../research/edge/obsidian-forward/result.json', import.meta.url), 'utf8'));
  assert.equal(res.n, 0); assert.equal(res.reading, 'too few'); assert.match(res.verdict, /^INCONCLUSIVE so far/); assert.equal(build([], null).verdict, res.verdict);
  const pre = fs.readFileSync(new URL('../research/edge/obsidian-forward/PREREGISTRATION.md', import.meta.url), 'utf8');
  for (const w of ['2026-12-03 00:00 UTC', '0.000054', '$0.20', '0.0081', '**50**', '**150**', '**300**', '20:00-23:59']) assert.ok(pre.includes(w), w);
  const wf = fs.readFileSync(new URL('../.github/workflows/vb-forward.yml', import.meta.url), 'utf8');
  assert.ok(wf.includes('/obsidian/desk.json') && wf.includes('research/edge/obsidian-forward/run.mjs run data data/research/forward/obsidian.json'));
});
