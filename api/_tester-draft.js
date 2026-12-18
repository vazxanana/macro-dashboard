// Only compile a small, inspectable native rule. No source code or account data goes to the model.
'use strict';
const ST = require('../assets/cp-strategy.js');
const LLM = require('./_academy-llm.js');
const R = require('./_tester-reply.js');
const {testerStore}=require('./_tester-ledger.js');
const {system,validate,exact}=ST.draftTools();
const {configurations}=require('./_tester-providers.js');
function testerConfig(env) {
 const candidates=configurations(env);
 if(candidates.length)return candidates[0];
 // Explicitly configured tester credentials must never fall through to Academy.
 if(env.TESTER_AI==='off'||env.TESTER_AI_CREDIT_FENCE==='on'||env.TESTER_AI_PROVIDER||['TESTER_GEMINI_API_KEY','testernvidia','testeropenrouter','testerrequesty','TESTER_OPENAI_KEY'].some(k=>env[k]))return {...env,TESTER_AI:'off'};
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
  const store=testerStore(env,deps);
  const local = {...env};
  for (const k of ['DAILY_USD','MONTHLY_USD','MAX_CALLS_DAY']) {
    const cap = Number(env['TESTER_AI_' + k]);
    if (!Number.isFinite(cap) || cap <= 0 || (k === 'MAX_CALLS_DAY' && !Number.isInteger(cap))) return fail(503,'AI drafting needs configured limits.');
    local['ACADEMY_LLM_' + k] = String(Math.min(cap, Number(env['ACADEMY_LLM_' + k] || cap)));
  }
  let a;
  const routes=candidates.length?candidates:[local];
  const limits=Object.fromEntries(['DAILY_USD','MONTHLY_USD','MAX_CALLS_DAY'].map(k=>['ACADEMY_LLM_'+k,local['ACADEMY_LLM_'+k]]));
  try {
    a=await require('./_tester-routing.js').completeRouted(routes,{system,prompt:prompt.trim(),maxTokens:candidates.length?1200:400,cap:'feature',long:true},{store,creditFence:deps.creditFence,complete:deps.complete||LLM.complete},limits);
  } catch { return fail(503,'Drafting unavailable. Your setup is unchanged.'); }
  if(!a)return fail(503,'Drafting unavailable. Your setup is unchanged.');
  if (a.skipped === 'budget') return fail(429,a.reason==='ceiling'?R.CEILING:'Draft allowance reached.');
  if (a.stop==='length') return fail(503,'AI strategy response was truncated. Try a simpler rule.');
  if (a.available === false || a.error || a.fake) return fail(503,'AI provider unavailable. Check the configured provider and allowance.');
  const parsed = R.parse(a.text);
  if (!parsed.ok) return fail(422,R.WHY[parsed.reason]);
  const x = parsed.value;
  if (exact(x,['question']) && typeof x.question === 'string' && x.question.trim()) return fail(422,x.question.slice(0,240));
  if (!validate(x)) return fail(422,'Unsupported or invalid rule. Your setup is unchanged.');
  return res.status(200).json({draft:x});
}
module.exports = {draft,validate,enabled,testerConfig};
