// Markets, one market: "How busy it is" judges the figure it prints (23 Dec 2026)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const js = readFileSync(new URL('../assets/markets.js', import.meta.url), 'utf8');
const line = /var v1 = Math\.round[^\n]*/.exec(js)[0], word = (vr) => new Function('ms', line + ' return [v1, vw];')({ vr });
test('the words follow the printed figure', () => {
  assert.deepEqual([1.26, 1.24, 1, 0.74, 0.76].map((v) => { const [n, w] = word(v); return n.toFixed(1) + ' ' + w.split(' ')[0]; }), ['1.3 busier', '1.2 about', '1.0 about', '0.7 quieter', '0.8 about']);
});
test('the method of the expected range is folded, its warning stays', () => {
  assert.match(js, /<details><summary>How this is worked out<\/summary><p>Fitted on this market[^\n]*a planning aid, not a signal[^\n]*<\/p><\/details><\/div>/);
});
