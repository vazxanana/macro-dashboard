// 23 Dec 2026: a result that rounds to nothing carries no sign, a file's time reads as a date, and the live form shows round percentages
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
test('no "\u22120.00R": the sign goes when the figure rounds to zero', () => {
  for (const f of ['desk', 'record', 'replay', 'sop', 'systems']) {
    const m = /var fR = (function \(v\) \{.*?\});\n/.exec(read(`assets/mosha-${f}.js`)), fR = new Function('return ' + m[1])();
    assert.deepEqual([-0.003, 0.003, -0.006, 0.006, 0, null].map(fR), ['0.00R', '0.00R', '\u22120.01R', '+0.01R', '0.00R', '\u2014'], f);
  }
  assert.doesNotMatch(read('market-structure.html'), /fR = [^\n]{0,40}\$\{v > 0 \? '\+' : v < 0/);
});
test('the Edge lab writes a build time as a date', () => {
  const s = read('edge-lab.html'), i = s.indexOf('  function day(iso)'), j = s.indexOf('\n', s.indexOf('  function plainDates('));
  const f = new Function('MON', s.slice(i, j) + '\nreturn plainDates;')('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '));
  assert.match(f('2025-11-09T07:03:28.538Z'), /^9 Nov 2025, 07:03 UTC$/); assert.match(f('from 2025-01-02 to 2025-03-04.'), /^from 2 Jan 2025 to 4 Mar 2025\.$/); assert.equal(f('v2025-01-02-b'), 'v2025-01-02-b');
});
test('the live settings form holds round percentages, and saving one gives the same share back', () => {
  const m = /var pc = (function \(v\) \{.*?\});/.exec(read('live.html')), pc = new Function('return ' + m[1])();
  assert.deepEqual([0.14, 0.07, 0.29, 0.0005, 0.0125].map(pc), [14, 7, 29, 0.05, 1.25]);
});
test('the live page: a result under half a cent has no sign, and a level day stays level', () => {
  const s = read('live.html'), i = s.indexOf('function signedIn(c)'), f = new Function('cls', 'accountAmount', s.slice(i, s.indexOf('\n', i)) + '\nreturn signedIn("USD");')((n) => (n > 0 ? 'up' : 'dn'), (n, c) => c + ' ' + n.toFixed(2));
  assert.equal(f(-0.004), 'USD 0.00'); assert.equal(f(8.4 + 12.1 - 20.5), 'USD 0.00'); assert.equal(f(-8.4).text, '\u2212USD 8.40'); assert.match(s, /by\[d\]\.net = Math\.round\(by\[d\]\.net \* 100\) \/ 100/);
});
test('the journal: eight tiles fill their rows, and the five stars stay on one line', () => {
  const s = read('assets/ms-tj.js'); for (const n of [2, 4, 8]) assert.match(s, new RegExp(`\\.tj-stats \\{[^}]*repeat\\(${n}, minmax\\(0, 1fr\\)\\)`)); assert.match(s, /\.tj-note \.tj-stars span \{ display: inline; \}/);
});
test('the live page: percentages and closed results without a currency follow the same rule', () => {
  const m = /function twoSigned\(n\) \{.*?return .*?; \}/.exec(read('live.html')), f = new Function(m[0] + '; return twoSigned;')();
  assert.deepEqual([-0.004, 0.004, -0.006, 12.5, 0].map(f), ['0.00', '0.00', '\u22120.01', '+12.50', '0.00']); assert.equal(read('live.html').split('twoSigned(').length - 1, 4);
});
