// node --test tests/ctrader-account.test.mjs — the owner's demo accounts snapshot for the profile view (read only, demo only)
import test from 'node:test';
import assert from 'node:assert/strict';
import { accountSnapshot, accountSnapshots, labelOf } from '../council/ctrader-account.mjs';
const ENV = { CTRADER_MIRROR: 'on', CTRADER_CLIENT_ID: ' cid ', CTRADER_CLIENT_SECRET: 'sec', CTRADER_ACCESS_TOKEN: 'AT', CTRADER_ACCOUNT_ID: '49478137', CTRADER_ENV: 'demo' };
const lib = (live, extra = []) => ({
  readAccounts: async () => [{ id: '49478137', login: '10152028', live, broker: 'Fusion Markets' }, ...extra],
  readAccount: async (env, WS, tok, acc) => { assert.equal(env.CTRADER_CLIENT_ID, 'cid'); assert.equal(tok, 'AT');
    return { account: { ...acc, currency: 'USD' }, balance: acc.id === '49478137' ? 997.73 : 10000, floating: 0, equity: 997.73, open: [], orders: [], history: [{ net: -2.27 }], days: 30, at: 'x' }; },
});
test('publishes the demo account with masked numbers', async () => {
  const s = await accountSnapshot({ env: ENV, lib: lib(false) });
  assert.equal(s.balance, 997.73); assert.equal(s.source, 'council'); assert.equal(s.account.id, '…137'); assert.equal(s.account.login, '…028');
  assert.equal(s.label, 'Council + Equinox + ICT + Shadows + LIT + Replica + Mosha 6R barrier + Big-candle fade + Box fade + ICT Nasdaq + FVG return (gold, silver) + D1 engulf zone + LIT rule'); assert.equal(s.base, true);
  assert.doesNotMatch(JSON.stringify(s), /49478137|10152028/);
});
test('refuses a live account, and does nothing when the mirror is off or not demo', async () => {
  assert.match((await accountSnapshot({ env: ENV, lib: lib(true) })).error, /not a demo/);
  assert.equal(await accountSnapshot({ env: { ...ENV, CTRADER_MIRROR: 'off' }, lib: lib(false) }), null);
  assert.equal(await accountSnapshot({ env: { ...ENV, CTRADER_ENV: 'live' }, lib: lib(false) }), null);
});
test('one labelled snapshot per mirror account, the base first; unknown accounts get an error entry', async () => {
  const cfg = { mirrorAccounts: { ict: '10152144', shadow: '10152145', lit: '10152146', replica: '10152148' } };
  const extra = [{ id: '49485359', login: '10152144', live: false, broker: 'Fusion Markets' }, { id: '49485361', login: '10152145', live: false, broker: 'Fusion Markets' }, { id: '49485365', login: '10152146', live: true, broker: 'Fusion Markets' }];
  const all = await accountSnapshots({ env: ENV, cfg, lib: lib(false, extra) });
  assert.deepEqual(all.map((a) => a.label), ['Council + Mosha 6R barrier + Equinox + Big-candle fade + Box fade + ICT Nasdaq + FVG return (gold, silver) + D1 engulf zone + LIT rule', 'ICT', 'Shadows', 'LIT', 'Replica']);   // no mosha6 number in this cfg: it shares the base account
  assert.deepEqual(all.map((a) => a.books), [['council', 'mosha6', 'eqx', 'bfade', 'boxfade', 'ictnq', 'fvgm', 'egd1', 'litr'], ['ict'], ['shadow'], ['lit'], ['replica']]);
  assert.equal(all[0].base, true); assert.equal(all[1].base, false);
  assert.equal(all[1].balance, 10000); assert.equal(all[1].account.login, '…144');
  assert.match(all[3].error, /not a demo/);                       // the LIT number is live in this fake: refused
  assert.match(all[4].error, /not found for this token/);         // replica not on the token yet
  assert.doesNotMatch(JSON.stringify(all), /49485359|10152144|10152148/);
  assert.equal(labelOf(['council', 'shadow']), 'Council + Shadows');
  const s = await accountSnapshot({ env: ENV, cfg, lib: lib(false, extra) });
  assert.equal(s.label, 'Council + Mosha 6R barrier + Equinox + Big-candle fade + Box fade + ICT Nasdaq + FVG return (gold, silver) + D1 engulf zone + LIT rule');
});

test('a book whose copies are switched off is not named on a shared account', async () => {
  const { labelOf, shown } = await import('../council/ctrader-account.mjs');
  assert.equal(labelOf(shown(['ict', 'eqx'], { mirrorIct: false })), 'Equinox');
  assert.equal(labelOf(shown(['ict', 'eqx'], {})), 'Equinox + ICT');
  assert.equal(labelOf(shown(['ict'], { mirrorIct: false })), 'ICT');        // never an empty name
});

test('a quiet account is rewritten every half hour, so the health check sees it is being read', async () => {
  const { unchanged, HEARTBEAT_MS } = await import('../council/ctrader-account.mjs');
  const now = Date.parse('2026-12-22T08:00:00Z'), sig = JSON.stringify, all = [{ balance: 1 }];
  const file = (ago, accounts = all) => ({ at: new Date(now - ago).toISOString(), accounts });
  assert.equal(unchanged(file(60e3), all, sig, now), true);
  assert.equal(unchanged(file(HEARTBEAT_MS + 1), all, sig, now), false);
  assert.equal(unchanged(file(60e3, [{ balance: 2 }]), all, sig, now), false);
  assert.equal(unchanged(null, all, sig, now), false);
  assert.ok(HEARTBEAT_MS < 45 * 60e3);
});
