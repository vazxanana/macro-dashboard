// obsidian-choch-location: the M5 line chart and the check read only candles closed before the fill; the stored verdict follows its tests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { lineChart, checker } from '../research/edge/obsidian-choch-location/study.mjs';

const T0 = Date.UTC(2024, 0, 1) / 1000;
function walk(n, seed = 9) { let s = seed, p = 2000; const out = [];
  for (let i = 0; i < n; i++) { s = (s * 1103515245 + 12345) % 2147483648; const step = ((s / 2147483648) - 0.5) * 4;
    const o = p, c = p + step, w = Math.abs(step) / 2 + 0.2; out.push({ t: T0 + i * 300, o, h: Math.max(o, c) + w, l: Math.min(o, c) - w, c }); p = c; }
  return out; }

test('line chart: a CHoCH is a break of a swing close against the previous break', () => {
  const c = [10, 11, 12, 11, 10, 9, 8, 9, 10, 11, 12, 13, 12.5, 12, 11, 10, 9, 7];
  const L = lineChart(c.map((x, i) => ({ t: i, o: x, h: x, l: x, c: x })));
  assert.equal(L.brk[11], 1); assert.equal(L.ch[11], 0);     // 13 closes above the swing close 12: the first break, no CHoCH yet
  assert.equal(L.brk[17], -1); assert.equal(L.ch[17], -1);   // 7 closes below the swing close 8 after an up break: a CHoCH down
  assert.equal([...L.brk].filter(Boolean).length, 2);
});

test('no look ahead: candles after the fill do not change the answer', () => {
  const m5 = walk(30000), a = checker(m5);
  for (const cut of [12000, 20000, 26000]) { const b = checker(m5.slice(0, cut)), t = m5[cut].t;
    for (const side of [1, -1]) assert.deepEqual(a(t, side), b(t, side)); }
});

test('the stored result: the verdict follows its tests', () => {
  const r = JSON.parse(fs.readFileSync(new URL('../research/edge/obsidian-choch-location/result.json', import.meta.url), 'utf8'));
  assert.equal(r.verdict, r.tests.T1 && r.tests.T2 && r.tests.T3 ? 'PASS' : 'FAIL');
  assert.equal(r.kept.n + r.skipped.n, r.all.n);
});
