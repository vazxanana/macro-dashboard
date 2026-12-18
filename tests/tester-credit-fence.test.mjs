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
 const env={...vars,TESTER_AI_FENCE_CALLS_DAY:'1',ACADEMY_LLM_KEY:'fixture',ACADEMY_LLM_MODEL:'fixture',
  ACADEMY_LLM_URL:'https://fixture.invalid',ACADEMY_LLM_PAID_URL:'https://fixture.invalid',ACADEMY_LLM_PAID_MODEL:'fixture',ACADEMY_LLM_USD_PER_MTOK_IN:'1',ACADEMY_LLM_USD_PER_MTOK_OUT:'1',ACADEMY_LLM_DAILY_USD:'1',ACADEMY_LLM_MONTHLY_USD:'1',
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
