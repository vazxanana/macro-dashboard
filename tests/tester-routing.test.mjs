import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {completeRouted,mayFallback,fitRequest}=createRequire(import.meta.url)('../api/_tester-routing.js');
const routes=[{ACADEMY_LLM_PROVIDER:'first'},{ACADEMY_LLM_PROVIDER:'second'},{ACADEMY_LLM_PROVIDER:'third'}];
test('explicit rate-limit status triggers one fallback with same ledger and limits',async()=>{
 const store={},seen=[];
 const result=await completeRouted(routes,{prompt:'fixture'},{store,complete:async(q,d)=>{assert.equal(d.store,store);assert.equal(d.env.ACADEMY_LLM_DAILY_USD,'0.10');seen.push(d.env.ACADEMY_LLM_PROVIDER);return seen.length===1?{status:429,error:'the language-model call failed'}:{text:'ok'};}},{ACADEMY_LLM_DAILY_USD:'0.10'});
 assert.deepEqual(seen,['first','second']);assert.equal(result.text,'ok');
});
test('reservation denial can try all configured routes within the bounded attempt limit',async()=>{
 let n=0;
 const out=await completeRouted(routes,{}, {store:{},complete:async()=>{n++;return {skipped:'budget'};}},{});
 assert.equal(n,3);assert.equal(out.skipped,'budget');
});
test('ambiguous billing, malformed output, refusal and authentication never trigger retries',()=>{
 for(const x of [{error:'timeout',costEstimated:true,status:503},{error:'failed',status:503,costUsd:.01},{error:'auth',status:401},{text:'malformed'},{stop:'length'},{fake:true,status:429,error:'fake'}])assert.equal(mayFallback(x),false);
});

const priced={testeropenrouter:'fixture', ACADEMY_LLM_KEY:'fixture',ACADEMY_LLM_URL:'https://openrouter.ai/api/v1/chat/completions',ACADEMY_LLM_MODEL:'fixture',ACADEMY_LLM_PAID_MODEL:'fixture',ACADEMY_LLM_PAID_URL:'https://openrouter.ai/api/v1/chat/completions',ACADEMY_LLM_DAILY_USD:'0.10',ACADEMY_LLM_MONTHLY_USD:'1',ACADEMY_LLM_USD_PER_MTOK_IN:'10',ACADEMY_LLM_USD_PER_MTOK_OUT:'50'};
test('4000 requested tokens fit conservative pricing and the configured absolute ceiling',()=>{
 const q={system:'system',prompt:'x'.repeat(4000),maxTokens:4000,cap:'feature'};
 const a=fitRequest(q,priced);assert.ok(a.maxTokens>=256&&a.maxTokens<2000);assert.equal(q.maxTokens,4000);
 const zero=fitRequest(q,{...priced,ACADEMY_LLM_USD_PER_MTOK_IN:'0',ACADEMY_LLM_USD_PER_MTOK_OUT:'0'});
 assert.equal(zero.maxTokens,4000);
});
test('an unaffordable input skips the paid provider without issuing a request',async()=>{
 const seen=[],q={prompt:'x'.repeat(4000),maxTokens:4000};
 const out=await completeRouted([{...priced,ACADEMY_LLM_PROVIDER:'expensive',ACADEMY_LLM_DAILY_USD:'0.001'},{...priced,ACADEMY_LLM_PROVIDER:'less expensive',ACADEMY_LLM_USD_PER_MTOK_IN:'0.01',ACADEMY_LLM_USD_PER_MTOK_OUT:'0.01'}],q,{store:{},complete:async(r,d)=>{seen.push(d.env.ACADEMY_LLM_PROVIDER);assert.equal(r.maxTokens,4000);return {text:'ok'};}},{});
 assert.deepEqual(seen,['less expensive']);assert.equal(out.routedProvider,'less expensive');
});

test('third provider succeeds after two explicit unbilled rejections; ambiguous failure stops immediately',async()=>{
 const seen=[];
 const out=await completeRouted(routes,{}, {store:{},complete:async(q,d)=>{
  seen.push(d.env.ACADEMY_LLM_PROVIDER);return seen.length<3?{status:429,error:'rate limit'}:{text:'ok'};
 }},{});
 assert.deepEqual(seen,['first','second','third']);assert.equal(out.routedProvider,'third');
 let count=0;
 await completeRouted(routes,{}, {store:{},complete:async()=>{count++;return {status:503,error:'ambiguous',costEstimated:true};}},{});
 assert.equal(count,1);
});


test('fresh generation can advance past explicit route configuration or credit rejection, but source-bearing operations cannot',async()=>{
 for(const status of [401,402,404]){
  assert.equal(mayFallback({error:'rejected',status}),false);
  assert.equal(mayFallback({error:'rejected',status},true),true);
  const seen=[];
  const out=await completeRouted(routes,{}, {store:{},configFallback:true,complete:async(q,d)=>{
   seen.push(d.env.ACADEMY_LLM_PROVIDER);
   return seen.length===1?{status,error:'rejected'}:{text:'ok'};
  }},{});
  assert.deepEqual(seen,['first','second']);assert.equal(out.routedProvider,'second');
 }
 for(const a of [{status:403,error:'denied'},{status:400,error:'bad input'},{status:404,error:'ambiguous',costEstimated:true},{status:401,error:'billed',usage:{tokensIn:1}},{status:503,error:'guard',guardUnavailable:true},{status:402,error:'refusal',stop:'refusal'}])assert.equal(mayFallback(a,true),false);
});

test('an ambiguous timeout stops the request; only a new generation can prefer a healthy no-dearer route',async()=>{
 const {timeoutHealth}=createRequire(import.meta.url)('../api/_tester-routing.js');
 let now=1000;const health=timeoutHealth(()=>now),seen=[];
 const first={...priced,ACADEMY_LLM_PROVIDER:'first'};
 const expensive={...first,ACADEMY_LLM_PROVIDER:'expensive',ACADEMY_LLM_USD_PER_MTOK_OUT:'51'};
 const cheap={...first,ACADEMY_LLM_PROVIDER:'cheap',ACADEMY_LLM_USD_PER_MTOK_OUT:'49'};
 let timeout=true;
 const deps={store:{},routeHealth:health,complete:async(q,d)=>{
   seen.push(d.env.ACADEMY_LLM_PROVIDER);
   return timeout?{error:'timeout',status:0,errorType:'timeout',costEstimated:true}:{text:'done',stop:'end'};
 }};
 const q={prompt:'new Pine generation',maxTokens:300};
 await completeRouted([first,expensive,cheap],q,deps,{});
 assert.deepEqual(seen,['first']);
 timeout=false;
 const next=await completeRouted([first,expensive,cheap],q,deps,{});
 assert.equal(next.routedProvider,'cheap');
 assert.deepEqual(seen,['first','cheap']);
 assert.equal((await completeRouted([first,expensive],q,deps,{})).routedProvider,'first');
 timeout=true;
 await completeRouted([first],q,deps,{});
 timeout=false;now+=60_001;
 assert.equal((await completeRouted([first,cheap],q,deps,{})).routedProvider,'first');
});

test('known timeout cannot promote an unaffordable or disabled route or bypass the shared fence',async()=>{
 const {timeoutHealth}=createRequire(import.meta.url)('../api/_tester-routing.js'),store={},seen=[];
 const fenced={...priced,TESTER_AI_CREDIT_FENCE:'on',ACADEMY_LLM_PROVIDER:'fenced'};
 const alternate={...fenced,ACADEMY_LLM_PROVIDER:'equal'};
 const health=timeoutHealth(()=>100);
 health.observe(fenced,{errorType:'timeout',costEstimated:true});
 const out=await completeRouted([fenced,alternate],{maxTokens:256,prompt:'bounded'},{store,routeHealth:health,
  creditFence:{reserve:async()=>({state:'unavailable'})},
  complete:async(req,d)=>{seen.push(d.env.ACADEMY_LLM_PROVIDER);const r=await d.reserve({usd:.01});
    return {error:'guard',guardUnavailable:r.state!=='reserved',status:503};
  }},{});
 assert.deepEqual(seen,['equal']);
 assert.equal(out.guardUnavailable,true);
 assert.deepEqual(health.order([fenced]),[fenced]);
});
