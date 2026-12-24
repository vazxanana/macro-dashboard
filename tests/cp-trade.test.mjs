// node --test tests/cp-trade.test.mjs: the ticket of the trade panel on Charts Pro (assets/cp-trade.js), its pure part
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { draft, wrong, reward } = createRequire(import.meta.url)('../assets/cp-trade.js');
const B = Array.from({ length: 20 }, () => ({ high: 4005, low: 3995 }));
test('a new ticket has its stop on the losing side and its target at twice the risk', () => {
  assert.deepEqual(draft(B, 'buy', 4000, 1), { stop: 3985, target: 4030 }); assert.deepEqual(draft(B, 'sell', 4000, 1), { stop: 4015, target: 3970 });
  const flat = draft([], 'buy', 1.1, 5); assert.ok(flat.stop < 1.1 && flat.target > 1.1);
});
test('a ticket without a stop, or with a level on the wrong side, says so', () => {
  const o = { side: 'buy', kind: 'now', stop: 3990, target: 4020 }; assert.equal(wrong(o, 4000), ''); assert.equal(reward(o, 4000), 2);
  assert.match(wrong({ ...o, stop: 0 }, 4000), /needs a stop/); assert.match(wrong({ ...o, stop: 4001 }, 4000), /below/); assert.match(wrong({ ...o, target: 3999 }, 4000), /above/); assert.match(wrong({ ...o, side: 'sell' }, 4000), /above/);
  assert.match(wrong({ ...o, kind: 'limit', entry: 4001 }, 4000), /choose Now/); assert.equal(wrong({ ...o, kind: 'limit', entry: 3995 }, 4000), ''); assert.match(wrong(o, null), /Waiting/); assert.equal(wrong({ ...o, target: null }, 4000), '');
});
