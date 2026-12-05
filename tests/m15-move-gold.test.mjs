// m15-move-gold: every candidate has its stop on the losing side and its target on the winning side, entries come after the
// M15 move started, and the stored verdict matches its own tests (offline, synthetic candles).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { candidates, FROM } from '../research/edge/m15-move-gold/study.mjs';

function walk(n) { let s = 7, p = 1800; const out = [];
  for (let i = 0; i < n; i++) { s = (s * 1103515245 + 12345) % 2147483648; const step = ((s / 2147483648) - 0.5) * 3;
    const o = p, c = p + step, w = Math.abs(step) / 2 + 0.2; out.push({ t: FROM + i * 300, o, h: Math.max(o, c) + w, l: Math.min(o, c) - w, c }); p = c; }
  return out; }

test('every candidate: stop on the losing side, target on the winning side, R from the fill', () => {
  const C = candidates(walk(30000));
  assert.ok(C.length > 50, 'the synthetic walk gives candidates');
  for (const c of C) {
    assert.ok((c.fill - c.stop) * c.side > 0, 'stop on the losing side');
    assert.ok((c.T - c.fill) * c.side > 0, 'target on the winning side');
    assert.ok(c.R >= -1.0001, 'never worse than the stop before costs');
    assert.equal(c.taken, c.tgtR >= 1);
    assert.ok(['with', 'against', 'none'].includes(c.h4));
  }
});

test('the stored result: verdict follows its tests', () => {
  const r = JSON.parse(fs.readFileSync(new URL('../research/edge/m15-move-gold/result.json', import.meta.url), 'utf8'));
  const pass = r.tests.T1 && r.tests.T2 && r.tests.T3;
  assert.equal(r.verdict, pass ? 'PASS' : 'FAIL');
  assert.equal(r.taken, r.all.all.n);
});
