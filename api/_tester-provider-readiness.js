'use strict';
// Operator-initiated, metadata-only. Fixed URLs/credentials, no generation and
// no billing/admin endpoint. Do not log responses, errors or key material.
const guard=require('./_guard.js');
const MAX_BYTES=16*1024, TIMEOUT_MS=3500;
const endpoints=[
 {key:'testerrequesty',url:'https://api-v2.requesty.ai/v1/manage/apikey/self',
  cap:body=>capState(body?.monthly_limit,body?.monthly_spend,(limit,spend)=>spend>=limit)},
 {key:'testeropenrouter',url:'https://openrouter.ai/api/v1/key',
  cap:body=>{
   const {limit,limit_remaining:remaining}=body?.data||{};
   return remaining>limit?'unchecked':capState(limit,remaining,(_,remain)=>remain===0);
  }},
];
const nonnegative=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
function capState(limit,used,exhausted){
 // Missing, unlimited, ambiguous or wrongly typed fields prove no limit.
 if(!nonnegative(limit)||limit<=0||!nonnegative(used))return 'unchecked';
 return exhausted(limit,used)?'exhausted':'present';
}
function discard(response){
 try { void response.body?.cancel().catch(()=>{}); } catch { /* cleanup only */ }
}
async function boundedJson(response){
 const length=response.headers.get('content-length');
 if((length!==null&&(!/^\d+$/.test(length)||Number(length)>MAX_BYTES))||
    !/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type')||'')||!response.body){
  discard(response);return null;
 }
 const reader=response.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true});
 let size=0, raw='';
 try {
  for(;;){
   const item=await reader.read();
   if(item.done)break;
   size+=item.value.byteLength;
   if(size>MAX_BYTES)return null;
   raw+=decoder.decode(item.value,{stream:true});
  }
  return JSON.parse(raw+decoder.decode());
 }catch{return null;}
 finally{
  void reader.cancel().catch(()=>{});
  reader.releaseLock();
 }
}
async function check(endpoint,env,fetcher){
 const result=(credential,providerCap='unchecked')=>({credential,providerCap});
 const key=typeof env[endpoint.key]==='string'?env[endpoint.key].trim():'';
 if(!key)return result('missing');
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),TIMEOUT_MS);
 try {
  const response=await fetcher(endpoint.url,{
   method:'GET',redirect:'manual',cache:'no-store',signal:controller.signal,
   headers:{Authorization:'Bearer '+key,Accept:'application/json'},
  });
  if(response.status===401||response.status===403){discard(response);return result('rejected');}
  if(response.status!==200){discard(response);return result('unchecked');}
  const body=await boundedJson(response);
  if(controller.signal.aborted||!body||typeof body!=='object'||Array.isArray(body))return result('unchecked');
  return result('accepted',endpoint.cap(body));
 }catch{return result('unchecked');}
 finally{clearTimeout(timer);controller.abort();}
}
async function handle(req,res,env,verifiedAccount,{providerReadinessFetch=globalThis.fetch}={}){
 if(!require('./_accounts.js').ownerLevel(verifiedAccount))return res.status(404).json({error:'not found'});
 // Existing tester POSTs allow omitted Origin for legacy clients; this owner
 // diagnostics action is browser-initiated and requires an exact HTTPS origin.
 const {origin,host}=req.headers||{};
 if(req.method!=='POST'||typeof host!=='string'||!host||origin!=='https://'+host){
  return res.status(403).json({error:'not allowed'});
 }
 const wait=guard.hit('tester-provider-readiness','owner',1,60_000);
 if(wait){
  res.setHeader('Retry-After',String(wait));
  return res.status(429).json({error:'Provider readiness recently checked.'});
 }
 const checks=await Promise.all(endpoints.map(endpoint=>check(endpoint,env,providerReadinessFetch)));
 // Stable product order, not upstream provider/model/key/account identifiers.
 return res.status(200).json({checks,accountBilling:'unverified'});
}
module.exports={handle};
