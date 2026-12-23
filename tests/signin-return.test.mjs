// node --test tests/signin-return.test.mjs: each closed page's "Sign in" opens the sign-in card and brings the member back (23 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const src = /  var toPg = [^\n]*/.exec(rd('market-structure.html'))[0];
const run = (search, signed) => { let to = null, guest = '1'; const f = new Function('location', 'owner', 'R', 'guest', 'out', src + '\nout(guest);'); f({ search, replace: (u) => { to = u; } }, false, signed ? {} : null, guest, (g) => { guest = g; }); return { to, guest }; };
test('the pages link to it, and only the listed pages are ever opened', () => {
  for (const [f, k, page] of [['macro-desk.html', 'macro', '/macro-desk'], ['backtest.html', 'chronos', '/backtest'], ['live.html', 'live', '/live']]) {
    assert.ok(rd(f).includes(`href="/?signin=${k}">Sign in</a>`), f); assert.equal(run('?signin=' + k, true).to, page); assert.deepEqual(run('?signin=' + k, false), { to: null, guest: null }, 'the card opens after "Continue as guest" too'); }
  for (const q of ['', '?signin=//evil.test', '?signin=constructor', '?signin=https://x', '?x=macro']) assert.deepEqual(run(q, true), { to: null, guest: '1' }, q);
});
test('an invited member comes back to the same Studio session; anything but a session code is left out', () => {
  assert.match(rd('studio.html'), /id="st-in" href="\/\?signin=studio" hidden/); assert.ok(rd('assets/studio.js').includes("'/?signin=studio&room=' + encodeURIComponent(code)"));
  assert.equal(run('?signin=studio&room=ABC234', true).to, '/studio?room=ABC234'); assert.equal(run('?signin=studio', true).to, '/studio'); for (const r of ['//evil.test', 'ABC23', 'ABC2345', '%22%3E']) assert.equal(run('?signin=studio&room=' + r, true).to, '/studio', r);
  assert.deepEqual(run('?signin=studio&room=ABC234', false), { to: null, guest: null });
});
