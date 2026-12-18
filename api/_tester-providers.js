'use strict';
// Fixed destinations: credentials never travel to a caller-supplied URL.
// Model identifiers are deployment configuration, not arbitrary client inputs.
// Gemini and Requesty completed live inference and fallback on 17 Dec 2026.
// Prefer explicitly zero-priced routes and published free model IDs. Other routes retain conservative cost guards.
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
function configurations(env){
 if(env.TESTER_AI==='off')return [];
 const requested=String(env.TESTER_AI_PROVIDER||'auto').toLowerCase();
 const funded=fundedRoutes(env);
 const routes=providers.filter(([id])=>(!funded||funded.has(id))&&(requested==='auto'||requested===id)).flatMap(([id,label,key,model,url])=>{
  if(!String(env[key]||'').trim()||!String(env[model]||'').trim())return [];
  const e={...env};
  for(const k of Object.keys(e))if(k.startsWith('ACADEMY_LLM_')&&!retained.has(k))delete e[k];
  const prefix='TESTER_'+id.toUpperCase();
  // Conservative reservation defaults, not a statement of actual provider prices.
  const free=publishedFree(id,String(env[model]).trim());
  const inPrice=env[prefix+'_USD_PER_MTOK_IN']??(free?'0':id==='openai'?'0.05':'10');
  const outPrice=env[prefix+'_USD_PER_MTOK_OUT']??(free?'0':id==='openai'?'0.40':'50');
  if([inPrice,outPrice].some(v=>String(v).trim()===''||!Number.isFinite(Number(v))||Number(v)<0))return [];
  return [Object.assign(e,{TESTER_AI:'on',TESTER_AI_DAILY_USD:env.TESTER_AI_DAILY_USD??'0.10',TESTER_AI_MONTHLY_USD:env.TESTER_AI_MONTHLY_USD??'1',TESTER_AI_MAX_CALLS_DAY:env.TESTER_AI_MAX_CALLS_DAY??'50',
   ACADEMY_LLM_KEY:env[key],ACADEMY_LLM_MODEL:String(env[model]).trim(),ACADEMY_LLM_PROVIDER:label,ACADEMY_LLM_URL:url,ACADEMY_LLM_FORMAT:'chat',
   ACADEMY_LLM_MAX_TOKENS_FIELD:id==='openai'?'max_completion_tokens':'max_tokens',ACADEMY_LLM_BODY:id==='openai'?'{"reasoning_effort":"minimal","store":false}':'{}',
   ACADEMY_LLM_USD_PER_MTOK_IN:String(inPrice),ACADEMY_LLM_USD_PER_MTOK_OUT:String(outPrice),ACADEMY_LLM_RETRIES:'0'})];
 });
 // Published free models get priority automatically; explicit zero pricing on
 // other routes still requires the operator's free-first switch.
 const zero=r=>Number(r.ACADEMY_LLM_USD_PER_MTOK_IN)===0&&Number(r.ACADEMY_LLM_USD_PER_MTOK_OUT)===0;
 const knownFree=r=>zero(r)&&publishedFree(r.ACADEMY_LLM_PROVIDER==='Requesty'?'requesty':r.ACADEMY_LLM_PROVIDER==='OpenRouter'?'openrouter':'',r.ACADEMY_LLM_MODEL);
 const hasFree=routes.some(knownFree);
 if(hasFree&&env.TESTER_AI_MAX_CALLS_DAY==null)for(const r of routes)r.TESTER_AI_MAX_CALLS_DAY='250';
 if(env.TESTER_AI_FREE_FIRST==='on'||(hasFree&&env.TESTER_AI_FREE_FIRST!=='off'))routes.sort((a,b)=>Number(!(Number(a.ACADEMY_LLM_USD_PER_MTOK_IN)===0&&Number(a.ACADEMY_LLM_USD_PER_MTOK_OUT)===0))-Number(!(Number(b.ACADEMY_LLM_USD_PER_MTOK_IN)===0&&Number(b.ACADEMY_LLM_USD_PER_MTOK_OUT)===0)));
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
   state:r?'configured':funded&&!funded.has(id)?'not-credit-approved':!hasKey?'missing-key':!hasModel?'missing-model':'disabled-or-invalid'};
 });
}
module.exports={configurations,diagnostics,publishedFree};
