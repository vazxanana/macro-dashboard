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
// Isolate-local hint for *later* generation requests only. A timed-out
// request may have been billed, so its own route is never retried/replayed.
// Reorder only to a configured route no dearer on both token rates.
function timeoutHealth(now=Date.now){
 const cooling=new Map(), wait=60_000;
 const key=r=>JSON.stringify([r.ACADEMY_LLM_PROVIDER,r.ACADEMY_LLM_URL,r.ACADEMY_LLM_MODEL]);
 const price=(r,side)=>Number(r['ACADEMY_LLM_USD_PER_MTOK_'+side]);
 const comparable=(next,first)=>['IN','OUT'].every(side=>{
  const a=price(next,side),b=price(first,side);
  return Number.isFinite(a)&&Number.isFinite(b)&&a>=0&&a<=b;
 });
 return {
  order(routes){
   const first=routes[0],t=now();
   if(!first||!(cooling.get(key(first))>t))return routes;
   const i=routes.findIndex((r,i)=>i>0&&!(cooling.get(key(r))>t)&&comparable(r,first));
   return i<1?routes:[routes[i],...routes.slice(0,i),...routes.slice(i+1)];
  },
  observe(route,a){
   const k=key(route),t=now();
   if(a?.costEstimated===true&&a.errorType==='timeout'){
    for(const [id,end] of cooling)if(end<=t)cooling.delete(id);
    if(cooling.size>=32)cooling.delete(cooling.keys().next().value);
    cooling.set(k,t+wait);
   }else if(a?.text&&!a.error&&!a.cached&&!a.fake&&!a.deduped){cooling.delete(k);}
  }
 };
}
async function completeRouted(routes,request,deps,limits){
 let a;
 // At most five configured routes; never retry ambiguous or billed failures.
 for(const route of (deps.routeHealth?.order(routes)||routes).slice(0,5)){
  const env={...route,...limits};
  const fitted=fitRequest(request,env);
  const guarded=env.TESTER_AI_CREDIT_FENCE==='on';
  const reserve=guarded?reservation=>deps.creditFence?.reserve(env,reservation.usd):undefined;
  a=fitted?await deps.complete(fitted,{store:deps.store,env,reserve,fetch:deps.fetch}):{available:true,skipped:'budget',reason:'ceiling'};
  deps.routeHealth?.observe(route,a);
  if(a)a={...a,routedProvider:route.ACADEMY_LLM_PROVIDER||null};
  if(!mayFallback(a,deps.configFallback===true))break;
 }
 return a;
}
module.exports={mayFallback,completeRouted,fitRequest,timeoutHealth};
