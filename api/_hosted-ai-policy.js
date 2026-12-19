'use strict';
// User-supplied hosted providers, not a generic HTTPS proxy. Keep endpoint
// and credential slots together so legacy features cannot send an unrelated key.
const routes=Object.freeze([
 ['gemini','Google Gemini','TESTER_GEMINI_API_KEY','TESTER_GEMINI_MODEL','https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'],
 ['requesty','Requesty','testerrequesty','TESTER_REQUESTY_MODEL','https://router.requesty.ai/v1/chat/completions'],
 ['nvidia','NVIDIA','testernvidia','TESTER_NVIDIA_MODEL','https://integrate.api.nvidia.com/v1/chat/completions'],
 ['openrouter','OpenRouter','testeropenrouter','TESTER_OPENROUTER_MODEL','https://openrouter.ai/api/v1/chat/completions'],
].map(Object.freeze));
const OPENROUTER=routes[3][4];
const text=v=>String(v??'').trim();
// Internal capability marker; raw process bindings and client JSON cannot carry it.
const PRIVATE_QUOTA=Symbol('verified private tester quota');
const privateQuotaAccount=account=>['owner','fred','macro'].includes(account?.u);

function hostedProvider(env,url,key,format){
 const target=routes.find(r=>r[4]===url||(r[0]==='openrouter'&&url==='https://openrouter.ai/api/v1/messages'));
 if(!target||!key||text(env[target[2]])!==key||format!==(url.endsWith('/messages')?'messages':'chat'))return null;
 return target[0];
}
// Only a pinned, vendor-documented free variant is eligible. The random
// OpenRouter router and price-ambiguous credits are not eligible.
function exactFreeModel(model){return /^[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._-]*:free$/.test(model)&&!model.startsWith('openrouter/');}
function quotaApproved(env,url,model){
 return env.TESTER_AI!=='off'&& url===OPENROUTER&&exactFreeModel(model)&&text(env.TESTER_OPENROUTER_FREE_MODEL)===model&&
  env.TESTER_AI_PRIVATE_FREE==='openrouter'&&
  env.TESTER_AI_CREDIT_FENCE==='on';
}
function blockedPricedModel(id,model){
 const name=model.toLowerCase();
 return /^(?:auto|openrouter\/auto)$/.test(name)||/(?:^|[/:@._-])free(?:$|[/:@._-])/.test(name)||
  (id==='requesty'&&/^google\/gemma-4-31b-it(?:[:@]|$)/.test(name));
}
module.exports={routes,hostedProvider,quotaApproved,blockedPricedModel,privateQuotaAccount,PRIVATE_QUOTA};
