'use strict';
const LLM=require('./_academy-llm.js');
// Fit the requested output into the configured absolute reservation ceiling.
// The underlying adapter still checks cumulative usage and reserves atomically
// within one isolate. A smaller cap is not proof of sufficient remaining budget.
function fitRequest(request,env){
 const C=LLM.config(env);
 if(!C.enabled||!Number.isFinite(request.maxTokens))return request;
 const ceiling=Math.min(C.daily,C.monthly,C.hard);
 const max=Math.min(LLM.OUT_CEILING,Math.floor(request.maxTokens)),min=Math.min(256,max);
 if(max<16||LLM.estimate(C,request.system,request.prompt,min).usd>ceiling)return null;
 let lo=min,hi=max;
 while(lo<hi){
  const mid=Math.ceil((lo+hi)/2);
  if(LLM.estimate(C,request.system,request.prompt,mid).usd<=ceiling)lo=mid;else hi=mid-1;
 }
 return {...request,maxTokens:lo};
}
// Fallback only on explicit, unbilled provider rejection or a budget reservation
// that prevented a request. Never retry an ambiguous/charged response.
function mayFallback(a,configFallback=false){
 // Fresh code generation may advance to a separately configured route
 // after explicit credential, payment or model-not-found rejection.
 // Never retry the same credential, content denial, billed/ambiguous calls,
 // or a failed shared credit fence. Source-bearing calls keep the old rule.
 return !!a&&!a.fake&&!a.guardUnavailable&&!a.costEstimated&&!a.costUsd&&!a.stop&&!a.usage&&
 (a.skipped==='budget'||(!!a.error&&([429,503].includes(a.status)||(configFallback&&[401,402,404].includes(a.status)))));
}
async function completeRouted(routes,request,deps,limits){
 let a;
 // At most five configured routes; never retry ambiguous or billed failures.
 for(const route of routes.slice(0,5)){
  const env={...route,...limits};
  const fitted=fitRequest(request,env);
  const guarded=env.TESTER_AI_CREDIT_FENCE==='on';
  const reserve=guarded?reservation=>deps.creditFence?.reserve(env,reservation.usd):undefined;
  a=fitted?await deps.complete(fitted,{store:deps.store,env,reserve,fetch:deps.fetch}):{available:true,skipped:'budget',reason:'ceiling'};
  if(a)a={...a,routedProvider:route.ACADEMY_LLM_PROVIDER||null};
  if(!mayFallback(a,deps.configFallback===true))break;
 }
 return a;
}
module.exports={mayFallback,completeRouted,fitRequest};
