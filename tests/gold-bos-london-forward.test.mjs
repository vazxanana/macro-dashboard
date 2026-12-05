// gold-bos-london-forward: the forward record's fixed parts (offline)
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { bands, monthsOf, reading, checkAt, build, START, CHECKS } from '../research/edge/gold-bos-london-forward/run.mjs';
const base = JSON.parse(fs.readFileSync(new URL('../research/edge/gold-bos-london-forward/baseline.json', import.meta.url)));
test('baseline: the 2025-07 to 2026-12-04 trades, frozen', () => { assert.equal(base.n, base.rows.length); assert.ok(base.n >= 100); assert.ok(base.mean > 0.25 && base.mean < 0.32); });
test('forward start is Monday 7 Dec 2026, checkpoints 50 and 100', () => { assert.equal(new Date(START * 1000).toISOString(), '2026-12-07T00:00:00.000Z'); assert.deepEqual(CHECKS, [50, 100]); });
test('bands: seeded and ordered; no-edge world sits lower', () => { const m = monthsOf(base.rows), A = bands(m, 50), A2 = bands(m, 50), B = bands(m, 50, base.mean);
  assert.deepEqual(A, A2); assert.ok(A.p5 < A.p50 && A.p50 < A.p95); assert.ok(B.p95 < A.p95); });
test('readings and checkpoints', () => { const A = { p5: -3, p50: 10, p95: 20 }, B = { p95: 8 };
  assert.equal(reading(10, 0, A, B), 'too few'); assert.equal(reading(30, -5, A, B), 'below the measured range'); assert.equal(reading(30, 9, A, B), 'ahead of a no-edge rule');
  assert.equal(checkAt(50, -4, A, B, 1), 'fails'); assert.equal(checkAt(100, 9, A, B, 2.1), 'confirmed'); assert.equal(checkAt(100, 9, A, B, 1.5), 'not shown either way'); });
test('a crossed checkpoint stands', () => { const prev = { crossed: { 50: { at: 'x', n: 50, total: -9, reading: 'fails' } } };
  const r = build({ closed: [], pending: [], unfilled: 0, costSkip: 0 }, base, 'now', prev); assert.equal(r.verdict, 'FAIL'); assert.equal(r.n, 0); });
