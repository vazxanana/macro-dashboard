// obsidian-fvg-push-check: the check reads only candles closed before the fill, and the stored verdict follows its tests (offline).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { checker } from '../research/edge/obsidian-fvg-push-check/study.mjs';

const T0 = Date.UTC(2024, 0, 1) / 1000;
function walk(n, seed = 5) { let s = seed, p = 2000; const out = [];
  for (let i = 0; i < n; i++) { s = (s * 1103515245 + 12345) % 2147483648; const step = ((s / 2147483648) - 0.5) * 4;
    const o = p, c = p + step, w = Math.abs(step) / 2 + 0.2; out.push({ t: T0 + i * 300, o, h: Math.max(o, c) + w, l: Math.min(o, c) - w, c }); p = c; }
  return out; }

test('no look ahead: candles after the fill do not change the answer', () => {
  const m5 = walk(20000);
  for (const arrival of ['fvg', 'quiet']) { const a = checker(m5, 3600, arrival);
    for (const cut of [8000, 12000, 16000]) { const b = checker(m5.slice(0, cut), 3600, arrival), t = m5[cut].t, fill = m5[cut - 1].c;
      for (const side of [1, -1]) for (const dist of [3, 8]) { const x = a(t, side, fill, dist); assert.equal(x, b(t, side, fill, dist)); } } }
});

test('the stored result: the verdict follows its tests', () => {
  const r = JSON.parse(fs.readFileSync(new URL('../research/edge/obsidian-fvg-push-check/result.json', import.meta.url), 'utf8'));
  assert.equal(r.verdict, r.tests.T1 && r.tests.T2 && r.tests.T3 ? 'PASS' : 'FAIL');
  assert.equal(r.kept.n + r.blocked.n, r.all.n);
});
