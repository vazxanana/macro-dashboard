'use strict';
// Accept only a bounded, explicitly shared numerical summary. No source, market,
// exact times, orders, notes, open-ended prompts or model-directed actions.
const L=require('./_academy-llm.js');
const E=require('../assets/astraea-review-evidence.js');
const {testerStore}=require('./_tester-ledger.js');
const {configurations}=require('./_tester-providers.js');
const {completeRouted}=require('./_tester-routing.js');
async function review(body,env,res,deps={}){
 const fail=(status,error)=>res.status(status).json({error});
 const x=E.normalize(body?.evidence);
 if(!x||Object.keys(body).some(k=>!['action','evidence'].includes(k)))return fail(400,'Only the displayed aggregate run evidence can be reviewed.');
 if(env.TESTER_AI_CREDIT_FENCE!=='on')return fail(503,'Credit-protected AI review is not configured. Local run checks are available.');
 const routes=configurations(env,deps.verifiedQuotaAccount);
 if(!routes.length||!deps.creditFence||L.config(routes[0]).stop)return fail(503,'Credit-protected AI review is unavailable. Local run checks are available.');
 const limits={};
 for(const k of ['DAILY_USD','MONTHLY_USD','MAX_CALLS_DAY']){
  const cap=Number(routes[0]['TESTER_AI_'+k]), global=Number(routes[0]['ACADEMY_LLM_'+k]??cap);
  if(!Number.isFinite(cap)||cap<=0||!Number.isFinite(global)||global<=0||(k==='MAX_CALLS_DAY'&&(!Number.isInteger(cap)||!Number.isInteger(global))))return fail(503,'AI allowance is not configured.');
  limits['ACADEMY_LLM_'+k]=String(Math.min(cap,global));
 }
 const options=E.applicable(x);
 const system='You rank historical simulation checks, not investment decisions. Return JSON exactly {"checks":["id","id"]} picking two distinct allowed ids in priority order. Do not output advice, numbers, prose, tool calls or code. Under 20 holdout trades is a review flag, not a significance threshold. Prioritize observed weaknesses over generic follow-up.';
 let out;
 try{
  out=await completeRouted(routes.slice(0,1),{system,prompt:JSON.stringify({aggregate:x,allowed:options}),maxTokens:256,cap:'feature',noCache:true},
   {store:testerStore(env,deps),creditFence:deps.creditFence,complete:deps.complete||L.complete,fetch:deps.fetch},limits);
 }catch{return fail(503,'AI review unavailable. Local run checks are available.');}
 if(out?.skipped==='budget')return fail(429,'AI allowance reached. Local run checks are available.');
 if(!out||out.error||out.fake||out.available===false||out.stop==='length')return fail(503,'AI review unavailable. Local run checks are available.');
 let v;try{ v=JSON.parse(out.text); }catch{}
 if(!v||Object.keys(v).length!==1||!Array.isArray(v.checks)||v.checks.length!==2||new Set(v.checks).size!==2||v.checks.some(id=>!options.includes(id)))
  return fail(422,'The AI response did not match the evidence. Local run checks are available.');
 return res.status(200).json({checks:v.checks});
}
module.exports={review};
