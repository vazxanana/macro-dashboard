import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createRequire} from 'node:module';
import {testerCreditFence} from '../cloudflare/src/tester-credit-fence.mjs';
const require=createRequire(import.meta.url);
const L=require('../api/_academy-llm.js');
const {completeRouted}=require('../api/_tester-routing.js');
const {usage}=require('../api/_tester-usage.js');
const vars={
 TESTER_AI_CREDIT_FENCE:'on', TESTER_AI_FUNDED_ROUTES:'gemini', TESTER_AI_FENCE_DAILY_USD:'0.04', TESTER_AI_FENCE_MONTHLY_USD:'0.06',
 TESTER_AI_FENCE_LIFETIME_USD:'0.08', TESTER_AI_FENCE_CALLS_DAY:'3'
};
function sqlite(){
 const conn=new DatabaseSync(':memory:');
 const stmt=(sql,args=[])=>({sql,bind:(...args)=>stmt(sql,args),
   first:async()=>conn.prepare(sql).get(...args),
   run:async()=>({meta:{changes:Number(conn.prepare(sql).run(...args).changes)}})});
 const binding=()=>({prepare:stmt,batch:async stmts=>{for(const s of stmts)await s.run()}});
 return {binding,conn};
}
test('distinct Workers share atomic UTC daily, monthly, lifetime, and call limits',async()=>{
 const {binding,conn}=sqlite();
 let now=Date.UTC(2026,11,30);
 const a=testerCreditFence(binding(),()=>now), b=testerCreditFence(binding(),()=>now);
 const results=await Promise.all(Array.from({length:25},(_,i)=>(i%2?a:b).reserve(vars,0.02)));
 assert.equal(results.filter(x=>x.state==='reserved').length,2);
 assert.equal((await a.reserve(vars,0)).state,'reserved','zero-price calls are still counted');
 assert.equal((await b.reserve(vars,0)).state,'limit');
 assert.deepEqual(await a.status(vars),{state:'limit',callsRemaining:0,dailyReservedUsdLeft:0,monthlyReservedUsdLeft:0.02,lifetimeReservedUsdLeft:0.04,callPercent:0,combinedPercent:0});
 now+=864e5;
 assert.equal((await a.reserve(vars,0.02)).state,'reserved');
 assert.equal((await b.reserve(vars,0.01)).state,'limit','monthly ceiling');
 now+=864e5;
 assert.equal((await b.reserve(vars,0.02)).state,'reserved');
 assert.equal((await a.reserve(vars,0.01)).state,'limit','lifetime survives month change');
 now-=864e5;
 assert.equal((await a.reserve(vars,0)).state,'limit','stale clock cannot reset horizons');
 conn.close();
});
test('guard fails closed when binding, limits or DB unavailable',async()=>{
 const good=testerCreditFence(sqlite().binding());
 for(const e of [{...vars,TESTER_AI_FENCE_DAILY_USD:' '},{...vars,TESTER_AI_FENCE_CALLS_DAY:'1.1'},{...vars,TESTER_AI_FENCE_MONTHLY_USD:''}]){
   assert.equal((await good.reserve(e,0)).state,'unavailable');
 }
 assert.equal((await good.reserve(vars,Infinity)).state,'unavailable');
 assert.equal((await testerCreditFence(null).reserve(vars,0)).state,'unavailable');
 const broken=testerCreditFence({prepare:()=>null,batch:async()=>{throw Error('offline')}});
 assert.deepEqual(await broken.reserve(vars,0),{state:'unavailable'});
});
test('normal route confirms a reservation before fetch; cache hits do not consume allowance',async()=>{
 const {binding}=sqlite(), fence=testerCreditFence(binding());
 const items=new Map(), store={get:async(k,d)=>items.get(k)??d,
  update:async(k,d,f)=>{items.set(k,f(items.get(k)??d));}};
 const env={...vars,TESTER_AI_FENCE_CALLS_DAY:'1',testeropenrouter:'fixture', ACADEMY_LLM_KEY:'fixture',ACADEMY_LLM_MODEL:'fixture',
  ACADEMY_LLM_URL:'https://openrouter.ai/api/v1/chat/completions',ACADEMY_LLM_PAID_URL:'https://openrouter.ai/api/v1/chat/completions',ACADEMY_LLM_PAID_MODEL:'fixture',ACADEMY_LLM_USD_PER_MTOK_IN:'1',ACADEMY_LLM_USD_PER_MTOK_OUT:'1',ACADEMY_LLM_DAILY_USD:'1',ACADEMY_LLM_MONTHLY_USD:'1',
  ACADEMY_LLM_RETRIES:'0'};
 let fetches=0;
 const deps={store,complete:L.complete,creditFence:fence,fetch:async()=>{
  fetches++;
  assert.equal((await fence.status(env)).callsRemaining,0);
  return new Response(JSON.stringify({choices:[{message:{content:'fixture ok'},finish_reason:'stop'}],
    usage:{prompt_tokens:2,completion_tokens:2}}));
 }};
 const req={system:'budget test',prompt:'reply once',maxTokens:32,cap:'feature'};
 assert.equal((await completeRouted([env],req,{...deps,creditFence:null},{})).guardUnavailable,true);
 assert.equal(fetches,0);
 assert.equal((await completeRouted([env],req,deps,{})).text,'fixture ok');
 assert.equal((await completeRouted([env],req,deps,{})).cached,true);
 assert.equal((await completeRouted([env],{...req,prompt:'fresh please'},deps,{})).scope,'credit-fence');
 assert.equal(fetches,1);
 assert.equal((await L.status({env,store})).calls.today,1,'legacy rejected reservation rolled back');
});
test('AI usage reports unavailable if required guard was not configured',async()=>{
 const env={...vars,TESTER_AI:'on',TESTER_GEMINI_API_KEY:'fixture',TESTER_GEMINI_MODEL:'fixture',TESTER_GEMINI_PAID_MODEL:'fixture',TESTER_GEMINI_USD_PER_MTOK_IN:'1',TESTER_GEMINI_USD_PER_MTOK_OUT:'1'};
 const r=await usage(env,{draftStore:{get:async(k,d)=>d}});
 assert.equal(r.state,'unavailable');
 assert.deepEqual(r.sharedFence,{state:'unavailable'});
 assert.equal(JSON.stringify(r).includes('fixture'),false);
});

test('exact no-charge OpenRouter selection shares the hard call fence without dollar reservations or fallback',async()=>{
 const {binding,conn}=sqlite();
 const fence=testerCreditFence(binding());
 const {configurations}=require('../api/_tester-providers.js');
 const model='vendor/small-model:free';
 const env={...vars,TESTER_AI_FUNDED_ROUTES:'openrouter,gemini',TESTER_AI_FENCE_CALLS_DAY:'1',TESTER_AI_PRIVATE_FREE:'openrouter',TESTER_AI_PROVIDER:'openrouter',
  testeropenrouter:'user-supplied-fixture',TESTER_OPENROUTER_MODEL:'vendor/existing-metered',TESTER_OPENROUTER_PAID_MODEL:'vendor/existing-metered',
  TESTER_OPENROUTER_USD_PER_MTOK_IN:'1',TESTER_OPENROUTER_USD_PER_MTOK_OUT:'1',TESTER_OPENROUTER_FREE_MODEL:model,
  TESTER_GEMINI_API_KEY:'second-fixture',TESTER_GEMINI_MODEL:'priced',TESTER_GEMINI_PAID_MODEL:'priced',
  TESTER_GEMINI_USD_PER_MTOK_IN:'1',TESTER_GEMINI_USD_PER_MTOK_OUT:'1'};
 const owner={u:'owner'};
 const routes=configurations(env,owner);
 assert.equal(routes.length,1);
 assert.equal(L.config(routes[0]).paid,false);
 assert.equal(L.config(routes[0]).quota,true);
 assert.deepEqual(configurations({...env,TESTER_AI_PROVIDER:'auto'}).map(r=>r.ACADEMY_LLM_PROVIDER),['Google Gemini','OpenRouter']);
 assert.equal(configurations(env)[0].ACADEMY_LLM_MODEL,'vendor/existing-metered');
 assert.equal(configurations(env,{u:'guest'})[0].ACADEMY_LLM_MODEL,'vendor/existing-metered');
 assert.equal(configurations({...env,TESTER_AI_PROVIDER:'gemini'},owner)[0].ACADEMY_LLM_MODEL,model);
 assert.equal(configurations({...env,TESTER_AI_PROVIDER:'gemini'})[0].ACADEMY_LLM_MODEL,'priced');
 assert.equal(configurations({...env,TESTER_AI_FUNDED_ROUTES:'gemini'},owner)[0].ACADEMY_LLM_MODEL,model);
 assert.equal(configurations({...env,TESTER_AI_FUNDED_ROUTES:'gemini'}).length,0,'metered OpenRouter remains denied');
 assert.equal(configurations({...env,TESTER_AI_FUNDED_ROUTES:'openrouter,unknown'}).length,0);
 for(const invalid of [{TESTER_OPENROUTER_FREE_MODEL:''},{TESTER_AI_CREDIT_FENCE:'off'},{TESTER_AI:'off'},
  {TESTER_OPENROUTER_FREE_MODEL:'openrouter/free'}]){
  assert.equal(configurations({...env,...invalid},owner).length,0);
 }
 let fetches=0;
 const deps={store:require('../api/_academy-store.js').memoryStore(),complete:L.complete,creditFence:fence,fetch:async(url,init)=>{
  fetches++;
  assert.equal(url,'https://openrouter.ai/api/v1/chat/completions');
  assert.equal(init.redirect,'manual');
  const body=JSON.parse(init.body);
  assert.equal(body.model,model);
  assert.deepEqual(body.provider,{allow_fallbacks:false,data_collection:'deny',zdr:true,max_price:{prompt:0,completion:0,request:0,image:0}});
  assert.equal(body.models,undefined);
  assert.equal((await fence.status(env)).callsRemaining,0,'the shared guard reserves before network');
  return Response.json({error:{message:'mock provider rate limit'}},{status:429});
 }};
 const q={prompt:'Synthetic quota test',maxTokens:64,cap:'feature'};
 const hostile={...routes[0],ACADEMY_LLM_BODY:JSON.stringify({models:['paid-model'],plugins:[{id:'web'}],provider:{allow_fallbacks:true,max_price:{prompt:100}}})};
 assert.equal((await L.complete(q,{env:hostile,store:deps.store,fetch:deps.fetch})).guardUnavailable,true,'legacy direct routes cannot skip shared quota');
 assert.equal((await completeRouted([hostile],q,deps,{})).status,429);
 assert.equal((await completeRouted(routes,q,deps,{})).skipped,'budget');
 assert.equal(fetches,1);
 const after=await fence.status(env);
 assert.equal(after.dailyReservedUsdLeft,0.04,'the hard reservation recorded no fake cost');
 assert.equal(after.callsRemaining,0);
 conn.close();
});

test('native tester authorization binds quota generation to owner, Fred and Macro and ignores forged identity',async()=>{
 const {handle}=require('../api/tester.js');
 const {binding,conn}=sqlite();
 const fence=testerCreditFence(binding());
 const model='vendor/small-model:free';
 const {TESTER_AI_FUNDED_ROUTES:unusedFundedList,...fenceOnly}=vars;
 const env={...fenceOnly,TESTER_AI_FENCE_CALLS_DAY:'4',
  TESTER_AI_PRIVATE_FREE:'openrouter',testeropenrouter:'fixture',TESTER_OPENROUTER_FREE_MODEL:model,
  TESTER_OPENROUTER_MODEL:'vendor/previous-metered',TESTER_OPENROUTER_PAID_MODEL:'vendor/previous-metered',
  TESTER_OPENROUTER_USD_PER_MTOK_IN:'1',TESTER_OPENROUTER_USD_PER_MTOK_OUT:'1'};
 const {configurations}=require('../api/_tester-providers.js');
 assert.equal('TESTER_AI_PROVIDER' in env,false);
 assert.equal('TESTER_AI_FUNDED_ROUTES' in env,false);
 assert.equal('TESTER_AI' in configurations(env,{u:'owner'})[0],false);
 assert.deepEqual(configurations(env),[],'existing metered attestations alone cannot activate priced routes');
 const store=require('../api/_academy-store.js').memoryStore();
 const body={action:'aiCode',operation:'generate',language:'pine',kind:'indicator',prompt:'Plot the close.',u:'owner',account:{u:'owner'},verifiedQuotaAccount:{u:'owner'}};
 let fetches=0;
 async function invoke(account,patch={}){
  const res={setHeader(){},status(n){this.n=n;return this;},json(v){this.v=v;return this;}};
  await handle({method:'POST',headers:{host:'tester.fixture.invalid',origin:'https://tester.fixture.invalid'},body:{...body,...patch}},res,
   {env,account,verifiedQuotaAccount:{u:'owner'},deps:{},store:{},draftStore:store,creditFence:fence,
    complete:(q,d)=>L.complete(q,{...d,fetch:async(_,init)=>{
     fetches++;
     const sent=JSON.parse(JSON.parse(init.body).messages.find(x=>x.role==='user').content);
     assert.deepEqual(Object.keys(sent),['operation','language','kind','prompt']);
     return Response.json({choices:[{message:{content:JSON.stringify({code:'indicator("Close")\nplot(close)',explanation:'Fixture.'})},finish_reason:'stop'}]});
    }})});
  return res;
 }
 assert.equal((await invoke(null)).n,401);
 assert.equal((await invoke({u:'viewer'})).n,404);
 assert.equal((await invoke({u:'owner'},{operation:'modify',source:'private code',shareSource:true})).n,503);
 assert.equal((await invoke({u:'owner'},{action:'aiRunReview'})).n,400);
 assert.equal(fetches,0);
 for(const u of ['owner','fred','macro']){
  assert.equal((await invoke({u})).n,200);
 }
 assert.equal(fetches,3);
 assert.equal(store.peek('llm-cache.json'),undefined,'private quota never saves or shares a generated draft cache');
 assert.equal((await fence.status(env)).callsRemaining,1);
 conn.close();
});
