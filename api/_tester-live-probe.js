'use strict';
// Privileged, synthetic connectivity check using the production credential bindings.
// No user prompt, account data, source code, raw provider text or keys in results.
const LLM=require('./_academy-llm.js');
const {configurations,diagnostics}=require('./_tester-providers.js');
const {completeRouted}=require('./_tester-routing.js');
const {testerStore}=require('./_tester-ledger.js');
const guard=require('./_guard.js');
async function probe(env,deps={}){
 const e={...env,TESTER_AI_PROVIDER:'auto'};
 const routes=configurations(e);
 const config=diagnostics(e);
 if(!routes.length||LLM.config(routes[0]).stop)return {passed:false,reason:'disabled-or-unconfigured',providers:config};
 const limits={ACADEMY_LLM_TIMEOUT_MS:'12000'};
 for(const [key,defaultValue,probeCap] of [['DAILY_USD',.1,.05],['MONTHLY_USD',1,1],['MAX_CALLS_DAY',50,50]]){
  const tester=Number(env['TESTER_AI_'+key]??defaultValue),global=Number(env['ACADEMY_LLM_'+key]??tester);
  if(!Number.isFinite(tester)||!Number.isFinite(global)||tester<=0||global<=0||(key==='MAX_CALLS_DAY'&&(!Number.isInteger(tester)||!Number.isInteger(global))))return {passed:false,reason:'invalid-budget',providers:config};
  limits['ACADEMY_LLM_'+key]=String(Math.min(tester,global,probeCap));
 }
 const store=testerStore(env,deps),complete=deps.complete||LLM.complete;
 const request=tag=>({system:'Reply with only OK.',prompt:'Synthetic connectivity check '+tag,maxTokens:env.ATHOS_PROBE_OPTIONAL==='yes'?384:128,cap:'feature',fresh:true});
 const good=a=>!!a&&!a.error&&!a.skipped&&!a.fake&&!a.cached&&a.available!==false&&a.stop!=='length'&&typeof a.text==='string'&&a.text.trim()==='OK';
 const pair=routes.slice(0,2),results=[],healthy=[];
 // The release gate is the actual automatic primary/secondary pair. Optional
 // providers can be tested separately and must not be labelled verified.
 const optional=env.ATHOS_PROBE_OPTIONAL==='yes';
 const selected=optional?routes.filter(r=>['NVIDIA','OpenRouter'].includes(r.ACADEMY_LLM_PROVIDER)):env.ATHOS_PROBE_ALL==='yes'?routes:pair;
 for(const [i,route] of selected.entries()){
  let a;try{a=await completeRouted([route],request('provider-'+i),{store,complete},limits)}catch{}
  const ok=good(a);
  if(ok)healthy.push(route);
  results.push({provider:route.ACADEMY_LLM_PROVIDER,ok,status:Number.isInteger(a?.status)?a.status:null,budgetBlocked:a?.skipped==='budget',result:ok?'verified':a?.skipped==='budget'?'budget-blocked':a?.stop==='length'?'output-limit':'unverified'});
 }
 let calls=0,fallbackOK=false;
 if(pair.length===2&&pair.every(route=>healthy.includes(route))){
  try{
   const a=await completeRouted(pair,request('fallback'),{store,complete:async(q,d)=>{
    if(++calls===1)return {status:429,error:'synthetic rejection'};
    return complete(q,d);
   }},limits);
   fallbackOK=calls===2&&good(a)&&a.routedProvider===pair[1].ACADEMY_LLM_PROVIDER;
  }catch{}
 }
 return {passed:optional?selected.length===2&&results.every(x=>x.ok):pair.length===2&&results.slice(0,2).every(x=>x.ok)&&fallbackOK,allProvidersVerified:selected.length===routes.length&&results.every(x=>x.ok),providers:results,notTested:routes.filter(r=>!selected.includes(r)).map(r=>r.ACADEMY_LLM_PROVIDER),fallback:{passed:fallbackOK,primaryFailure:'synthetic-429',secondaryRequest:'real',calls}};
}
async function handle(req,res,env,deps={}){
 res.setHeader('Cache-Control','private, no-store');
 if(req.method!=='POST')return res.status(405).json({error:'POST required'});
 // Only the short-lived candidate version receives this dedicated key.
 // No production cron credential is reused and an ordinary release has no key.
 const expires=Number(env.ATHOS_PROBE_EXPIRES_MS);
 if(!Number.isSafeInteger(expires)||expires<=Date.now()||expires>Date.now()+1800000||!guard.bearerOk(req.headers?.authorization,env.ATHOS_PROBE_TOKEN))return res.status(404).json({error:'not found'});
 // A single fixed operation, authenticated by the expiring preview key.
 // The production tester ledger also applies, including its cumulative caps.
 if(guard.hit('athos-provider-probe','operator',1,600000))return res.status(429).json({error:'Probe recently requested'});
 try{const result=await probe(env,deps);return res.status(result.passed?200:503).json(result)}
 catch{return res.status(503).json({passed:false,reason:'probe-unavailable'})}
}
module.exports={probe,handle};
