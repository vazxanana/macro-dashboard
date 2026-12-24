// node --test tests/cp-trade.test.mjs: the ticket of the trade panel on Charts Pro (assets/cp-trade.js), its pure part
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { draft, wrong, reward, editWrong, change, waits, aim, totals, inR } = createRequire(import.meta.url)('../assets/cp-trade.js');
const B = Array.from({ length: 20 }, () => ({ high: 4005, low: 3995 }));
test('a new ticket has its stop on the losing side and its target at twice the risk', () => {
  assert.deepEqual(draft(B, 'buy', 4000, 1), { stop: 3985, target: 4030 }); assert.deepEqual(draft(B, 'sell', 4000, 1), { stop: 4015, target: 3970 });
  const flat = draft([], 'buy', 1.1, 5); assert.ok(flat.stop < 1.1 && flat.target > 1.1);
});
test('a ticket without a stop, or with a level on the wrong side, says so', () => {
  const o = { side: 'buy', kind: 'now', stop: 3990, target: 4020 }; assert.equal(wrong(o, 4000), ''); assert.equal(reward(o, 4000), 2);
  assert.match(wrong({ ...o, stop: 0 }, 4000), /needs a stop/); assert.match(wrong({ ...o, stop: 4001 }, 4000), /below/); assert.match(wrong({ ...o, target: 3999 }, 4000), /above/); assert.match(wrong({ ...o, side: 'sell' }, 4000), /above/);
  assert.equal(wrong({ ...o, kind: 'limit', entry: 4001 }, 4000), ''); assert.equal(waits({ side: 'buy', entry: 4001 }, 4000), 'stop'); assert.equal(waits({ side: 'buy', entry: 3999 }, 4000), 'limit'); assert.equal(waits({ side: 'sell', entry: 3999 }, 4000), 'stop'); assert.match(wrong({ ...o, kind: 'limit', entry: 4000 }, 4000), /choose Now/); assert.equal(wrong({ ...o, kind: 'limit', entry: 3995 }, 4000), ''); assert.match(wrong(o, null), /Waiting/); assert.equal(wrong({ ...o, target: null }, 4000), '');
});
test('changing a trade: an open stop only closer, a waiting order freely, and only what changed is sent', () => {
  const was = { entry: 4000, stop: 3990, target: 4020 }, e = { side: 'buy', rest: false, ...was, was }; assert.equal(editWrong(e, 4005), ''); assert.equal(change(e), null);
  assert.equal(editWrong({ ...e, stop: 3995 }, 4005), ''); assert.deepEqual(change({ ...e, stop: 3995, target: null }), { stop: 3995, target: null }); assert.match(editWrong({ ...e, stop: 3980 }, 4005), /closer/); assert.match(editWrong({ ...e, stop: 4006 }, 4005), /past the price/); assert.match(editWrong({ ...e, stop: 0 }, 4005), /needs a stop/); assert.match(editWrong({ ...e, target: 4001 }, 4005), /above/);
  const s = { side: 'sell', rest: false, entry: 4000, stop: 4010, target: 3980, was: { entry: 4000, stop: 4010, target: 3980 } }; assert.equal(editWrong({ ...s, stop: 4005 }, 3995), ''); assert.match(editWrong({ ...s, stop: 4015 }, 3995), /closer/);
  const r = { ...e, rest: true, type: 'limit' }; assert.equal(editWrong({ ...r, entry: 3985, stop: 3970 }, 4005), ''); assert.match(editWrong({ ...r, entry: 4010 }, 4005), /must stay below/); assert.match(editWrong({ ...r, type: 'stop', entry: 3995 }, 4005), /must stay above/); assert.deepEqual(change({ ...r, entry: 3985 }), { entry: 3985 });
});
test('a target at 1R, 2R or 3R follows the entry and the stop; totals keep currencies apart and never guess a missing figure', () => {
  const b = { side: 'buy', kind: 'now', stop: 3990, target: 4001, r: 3 }; assert.equal(aim(b, 4000, 2), 4030); assert.equal(aim({ ...b, stop: 3995 }, 4000, 2), 4015); assert.equal(aim({ ...b, kind: 'limit', entry: 3992 }, 4000, 2), 3998); assert.equal(aim({ ...b, r: undefined }, 4000, 2), 4001); assert.equal(aim({ ...b, side: 'sell', stop: 4010, r: 1 }, 4000, 2), 3990); assert.equal(aim(b, null, 2), 4001);
  const c = (ccy, pnl, risk = 50, state = 'open') => ({ ccy, pnl, risk, state }); assert.deepEqual(totals([{ copies: [c('USD', 10), c('GBP', -5)] }, { copies: [c('USD', 5), c('USD', 0, 50, 'resting')] }]), [['USD', 15], ['GBP', -5]]); assert.deepEqual(totals([{ copies: [c('USD', null), c('USD', 5)] }]), [['USD', null]]);
  assert.equal(inR([c('USD', 50), c('GBP', 100), c('USD', null)]), 1.5); assert.equal(inR([c('USD', 0, 50, 'resting')]), null);
});
