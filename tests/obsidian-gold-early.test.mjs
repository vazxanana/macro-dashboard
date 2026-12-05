// obsidian-gold-early: the one-sided p, the per-lead verdict rule and the stored result (offline).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pOne, judge, MID } from '../research/edge/obsidian-gold-early/study.mjs';

test('one-sided p: 0.5 at zero, about 0.025 at 1.96, symmetric', () => {
  assert.ok(Math.abs(pOne(0) - 0.5) < 1e-6);
  assert.ok(Math.abs(pOne(1.96) - 0.025) < 1e-3);
  assert.ok(Math.abs(pOne(-1.96) - 0.975) < 1e-3);
});

test('a lead passes only when kept beats skipped clearly, in both halves, and skipped loses', () => {
  const B = []; let s = 3;
  for (let i = 0; i < 2000; i++) { s = (s * 1103515245 + 12345) % 2147483648; const u = s / 2147483648, ts = MID + (i % 2 ? 1 : -1) * 86400 * (1 + i);
    const choch = i % 3 !== 0; B.push({ id: 'g1', ts, side: i % 4 ? 1 : -1, net: (choch ? 0.4 : -0.6) + (u - 0.5), choch, C: false, skip: false }); }
  const r = judge(B, B), l1 = r.find((x) => x.id === 'L1');
  assert.equal(l1.verdict, 'PASS');
  assert.equal(r.find((x) => x.id === 'L2').verdict, 'FAIL');   // nothing skipped
});

test('the stored result: each verdict follows its three tests', () => {
  const r = JSON.parse(fs.readFileSync(new URL('../research/edge/obsidian-gold-early/result.json', import.meta.url), 'utf8'));
  for (const l of r.leads) assert.equal(l.verdict, l.A && l.B && l.C ? 'PASS' : 'FAIL');
  assert.deepEqual(r.passed, r.leads.filter((l) => l.verdict === 'PASS').map((l) => l.id));
});
