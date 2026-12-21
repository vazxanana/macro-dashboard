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
  assert.deepEqual([...T.ALLOWED].sort(), ['fred', 'macro', 'owner']);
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
  const env = {TESTER_AI:'on',TESTER_GEMINI_API_KEY:'fixture',TESTER_GEMINI_MODEL:'fixture',TESTER_GEMINI_PAID_MODEL:'fixture',TESTER_GEMINI_USD_PER_MTOK_IN:'1',TESTER_GEMINI_USD_PER_MTOK_OUT:'1',TESTER_AI_DAILY_USD:'0.10',TESTER_AI_MONTHLY_USD:'1',TESTER_AI_MAX_CALLS_DAY:'5'};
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

test('private save and reload retain the sequence target and quarter-percent risk', async () => {
  const store = memStore(), owner = {u:'owner'};
  const settings = {rule:'sequence', targetMode:'m15-extreme', riskPct:0.25, market:'xau', frame:'1m', stopK:1.5};
  const saved = await run(owner, 'POST', {action:'save', name:'Gold sequence', spec:settings}, store);
  assert.equal(saved.code, 200);
  const loaded = (await run(owner, 'GET', undefined, store)).body.strategies[0].spec;
  for (const [key,value] of Object.entries(settings)) assert.equal(loaded[key],value,key);
  assert.deepEqual((await run({u:'macro'}, 'GET', undefined, store)).body.strategies,[]);
  assert.equal(T.cleanSpec({...settings, rule:'cross'}).targetMode,undefined);
  assert.equal(T.cleanSpec({...settings, targetMode:'unexpected'}).targetMode,undefined);
});

test('legacy records read as revision one and the first update archives the original without modifying it', async () => {
  const st = memStore(), owner = {u:'owner'}, id = 'slegacy';
  const legacy = {id,name:'Before',at:'2026-12-10T10:00:00.000Z',spec:T.cleanSpec(spec)};
  await st.put(owner.u,{strategies:[legacy],opts:[]});
  const initial = await run(owner,'POST',{action:'history',id},st);
  const { id: omitted, ...original } = legacy;
  assert.deepEqual(initial.body,{id,revision:1,revisions:[{revision:1,...original}]});
  assert.deepEqual((await st.get(owner.u)).strategies,[legacy],'history reads never migrate by writing');
  const saved = await run(owner,'POST',{action:'save',id,expectedRevision:1,name:'After',spec:{...spec,targetR:3}},st);
  assert.equal(saved.code,200);
  assert.equal(saved.body.strategies[0].revision,2);
  assert.equal('_history' in saved.body.strategies[0],false);
  const list = await run(owner,'GET',undefined,st);
  assert.equal(list.headers['Cache-Control'],'private, no-store');
  assert.equal('_history' in list.body.strategies[0],false);
  const updated = await run(owner,'POST',{action:'history',id},st);
  assert.deepEqual(updated.body.revisions.map(x=>x.revision),[2,1]);
  assert.deepEqual(updated.body.revisions[1],initial.body.revisions[0]);
});

test('restore copies a prior name and validated settings into a new revision only', async () => {
  const st = memStore(), owner = {u:'owner'};
  const gold = {rule:'sequence',targetMode:'m15-extreme',market:'xau',frame:'1m',candles:'since2020',riskPct:0.25,p:{expiry:30}};
  const saved = await run(owner,'POST',{action:'save',name:'Gold',spec:gold},st);
  const id = saved.body.strategies[0].id;
  await run(owner,'POST',{action:'save',name:'Different',id,spec},st);
  const restored = await run(owner,'POST',{action:'restore',id,revision:1,expectedRevision:2},st);
  assert.equal(restored.code,200);
  assert.equal(restored.body.strategies[0].id,id);
  assert.equal(restored.body.strategies[0].name,'Gold');
  assert.equal(restored.body.strategies[0].revision,3);
  assert.equal(restored.body.strategies[0].restoredFrom,1);
  assert.deepEqual(restored.body.strategies[0].spec,T.cleanSpec(gold));
  const versions = (await run(owner,'POST',{action:'history',id},st)).body.revisions;
  assert.deepEqual(versions.map(x=>x.revision),[3,2,1]);
  assert.deepEqual(versions.map(x=>x.name),['Gold','Different','Gold']);
  assert.equal(versions[1].restoredFrom,undefined);
  assert.equal((await run(owner,'POST',{action:'restore',id,revision:999},st)).code,404);
  assert.equal((await run(owner,'POST',{action:'restore',id,revision:'1'},st)).code,400);
});

test('opaque IDs do not cross accounts; delete purges the revision list', async () => {
  const st = memStore(), owner = {u:'owner'}, macro = {u:'macro'};
  const saved = await run(owner,'POST',{action:'save',name:'Private',spec},st);
  const id = saved.body.strategies[0].id;
  await run(owner,'POST',{action:'save',name:'Private 2',id,spec},st);
  for (const action of ['history','restore','delete']) {
    assert.equal((await run(macro,'POST',{action,id,revision:1},st)).code,404);
    assert.equal((await run(null,'POST',{action,id,revision:1},st)).code,401);
  }
  assert.equal((await run(owner,'POST',{action:'delete',id,expectedRevision:2},st)).code,200);
  assert.equal((await run(owner,'POST',{action:'history',id},st)).code,404);
  assert.deepEqual((await st.get(owner.u)).strategies,[]);
});

test('a stale editor cannot overwrite a newer save in this process', async () => {
  const st = memStore(), owner = {u:'owner'};
  const saved = await run(owner,'POST',{action:'save',name:'First',spec},st);
  const id = saved.body.strategies[0].id;
  const results = await Promise.all(['Second','Third'].map(name=>
    run(owner,'POST',{action:'save',id,expectedRevision:1,name,spec},st)));
  assert.deepEqual(results.map(r=>r.code).sort(),[200,409]);
  const bad = results.find(r=>r.code===409);
  assert.equal(bad.body.revision,2);
  const history = (await run(owner,'POST',{action:'history',id},st)).body.revisions;
  assert.equal(history.length,2);
  for (const action of ['delete','restore']) {
    assert.equal((await run(owner,'POST',{action,id,revision:1,expectedRevision:1},st)).code,409);
    assert.equal((await run(owner,'POST',{action,id,revision:1,expectedRevision:0},st)).code,400);
  }
  const oldClient = await run(owner,'POST',{action:'save',id:'already-gone',name:'Legacy copy',spec},st);
  assert.equal(oldClient.code,404,'a stale ID cannot quietly create a second strategy');
  const oldUpdate = await run(owner,'POST',{action:'save',id,name:'Legacy edit',spec},st);
  assert.equal(oldUpdate.code,200,'legacy callers can still update a known ID without a guard');
  assert.equal(oldUpdate.body.strategies[0].revision,3);
});

test('retention keeps the newest ten total revisions and bounds large Python archives by UTF-8 bytes', async () => {
  const st = memStore(), owner = {u:'owner'};
  const save = (name,sp,id) => run(owner,'POST',{action:'save',name,spec:sp,id},st);
  const one = await save('Revision 1',spec);
  const id = one.body.strategies[0].id;
  for (let i=2;i<=13;i++) assert.equal((await save('Revision '+i,spec,id)).code,200);
  const retained = (await run(owner,'POST',{action:'history',id},st)).body.revisions;
  assert.deepEqual(retained.map(x=>x.revision),[13,12,11,10,9,8,7,6,5,4]);
  assert.equal((await run(owner,'POST',{action:'restore',id,revision:3},st)).code,404);

  const py = {rule:'py',py:'#'+'金'.repeat(19999)};
  const created = await save('Py 1',py);
  const codeId = created.body.strategies[1].id;
  for (let i=2;i<=5;i++) assert.equal((await save('Py '+i,py,codeId)).code,200);
  const versions = (await run(owner,'POST',{action:'history',id:codeId},st)).body.revisions;
  assert.deepEqual(versions.map(x=>x.revision),[5,4,3]);
  assert.ok(Buffer.byteLength(JSON.stringify(versions.slice(1)))<=128*1024);
  assert.equal(versions[1].spec.py,py.py);
});

test('oversized strategy settings fail without replacing or adding a version', async () => {
  const st = memStore(), owner = {u:'owner'};
  const saved = await run(owner,'POST',{action:'save',name:'Safe',spec},st);
  const id = saved.body.strategies[0].id;
  const p = Object.fromEntries(Array.from({length:8000},(_,i)=>{
    let code = '';
    for (let n=i;code.length<4;n=Math.floor(n/26)) code += String.fromCharCode(97+n%26);
    return ['parameter'+code.slice(0,3),123456789];
  }));
  const rejected = await run(owner,'POST',{action:'save',name:'Too many settings',id,spec:{...spec,p}},st);
  assert.equal(rejected.code,400);
  const history = await run(owner,'POST',{action:'history',id},st);
  assert.equal(history.body.revisions.length,1);
  assert.equal(history.body.revisions[0].name,'Safe');
});

test('storage uses the authenticated response ETag and rejects another writer instead of overwriting', async () => {
  const owner = {u:'owner'}, view = {strategies:[{id:'gold',name:'Gold',spec,revision:1}]};
  const env = {BLOB_READ_WRITE_TOKEN:'fixture'};
  const fetch = async () => new Response(JSON.stringify(view),{headers:{etag:'"read-this-version"'}});
  const url = 'https://store.example.invalid/tester/owner.json';
  const list = async () => ({blobs:[{pathname:'tester/owner.json',url,etag:'"earlier-list-version"'}]});
  const r = res(); let options = null;
  await T.handle(req('POST',{action:'save',id:'gold',name:'Revision 2',spec,expectedRevision:1}),r,{
    env,account:owner,deps:{},fetch,blob:{list,async put(_p,_data,o){options=o;throw Object.assign(new Error('precondition'),{name:'BlobPreconditionFailedError'});}}
  });
  assert.equal(r.code,409);
  assert.equal(options.ifMatch,'"read-this-version"');
  assert.equal(options.allowOverwrite,true);
  assert.equal(options.access,'private');
  const first = res();
  await T.handle(req('POST',{action:'save',name:'First',spec}),first,{
    env,account:owner,deps:{},blob:{list:async()=>({blobs:[]}),async put(_p,_data,o){
      assert.equal(o.allowOverwrite,false);assert.equal(o.ifMatch,undefined);
      throw new Error('Vercel Blob: This blob already exists, use allowOverwrite.');
    }}
  });
  assert.equal(first.code,409);
});

test('AI status is authenticated, configuration-only and never returns secrets',async()=>{
 const d={env:{TESTER_GEMINI_API_KEY:'DO-NOT-EXPOSE',TESTER_GEMINI_MODEL:'fixture',TESTER_GEMINI_PAID_MODEL:'fixture',TESTER_GEMINI_USD_PER_MTOK_IN:'1',TESTER_GEMINI_USD_PER_MTOK_OUT:'1',testernvidia:'PRIVATE-NVIDIA',TESTER_AI_CREDIT_FENCE:'on',TESTER_AI_FUNDED_ROUTES:'gemini,nvidia'},store:memStore(),deps:{},account:{u:'owner'},creditFence:{reserve:async()=>{throw Error('status must not reserve');}},complete:async()=>{throw Error('must not call a provider');}};
 const r=res();await T.handle(req('POST',{action:'aiStatus'}),r,d);
 assert.equal(r.code,200);assert.equal(r.body.networkChecked,false);
 assert.equal(r.body.sourceRepairConfigured,true);assert.equal(r.body.sourceRepairProvider,'Google Gemini');
 const missing=res();
 await T.handle(req('POST',{action:'aiStatus'}),missing,{...d,creditFence:undefined});
 assert.equal(missing.body.providers.find(x=>x.id==='gemini').configured,true);
 assert.equal(missing.body.sourceRepairConfigured,false);
 assert.equal(missing.body.sourceRepairProvider,null);
 const free=res();
 await T.handle(req('POST',{action:'aiStatus'}),free,{...d,env:{...d.env,TESTER_AI_CREDIT_FENCE:'on',TESTER_AI_FUNDED_ROUTES:'',TESTER_AI_PRIVATE_FREE:'openrouter',
  TESTER_OPENROUTER_FREE_MODEL:'fixture/model:free',testeropenrouter:'PRIVATE-OPENROUTER'}});
 assert.equal(free.body.providers.find(x=>x.id==='openrouter').configured,true);
 assert.equal(free.body.sourceRepairConfigured,true,'guarded free route can offer repair for explicitly shared code');
 assert.equal(free.body.sourceRepairProvider,'OpenRouter');
 const blocked=res();
 await T.handle(req('POST',{action:'aiCode',operation:'debug',language:'pine',kind:'indicator',source:'plot(close)',prompt:'Fix',shareSource:true}),blocked,
  {...d,env:{...d.env,TESTER_AI_PRIVATE_FREE:'openrouter',TESTER_OPENROUTER_FREE_MODEL:'fixture/model:free',testeropenrouter:'PRIVATE-OPENROUTER'}});
 assert.equal(blocked.code,503,'the status response alone does not authorize sharing source with a free provider');
 assert.match(blocked.body.error,/No source was sent/);
 assert.doesNotMatch(JSON.stringify(free.body),/PRIVATE-OPENROUTER/);
 const g=r.body.providers.find(x=>x.id==='gemini'),n=r.body.providers.find(x=>x.id==='nvidia');
 assert.equal(g.configured,true);assert.equal(g.liveVerified,false);assert.equal(n.state,'missing-model');
 assert.ok(!JSON.stringify(r.body).includes('DO-NOT-EXPOSE'));assert.ok(!JSON.stringify(r.body).includes('PRIVATE-NVIDIA'));
 const denied=res();await T.handle(req('POST',{action:'aiStatus'}),denied,{...d,account:{u:'member'}});assert.equal(denied.code,404);
});


test('GET shares only the signed-in account current Pine source with Charts Pro and never writes', async () => {
  const st=memStore(), source='//@version=5\nstrategy("Shared")\nplot(close)';
  const saved=await run({u:'macro'},'POST',{action:'pineSave',name:'Shared',source},st);
  assert.equal(saved.code,200);
  assert.equal(saved.body.scripts[0].kind,'strategy');
  const read=await run({u:'macro'},'GET',undefined,st);
  assert.equal(read.headers['Cache-Control'],'private, no-store');
  assert.equal(read.body.pine[0].spec.source,source);
  assert.equal(read.body.pine[0].revision,1);
  assert.equal(read.body.pine[0]._history,undefined);
  assert.deepEqual((await run({u:'owner'},'GET',undefined,st)).body.pine,[]);
  assert.equal((await run(null,'GET',undefined,st)).code,401);
});

test('Fred companion state is private to Fred, never selected by request account',async()=>{const st=memStore();const read=await run({u:'fred'},'POST',{action:'hyperionRead'},st);assert.equal(read.code,200);assert.equal(read.body.revision,0);const save=await run({u:'fred'},'POST',{action:'hyperionSave',expectedRevision:0,actions:[{type:'focus',enabled:true}],user:'owner'},st);assert.equal(save.code,200);assert.equal((await run({u:'macro'},'POST',{action:'hyperionRead'},st)).body.revision,0);assert.equal((await run({u:'owner'},'POST',{action:'atassaTools'},st)).code,404);assert.equal((await run({u:'guest'},'POST',{action:'atassaTools'},st)).code,404);});
