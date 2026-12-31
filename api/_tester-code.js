'use strict';
const CARE=require('./_care.js');
const R=require('./_tester-reply.js');
const {buildDraftPrompt,decodeDraft,parseCodeReply}=require('./_tester-code-draft.js');
const LLM=require('./_academy-llm.js');
const FREE=require('./_free-ai.js');
const {testerStore}=require('./_tester-ledger.js');
const {paidCodeConfigurations,primaryConfigurations,ownerLightning}=require('./_tester-providers.js');
const providerPolicy=require('./_hosted-ai-policy.js');
const routing=require('./_tester-routing');
const generationHealth=routing.timeoutHealth();
const operations=new Set(['generate','modify','debug','convert','review','verify']);
const languages=new Set(['python','pine']);
const kinds=new Set(['strategy','indicator']);
function codeLimits(route){
 if(!route||LLM.config(route).stop||LLM.unavailable(LLM.config(route)))return null;
 const limits={};
 for(const k of ['DAILY_USD','MONTHLY_USD','MAX_CALLS_DAY']){
  const cap=Number(route['TESTER_AI_'+k]),global=Number(route['ACADEMY_LLM_'+k]??cap);
  if(!Number.isFinite(cap)||cap<=0||!Number.isFinite(global)||global<=0||(k==='MAX_CALLS_DAY'&&!Number.isInteger(cap)))return null;
  limits['ACADEMY_LLM_'+k]=String(Math.min(cap,global));
 }
 return limits;
}
const freeReady=(env,account,deps)=>env.TESTER_AI!=='off'&&!ownerLightning(env,account)&&providerPolicy.privateQuotaAccount(account)&&FREE.ready(env,deps).length>0;
const enabled=(env,verifiedAccount)=>freeReady(env,verifiedAccount)||!!codeLimits(primaryConfigurations(env,verifiedAccount)[0]);
const hasRepairGuard=(env,creditFence)=>env.TESTER_AI_CREDIT_FENCE==='on'&&typeof creditFence?.reserve==='function';
function repairProvider(env,creditFence,account){
 if(!hasRepairGuard(env,creditFence))return null;
 const route=paidCodeConfigurations(env,account)[0];
 return codeLimits(route)?route.ACADEMY_LLM_PROVIDER:null;
}
async function code(body,env,res,deps={}){
 const fail=(status,error)=>res.status(status).json({error});
 const {operation,language,kind,prompt,source}=body;
 if(!operations.has(operation)||!languages.has(language)||!kinds.has(kind)||typeof prompt!=='string'||!prompt.trim()||prompt.length>4000)return fail(400,'Invalid AI code request.');
 if(operation!=='generate'&&(typeof source!=='string'||!source.trim()||source.length>20000||body.shareSource!==true))return fail(400,'Explicit source sharing consent and up to 20,000 characters of code are required.');
 if(body.freeOnly===true)return fail(400,'Astraea code assistance uses configured paid models only. No provider request was sent.');
 // A selected account credential is mandatory, never an alternate route.
 // Existing zero-price or exact operator-approved personal model, never fallback.
 const personal=Object.hasOwn(body,'keySlot')||Object.hasOwn(body,'keyRevision')||Object.hasOwn(body,'usePersonalKey')||Object.hasOwn(body,'acceptProviderCharges')||Object.hasOwn(body,'keyMode')||Object.hasOwn(body,'keyModel');
 const lightning=!personal&&operation==='generate'&&ownerLightning(env,deps.verifiedQuotaAccount);
 if(lightning&&!hasRepairGuard(env,deps.creditFence))return fail(503,'The shared AI credit guard is unavailable.');
 let routes,personalSecret;
 if(personal){
  const slot=body.keySlot,vault=require('./_tester-key-vault');
  if(operation!=='generate'||body.usePersonalKey!==true||!Number.isInteger(slot)||slot<1||slot>5||!vault.validRevision(body.keyRevision)||source!==undefined||body.shareSource!==undefined||body.freeOnly!==undefined)
   return fail(400,'A saved key can only be selected for a fresh code draft.');
  const acct=deps.verifiedQuotaAccount;
  if(!providerPolicy.privateQuotaAccount(acct)||env.TESTER_AI==='off'||env.ACADEMY_LLM_STOP==='on'||env.TESTER_AI_CREDIT_FENCE!=='on'||!deps.creditFence)
   return fail(503,'Personal-key drafts are unavailable. No provider request was sent.');
  let selected;
  try { selected=await vault.readSelectedKey(env,acct,slot,deps); }
  catch { return fail(503,'The personal key could not be read. No provider request was sent.'); }
  if(!selected||typeof selected.key!=='string'||!selected.key)
   return fail(422,'This saved slot is unavailable. No provider request was sent.');
  if(selected.revision!==body.keyRevision)return fail(409,'This saved key changed. Refresh key settings and choose it again. No provider request was sent.');
  personalSecret=selected.key;
  const route=require('./_tester-personal-routes').select(env,acct,{slot,revision:selected.revision,provider:selected.provider},personalSecret);
  if(route.selection.mode==='unavailable')return fail(422,'This saved key is not approved for live drafts. No provider request was sent.');
  if(route.selection.mode==='priced'&&(body.keyMode!=='priced'||body.keyModel!==route.selection.model||body.acceptProviderCharges!==true))
   return fail(409,'Select the currently approved model and confirm possible provider charges. No provider request was sent.');
  if(route.selection.mode==='zero-price'&&(body.keyMode!==undefined||body.keyModel!==undefined||body.acceptProviderCharges!==undefined)&&
    (body.keyMode!=='zero-price'||body.keyModel!==route.selection.model||body.acceptProviderCharges===true))
   return fail(409,'The saved key route changed. Refresh key settings and choose it again. No provider request was sent.');
  routes=route.routes;
  if(routes.length!==1)return fail(503,'No eligible personal route. No provider request was sent.');
 }else{
  const free=env.TESTER_AI_PRIVATE_FREE==='openrouter'&&providerPolicy.privateQuotaAccount(deps.verifiedQuotaAccount);
  if(operation!=='generate'&&free){
   if(!hasRepairGuard(env,deps.creditFence))return fail(503,'Shared guard unavailable. No source was sent.');
   if(operation==='verify')return fail(503,'Independent verification needs a second approved provider. No source was sent.');
   // Charts confirms the provider by name. Astraea separately confirms source sharing.
   if(body.shareWithFreeModel!==true&&!Object.hasOwn(body,'chartRepairProvider'))
    return fail(503,'Confirm sharing with the private free model. No source was sent.');
   routes=paidCodeConfigurations(env,deps.verifiedQuotaAccount).filter(r=>LLM.config(r).quota);
  }else{
   if(body.shareWithFreeModel===true&&!free)return fail(409,'Private model selection changed. No source was sent.');
   routes=operation==='generate'?primaryConfigurations(env,deps.verifiedQuotaAccount):paidCodeConfigurations(env);
  }
 }
 const chartRepair=Object.hasOwn(body,'chartRepairProvider');
 if(chartRepair){
  if(personal||operation!=='debug'||language!=='pine'||typeof body.chartRepairProvider!=='string')
   return fail(400,'Invalid chart repair request.');
  if(!hasRepairGuard(env,deps.creditFence))
   return fail(503,'The shared AI credit guard is unavailable. No source was sent to a provider.');
  if(routes[0]?.ACADEMY_LLM_PROVIDER!==body.chartRepairProvider)
   return fail(409,'The approved repair provider changed. Check compatibility again. No provider request was sent.');
  routes=routes.slice(0,1); // Never send an approved source to a different fallback provider.
 }
 // A fresh draft holds no source and no account data: the free lane may write it when the chosen route is missing or cannot answer.
 const free=operation==='generate'&&!personal&&freeReady(env,deps.verifiedQuotaAccount,deps);
 if(!routes.length&&!free&&env.TESTER_AI_PRIVATE_FREE==='openrouter')return fail(503,'Private AI model unavailable. No provider request was sent.');
 if(!routes.length&&!free)return fail(503,'No approved paid Astraea code model is configured. No provider request was sent.');
 if(operation==='verify'){
  if(typeof body.generatedBy!=='string'||!routes.some(r=>r.ACADEMY_LLM_PROVIDER===body.generatedBy))return fail(400,'A configured original provider is required.');
  routes=routes.filter(r=>r.ACADEMY_LLM_PROVIDER!==body.generatedBy);
  if(!routes.length)return fail(503,'No independent provider is configured.');
 }
 if(routes.length&&LLM.config(routes[0]).stop)return fail(503,'Astraea AI code assistance is switched off. No provider request was sent.');
 const limits=codeLimits(routes[0]);
 if(!limits&&!free)return fail(503,'Configure valid AI limits. No provider request was sent.');
 const {groundedSystem,input,refs}=buildDraftPrompt({operation,language,kind,prompt,source});
 let a;
 try{
  const store=testerStore(env,deps);
  // a priced route keeps its place in front; the older no-charge route waits behind the free lane
  const lane=async()=>{const f=await FREE.ask({system:groundedSystem,prompt:input,maxTokens:4000,check:text=>{if(CARE.isCare(text))return {ok:true};const x=decodeDraft(text,operation,source);return {ok:x.ok,why:x.error};}},{...deps,env});return f.text?{...f,routedProvider:f.provider}:f;};
  const priced=routes.length&&!LLM.config(routes[0]).quota;
  if(free&&!priced)a=await lane();
  if(!a?.text&&limits)a=await routing.completeRouted(routes,{system:groundedSystem,prompt:input,maxTokens:4000,cap:'feature',long:true,cacheScope:'astraea-paid-code-v1',noCache:personal||lightning||operation!=='generate',acceptReply:text=>CARE.isCare(text)||decodeDraft(text,operation,source).ok},{store,creditFence:deps.creditFence,complete:deps.complete||LLM.complete,fetch:deps.fetch,configFallback:!personal&&operation==='generate',routeHealth:!personal&&operation==='generate'&&(deps.complete===undefined||deps.routeHealth)?deps.routeHealth||generationHealth:null},limits);
  if(free&&priced&&a?.error&&!a.usage&&!a.costEstimated&&!a.costUsd)a=await lane();
 }catch{return fail(503,'AI code assistant unavailable.');}
 if(a?.skipped==='budget')return fail(429,a.reason==='ceiling'?R.CEILING:'AI allowance reached.');
 if(a?.stop==='length')return fail(503,'AI output was truncated. Request a smaller script or increase the configured output allowance.');
 if(a?.stop==='refusal')return fail(422,'The AI provider declined this request. No code was returned or applied.');
 if(a?.stop==='other')return fail(422,'The AI provider stopped before completing a code draft. No code was applied.');
 if(a?.costEstimated){
  const fault=a.errorType==='timeout'?(a.transportPhase==='body'?'The AI provider started responding but timed out before completing the reply.':'The AI provider did not respond before the timeout.'):'The AI provider returned an interrupted or unreadable reply.';
  const retry=' No automatic provider retry was made because billing is uncertain.';
  return fail(503,fault+retry);
 }
 if(!a||a.error||a.fake||a.available===false){
  // Fixed messages only; never reflect provider response bodies or credentials.
  const reason=a?.guardUnavailable?'The shared AI credit guard is unavailable. No provider request was sent.':a?.status===401||a?.status===403?'A configured AI provider rejected authentication or access. Check its credentials and permissions.':a?.status===402?'A configured AI provider rejected the request for insufficient provider credits. Local Energy does not measure provider credit.':a?.status===404?'A configured AI provider could not find the endpoint or model. Check the model configuration.':a?.status===429?(a.quotaRateLimit==='upstream-capacity'?'The no-charge model is temporarily at capacity upstream. Try again later.':a.quotaRateLimit==='free-per-minute'?'OpenRouter’s free per-minute limit was reached. Wait a minute before trying again.':'AI provider rate or quota limit reached. Local Energy does not measure provider quota. Try again later.'):'AI provider did not return a usable response. Check the AI provider and allowance settings.';
  return fail(a?.status===429?429:503,reason);
 }
 if(CARE.isCare(a.text))return fail(422,CARE.REPLY);
 const draft=decodeDraft(a.text,operation,source);
 if(!draft.ok)return fail(422,draft.error);
 const {candidate,explanation}=draft;
 const secret=lightning?routes[0].ACADEMY_LLM_KEY:personalSecret;
 if(secret&&(candidate.includes(secret)||explanation.includes(secret)))return fail(503,'The provider returned an unusable draft.');
 return res.status(200).json({code:candidate,explanation,language,kind,operation,provider:a.routedProvider||null,requiresReview:true,...(personal?{personalCredential:true}:{}),independent:operation==='verify',knowledge:refs.map(x=>({id:x.id,source:x.source,reference:x.reference||null}))});
}
module.exports={code,enabled,repairProvider,parseCodeReply,codeLimits};
