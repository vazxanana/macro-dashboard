// Only compile a small, inspectable native rule. No source code or account data goes to the model.
'use strict';
const ST = require('../assets/cp-strategy.js');
const LLM = require('./_academy-llm.js');
const storage = require('./_academy-store.js');
const locks = new Map();
const {system,validate,exact}=ST.draftTools();
const {configurations}=require('./_tester-providers.js');
function testerConfig(env) {
 const candidates=configurations(env);
 if(candidates.length)return candidates[0];
 // Explicitly configured tester credentials must never fall through to Academy.
 if(env.TESTER_AI==='off'||env.TESTER_AI_PROVIDER||['TESTER_GEMINI_API_KEY','testernvidia','testeropenrouter','testerrequesty','TESTER_OPENAI_KEY'].some(k=>env[k]))return {...env,TESTER_AI:'off'};
 return env;
}
function enabled(env) {
  env=testerConfig(env);
  const config=LLM.config(env);
  return env.TESTER_AI==='on' && !config.stop && !LLM.unavailable(config) &&
    ['DAILY_USD','MONTHLY_USD','MAX_CALLS_DAY'].every(k=>{
      const n=Number(env['TESTER_AI_'+k]);
      return Number.isFinite(n) && n>0 && (k!=='MAX_CALLS_DAY'||Number.isInteger(n));
    });
}
async function draft(prompt, env, res, deps = {}) {
  const candidates=configurations(env);
  env=testerConfig(env);
  const fail = (status,error) => res.status(status).json({error});
  if (env.TESTER_AI !== 'on' || LLM.config(env).stop) return fail(503,'AI drafting is switched off. Manual tests are available.');
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 1500) return fail(400,'Enter an idea of up to 1500 characters.');
  const store = deps.draftStore || storage.make(storage.blobBackend(env, {
    root: env.VERCEL_ENV && env.VERCEL_ENV !== 'production' ? 'tester-ai-preview/' : 'tester-ai/'
  }), locks);
  const local = {...env};
  for (const k of ['DAILY_USD','MONTHLY_USD','MAX_CALLS_DAY']) {
    const cap = Number(env['TESTER_AI_' + k]);
    if (!Number.isFinite(cap) || cap <= 0 || (k === 'MAX_CALLS_DAY' && !Number.isInteger(cap))) return fail(503,'AI drafting needs configured limits.');
    local['ACADEMY_LLM_' + k] = String(Math.min(cap, Number(env['ACADEMY_LLM_' + k] || cap)));
  }
  let a;
  // At most two attempts across providers, sharing the same feature ledger.
  // Budget refusal, malformed output, and uncertain billing never cause a fallback.
  const routes=candidates.length?candidates.slice(0,2):[local];
  try {
    for(const route of routes){
      const routed={...route};
      for(const k of ['DAILY_USD','MONTHLY_USD','MAX_CALLS_DAY'])routed['ACADEMY_LLM_'+k]=local['ACADEMY_LLM_'+k];
      a=await (deps.complete||LLM.complete)({system,prompt:prompt.trim(),maxTokens:candidates.length?1200:400,cap:'feature',long:true},{store,env:routed});
      if(!a||a.skipped==='budget'||a.fake||!a.error||!/^HTTP (429|503)\b/.test(String(a.error)))break;
    }
  } catch { return fail(503,'Drafting unavailable. Your setup is unchanged.'); }
  if(!a)return fail(503,'Drafting unavailable. Your setup is unchanged.');
  if (a.skipped === 'budget') return fail(429,'Draft allowance reached.');
  if (a.available === false || a.error || a.fake) return fail(503,'Drafting unavailable. Check AI configuration.');
  const parsed = require('../assets/cp-quant-schema.js').parseRaw(a.text);
  if (!parsed.ok) return fail(422,'No valid draft returned. Try one simpler rule.');
  const x = parsed.value;
  if (exact(x,['question']) && typeof x.question === 'string' && x.question.trim()) return fail(422,x.question.slice(0,240));
  if (!validate(x)) return fail(422,'Unsupported or invalid rule. Your setup is unchanged.');
  return res.status(200).json({draft:x});
}
module.exports = {draft,validate,enabled};
