// node --test tests/tester-api.test.mjs: the strategy tester's saved strategies on the server (api/tester.js, 16 Dec 2026). Only the owner
// and the macro account may read or write them; a save keeps only numbers and short words; 50 strategies at most; delete removes one.
// Offline: an in-memory store and the account handed in directly.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const T = createRequire(import.meta.url)('../api/tester.js');

const memStore = () => { const m = new Map(); return { async get(u) { return m.has(u) ? structuredClone(m.get(u)) : null; }, async put(u, d) { m.set(u, structuredClone(d)); } }; };
const res = () => { const r = { code: 200, body: null, headers: {} }; r.setHeader = (k, v) => { r.headers[k] = v; }; r.status = (c) => { r.code = c; return r; }; r.json = (b) => { r.body = b; return r; }; return r; };
const req = (method, body) => ({ method, headers: { origin: 'https://aureumdesk.co.uk', host: 'aureumdesk.co.uk' }, body });
const run = async (acct, method, body, store = memStore()) => { const r = res(); await T.handle(req(method, body), r, { env: { BLOB_READ_WRITE_TOKEN: 'x' }, store, account: acct, deps: {} }); return r; };
const spec = { rule: 'cross', p: { fast: 20, slow: 50 }, side: 'both', stopK: 1.5, targetR: 2, maxBars: 50, costPct: 5, slipPct: 1, oos: 30, riskPct: 1, startBal: 10000 };

test('only the owner and the macro account reach it; anyone else is told there is no such page', async () => {
  assert.deepEqual([...T.ALLOWED].sort(), ['macro', 'owner']);
  for (const u of ['alice', 'member2']) { const r = await run({ u }, 'GET'); assert.equal(r.code, 404); assert.equal(JSON.stringify(r.body).includes('strateg'), false); }
  assert.equal((await run(null, 'GET')).code, 401, 'no session, no answer');
});

test('save, list, update and delete: a new id per save, the same id updates it, delete removes it', async () => {
  const st = memStore(), a = { u: 'owner' };
  const s1 = await run(a, 'POST', { action: 'save', name: 'Cross 20/50', spec }, st); assert.equal(s1.code, 200); assert.equal(s1.body.strategies.length, 1);
  const id = s1.body.strategies[0].id; assert.ok(id.startsWith('s'));
  const up = await run(a, 'POST', { action: 'save', id, name: 'Cross 20/50 slip 2', spec: { ...spec, slipPct: 2 } }, st);
  assert.equal(up.body.strategies.length, 1); assert.equal(up.body.strategies[0].spec.slipPct, 2);
  const list = await run(a, 'GET', undefined, st); assert.equal(list.body.strategies[0].name, 'Cross 20/50 slip 2');
  const del = await run(a, 'POST', { action: 'delete', id }, st); assert.equal(del.body.strategies.length, 0);
  assert.equal((await run(a, 'POST', { action: 'delete', id: 'nope' }, st)).code, 404);
});

test('each account keeps its own list: the macro account does not see the owner’s strategies', async () => {
  const st = memStore();
  await run({ u: 'owner' }, 'POST', { action: 'save', name: 'mine', spec }, st);
  const m = await run({ u: 'macro' }, 'GET', undefined, st); assert.deepEqual(m.body.strategies, []);
});

test('a save keeps only numbers and short words; a name is trimmed and stripped of angle brackets; nothing else gets in', async () => {
  const bad = { rule: 'cross; drop', side: 'sideways', p: { fast: 20, '<x>': 5, averyveryverylongkey: 3 }, stopK: '2.5', targetR: 'x', maxBars: 1e12, __proto__x: 1, extra: 'evil' };
  const r = await run({ u: 'owner' }, 'POST', { action: 'save', name: '  <b>Hi</b>  ', spec: bad });
  const s = r.body.strategies[0]; assert.equal(s.name, 'bHi/b'); assert.equal(s.spec.rule, 'cross');
  assert.equal(s.spec.side, 'both'); assert.deepEqual(s.spec.p, { fast: 20 }); assert.equal(s.spec.stopK, 2.5); assert.equal(s.spec.targetR, undefined); assert.equal(s.spec.maxBars, undefined); assert.equal(s.spec.extra, undefined);
});

test('a save needs a name and settings, and the list holds 50 at most', async () => {
  const a = { u: 'owner' };
  assert.equal((await run(a, 'POST', { action: 'save', name: '', spec })).code, 400);
  assert.equal((await run(a, 'POST', { action: 'save', name: 'x', spec: 'no' })).code, 400);
  const st = memStore(); for (let i = 0; i < 50; i++) await run(a, 'POST', { action: 'save', name: 'n' + i, spec }, st);
  assert.equal((await run(a, 'POST', { action: 'save', name: 'one more', spec }, st)).code, 400);
});

test('a write from another site is refused, and an unknown action is refused', async () => {
  const r = res(); await T.handle({ method: 'POST', headers: { origin: 'https://evil.example', host: 'aureumdesk.co.uk' }, body: { action: 'save', name: 'x', spec } }, r, { env: { BLOB_READ_WRITE_TOKEN: 'x' }, store: memStore(), account: { u: 'owner' }, deps: {} });
  assert.equal(r.code, 403);
  assert.equal((await run({ u: 'owner' }, 'POST', { action: 'wipe' })).code, 400);
});

test('a Python strategy keeps its code (text, 20 KB at most) and nothing is run on the server', async () => {
  const code = 'def signals(bars):\n    return [0 for b in bars]\n';
  const r = await run({ u: 'owner' }, 'POST', { action: 'save', name: 'Py', spec: { rule: 'py', py: code, stopK: 2 } });
  assert.equal(r.body.strategies[0].spec.rule, 'py'); assert.equal(r.body.strategies[0].spec.py, code);
  const big = await run({ u: 'owner' }, 'POST', { action: 'save', name: 'Big', spec: { rule: 'py', py: 'x'.repeat(30000) } });
  assert.equal(big.code,400); assert.match(big.body.error,/20,000/);
  assert.equal((await run({ u: 'owner' }, 'POST', { action: 'save', name: 'Empty', spec: { rule: 'py', py: '   ' } })).code, 400);
});

test('a saved strategy keeps every setting of the fill model, order types and broker costs', async () => {
  const full = { rule: 'cross', p: { fast: 20, slow: 50 }, entryType: 'limit', spreadPts: 0.3, leverage: 20, entryK: 0.4, entryWait: 6, trailK: 1.2, beR: 1, partialR: 1.5, partialPct: 40, swapLong: 3, swapShort: -1, stopOutPct: 50 };
  const r = await run({ u: 'owner' }, 'POST', { action: 'save', name: 'Full', spec: full }); const s = r.body.strategies[0].spec;
  for (const k of Object.keys(full)) if (k !== 'p') assert.deepEqual(s[k], full[k], k);
});
test('optimisation results are saved beside the strategies, numbers only, and a save of one list keeps the other', async () => {
  const st = memStore(), a = { u: 'macro' };
  await run(a, 'POST', { action: 'save', name: 'S', spec: { rule: 'cross' } }, st);
  const o = { axes: [{ key: 'targetR', values: [1, 2, '<b>'] }, { key: 'p.fast', values: [5] }], rank: 'mean', tried: 3, tCrit: 2.4, rows: [{ over: { targetR: 2, '<x>': 1 }, n: 40, mean: 0.1, t: 2.5, clears: true, oosN: 10, oosMean: 0.05 }], spec: { rule: 'cross' }, market: 'xau <script>' };
  const r = await run(a, 'POST', { action: 'saveOpt', name: 'Sweep', opt: o }, st);
  assert.equal(r.body.strategies.length, 1, 'the strategy is still there'); assert.equal(r.body.opts.length, 1);
  const sv = r.body.opts[0]; assert.deepEqual(sv.axes[0].values, [1, 2]); assert.deepEqual(sv.rows[0].over, { targetR: 2 }); assert.equal(sv.market.includes('<'), false);
  const again = await run(a, 'POST', { action: 'save', name: 'S2', spec: { rule: 'rsi' } }, st); assert.equal(again.body.opts.length, 1, 'saving a strategy keeps the results');
  const del = await run(a, 'POST', { action: 'deleteOpt', id: sv.id }, st); assert.equal(del.body.opts.length, 0);
  assert.equal((await run(a, 'POST', { action: 'saveOpt', name: 'x', opt: { axes: [] } }, st)).code, 400);
});

const idea = {rule:'cross',p:{fast:9,slow:21},side:'long',stopK:1.5,targetR:3,riskPct:0.25,maxBars:50};
async function generate(answer, opts={}) {
  const r = res(), store = memStore();
  const env = {TESTER_AI:'on',TESTER_AI_DAILY_USD:'0.10',TESTER_AI_MONTHLY_USD:'1',TESTER_AI_MAX_CALLS_DAY:'5'};
  await T.handle(req('POST',{action:'draft',prompt:'EMA 9/21'}),r,{
    env,account:{u:'owner'},deps:{},store,draftStore:{},
    complete:async () => ({text:JSON.stringify(answer)}),...opts
  });
  assert.equal(await store.get('owner'),null);
  return r;
}
test('draft is validated, preview only and access controlled', async () => {
  assert.deepEqual((await generate(idea)).body,{draft:idea});
  assert.equal((await generate(idea,{account:{u:'member'}})).code,404);
  assert.equal((await generate(idea,{env:{}})).code,503);
  assert.equal((await generate(idea,{complete:async()=>({skipped:'budget'})})).code,429);
});
test('no invalid model response falls back to a trade', async () => {
  for (const patch of [{p:{fast:22,slow:10}},{rule:'py'},{p:{fast:9.5,slow:21}},{riskPct:'1'},{targetR:100},{stopK:0},{code:'invalid'}])
    assert.equal((await generate({...idea,...patch})).code,422);
  assert.equal((await generate({question:'Which stop?'})).body.error,'Which stop?');
});

test('saved entry context and duplicate-key rejection', async () => {
  const x=T.cleanSpec({rule:'sequence',market:'xau',frame:'1m',baseSec:60,trendSec:900});
  assert.equal(x.market,'xau'); assert.equal(x.frame,'1m'); assert.equal(x.trendSec,900);
  const r=await generate(idea,{complete:async()=>({text:JSON.stringify(idea).replace('"rule":','"rule":"rsi","rule":')})});
  assert.equal(r.code,422);
});


test('strategy history is bounded, account-private and restorable', async () => {
  const st = memStore(), a = {u:'owner'};
  const first = await run(a,'POST',{action:'save',name:'Original',spec},st);
  const id = first.body.strategies[0].id;
  for(let n=1;n<=7;n++) {
    const r = await run(a,'POST',{action:'save',id,name:'Edit '+n,spec:{...spec,targetR:n}},st);
    assert.equal(r.code,200);
  }
  const entry=(await run(a,'GET',undefined,st)).body.strategies[0];
  assert.equal(entry.history.length,5);
  assert.equal(entry.history[0].name,'Edit 6');
  assert.equal(entry.history[4].name,'Edit 2');
  const revision=entry.history[2].revision;
  assert.equal((await run({u:'macro'},'POST',{action:'restore',id,revision},st)).code,404);
  assert.equal((await run(a,'POST',{action:'restore',id,revision:'missing'},st)).code,404);
  const restored=await run(a,'POST',{action:'restore',id,revision},st);
  assert.equal(restored.code,200);
  assert.equal(restored.body.strategies[0].name,'Edit 4');
  assert.equal(restored.body.strategies[0].spec.targetR,4);
  assert.equal(restored.body.strategies[0].history[0].name,'Edit 7');
  assert.equal(restored.body.strategies[0].history.length,5);
  assert.equal((await run(a,'POST',{action:'save',id:'missing',name:'x',spec},st)).code,404);
});
