// node --test tests/session-hours.test.mjs: one set of session hours on every clock, from each city's own time (23 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), H = rd('market-structure.html'), P = rd('assets/pet-desk.js');
const body = (s, from) => { const i = s.indexOf(from); assert.ok(i > 0, from); const j = s.indexOf('function (d) {', i), e = /week: ny\[1\] \};\s*\}/.exec(s.slice(j)); return s.slice(j, j + e.index + e[0].length); };
const desk = new Function('return ' + body(H, 'window.msSess = '))(), at = (x) => desk(new Date(x));
test('winter and summer hours follow each city', () => {
  assert.deepEqual(at('2026-12-23T10:46:30Z'), { Asia: [0, 9], London: [8, 17], 'New York': [13, 22], week: 22 });
  assert.deepEqual(at('2026-07-15T10:00:00Z'), { Asia: [0, 9], London: [7, 16], 'New York': [12, 21], week: 21 });
  assert.deepEqual(at('2026-03-16T23:59:59Z'), { Asia: [0, 9], London: [8, 17], 'New York': [12, 21], week: 21 }, 'the weeks when only New York has moved');
});
test('the companion reads the same function, and no clock keeps fixed hours', () => {
  const squash = (s) => s.replace(/\s+/g, ' ');
  assert.equal(squash(body(P, 'var sess = ')), squash(body(H, 'window.msSess = ')));
  assert.doesNotMatch(H, /\['Asia', 22, 7\]|a: 12\.5, b: 21/); assert.doesNotMatch(P, /12\.5, 21/);
});
test('the Markets page leaves the chart library\'s own table alone', () => { assert.match(rd('markets.html'), /\.tv-lightweight-charts table \{ border-spacing: 0; \}/); });

const CP = rd('assets/cp-core.js'), MK = rd('assets/markets.js');
const fn = (s, from) => { const i = s.indexOf(from); assert.ok(i > 0, from); const j = s.indexOf('function (', i); return new Function('return ' + s.slice(j, s.indexOf(" : ''; }", j) + 8))(); };
test('Christmas Day and New Year\u2019s Day are closed on every clock, from 17:00 New York the evening before', () => {
  const all = [fn(H, 'window.msShut = '), fn(P, 'var shut = '), fn(MK, 'var shut = ')], cp = fn(CP, 'const holiday = ');
  for (const [t, want] of [['2026-12-24T21:59:00Z', ''], ['2026-12-24T22:00:00Z', 'Christmas Day'], ['2026-12-25T21:59:00Z', 'Christmas Day'], ['2025-12-25T22:00:00Z', ''], ['2026-12-31T22:30:00Z', 'New Year\u2019s Day'], ['2027-01-01T12:00:00Z', 'New Year\u2019s Day'], ['2026-07-15T12:00:00Z', '']]) {
    const d = new Date(t); for (const f of all) assert.equal(f(d), want, t); assert.equal(cp(+d / 1000), want, t); }
});
