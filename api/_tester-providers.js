'use strict';
const P=require('./_hosted-ai-policy.js');
const providers=P.routes;
const retained=new Set(['ACADEMY_LLM_STOP','ACADEMY_LLM_DAILY_USD','ACADEMY_LLM_MONTHLY_USD','ACADEMY_LLM_MAX_CALLS_DAY','ACADEMY_LLM_HARD_USD']);
function fundedRoutes(env){
 if(env.TESTER_AI_CREDIT_FENCE!=='on')return null;
 const names=String(env.TESTER_AI_FUNDED_ROUTES||'').trim().toLowerCase().split(/\s*,\s*/);
 const supported=new Set(providers.map(p=>p[0]));
 return names.every(name=>supported.has(name))?new Set(names):new Set();
}
// A reservation estimate is not an entitlement or a verified price. A model
// must be explicitly operator-attested with its exact ID and explicitly priced for inference.
function paidRoute(env,id,model,prefix){
 if(P.blockedPricedModel(id,model))return false;
 if(String(env[prefix+'_PAID_MODEL']||'').trim()!==model)return false;
 const prices=['IN','OUT'].map(side=>String(env[prefix+'_USD_PER_MTOK_'+side]??'').trim());
 return prices.every(v=>v!==''&&Number.isFinite(Number(v))&&Number(v)>=0)&&prices.some(v=>Number(v)>0);
}
function configurations(env,verifiedAccount){
 if(env.TESTER_AI==='off')return [];
 const privateFree=P.privateQuotaAccount(verifiedAccount)&&env.TESTER_AI_PRIVATE_FREE==='openrouter';
 const requested=privateFree?'openrouter':String(env.TESTER_AI_PROVIDER||'auto').toLowerCase();
 const funded=fundedRoutes(env);
 const routes=providers.filter(([id])=>(privateFree||!funded||funded.has(id))&&(requested==='auto'||requested===id)).flatMap(([id,label,key,model,url])=>{
  const configuredModel=env[privateFree?'TESTER_OPENROUTER_FREE_MODEL':model];
  if(!String(env[key]||'').trim()||!String(configuredModel||'').trim())return [];
  const e={...env};
  for(const k of Object.keys(e))if(k.startsWith('ACADEMY_LLM_')&&!retained.has(k))delete e[k];
  const prefix='TESTER_'+id.toUpperCase();
  const exact=String(configuredModel).trim();
  const quota=privateFree&&P.quotaApproved(env,url,exact);
  if(quota)e[P.PRIVATE_QUOTA]=true;
  if(privateFree?!quota:!paidRoute(env,id,exact,prefix))return [];
  const inPrice=env[prefix+'_USD_PER_MTOK_IN'],outPrice=env[prefix+'_USD_PER_MTOK_OUT'];
  return [Object.assign(e,{...(quota?{}:{TESTER_AI:'on'}),TESTER_AI_DAILY_USD:env.TESTER_AI_DAILY_USD??'0.10',TESTER_AI_MONTHLY_USD:env.TESTER_AI_MONTHLY_USD??'1',TESTER_AI_MAX_CALLS_DAY:env.TESTER_AI_MAX_CALLS_DAY??'50',
   ACADEMY_LLM_KEY:env[key],ACADEMY_LLM_MODEL:exact,ACADEMY_LLM_PAID_MODEL:quota?'':exact,ACADEMY_LLM_PROVIDER:label,ACADEMY_LLM_URL:url,ACADEMY_LLM_PAID_URL:quota?'':url,ACADEMY_LLM_FORMAT:'chat',
   ACADEMY_LLM_MAX_TOKENS_FIELD:'max_tokens',ACADEMY_LLM_BODY:'{}',
   ACADEMY_LLM_USD_PER_MTOK_IN:quota?'':String(inPrice),ACADEMY_LLM_USD_PER_MTOK_OUT:quota?'':String(outPrice),ACADEMY_LLM_RETRIES:'0'})];
 });
 return routes;
}
// Only the authenticated owner's primary chat and fresh draft may opt in.
// Do not override explicit slots, source repair or independent verification.
const LIGHTNING='nvidia/nemotron-3.5-lightning-30b-a3b';
const ownerLightning=(env,account)=>account?.u==='owner'&&env.AUREUM_OWNER_AI===LIGHTNING;
function primaryEnv(env,account){
 if(!ownerLightning(env,account))return env;
 return {...env,TESTER_AI_PROVIDER:'nvidia',TESTER_AI_PRIVATE_FREE:'',
  TESTER_AI:env.TESTER_AI==='on'&&env.TESTER_AI_CREDIT_FENCE==='on'?'on':'off',
  TESTER_NVIDIA_MODEL:LIGHTNING,testernvidia:env.AUREUM_OWNER_NVIDIA_KEY};
}
function primaryConfigurations(env,account){
 return configurations(primaryEnv(env,account),account);
}
// Configuration-only diagnostic. Never return keys, secret values, prompts,
// account data, provider error text or inferred live availability.
function diagnostics(env,verifiedAccount){
 env=primaryEnv(env,verifiedAccount);
 const routes=configurations(env,verifiedAccount),funded=fundedRoutes(env);
 const privateFree=P.privateQuotaAccount(verifiedAccount)&&env.TESTER_AI_PRIVATE_FREE==='openrouter';
 return providers.map(([id,label,key,model])=>{
  const r=routes.find(x=>x.ACADEMY_LLM_PROVIDER===label);
  const hasKey=!!String(env[key]||'').trim(),hasModel=!!String(env[privateFree&&id==='openrouter'?'TESTER_OPENROUTER_FREE_MODEL':model]||'').trim();
  return {id,label,configured:!!r,hasKey,hasModel,liveVerified:false,
   state:r?'configured':!privateFree&&funded&&!funded.has(id)?'not-credit-approved':!hasKey?'missing-key':!hasModel?'missing-model':privateFree?'private-free-model-not-approved-or-disabled':'paid-model-not-approved-or-disabled'};
 });
}
const paidCodeConfigurations=configurations;
module.exports={primaryConfigurations,ownerLightning,configurations,paidCodeConfigurations,diagnostics,paidRoute};
