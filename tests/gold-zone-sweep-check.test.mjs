// gold-zone-sweep-check: the check reads only candles closed before the fill, and the stored verdicts follow their tests (offline).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { checker } from '../research/edge/gold-zone-sweep-check/study.mjs';

const T0 = Date.UTC(2024, 0, 1) / 1000;
function walk(n, seed = 11) { let s = seed, p = 2000; const out = [];
  for (let i = 0; i < n; i++) { s = (s * 1103515245 + 12345) % 2147483648; const step = ((s / 2147483648) - 0.5) * 3;
    const o = p, c = p + step, w = Math.abs(step) / 2 + 0.2; out.push({ t: T0 + i * 300, o, h: Math.max(o, c) + w, l: Math.min(o, c) - w, c }); p = c; }
  return out; }

test('no look ahead: candles after the fill do not change the answer', () => {
  const m5 = walk(6000), cut = 4000, t = m5[cut].t, a = checker(m5), b = checker(m5.slice(0, cut));
  for (const side of [1, -1]) for (const dist of [2, 5]) {
    const fill = m5[cut - 1].c, x = a(t, side, fill, dist), y = b(t, side, fill, dist);
    assert.deepEqual(x, y);
    assert.equal(x.blocked, x.Z || x.S);
  }
});

test('the stored result: each set\'s verdict follows its tests', () => {
  const r = JSON.parse(fs.readFileSync(new URL('../research/edge/gold-zone-sweep-check/result.json', import.meta.url), 'utf8'));
  for (const k of ['setA', 'setB']) { const x = r[k]; assert.equal(x.verdict, x.tests.T1 && x.tests.T2 && x.tests.T3 ? 'PASS' : 'FAIL');
    assert.equal(x.kept.n + x.blocked.n, x.all.n); }
});
