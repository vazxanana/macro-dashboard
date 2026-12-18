'use strict';
// Fixed destinations: credentials never travel to a caller-supplied URL.
// Model identifiers are deployment configuration, not arbitrary client inputs.
// Gemini and Requesty completed live inference and fallback on 17 Dec 2026.
// AureumDesk inference uses explicitly attested paid routes only.
const providers=[
 ['gemini','Google Gemini','TESTER_GEMINI_API_KEY','TESTER_GEMINI_MODEL','https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'],
 ['requesty','Requesty','testerrequesty','TESTER_REQUESTY_MODEL','https://router.requesty.ai/v1/chat/completions'],
 ['nvidia','NVIDIA','testernvidia','TESTER_NVIDIA_MODEL','https://integrate.api.nvidia.com/v1/chat/completions'],
 ['openrouter','OpenRouter','testeropenrouter','TESTER_OPENROUTER_MODEL','https://openrouter.ai/api/v1/chat/completions'],
 ['openai','OpenAI','TESTER_OPENAI_KEY','TESTER_OPENAI_MODEL','https://api.openai.com/v1/chat/completions']
];
const retained=new Set(['ACADEMY_LLM_STOP','ACADEMY_LLM_DAILY_USD','ACADEMY_LLM_MONTHLY_USD','ACADEMY_LLM_MAX_CALLS_DAY','ACADEMY_LLM_HARD_USD']);
// Exact published free routes, never a generic provider-wide price assumption.
// https://www.requesty.ai/models/google/gemma-4-31b-it
// https://openrouter.ai/openrouter/free
// Provider quotas and pricing changes remain external to the local allowance.
function publishedFree(id,model){
 return (id==='requesty'&&model==='google/gemma-4-31b-it')||
 (id==='openrouter'&&(model==='openrouter/free'||model.endsWith(':free')));
}
function fundedRoutes(env){
 if(env.TESTER_AI_CREDIT_FENCE!=='on')return null;
 const names=String(env.TESTER_AI_FUNDED_ROUTES||'').trim().toLowerCase().split(/\s*,\s*/);
 const supported=new Set(providers.map(p=>p[0]));
 return names.every(name=>supported.has(name))?new Set(names):new Set();
}
// A reservation estimate is not an entitlement or a verified price. A model
// must be explicitly operator-attested with its exact ID and explicitly priced for inference.
function paidRoute(env,id,model,prefix){
 const canonical=model.toLowerCase();
 if(publishedFree(id,canonical)||/^(?:auto|openrouter\/auto)$/.test(canonical)||/(?:^|[/:@._-])free(?:$|[/:@._-])/.test(canonical)||
  (id==='requesty'&&/^google\/gemma-4-31b-it(?:[:@]|$)/.test(canonical)))return false;
 if(String(env[prefix+'_PAID_MODEL']||'').trim()!==model)return false;
 const prices=['IN','OUT'].map(side=>String(env[prefix+'_USD_PER_MTOK_'+side]??'').trim());
 return prices.every(v=>v!==''&&Number.isFinite(Number(v))&&Number(v)>=0)&&prices.some(v=>Number(v)>0);
}
function configurations(env){
 if(env.TESTER_AI==='off')return [];
 const requested=String(env.TESTER_AI_PROVIDER||'auto').toLowerCase();
 const funded=fundedRoutes(env);
 const routes=providers.filter(([id])=>(!funded||funded.has(id))&&(requested==='auto'||requested===id)).flatMap(([id,label,key,model,url])=>{
  if(!String(env[key]||'').trim()||!String(env[model]||'').trim())return [];
  const e={...env};
  for(const k of Object.keys(e))if(k.startsWith('ACADEMY_LLM_')&&!retained.has(k))delete e[k];
  const prefix='TESTER_'+id.toUpperCase();
  const exact=String(env[model]).trim();
  if(!paidRoute(env,id,exact,prefix))return [];
  const inPrice=env[prefix+'_USD_PER_MTOK_IN'],outPrice=env[prefix+'_USD_PER_MTOK_OUT'];
  return [Object.assign(e,{TESTER_AI:'on',TESTER_AI_DAILY_USD:env.TESTER_AI_DAILY_USD??'0.10',TESTER_AI_MONTHLY_USD:env.TESTER_AI_MONTHLY_USD??'1',TESTER_AI_MAX_CALLS_DAY:env.TESTER_AI_MAX_CALLS_DAY??'50',
   ACADEMY_LLM_KEY:env[key],ACADEMY_LLM_MODEL:exact,ACADEMY_LLM_PAID_MODEL:exact,ACADEMY_LLM_PROVIDER:label,ACADEMY_LLM_URL:url,ACADEMY_LLM_PAID_URL:url,ACADEMY_LLM_FORMAT:'chat',
   ACADEMY_LLM_MAX_TOKENS_FIELD:id==='openai'?'max_completion_tokens':'max_tokens',ACADEMY_LLM_BODY:id==='openai'?'{"reasoning_effort":"minimal","store":false}':'{}',
   ACADEMY_LLM_USD_PER_MTOK_IN:String(inPrice),ACADEMY_LLM_USD_PER_MTOK_OUT:String(outPrice),ACADEMY_LLM_RETRIES:'0'})];
 });
 return routes;
}
// Configuration-only diagnostic. Never return keys, secret values, prompts,
// account data, provider error text or inferred live availability.
function diagnostics(env){
 const routes=configurations(env),funded=fundedRoutes(env);
 return providers.map(([id,label,key,model])=>{
  const r=routes.find(x=>x.ACADEMY_LLM_PROVIDER===label);
  const hasKey=!!String(env[key]||'').trim(),hasModel=!!String(env[model]||'').trim();
  return {id,label,configured:!!r,hasKey,hasModel,liveVerified:false,
   state:r?'configured':funded&&!funded.has(id)?'not-credit-approved':!hasKey?'missing-key':!hasModel?'missing-model':'paid-model-not-approved-or-disabled'};
 });
}
const paidCodeConfigurations=configurations;
module.exports={configurations,paidCodeConfigurations,diagnostics,publishedFree};
