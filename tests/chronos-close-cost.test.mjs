// Closing a trade puts a row on top of the journal. A rule that counts the position of table rows makes the browser restyle all 50 rows for it (24 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('ChronosTrade: no stripe by position on the journal rows', () => {
  assert.doesNotMatch(read('backtest.html'), /#jbody tr:nth-child\((even|odd|2n)/);
});
test('the entrance delays of a page leave table rows alone', () => {
  const rules = read('assets/soft.css').match(/section\.story\) > [^{]*nth-child\([^{]*\{/g);
  assert.equal(rules.length, 4);
  for (const r of rules) assert.match(r, /> :not\(tr\):nth-child/);
});
