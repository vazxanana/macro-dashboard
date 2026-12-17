'use strict';
// Opt-in, billed, synthetic probe. No production data, no secret logging.
// Use a protected environment with separate test credentials and a provider-side spending cap.
const {configurations,diagnostics}=require('../api/_tester-providers.js');
const {completeRouted}=require('../api/_tester-routing.js');
const LLM=require('../api/_academy-llm.js');
const {memoryStore}=require('../api/_academy-store.js');
async function main(){
 if(process.env.ATHOS_LIVE_PROBE!=='yes')throw new Error('Set ATHOS_LIVE_PROBE=yes explicitly.');
 const env={...process.env,TESTER_AI_PROVIDER:'auto'};
 const routes=configurations(env);
 console.log(JSON.stringify({configuration:diagnostics(env)}));
 if(routes.length<2)throw new Error('At least two configured providers required for fallback validation.');
 // Independent test ledger, not the production ledger. Never run with uncapped production keys.
 const limits={ACADEMY_LLM_DAILY_USD:'0.05',ACADEMY_LLM_MONTHLY_USD:'0.05',ACADEMY_LLM_HARD_USD:'0.05',ACADEMY_LLM_MAX_CALLS_DAY:String(routes.length+1)};
 for(const [key,value] of Object.entries(limits)){
   const configured=Number(env[key]??value);
   if(!Number.isFinite(configured)||configured<=0)throw new Error('Invalid or stopped configured allowance.');
   limits[key]=String(Math.min(Number(value),configured));
 }
 const store=memoryStore();
 const request=(tag)=>({system:'Reply with only OK.',prompt:'Synthetic connectivity check '+tag,maxTokens:256,cap:'feature'});
 const good=a=>!!a&&!a.error&&!a.skipped&&!a.fake&&a.available!==false&&a.stop!=='length'&&typeof a.text==='string'&&a.text.trim()==='OK';
 let failed=false;
 for(const [i,route] of routes.entries()){
   const a=await completeRouted([route],request('provider-'+i),{store,complete:LLM.complete},limits);
   const ok=good(a);
   console.log(JSON.stringify({provider:route.ACADEMY_LLM_PROVIDER,ok,status:a?.status??null,skipped:a?.skipped??null}));
   if(!ok)failed=true;
 }
 let calls=0;
 const fallback=await completeRouted(routes.slice(0,2),request('fallback'),{store,complete:async(q,d)=>{
   if(++calls===1)return {status:429,error:'synthetic rejection'};
   return LLM.complete(q,d);
 }},limits);
 const fallbackOK=calls===2&&good(fallback)&&fallback.routedProvider===routes[1].ACADEMY_LLM_PROVIDER;
 console.log(JSON.stringify({fallbackOK,primaryFailure:'synthetic 429',secondaryRequest:'real',calls}));
 if(failed||!fallbackOK)process.exitCode=1;
}
main().catch(()=>{console.error('Live probe failed or was not enabled; no credentials printed.');process.exitCode=1});
