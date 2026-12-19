'use strict';
const ORIGIN='https://openrouter.ai/api/v1';
const MODEL='z-ai/glm-5.3:free',ROUTE='decart/fp4',PROVIDER='Decart';
const stop=(message,status=503)=>Object.assign(Error(message),{status});
const unavailable=()=>stop('Verified free AI is unavailable. Local commands remain available.');
const failures=Object.freeze({key:'OpenRouter did not confirm an eligible free API key.',route:'OpenRouter did not confirm the approved zero-cost, no-retention route.',fence:'Saturn could not verify its free usage allowance.',reply:'The approved free model did not return a verifiable reply.'});
const stageError=stage=>stop(failures[stage]+' Local commands remain available.');
const limitMessages=Object.freeze({
 key:'OpenRouter is limiting requests for Saturn’s free key.',
 fence:'AureumDesk’s shared AI allowance is full.',
 reply:'OpenRouter’s free model is rate limited.',
});
const limited=stage=>stop((limitMessages[stage]||'The free AI route is rate limited.')+' Local commands remain available.',429);
const zero=x=>x===0||typeof x==='string'&&/^0+(?:\.0+)?(?:e[+-]?\d+)?$/i.test(x);
function match(e){
 return e?.model_id===MODEL&&e.tag===ROUTE&&e.provider_name===PROVIDER&&e.status===0&&
  e.pricing&&Object.hasOwn(e.pricing,'prompt')&&Object.hasOwn(e.pricing,'completion')&&Object.values(e.pricing).every(zero)&&
  Array.isArray(e.supported_parameters)&&e.supported_parameters.includes('response_format');
}
async function json(response,max){
 if(!response?.ok||!/^application\/json(?:;|$)/i.test(response.headers.get('content-type')||''))throw unavailable();
 const length=response.headers.get('content-length');
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>max))throw unavailable();
 const reader=response.body?.getReader();
 if(!reader)throw unavailable();
 let bytes=0,text='';const decoder=new TextDecoder();
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   bytes+=value.byteLength;
   if(bytes>max){await reader.cancel();throw unavailable();}
   text+=decoder.decode(value,{stream:true});
  }
  return JSON.parse(text+decoder.decode());
 }finally{reader.releaseLock();}
}
// A Free plan has no BYOK or private endpoints. An empty paid balance is
// not that plan. Do not send a prompt with any other type of key.
// Workspace-wide privacy defaults need not be changed: this request requires
// data_collection=deny and pins a freshly verified strict-ZDR endpoint.
async function verifyFreeKey(fetcher,key,base){
 const response=await fetcher(ORIGIN+'/key',{...base,method:'GET',
  headers:{Authorization:'Bearer '+key,Accept:'application/json'}});
 if(response.status===429)throw limited('key');
 const {data}=await json(response,65536);
 if(data?.is_free_tier!==true||data.is_management_key!==false||data.is_provisioning_key!==false||
    !Number.isSafeInteger(data.free_model_daily_requests?.remaining))throw unavailable();
 if(data.free_model_daily_requests.remaining===0)throw limited('key');
 if(data.free_model_daily_requests.remaining<0)throw unavailable();
 if(data.expires_at!==null&&data.expires_at!==undefined&&
    (typeof data.expires_at!=='string'||!(Date.parse(data.expires_at)>Date.now())))throw unavailable();
 return Date.now()+10000;
}
async function complete({prompt,system},env,deps,account){
 if(account?.u!=='owner'||deps.saturnStrictOrigin!==true||env.SATURN_FREE_CHAT!=='on'||env.TESTER_AI==='off'||
    env.ACADEMY_LLM_STOP==='on'||env.TESTER_AI_CREDIT_FENCE!=='on'||typeof deps.creditFence?.reserve!=='function')throw unavailable();
 // Only this reviewed exact model/endpoint is approved; environment overrides
 // may disable the route but cannot widen it to a paid or random router.
 if((env.SATURN_FREE_MODEL??MODEL)!==MODEL||(env.SATURN_FREE_PROVIDER??ROUTE)!==ROUTE)throw unavailable();
 // Bind a separate OpenRouter credential to Saturn only. If installed,
 // it must pass the same live Free-tier check; never fall back on rejection.
 const chosen=env.SATURN_OPENROUTER_KEY??env.testeropenrouter;
 const key=typeof chosen==='string'?chosen.trim():'';
 if(!key)throw unavailable();
 const fetcher=deps.saturnFetch||fetch, controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),8000);
 // This Worker predates fetch_redirect_error. Manual mode never follows a
 // redirect; json() rejects every 3xx before reading the body or location.
 const base={redirect:'manual',cache:'no-store',signal:controller.signal};
 let stage='key';
 try{
  const expiresAt=await verifyFreeKey(fetcher,key,base);
  stage='route';
  const [listed,strict]=await Promise.all([
   fetcher(ORIGIN+'/models/'+MODEL+'/endpoints',base).then(res=>json(res,262144)),
   fetcher(ORIGIN+'/endpoints/zdr',base).then(res=>json(res,8388608))
  ]);
  if(listed.data?.id!==MODEL||!Array.isArray(listed.data.endpoints)||!listed.data.endpoints.some(match)||
     !Array.isArray(strict.data)||!strict.data.some(x=>x.safety_retention===false&&match(x)))throw unavailable();
  if(controller.signal.aborted||Date.now()>=expiresAt)throw unavailable();
  stage='fence';
  const reserved=await deps.creditFence.reserve(env,0);
  if(reserved?.state==='limit')throw limited('fence');
  if(reserved?.state!=='reserved'||controller.signal.aborted||Date.now()>=expiresAt)throw unavailable();
  stage='reply';
  const response=await fetcher(ORIGIN+'/chat/completions',{...base,method:'POST',
   headers:{Authorization:'Bearer '+key,'Content-Type':'application/json',Accept:'application/json'},
   body:JSON.stringify({model:MODEL,messages:[{role:'system',content:system},{role:'user',content:prompt}],max_tokens:1000,stream:false,
     response_format:{type:'json_object'},provider:{only:[ROUTE],order:[ROUTE],allow_fallbacks:false,require_parameters:true,data_collection:'deny',zdr:true,
       max_price:{prompt:0,completion:0,request:0,image:0}}})
  });
  if(response.status===429)throw limited('reply');
  const result=await json(response,65536),choice=result?.choices?.[0];
  if(result?.model!==MODEL||result?.provider!==PROVIDER||!zero(result?.usage?.cost)||
     choice?.finish_reason!=='stop'||typeof choice?.message?.content!=='string'||choice.message.content.length>10000)throw unavailable();
  return {text:choice.message.content};
 }catch(e){if(e?.status===429)throw limited(stage);throw stageError(stage);}
 finally{clearTimeout(timeout);}
}
module.exports={complete};
