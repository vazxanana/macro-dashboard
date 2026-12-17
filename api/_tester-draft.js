// Only compile a small, inspectable native rule. No source code or account data goes to the model.
'use strict';
const ST = require('../assets/cp-strategy.js');
const LLM = require('./_academy-llm.js');
const storage = require('./_academy-store.js');
const locks = new Map();
const {system,validate,exact}=ST.draftTools();
// A dedicated Worker secret opts only Edge Lab into OpenAI. Never reuse a different provider's credentials.
function testerConfig(env) {
  if (!env.TESTER_OPENAI_KEY || env.TESTER_AI==='off') return env;
  if(!String(env.TESTER_OPENAI_MODEL||'').trim())return {...env,TESTER_AI:'off'};
  const e={...env};
  for(const k of Object.keys(e)) if(k.startsWith('ACADEMY_LLM_') && !['ACADEMY_LLM_STOP','ACADEMY_LLM_DAILY_USD','ACADEMY_LLM_MONTHLY_USD','ACADEMY_LLM_MAX_CALLS_DAY','ACADEMY_LLM_HARD_USD'].includes(k)) delete e[k];
  return Object.assign(e,{
    TESTER_AI:'on',TESTER_AI_DAILY_USD:env.TESTER_AI_DAILY_USD??'0.10',
    TESTER_AI_MONTHLY_USD:env.TESTER_AI_MONTHLY_USD??'1',TESTER_AI_MAX_CALLS_DAY:env.TESTER_AI_MAX_CALLS_DAY??'50',
    ACADEMY_LLM_KEY:env.TESTER_OPENAI_KEY,ACADEMY_LLM_MODEL:env.TESTER_OPENAI_MODEL,ACADEMY_LLM_PROVIDER:'OpenAI',
    ACADEMY_LLM_URL:'https://api.openai.com/v1/chat/completions',ACADEMY_LLM_FORMAT:'chat',
    ACADEMY_LLM_MAX_TOKENS_FIELD:'max_completion_tokens',ACADEMY_LLM_BODY:'{"reasoning_effort":"minimal","store":false}',
    ACADEMY_LLM_USD_PER_MTOK_IN:'0.05',ACADEMY_LLM_USD_PER_MTOK_OUT:'0.40',ACADEMY_LLM_RETRIES:'0'
  });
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
  try {
    a = await (deps.complete || LLM.complete)({system,prompt:prompt.trim(),maxTokens:env.TESTER_OPENAI_KEY?1200:400,cap:'feature',long:true}, {store,env:local});
  } catch { return fail(503,'Drafting unavailable. Your setup is unchanged.'); }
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
