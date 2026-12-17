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
 const request=tag=>({system:'Reply with only OK.',prompt:'Synthetic connectivity check '+tag,maxTokens:128,cap:'feature',fresh:true});
 const good=a=>!!a&&!a.error&&!a.skipped&&!a.fake&&!a.cached&&a.available!==false&&a.stop!=='length'&&typeof a.text==='string'&&a.text.trim()==='OK';
 const results=[],healthy=[];
 for(const [i,route] of routes.entries()){
  let a;try{a=await completeRouted([route],request('provider-'+i),{store,complete},limits)}catch{}
  const ok=good(a);
  if(ok)healthy.push(route);
  results.push({provider:route.ACADEMY_LLM_PROVIDER,ok,status:Number.isInteger(a?.status)?a.status:null,budgetBlocked:a?.skipped==='budget',result:ok?'verified':a?.skipped==='budget'?'budget-blocked':a?.stop==='length'?'output-limit':'unverified'});
 }
 let calls=0,fallbackOK=false;
 if(healthy.length>=2){
  try{
   const a=await completeRouted(healthy.slice(0,2),request('fallback'),{store,complete:async(q,d)=>{
    if(++calls===1)return {status:429,error:'synthetic rejection'};
    return complete(q,d);
   }},limits);
   fallbackOK=calls===2&&good(a)&&a.routedProvider===healthy[1].ACADEMY_LLM_PROVIDER;
  }catch{}
 }
 return {passed:results.length>=2&&results.every(x=>x.ok)&&fallbackOK,providers:results,fallback:{passed:fallbackOK,primaryFailure:'synthetic-429',secondaryRequest:'real',calls}};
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
