// The guest page: an old closed trade is not shown as a running one, and the invitation leads to the sign-up (23 Dec 2026)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const H = readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');
const card = (x) => {
  const i = H.indexOf('  function guestCard(x, last) {'), src = H.slice(i, H.indexOf('  function renderGuest() {', i)), el = { 'g-setup': {}, 'g-stop': {} };
  new Function('document', 'COUNCIL', 'risk0', 'esc', src + '; return guestCard;')({ getElementById: (k) => el[k] }, { at: 1, trades: [] }, () => 10, String)(x, null);
  return el;
};
const T = (days, status) => ({ side: 'sell', entry: 100, stop: 110, t1: 70, status, opened: Date.now() / 1000 - days * 86400 - 60 });
test('a closed trade older than a week says how old it is; a fresh or open one says nothing', () => {
  assert.match(card(T(20, 'be'))['g-stop'].textContent, /opened 20 days ago; none has opened since/);
  assert.equal(card(T(2, 'win'))['g-stop'].textContent, ''); assert.equal(card(T(20, 'open'))['g-stop'].textContent, ''); assert.equal(card(null)['g-stop'].textContent, '');
});
test('no mention of the charts that left the page; the invitation opens the sign-up', () => {
  assert.doesNotMatch(card(T(20, 'be'))['g-setup'].innerHTML + card(null)['g-setup'].innerHTML, /charts? above/);
  assert.match(H, /id="g-join-su">Create one<\/button>/); assert.match(H, /getElementById\('ms-gate-su'\); if \(b\) b\.click\(\)/);
});
