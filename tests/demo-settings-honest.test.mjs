// 23 Dec 2026: the demo settings form said stopped strategies were running, and the Users page lost its members on a failed read
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { createRequire } from 'node:module';
import * as MR from '../council/ctrader-mirror.mjs';
const require = createRequire(import.meta.url), DS = require('../api/_demo-settings.js'), EP = require('../api/demo-settings.js');
const h = fs.readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');
test('a book is idle exactly when the mirror would not copy it for want of its own account', () => {
  const own = { replica: MR.replicaHasOwnAccount, ictnq: MR.ictnqHasOwnAccount, mosha6: MR.moshaHasOwnAccount, eqx: MR.eqxHasOwnAccount, bfade: MR.bfadeHasOwnAccount, boxfade: MR.boxfadeHasOwnAccount, fvgm: MR.fvgmHasOwnAccount };
  for (const [k, f] of Object.entries(own)) for (const a of ['1', '2']) { const m = { council: '1', [k]: a }; assert.equal(!DS.idle({}, m)[k], f(m), `${k} on ${a}`); }
  for (const k of ['egd1', 'litr']) for (const a of ['1', '2']) { const m = { council: '1', [k]: a }; assert.equal(!DS.idle({}, m)[k], MR.sliceHasOwnAccount(m, k)); }
});
test('the council\'s own stops are named, and only while they are set', () => {
  const m = { council: '1', ict: '2', shadow: '3', lit: '3' }, off = DS.idle({ mirrorIct: false, mirrorShadow: false, councilObsidian: { on: true } }, m), on = DS.idle({ councilObsidian: { on: false } }, m);
  for (const k of ['ict', 'shadow', 'lit', 'council']) { assert.ok(off[k], k); assert.equal(on[k], undefined, k); }
});
test('the gotobi job reads as off unless it is switched on, as the job itself does', async () => {
  for (const [cfg, want] of [[{ gotobi: { risk: 0.01 } }, false], [{ gotobi: { on: true } }, true], [{}, false]]) {
    const res = { setHeader() {}, status(c) { this.c = c; return this; }, json(b) { this.b = b; return this; } };
    await EP.handle({ method: 'GET', headers: {} }, res, { env: { GH_TOKEN: 't' }, who: async () => ({ u: 'owner' }), fetch: async (u) => (/config\.json/.test(u) ? { ok: true, status: 200, arrayBuffer: async () => Buffer.from(JSON.stringify(cfg)) } : { ok: false, status: 404 }) });
    assert.equal(res.c, 200); assert.equal(res.b.current.jobs.gotobi.on, want); assert.equal(res.b.current.jobs.vb.on, true);
  }
});
test('page: "another account" left empty is refused, never saved as the base account', () => {
  assert.match(h, /cu\.value\.trim\(\) \|\| '\?'/); assert.match(h, /Type the other demo account, or choose one from the list\. Nothing was saved\./);
  assert.throws(() => DS.clean({ books: { ict: { account: '?' } } }));
});
test('page: a failed read of the accounts keeps the last list and says so', () => {
  assert.match(h, /if \(got\) \{ US\.remote = got;/); assert.match(h, /The accounts could not be read just now: this is the last list/);
  assert.match(h, /window\.MS_USERS_API && !US\.remote \? \[\]/);
});
