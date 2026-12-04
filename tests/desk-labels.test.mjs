// A desk record keeps its rule's name up to 96 characters (4 Dec 2026: names were cut at 56, "…2 ATR stop, 8").
import test from 'node:test';
import assert from 'node:assert/strict';
import { clean } from '../council/mosha-desk.mjs';

test('a desk record keeps a long rule name whole', () => {
  const label = 'M30 engulf Wed-Fri, limit 0.25 ATR behind, 2 ATR stop, 8 candles, 2R';
  const r = clean({ id: 'obsidian-g3-b1', kind: 'obsidian-g3', label, side: 1, t: 1796000000, entry: 3600, stop: 3590, target: 3620, status: 'open', R: null, h: '30m', l: '5m', log: [] });
  assert.ok(r, 'the record is kept');
  assert.equal(r.label, label);
  const long = 'x'.repeat(120);
  assert.equal(clean({ id: 'dom-h1-b1', kind: 'dom-h1', label: long, side: 1, t: 1796000000, entry: 3600, stop: 3590, target: null, status: 'open', R: null, h: '1h', l: '5m', log: [] }).label.length, 96);
});
