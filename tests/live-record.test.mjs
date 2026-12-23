// The bot's record on the Live account page outlives the broker's 30-day window (23 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { keepClosed } from '../council/live-account.mjs';
const page = fs.readFileSync(new URL('../live.html', import.meta.url), 'utf8');
const c = (positionId, closedAt, net) => ({ positionId, closedAt, net });

test('a closing deal of the bot stays after 30 days; a hand trade and another account do not', () => {
  const prev = { account: '…321', closed: [c('5', '2026-12-10', 3), c('1', '2026-11-30', 10), c('2', '2026-11-29', -4)] }, out = { account: '…321', balance: 9, closed: [c('6', '2026-12-30', 1), c('5', '2026-12-10', 3)] };
  const r = keepClosed(out, prev, ['1', 5]); assert.deepEqual(r.closed.map((x) => x.positionId), ['6', '5', '1']); assert.equal(r.balance, 9);
  assert.deepEqual(keepClosed(r, r, ['1', '5']).closed.length, 3, 'the same again adds nothing');
  assert.equal(keepClosed(out, { ...prev, account: '…999' }, ['1']), out); assert.equal(keepClosed(out, null, ['1']), out); assert.equal(keepClosed(out, prev, []), out);
  const parts = keepClosed({ account: 'a', closed: [c('1', 'b', 2)] }, { account: 'a', closed: [c('1', 'a', 1), c('1', 'b', 2)] }, ['1']); assert.equal(parts.closed.length, 2, 'both parts of one position');
});
test('the page: yesterday is not today, an old read is said', () => {
  const fn = (n) => { const i = page.indexOf('  function ' + n + '('); return page.slice(i, page.indexOf('\n', i)); }, day = new Function(fn('dayStartOf') + 'return dayStartOf;')(), old = new Function('stamp', fn('oldRead') + 'return oldRead;')((x) => 'at ' + x);
  const today = new Date().toISOString().slice(0, 10), t = (m) => new Date(Date.now() - m * 60e3).toISOString();
  assert.equal(day({ day: { day: today, start: 100 } }), 100); assert.equal(day({ day: { day: '2026-01-01', start: 100 } }), null); assert.equal(day({ day: { day: today, start: null } }), null); assert.equal(day(null), null);
  assert.equal(old({ at: t(30) }), ''); assert.match(old({ at: t(120) }), /^at /); assert.equal(old(null), '');
});
