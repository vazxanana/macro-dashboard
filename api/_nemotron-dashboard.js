'use strict';
const {prototypeSession,model}=require('./_nemotron-prototype');
const {randomBytes}=require('node:crypto');
const modes=new Set(['chat','pine-indicator','pine-strategy','python-strategy','python-indicator']);
async function handle(req,res,account,b,env,d){
 const fail=(n,error)=>res.status(n).json({error});
 res.setHeader('Cache-Control','private, no-store');
 if(!require('./_accounts.js').ownerLevel(account))return fail(404,'Not found.');
 if(req.method==='GET'){
  const nonce=randomBytes(18).toString('base64');
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('X-Robots-Tag','noindex, nofollow');
  return res.status(200).send(require('./_nemotron-page').render(nonce));
 }
 const {origin,host}=req.headers||{};
 if(req.method!=='POST'||!host||origin!=='https://'+host||!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return fail(403,'Same-origin JSON required.');
 if(b.action!=='nemotronDev'||Object.keys(b).some(k=>!['action','mode','key','prompt','developer'].includes(k)))return fail(400,'Invalid request.');
 const fence=d.creditFence;
 if(env.TESTER_AI_CREDIT_FENCE!=='on'||env.TESTER_AI==='off'||env.ACADEMY_LLM_STOP==='on'||env.NEMOTRON_DEV==='off'||!fence?.reserve||!fence?.status)
  return fail(503,'Development inference is offline.');
 if(b.mode==='status'){
  const s=await fence.status(env);
  if(!Number.isInteger(s?.callsRemaining))return fail(503,'Request limit unavailable.');
  return res.status(200).json({model,callsRemaining:s.callsRemaining});
 }
 if(b.developer!==true||!modes.has(b.mode)||typeof b.key!=='string'||!/^nvapi-[\w-]{20,200}$/.test(b.key)||
    typeof b.prompt!=='string'||!b.prompt.trim()||b.prompt.length>2000||/nvapi-/i.test(b.prompt))return fail(400,'Check the developer key and prompt.');
 // No account keys, metered routing or alternate providers. Reserve each attempt before transport.
 try{
  const budget=await fence.reserve(env,0);
  if(budget?.state==='limit')return fail(429,'Daily request limit reached.');
  if(budget?.state!=='reserved')return fail(503,'Request limit unavailable.');
  const ask=prototypeSession(b.key,d.fetch||globalThis.fetch);
  const {remaining,...result}=await ask(b.mode,b.prompt);
  return res.status(200).json(result);
 }catch{return fail(502,'No usable response. Check the NVIDIA developer key and quota. No retry was made.');}
}
module.exports={handle};
