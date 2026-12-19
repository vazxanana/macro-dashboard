'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const api=require('../api/tester.js');
const vault=require('../api/_tester-key-vault');
const LLM=require('../api/_academy-llm.js');
const store=require('../api/_academy-store.js');
const env={
 TESTER_AI_PRIVATE_FREE:'openrouter',TESTER_OPENROUTER_FREE_MODEL:'fixture/zero:free',
 TESTER_AI_CREDIT_FENCE:'on',TESTER_AI_MAX_CALLS_DAY:'50',testeropenrouter:'fixture-global-key-must-not-be-used',
};
const revision='a4c00692-3fcc-4a57-8d24-062f790b19ea';
const action={action:'aiCode',operation:'generate',language:'pine',kind:'indicator',prompt:'Plot the close',keySlot:2,keyRevision:revision,usePersonalKey:true};
const owner={u:'owner'},fred={u:'fred'};
const fakeKey=a=>'fixture-selected-'+a.u+'-key';
const origin='https://tester.fixture.invalid';
function output(){return {setHeader(k,v){this.headers??={};this.headers[k]=v},status(n){this.statusCode=n;return this},json(data){this.body=data;return this}};}
function setup({response, credit='reserved'}={}){
 const fetched=[], reserved=[],draftStore=store.memoryStore();
 const deps={env,store:{get:async()=>null},draftStore,creditFence:{reserve:async(e,usd)=>{reserved.push(usd);return {state:credit};}},
   complete:(req,kit)=>LLM.complete(req,{...kit,fetch:async(url,init)=>{
    const b=JSON.parse(init.body);fetched.push({url,init,b});assert.equal(url,'https://openrouter.ai/api/v1/chat/completions');
    assert.equal(init.redirect,'manual');assert.equal(b.model,'fixture/zero:free');
    assert.deepEqual(b.provider,{allow_fallbacks:false,data_collection:'deny',zdr:true,max_price:{prompt:0,completion:0,request:0,image:0}});
    assert.equal(b.models,undefined);assert.equal(JSON.stringify(b).includes('fixture-selected-'),false);
    if(response)return response(init);
    return Response.json({choices:[{message:{content:JSON.stringify({code:'//@version=6\nindicator("Fixture")\nplot(close)',explanation:'Fixture draft'})},finish_reason:'stop'}],
       usage:{prompt_tokens:5,completion_tokens:4}});
   }})};
 return {deps,fetched,reserved,draftStore};
}
async function call(s,account=owner,b=action,headers={origin,host:'tester.fixture.invalid'}){
 const res=output();await api.handle({method:'POST',headers,body:JSON.stringify(b)},res,{...s,account});return res;
}
test('selected key stays account-private, pinned, zero-price and uncached',async t=>{
 const read=t.mock.method(vault,'readSelectedKey',async (_,actor,slot)=>slot===2?{provider:'openrouter',revision,key:fakeKey(actor)}:null);
 const {deps,fetched,reserved,draftStore}=setup();
 const rs=await Promise.all([call(deps),call(deps,fred)]);
 assert.equal(read.mock.callCount(),2);assert.equal(fetched.length,2);
 assert.deepEqual(new Set(fetched.map(r=>r.init.headers.Authorization)),new Set(['Bearer '+fakeKey(owner),'Bearer '+fakeKey(fred)]));
 assert.deepEqual(reserved,[0,0]);
 for(const r of rs){assert.equal(r.statusCode,200);assert.equal(r.body.personalCredential,true);assert.doesNotMatch(JSON.stringify(r.body),/fixture-selected|fixture-global/);assert.equal(r.headers['Cache-Control'],'private, no-store');}
 assert.equal(draftStore.peek('llm-cache.json'),undefined);
});
test('malformed selection, disallowed operation, and cross-origin cannot call or use default',async t=>{
 const read=t.mock.method(vault,'readSelectedKey',async()=>{throw Error('must not resolve');});
 const {deps,fetched}=setup();
 for(const patch of [{usePersonalKey:false},{keySlot:'2'},{keySlot:6},{keyRevision:'broken'},{source:'fixture private editor'},{operation:'debug'}]){
  assert.equal((await call(deps,owner,{...action,...patch})).statusCode,400);
 }
 assert.equal((await call(deps,owner,action,{origin:'https://elsewhere.invalid',host:'tester.fixture.invalid'})).statusCode,403);
 assert.equal((await call(deps,owner,action,{host:'tester.fixture.invalid'})).statusCode,403);
 assert.equal((await call(deps,owner,{...action,keySlot:undefined,usePersonalKey:true})).statusCode,400);
 assert.equal(fetched.length,0);assert.equal(read.mock.callCount(),0);
});
test('missing, unsupported, locked, or guard-off keys never fall back',async t=>{
 const read=t.mock.method(vault,'readSelectedKey',async (_,actor,slot)=>{
  if(slot===1)return null;
  if(slot===2)return {provider:'nvidia',revision,key:fakeKey(actor)};
  throw Error('PRIVATE_FAILURE');
 });
 const {deps,fetched}=setup();
 for(const [keySlot,expected] of [[1,422],[2,422],[3,503]]){
  const r=await call(deps,owner,{...action,keySlot});assert.equal(r.statusCode,expected);assert.doesNotMatch(JSON.stringify(r.body),/PRIVATE_FAILURE/);
 }
 assert.equal((await call({...deps,creditFence:undefined})).statusCode,503);
 assert.equal((await call({...deps,env:{...env,TESTER_AI:'off'}})).statusCode,503);
 assert.equal(fetched.length,0);assert.equal(read.mock.callCount(),3);
});
test('a valid but stale selection never uses the replaced key',async t=>{
 t.mock.method(vault,'readSelectedKey',async()=>({provider:'openrouter',revision:'1be84d08-d006-4d2a-9375-68547eb206f7',key:fakeKey(owner)}));
 const {deps,fetched}=setup();
 assert.equal((await call(deps)).statusCode,409);assert.equal(fetched.length,0);
});
test('an upstream failure is never retried with the site key',async t=>{
 t.mock.method(vault,'readSelectedKey',async()=>({provider:'openrouter',revision,key:fakeKey(owner)}));
 for(const status of [401,402,429,503]){
  const {deps,fetched}=setup({response:async()=>Response.json({error:{message:'UPSTREAM_SECRET'}},{status})});
  const r=await call(deps);assert.equal(r.statusCode,status===429?429:503);assert.equal(fetched.length,1);
  assert.doesNotMatch(JSON.stringify(r.body),/UPSTREAM_SECRET|fixture-selected/);
 }
 const {deps,fetched}=setup({credit:'unavailable'});
 assert.equal((await call(deps)).statusCode,503);assert.equal(fetched.length,0);
});
test('model response cannot reflect a stored credential into the returned draft',async t=>{
 t.mock.method(vault,'readSelectedKey',async()=>({provider:'openrouter',revision,key:fakeKey(owner)}));
 const {deps,fetched}=setup({response:async()=>Response.json({choices:[{message:{content:JSON.stringify({code:'//@version=6\nindicator("Fixture")\nplot(close)',explanation:fakeKey(owner)})},finish_reason:'stop'}],usage:{prompt_tokens:5,completion_tokens:4}})});
 const r=await call(deps);assert.equal(r.statusCode,503);assert.equal(fetched.length,1);assert.doesNotMatch(JSON.stringify(r.body),/fixture-selected/);
});

test('production-approved Gemini, NVIDIA and Requesty use exactly the selected saved key and model',async t=>{
 const rows=[
  ['gemini','gemini-fixture','https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'],
  ['nvidia','nvidia/fixture','https://integrate.api.nvidia.com/v1/chat/completions'],
  ['requesty','test-vendor/fixture','https://router.requesty.ai/v1/chat/completions'],
 ];
 let selected;
 t.mock.method(vault,'readSelectedKey',async()=>({...selected,key:fakeKey(owner),revision}));
 for(const [provider,model,url] of rows){
  selected={provider};
  const prefix='TESTER_'+provider.toUpperCase();
  const approval={account:'owner',slot:2,provider,revision,model,expires:new Date(Date.now()+86400000).toISOString().replace(/\.\d{3}Z$/,'Z')};
  const runEnv={...env,
   [prefix+'_MODEL']:model,[prefix+'_PAID_MODEL']:model,[prefix+'_USD_PER_MTOK_IN']:'0.1',[prefix+'_USD_PER_MTOK_OUT']:'0.1',
   ASTRAEA_PERSONAL_PAID_APPROVALS:JSON.stringify([approval]),
  };
  let calls=0,reserves=0;
  const deps={env:runEnv,store:{get:async()=>null},draftStore:store.memoryStore(),creditFence:{reserve:async(_,usd)=>{assert(usd>0);reserves++;return {state:'reserved'};}},
   complete:(req,kit)=>LLM.complete(req,{...kit,fetch:async(endpoint,init)=>{
    assert.equal(endpoint,url);assert.equal(init.headers.Authorization,'Bearer '+fakeKey(owner));assert.equal(init.redirect,'manual');
    const payload=JSON.parse(init.body);assert.equal(payload.model,model);assert.equal(payload.models,undefined);
    assert.equal(payload.provider,undefined);assert.equal(reserves,1);calls++;
    return Response.json({choices:[{message:{content:JSON.stringify({code:'//@version=6\nindicator("Fixture")\nplot(close)',explanation:'Fixture draft'})},finish_reason:'stop'}],usage:{prompt_tokens:4,completion_tokens:4}});
   }})};
  const paid={...action,keyMode:'priced',keyModel:model,acceptProviderCharges:true};
  for(const bad of [action,{...paid,acceptProviderCharges:false},{...paid,keyModel:'some-other-model'}])assert.equal((await call(deps,owner,bad)).statusCode,409);
  assert.equal((await call(deps,fred,paid)).statusCode,422);
  assert.equal((await call({...deps,env:{...runEnv,ASTRAEA_PERSONAL_PAID_APPROVALS:'[]'}},owner,paid)).statusCode,422);
  assert.equal(calls,0);assert.equal(reserves,0);
  assert.equal((await call(deps,owner,paid)).statusCode,200);
  assert.equal(calls,1);assert.equal(reserves,1);
 }
});
