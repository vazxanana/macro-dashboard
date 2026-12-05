// gold-fvg-fails: FVGs are found on closed candles only, the trades keep their stops, and the stored verdicts follow their tests (offline).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fvgs, readingA, readingB } from '../research/edge/gold-fvg-fails/study.mjs';

const T0 = Date.UTC(2024, 0, 1) / 1000;
function walk(n, seed = 7) { let s = seed, p = 2000; const out = [];
  for (let i = 0; i < n; i++) { s = (s * 1103515245 + 12345) % 2147483648; const step = ((s / 2147483648) - 0.5) * 4;
    const o = p, c = p + step, w = Math.abs(step) / 2 + 0.2; out.push({ t: T0 + i * 300, o, h: Math.max(o, c) + w, l: Math.min(o, c) - w, c }); p = c; }
  return out; }

test('an FVG is the gap between candle i-2 and candle i, at least 0.2 ATR', () => {
  const B = [{ t: 0, o: 10, h: 11, l: 9, c: 10.5 }, { t: 900, o: 10.5, h: 14, l: 10.4, c: 13.8 }, { t: 1800, o: 13.8, h: 15, l: 12, c: 14.5 }];
  const F = fvgs(B, 900);
  assert.equal(F.length, 1); assert.equal(F[0].s, 1); assert.equal(F[0].bot, 11); assert.equal(F[0].top, 12); assert.equal(F[0].end, 2700);
});

test('later candles do not change earlier trades, and every trade loses at most its stop before costs', () => {
  const m5 = walk(20000), cut = 15000, tEnd = m5[cut - 1].t - 86400;
  for (const f of [readingA, readingB]) {
    const a = f(m5).filter((t) => t.ts < tEnd), b = f(m5.slice(0, cut)).filter((t) => t.ts < tEnd);
    assert.ok(a.length > 0); assert.deepEqual(a, b);
    for (const t of a) { assert.ok(t.gross >= -1 - 1e-9); assert.ok(t.net <= t.gross); }
  }
});

test('the stored result: each reading\'s verdict follows its tests', () => {
  const r = JSON.parse(fs.readFileSync(new URL('../research/edge/gold-fvg-fails/result.json', import.meta.url), 'utf8'));
  const A = r.readingA, B = r.readingB;
  assert.equal(A.verdict, A.tests.A1 && A.tests.A2 ? 'HOLDS' : 'DOES NOT HOLD');
  assert.equal(B.verdict, B.tests.B1 && B.tests.B2 && B.tests.B3 ? 'HOLDS' : 'DOES NOT HOLD');
  assert.equal(B.fvgArrival.all.n + B.quietArrival.all.n, B.trades);
});
