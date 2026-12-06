// node --test tests/mirror-log-fold.test.mjs: the same error line again is folded into the one before it (council/ctrader-mirror.mjs
// foldLog, 6 Dec 2026), so a weekend of broker refusals does not push the week's opens and closes out of the 300-line log
import test from 'node:test';
import assert from 'node:assert/strict';
import { foldLog } from '../council/ctrader-mirror.mjs';

const E = 'error: CANT_ROUTE_REQUEST: Cannot route request';

test('repeated identical errors become one line with a count and the latest time', () => {
  let log = [{ at: '2026-12-03T17:00:20Z', msg: 'USDCAD position 1 closed at the broker', trade: 'x' }];
  for (let i = 0; i < 60; i++) log = foldLog(log, [{ at: `2026-12-05T10:${String(i).padStart(2, '0')}:00Z`, msg: E }]);
  assert.equal(log.length, 2);
  assert.equal(log[0].msg, 'USDCAD position 1 closed at the broker');
  assert.deepEqual(log[1], { at: '2026-12-05T10:00:00Z', msg: E, n: 60, lastAt: '2026-12-05T10:59:00Z' });
});

test('a different line in between starts a new error line; trade lines are never folded', () => {
  const t = { at: 'a', msg: 'opened buy XAUUSD 0.01 lot', trade: 't1' };
  const log = foldLog([], [{ at: '1', msg: E }, { at: '2', msg: 'error: could not reach the cTrader demo server' }, { at: '3', msg: E }, t, { ...t, at: 'b' }]);
  assert.equal(log.length, 5);
  assert.ok(log.every((l) => l.n == null));
});

test('an error line carrying more than a time and a message is kept whole', () => {
  const log = foldLog([{ at: '1', msg: E }], [{ at: '2', msg: E, trade: 'x' }]);
  assert.equal(log.length, 2);
});

test('the log keeps the newest 300 lines', () => {
  const add = Array.from({ length: 320 }, (_, i) => ({ at: String(i), msg: `line ${i}` }));
  const log = foldLog([], add);
  assert.equal(log.length, 300);
  assert.equal(log[0].msg, 'line 20');
});
