// Security pass, 9 Dec 2026: the trading-status answer needs the site sign-in and the member's own name; open live streams are capped. Offline.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const H = require('../api/ctrader-link.js'), T = H._t;
const env = { CTRADER_CLIENT_ID: 'i', CTRADER_CLIENT_SECRET: 's', CTRADER_LINK_KEY: 'k', BLOB_READ_WRITE_TOKEN: 't' };
const res = () => { const r = { code: 0, body: null, setHeader() {}, status(c) { r.code = c; return r; }, json(b) { r.body = b; return r; } }; return r; };
const store = { get: async (k) => (k === 'trade-carlos' ? { box: { at: '2026-12-01T00:00:00Z', tail: '0557' } } : null), set: async () => {} };
const run = async (who, u) => { const r = res(); await H.handle({ method: 'GET', query: { 'trade-status': u }, headers: {} }, r, { env, WS: function () {}, deps: { who: async () => who, store, blobUsers: async () => ({ users: { carlos: { perms: { liveTrade: '0557' } } } }), builtIns: {} } }); return r; };
test('trade-status: not signed in is refused, another member is refused, the member and the owner are answered', async () => {
  assert.equal((await run(null, 'carlos')).code, 401);
  assert.equal((await run({ u: 'bob' }, 'carlos')).code, 404);   // 404, not 403: another member's name is not confirmed (main's answer, 10 Dec 2026)
  const own = await run({ u: 'carlos' }, 'carlos'); assert.equal(own.code, 200); assert.equal(own.body.approved, true);
  assert.equal((await run({ u: 'owner' }, 'carlos')).code, 200);
});
test('live streams: three at a time a member, a slot is freed once, other members are not affected', () => {
  const a = [T.liveSlot('x'), T.liveSlot('x'), T.liveSlot('x')]; assert.ok(a.every(Boolean)); assert.equal(T.liveSlot('x'), null);
  assert.ok(T.liveSlot('y')); a[0](); a[0](); const again = T.liveSlot('x'); assert.ok(again); assert.equal(T.liveSlot('x'), null);
  a[1](); a[2](); again();
});
