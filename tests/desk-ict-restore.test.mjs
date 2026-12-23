// 23 Dec 2026: booking a jumped stop at the open changed the ICT code, which rebuilt the whole record from one day's candles. Both versions are now known as the same rules
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { freezePlan, rulesHash } from '../ict/replay.mjs';
const prev = (ruleCode) => ({ trades: [], from: '2025-08-01', ruleCode, at: '2026-12-23T14:22:50.281Z', through: 1798035770 });
test('the record from before the jumped-stop change is carried, not rebuilt; an unknown version still rebuilds', () => {
  const o = { from: '2025-08-01', ruleCode: rulesHash() };
  assert.equal(freezePlan(prev('d8fc8924fdd461e1'), o).on, true); assert.equal(freezePlan(prev('4bc3e6887891a06e'), o).on, true); assert.equal(freezePlan(prev('0000000000000000'), o).rebuild, 'code');
});
