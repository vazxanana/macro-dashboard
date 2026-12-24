// A script's inputs as settings fields on Charts Pro (24 Dec 2026): which field each gets, and that the stored value stays Pine's own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), C = require('../assets/cp-core.js'), M = require('../assets/ms-script.js');

test('a time range is taken apart and put together again, days kept', () => {
  assert.deepEqual(C.sesParts('0200-0800'), { a: '02:00', b: '08:00', days: '' });
  assert.deepEqual(C.sesParts('2100-2300:23456'), { a: '21:00', b: '23:00', days: ':23456' });
  assert.equal(C.sesJoin('21:00', '23:30', ':23456'), '2100-2330:23456');
  for (const v of ['24x7', '0900-1200,1300-1500', '2500-0800', '200-800', '']) assert.equal(C.sesParts(v), null, v);
  assert.equal(C.sesJoin('', '08:00', ''), null, 'an emptied field is no time');
});
test('a typed time, 24 hours', () => {
  assert.deepEqual(['9', '930', '9:30', '21.30', '2130', ' 00:00 '].map(C.clock24), ['09:00', '09:30', '09:30', '21:30', '21:30', '00:00']);
  for (const v of ['24:00', '9:75', '', 'noon', '9 pm']) assert.equal(C.clock24(v), null, v);
  assert.equal(C.clockStep('23:50', 15), '00:05'); assert.equal(C.clockStep('00:00', -15), '23:45');
});
test('a colour gives its swatch and keeps its see-through part', () => {
  assert.deepEqual(C.colParts('#F23645'), { hex: '#f23645', a: '' }); assert.deepEqual(C.colParts('#f2364580'), { hex: '#f23645', a: '80' });
  assert.deepEqual(C.colParts('rgba(255, 0, 16, 0.5)'), { hex: '#ff0010', a: '80' }); assert.deepEqual(C.colParts('rgb(1,2,3)'), { hex: '#010203', a: '' }); assert.deepEqual(C.colParts('#fa0'), { hex: '#ffaa00', a: '' }); assert.equal(C.colParts('red'), null);
});
test('each input gets its field, and older scripts are read by their value', () => {
  const f = (kind, def, more) => C.fieldOf({ kind, def, ...more }, def);
  assert.equal(f('session', '0200-0800'), 'times'); assert.equal(f('string', '0200-0800'), 'times'); assert.equal(f('session', '0900-1200,1300-1500'), 'text', 'two ranges stay text');
  assert.equal(f('color', '#f23645'), 'colour'); assert.equal(f('string', '#f23645'), 'colour'); assert.equal(f('string', 'America/New_York'), 'zone'); assert.equal(f('string', 'GMT+2'), 'zone'); assert.equal(f('string', 'Buy/Sell'), 'text'); assert.equal(f('string', 'My label'), 'text');
  assert.equal(f('string', 'a', { options: ['a', 'b'] }), 'list'); assert.equal(f('bool', true), 'tick'); assert.equal(f('int', 90), 'number'); assert.equal(f('int', 1.7e12, { when: true }), 'date'); assert.equal(f('timeframe', '60'), 'frame');
});
test('the same times on another clock, summer and winter', () => {
  const at = (d) => Date.parse(d) / 1000;
  assert.equal(C.onClock('0200-0800', 'America/New_York', 'Europe/London', at('2026-12-24T12:00Z')), '07:00–13:00');
  assert.equal(C.onClock('0200-0800:23456', 'America/New_York', 'UTC', at('2026-07-01T12:00Z')), '06:00–12:00');
  assert.equal(C.onClock('2100-2300', 'America/New_York', 'Europe/London', at('2026-12-24T12:00Z')), '02:00–04:00');
  assert.equal(C.onClock('0200-0800', 'Europe/London', 'Europe/London', at('2026-12-24T12:00Z')), ''); assert.equal(C.onClock('0200-0800', 'GMT+2', 'UTC', 0), '');
});
test('the engine says group, tooltip, date and the clock of each range', () => {
  const src = `//@version=5
indicator("Range", overlay=true)
g = "RANGE LINES"
c = input.color(color.new(#ffffff, 50), "Line", group=g, tooltip="The line")
t1 = input.session("0200-0800", "T1", group=g)
t2 = input.session("0800-1200", "T2")
d = input.time(timestamp("2026-01-05 00:00"), "From")
a = not na(time(timeframe.period, t1 + ":1234567", "Europe/London"))
b = not na(time(timeframe.period, t2))
plot(a or b ? close : na, color=c)`;
  const B = Array.from({ length: 60 }, (_, i) => ({ time: 1767571200 + i * 3600, open: 1, high: 2, low: 0.5, close: 1.5, volume: 1 }));
  const r = M.run('pine', src, B, { timezone: 'America/New_York', baseSec: 3600 }); assert.ok(!r.error, r.error);
  const by = Object.fromEntries(r.inputs.map((q) => [q.k, q]));
  assert.equal(by.Line.group, 'RANGE LINES'); assert.equal(by.Line.tip, 'The line'); assert.equal(by.T2.group, undefined); assert.equal(by.From.when, true);
  assert.equal(C.fieldOf(by.Line, by.Line.def), 'colour');
  assert.deepEqual({ ...r.zones }, { '0200-0800': 'Europe/London', '0800-1200': 'America/New_York' });
});
