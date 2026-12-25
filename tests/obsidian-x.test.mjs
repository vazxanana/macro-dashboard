import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import api from '../api/evolve.js';

const archive = {intradayDD: 9,records:[{id:'x-1'}],charts:{'x-1':'bars','v4-1':'other'}};
async function call(u,chart,method='GET') {
  const res = {setHeader(k,v){this.cache=v},status(s){this.code=s;return this},json(data){this.data=data}};
  await api.handle({method,query:{portfolio:'x',chart}},res,{who:async()=>u && {u},sameOrigin:()=>true,archive});
  assert.equal(res.cache,'private, no-store');
  return res;
}
test('X remains private, read only and isolated from V4',async()=>{
  assert.equal((await call(null)).code,401);
  assert.equal((await call('member','x-1')).code,404);
  assert.equal((await call('owner',null,'POST')).code,405);
  assert.equal((await call('owner','v4-1')).code,404);
  assert.equal((await call('owner','x-2')).code,404);
  assert.deepEqual((await call('owner')).data,{intradayDD:9,records:archive.records});
  assert.deepEqual((await call('owner','x-1')).data,{candles:'bars'});
});

// Obsidian X for a member the owner switched on (25 Dec 2026, "Allow Ivan to access obsidian x"): trades only
const require = createRequire(import.meta.url), S = require('../api/_session.js'), O = require('../api/_obscut.js');
const acct = (u, perms) => S.account(u, { name: u, role: 'viewer', hash: 'x', ...(perms ? { perms } : {}) });
test('the X switch: on for one member by default, a saved switch wins, never without Obsidian', () => {
  assert.equal(O.xAllowed({ u: 'owner' }), true); assert.equal(O.xAllowed(null), false);
  assert.equal(O.xAllowed(acct('ircaires', { obsidian: true })), true);
  assert.equal(O.xAllowed(acct('ircaires', { obsidian: true, obsidianX: false })), false);
  assert.equal(O.xAllowed(acct('ircaires', { obsidian: false })), false);
  for (const u of ['macro', 'carlos', 'luxus', 'ana']) assert.equal(O.xAllowed(acct(u, { obsidian: true })), false, u);
  assert.equal(O.xAllowed(acct('ana', { obsidian: true, obsidianX: true })), true);
});
const secret = { id: 'x-1', market: 'xau', side: 1, t: 1, endT: 2, entry: 10, exit: 11, initialStop: 9, net: .1, weight: .5, rule: 'Hidden rule', label: 'Hidden rule', orb: true, rangeHigh: 12, overlay: true, v3: true, sourceTrue: true, originalId: 'xau:obsidian-g1-b1', log: ['Hidden rule'] };
async function ask(who, query, method = 'GET') {
  const res = { setHeader() {}, status(s) { this.code = s; return this; }, json(d) { this.data = d; } };
  await api.handle({ method, query }, res, { who: async () => who, sameOrigin: () => true, env: {}, archive: { intradayDD: 9, records: [secret], charts: { 'x-1': 'bars' } }, track: async () => ({ at: 'now', records: [{ ...secret, id: 'true-xau-1-Hidden', status: 'open' }] }) });
  return res;
}
test('that member reads X and its picks with no rule in them, and nothing else of the desk', async () => {
  const ivan = acct('ircaires', { obsidian: true }), other = acct('ana', { obsidian: true });
  const x = (await ask(ivan, { portfolio: 'x' })).data, picks = (await ask(ivan, { portfolio: 'true-picks' })).data;
  assert.equal(x.trades, true); assert.equal(x.records[0].id, 'x-1'); assert.equal(x.records[0].barS, 60); assert.equal(picks.trades, true);
  assert.doesNotMatch(JSON.stringify([x, picks]), /Hidden|obsidian-|rangeHigh|overlay|sourceTrue|"v3"|"orb"/);
  assert.equal(x.records[0].originalId, JSON.parse(O.cut(Buffer.from(JSON.stringify({ records: [{ id: secret.originalId }] })), S.secret({})).toString()).records[0].id, 'a trade in both files is known as one');
  assert.deepEqual((await ask(ivan, { portfolio: 'x', chart: 'x-1' })).data, { candles: 'bars' });
  for (const q of [{}, { portfolio: 'v4' }, { portfolio: 'v5' }]) assert.equal((await ask(ivan, q)).code, 404);
  assert.equal((await ask(ivan, { portfolio: 'x' }, 'POST')).code, 404);
  assert.equal((await ask(other, { portfolio: 'x' })).code, 404); assert.equal((await ask(other, { portfolio: 'true-picks' })).code, 404);
  assert.equal((await ask({ u: 'owner' }, { portfolio: 'x' })).data.records[0].rule, 'Hidden rule');
});
test('the small paper files: X\'s gold rules only, cut', () => {
  assert.equal(O.scope('obsidian/desk-new.json'), 'x'); assert.equal(O.scope('obsidian/v3-new.json'), 'x');
  const f = { at: 'now', records: [{ id: 'a', kind: 'obsidian-g1', status: 'open' }, { id: 'b', kind: 'obsidian-c1', status: 'open' }] };
  const out = JSON.parse(O.cut(O.newer(JSON.stringify(f), true), 'k').toString());
  assert.equal(out.records.length, 1); assert.equal(out.trades, true); assert.doesNotMatch(JSON.stringify(out), /obsidian-/);
});
