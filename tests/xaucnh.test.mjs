// node --test tests/xaucnh.test.mjs: gold in offshore yuan (16 Dec 2026, owner: "Add XAUCNH") is worked out as XAU_USD x USD_CNH. Offline.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { SYM, DEC, GROUP } = require('../api/_oanda.js');
const bars = require('../api/bars.js');
const core = fs.readFileSync(new URL('../assets/cp-core.js', import.meta.url), 'utf8');

test('the map names the two legs, two decimals, the metal group', () => {
  assert.equal(SYM.xaucnh, 'XAU_USD*USD_CNH'); assert.equal(DEC.xaucnh, 2); assert.equal(GROUP.xaucnh, 'metal');
});
test('the candles multiply on the times both legs have; the high and low keep the body inside', () => {
  const A = [{ time: 1, open: 10, high: 12, low: 9, close: 11, volume: 5 }, { time: 2, open: 11, high: 13, low: 10, close: 12, volume: 6 }, { time: 3, open: 1, high: 1, low: 1, close: 1 }];
  const B = [{ time: 1, open: 7, high: 7.2, low: 6.9, close: 7.1 }, { time: 2, open: 7.1, high: 7.3, low: 7, close: 7.2, live: true }];
  const out = bars.synth(A, B);
  assert.equal(out.length, 2, 'time 3 is on one leg only');
  assert.equal(out[0].open, 70); assert.equal(+out[0].close.toFixed(6), 78.1);
  assert.ok(out[0].high >= Math.max(out[0].open, out[0].close) && out[0].low <= Math.min(out[0].open, out[0].close));
  assert.equal(out[0].high, Math.max(70, 78.1, 12 * 7.2)); assert.equal(out[0].volume, 5);
  assert.equal(out[1].live, true, 'a live candle on either leg is live');
});
test('Charts Pro lists it, and reads it every few seconds, not by stream', () => {
  assert.ok(core.includes("['xaucnh', 2, 'metal']") && core.includes("xaucnh: 'Gold in yuan (offshore)'"));
  assert.ok(core.includes("const NOSTREAM_X = new Set(['xaucnh']);"));
});
