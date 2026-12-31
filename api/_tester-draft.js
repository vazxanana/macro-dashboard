// Only compile a small, inspectable native rule. No source code or account data goes to the model.
'use strict';
const ST = require('../assets/cp-strategy.js');
const LLM = require('./_academy-llm.js');
const FREE = require('./_free-ai.js');
const R = require('./_tester-reply.js');
const CARE=require('./_care.js');
const {testerStore}=require('./_tester-ledger.js');
const {system,validate,exact}=ST.draftTools();
const {configurations}=require('./_tester-providers.js');
function testerConfig(env,account) {
 return configurations(env,account)[0]||{...env,TESTER_AI:'off'};
}
const freeReady = (env,account,deps) => env.TESTER_AI!=='off' && require('./_hosted-ai-policy.js').privateQuotaAccount(account) && FREE.ready(env,deps).length>0;
function enabled(env,account) {
  if (freeReady(env,account)) return true;
  env=testerConfig(env,account);
  const config=LLM.config(env);
  return (config.quota||env.TESTER_AI==='on') && !config.stop && !LLM.unavailable(config) &&
    ['DAILY_USD','MONTHLY_USD','MAX_CALLS_DAY'].every(k=>{
      const n=Number(env['TESTER_AI_'+k]);
      return Number.isFinite(n) && n>0 && (k!=='MAX_CALLS_DAY'||Number.isInteger(n));
    });
}
async function draft(prompt, env, res, deps = {}) {
  const asked=system+CARE.RULE+' In that case return exactly {"question":"Please call Samaritans 116 123 (UK and Ireland) or your local emergency number."}.';
  const candidates=configurations(env,deps.verifiedQuotaAccount), base=env, free=freeReady(env,deps.verifiedQuotaAccount,deps);
  env=candidates[0]||{...env,TESTER_AI:'off'};
  const fail = (status,error) => res.status(status).json({error});
  if (!free && (!LLM.config(env).quota&&env.TESTER_AI !== 'on') || candidates.length && LLM.config(env).stop) return fail(503,'Paid AI drafting is unavailable. Manual tests are available.');
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 1500) return fail(400,'Enter an idea of up to 1500 characters.');
  let a;
  // the free lane first, unless a priced route is set up on purpose; the prompt is the typed idea only
  if (free && !(candidates.length && !LLM.config(env).quota)) {
    a = await FREE.ask({system:asked,prompt:prompt.trim(),maxTokens:2000,check:t=>{if(CARE.isCare(t))return {ok:true};const x=R.parse(t);return {ok:!!x.ok&&(exact(x.value,['question'])||!!validate(x.value)),why:'not one of the supported rules in the shape asked for'};}},{...deps,env:base});
    if (!a.text && !candidates.length) return a.skipped==='budget' ? fail(429,'Today’s free AI allowance is used.') : fail(503,'The free AI services are busy. Your setup is unchanged.');
  }
  if (!a || !a.text) {
  const store=testerStore(env,deps);
  const local = {...env};
  for (const k of ['DAILY_USD','MONTHLY_USD','MAX_CALLS_DAY']) {
    const cap = Number(env['TESTER_AI_' + k]);
    if (!Number.isFinite(cap) || cap <= 0 || (k === 'MAX_CALLS_DAY' && !Number.isInteger(cap))) return fail(503,'AI drafting needs configured limits.');
    local['ACADEMY_LLM_' + k] = String(Math.min(cap, Number(env['ACADEMY_LLM_' + k] || cap)));
  }
  const routes=candidates;
  const limits=Object.fromEntries(['DAILY_USD','MONTHLY_USD','MAX_CALLS_DAY'].map(k=>['ACADEMY_LLM_'+k,local['ACADEMY_LLM_'+k]]));
  try {
    a=await require('./_tester-routing.js').completeRouted(routes,{system:asked,prompt:prompt.trim(),maxTokens:1200,cap:'feature',long:true},{store,creditFence:deps.creditFence,complete:deps.complete||LLM.complete,fetch:deps.fetch},limits);
  } catch { return fail(503,'Drafting unavailable. Your setup is unchanged.'); }
  }
  if(!a)return fail(503,'Drafting unavailable. Your setup is unchanged.');
  if (a.skipped === 'budget') return fail(429,a.reason==='ceiling'?R.CEILING:'Draft allowance reached.');
  if (a.stop==='length') return fail(503,'AI strategy response was truncated. Try a simpler rule.');
  if (a.available === false || a.error || a.fake) return fail(503,'AI provider unavailable. Check the configured provider and allowance.');
  if(CARE.isCare(a.text)) return fail(422,CARE.REPLY);
  const parsed = R.parse(a.text);
  if (!parsed.ok) return fail(422,R.WHY[parsed.reason]);
  const x = parsed.value;
  if (exact(x,['question']) && typeof x.question === 'string' && x.question.trim()) return fail(422,x.question.slice(0,240));
  if (!validate(x)) return fail(422,'Unsupported or invalid rule. Your setup is unchanged.');
  return res.status(200).json({draft:x});
}
module.exports = {draft,validate,enabled,testerConfig};
