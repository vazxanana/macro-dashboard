// The Sunday password (api/_weekly-password.js), offline: the store, the member list and the mail sender are fakes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), W = require('../api/_weekly-password.js'), P = require('../api/_password.js');
const SUN = Date.parse('2026-12-27T09:05:00Z');
function rig(o = {}) {
  const x = { cfg: [{ u: 'macro', email: 'someone@example.com' }], data: { users: { macro: { name: 'Macro', role: 'viewer', hash: P.make('old password 1'), perms: { macro: true } }, other: { name: 'Other', role: 'viewer', hash: 'h' } } }, mail: [], now: SUN, ...o };
  x.run = () => W.run({ OWNER_EMAIL: 'boss@example.com' }, { now: () => x.now, store: { get: async () => structuredClone(x.cfg), put: async (f, l) => { assert.equal(f, W.FILE); x.cfg = structuredClone(l); } },
    load: async () => structuredClone(x.data), save: async (v) => { if (x.badSave) throw new Error('store'); x.data = v; }, send: async (...a) => { if (x.badMail && a[0] !== 'boss@example.com') throw new Error('mail'); x.mail.push(a); } });
  return x;
}
const pwOf = (m) => m[2].match(/[A-Za-z0-9]{5}(?:-[A-Za-z0-9]{5}){3}/)[0];

test('due on a Sunday from 09:00 London, summer and winter', () => {
  assert.equal(W.due(Date.parse('2026-12-27T08:59:00Z')), null); assert.equal(W.due(SUN), '2026-12-27');
  assert.equal(W.due(Date.parse('2027-07-04T07:59:00Z')), null); assert.equal(W.due(Date.parse('2027-07-04T08:00:00Z')), '2027-07-04');
  assert.equal(W.due(Date.parse('2026-12-28T10:00:00Z')), null);
});
test('a generated password is strong and never repeats', () => {
  const s = new Set(Array.from({ length: 200 }, W.generate)); assert.equal(s.size, 200); for (const p of s) assert.equal(P.refuse(p, ['macro']), null);
});
test('once a Sunday: the emailed password works, the old one does not, nothing else changes', async () => {
  const x = rig(), before = structuredClone(x.data);
  assert.deepEqual(await x.run(), { changed: 1, failed: 0 });
  assert.equal(x.mail.length, 1); assert.equal(x.mail[0][0], 'someone@example.com');
  const pw = pwOf(x.mail[0]); assert.ok(x.mail[0][3].includes(pw)); assert.ok(P.check(pw, x.data.users.macro.hash)); assert.ok(!P.check('old password 1', x.data.users.macro.hash));
  assert.deepEqual({ ...x.data.users.macro, hash: 0 }, { ...before.users.macro, hash: 0 }); assert.deepEqual(x.data.users.other, before.users.other);
  assert.equal(await x.run(), null); assert.equal(x.mail.length, 1);
  x.now += 7 * 864e5; assert.equal((await x.run()).changed, 1); assert.notEqual(pwOf(x.mail[1]), pw);
});
test('an email that fails changes nothing; three tries, then the owner is told', async () => {
  const x = rig({ badMail: true }), h = x.data.users.macro.hash;
  for (let i = 0; i < 3; i++) assert.deepEqual(await x.run(), { changed: 0, failed: 1 });
  assert.equal(await x.run(), null); assert.equal(x.data.users.macro.hash, h);
  assert.equal(x.mail.length, 1); assert.equal(x.mail[0][0], 'boss@example.com'); assert.ok(!/[A-Za-z0-9]{5}(-[A-Za-z0-9]{5}){3}/.test(x.mail[0][2]));
});
test('a failed save keeps the old password; no list and a removed member send nothing', async () => {
  const x = rig({ badSave: true }), h = x.data.users.macro.hash; assert.equal((await x.run()).failed, 1); assert.equal(x.data.users.macro.hash, h);
  const y = rig({ cfg: [] }); assert.equal(await y.run(), null); assert.equal(y.mail.length, 0);
  const z = rig(); z.data.users.macro.disabled = true; assert.equal((await z.run()).failed, 1); assert.equal(z.mail.length, 0);
});
test('the timer runs it, and the repository holds no address', () => {
  const w = readFileSync(new URL('../cloudflare/src/worker.mjs', import.meta.url), 'utf8');
  assert.match(w, /weeklyPassword\.run\(process\.env\)/); assert.ok(!/@gmail\.com/.test(readFileSync(new URL('../api/_weekly-password.js', import.meta.url), 'utf8')));
});
