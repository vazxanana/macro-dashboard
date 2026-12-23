// node --test tests/council-plain.test.mjs: the broker connection's messages in words, and the old systems' history folded (23 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const H = fs.readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');
test('a missing setting is said in words; an unknown message stays as written', () => {
  const f = new Function('return ' + /const mirrorWords = (\(t\) => .+);\n/.exec(H)[1])();
  assert.match(f('not configured: CTRADER_CLIENT_ID missing'), /^Not connected: /); assert.doesNotMatch(f('not configured: CTRADER_CLIENT_ID missing'), /CTRADER_/);
  assert.equal(f('error: could not reach the cTrader demo server'), 'Could not reach the cTrader demo server'); assert.equal(f('ok · 2 open'), 'ok · 2 open'); assert.equal(f('error: NOT_ENOUGH_MONEY'), 'error: NOT_ENOUGH_MONEY');
});
test('what trades now is in view, how it stood before is folded', () => {
  const c = H.slice(H.indexOf('id="ms-sys-book"'), H.indexOf('id="ms-fwd"'));
  assert.ok(c.indexOf('sys-now') < c.indexOf('<details') && c.indexOf('<details') < c.indexOf('Live on paper:') && c.indexOf('ms-sys-fin') < c.indexOf('</details>'));
});
