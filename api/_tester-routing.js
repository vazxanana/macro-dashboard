'use strict';
// Fallback only on explicit, unbilled provider rejection or a budget reservation
// that prevented a request. Never retry an ambiguous/charged response.
function mayFallback(a){
 return !!a&&!a.fake&&!a.costEstimated&&!a.costUsd&&
 (a.skipped==='budget'||(!!a.error&&[429,503].includes(a.status)));
}
async function completeRouted(routes,request,deps,limits){
 let a;
 for(const route of routes.slice(0,2)){
  const env={...route,...limits};
  a=await deps.complete(request,{store:deps.store,env});
  if(a)a={...a,routedProvider:route.ACADEMY_LLM_PROVIDER||null};
  if(!mayFallback(a))break;
 }
 return a;
}
module.exports={mayFallback,completeRouted};
