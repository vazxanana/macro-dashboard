// node --test tests/obsidian-live-first.test.mjs: the Obsidian page opens on its forward record; a total with replay in it is never "clearly positive" (23 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const J = fs.readFileSync(new URL('../assets/desk-trades.js', import.meta.url), 'utf8');
test('Obsidian opens on Live, and falls back to every trade only when it has no forward one', () => {
  assert.match(J, /FWD = \{ obsidian: true \}/); assert.match(J, /src: FWD\[k\] \? 'live' : 'both'/);
  assert.match(J, /!S\.srcSet && !S\.rows\.some\(function \(r\) \{ return r\.src === 'live'; \}\)\) S\.src = 'both'/);
});
test('with replay rows in the list the verdict is No, whatever the t-score', () => {
  assert.match(J, /'Can it be judged\?', nRp \? 'No' :/); assert.match(J, /only Live counts/);
});
test('an open trade\'s bar ends at its own target', () => { assert.match(J, /hi = nt \? 3 : Math\.max\(1, Math\.min\(10, Math\.round\(tR \* 10\) \/ 10\)\)/); });
