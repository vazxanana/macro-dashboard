'use strict';
const P=require('./_hosted-ai-policy');
const {paidCodeConfigurations,paidRoute}=require('./_tester-providers');
const DAY=86_400_000;
const modelSyntax={
 gemini:/^gemini-[a-z0-9][a-z0-9._-]{0,100}$/,
 nvidia:/^nvidia\/[a-z0-9][a-z0-9._-]{0,110}$/,
 requesty:/^[a-z0-9][a-z0-9._-]{0,39}(?:\/[A-Za-z0-9][A-Za-z0-9._-]{0,90}){1,3}$/,
 openrouter:/^[a-z0-9][a-z0-9._-]{0,39}\/[a-z0-9][a-z0-9._-]{0,110}$/,
};
const disabled=()=>({mode:'unavailable'});
function approved(env,account,entry,model,now){
 const raw=env.ASTRAEA_PERSONAL_PAID_APPROVALS;
 if(typeof raw!=='string'||raw.length>16000)return false;
 let approvals;
 try{approvals=JSON.parse(raw);}catch{return false;}
 if(!Array.isArray(approvals)||approvals.length>15)return false;
 const matches=approvals.filter(a=>a?.account===account.u&&a.slot===entry.slot);
 if(matches.length!==1)return false;
 const a=matches[0];
 const until=typeof a.expires==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(a.expires)?Date.parse(a.expires):NaN;
 return a.provider===entry.provider&&a.revision===entry.revision&&a.model===model&&until>now&&until<=now+31*DAY;
}
// An operator attests the exact account, saved revision, model, entitlement and
// billing controls. Saving a key or echoing a field from the browser does not approve it.
function plan(env,account,entry,opts={}){
 if(!P.privateQuotaAccount(account)||env.TESTER_AI==='off'||env.ACADEMY_LLM_STOP==='on'||env.TESTER_AI_CREDIT_FENCE!=='on')return disabled();
 const route=P.routes.find(r=>r[0]===entry?.provider);
 if(!route)return disabled();
 const [id,, ,varName,url]=route;
 const free=String(env.TESTER_OPENROUTER_FREE_MODEL||'').trim();
 if(id==='openrouter'&&P.quotaApproved(env,url,free))return {mode:'zero-price',model:free};
 const model=String(env[varName]||'').trim(),prefix='TESTER_'+id.toUpperCase();
 if(model.length>160||!modelSyntax[id].test(model)||/^(?:policy|openrouter)\//.test(model)||!paidRoute(env,id,model,prefix)||!approved(env,account,entry,model,opts.now??Date.now()))return disabled();
 return {mode:'priced',model};
}
function select(env,account,entry,key){
 const selection=plan(env,account,entry);
 if(selection.mode==='unavailable')return {selection,routes:[]};
 const r=P.routes.find(r=>r[0]===entry.provider);
 const exact={...env,[r[2]]:key};
 // Only this request gets a verified personal route; never widen the shared funded list.
 if(selection.mode==='priced'){
  exact.TESTER_AI_PRIVATE_FREE='';
  exact.TESTER_AI_PROVIDER=entry.provider;
  exact.TESTER_AI_FUNDED_ROUTES=entry.provider;
 }
 const routes=paidCodeConfigurations(exact,account).filter(e=>e.ACADEMY_LLM_PROVIDER===r[1]&&
  e.ACADEMY_LLM_URL===r[4]&&e.ACADEMY_LLM_MODEL===selection.model&&
  (selection.mode==='zero-price'?e[P.PRIVATE_QUOTA]===true:e[P.PRIVATE_QUOTA]!==true));
 return {selection,routes};
}
module.exports={plan,select};
