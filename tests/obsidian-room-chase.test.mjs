// obsidian-room-chase: the check reads only closed candles, trading days end at 22:00 UTC, and the stored verdict follows its tests (offline).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { checker, dayKey, twoProp } from '../research/edge/obsidian-room-chase/study.mjs';

const T0 = Date.UTC(2024, 0, 1) / 1000;
function walk(n, seed = 11) { let s = seed, p = 2000; const out = [];
  for (let i = 0; i < n; i++) { s = (s * 1103515245 + 12345) % 2147483648; const step = ((s / 2147483648) - 0.5) * 4;
    const o = p, c = p + step, w = Math.abs(step) / 2 + 0.2; out.push({ t: T0 + i * 300, o, h: Math.max(o, c) + w, l: Math.min(o, c) - w, c }); p = c; }
  return out; }

test('a trading day ends at 22:00 UTC', () => {
  const d = Date.UTC(2024, 0, 2, 21, 55) / 1000;
  assert.equal(dayKey(d), dayKey(Date.UTC(2024, 0, 1, 22, 0) / 1000));
  assert.equal(dayKey(d + 300), dayKey(d) + 1);
});

test('later candles do not change the check', () => {
  const m5 = walk(30000), cut = 25000, a = checker(m5), b = checker(m5.slice(0, cut));
  let seen = 0;
  for (let i = 2000; i < cut - 1; i += 37) { const t = m5[i].t, f = m5[i].o;
    for (const side of [1, -1]) { const x = a(t, side, f, 8), y = b(t, side, f, 8); assert.deepEqual(x, y); if (x.skip) seen++; } }
  assert.ok(seen > 0);
});

test('two-proportion z is zero for equal win rates and positive when the first wins more', () => {
  assert.equal(twoProp([1, -1, 1, -1], [1, -1]), 0);
  assert.ok(twoProp([1, 1, 1, -1], [1, -1, -1, -1]) > 0);
});

test('the stored result: the verdict follows its four tests', () => {
  const r = JSON.parse(fs.readFileSync(new URL('../research/edge/obsidian-room-chase/result.json', import.meta.url), 'utf8'));
  const t = r.tests; assert.equal(r.verdict, t.T1 && t.T2 && t.T3 && t.T4 ? 'PASS' : 'FAIL');
  assert.equal(r.kept.n + r.skipped.n, r.all.n);
});
