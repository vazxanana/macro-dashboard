'use strict';
const ORIGIN='https://openrouter.ai/api/v1';
const MODEL='recursive/flint-v1.1:free',ROUTE='recursive/bf16',NAME='Recursive';
const stop=(message,status=503)=>Object.assign(Error(message+' Local commands remain available.'),{status});
const zero=n=>n===0||typeof n==='string'&&/^0+(?:\.0+)?$/u.test(n);

async function json(response,limit){
 if(!response.ok||!response.body)throw Error('response');
 if(Number(response.headers.get('content-length'))>limit)throw Error('size');
 const stream=response.body.getReader(), decode=new TextDecoder('utf-8',{fatal:true});
 let size=0,text='';
 try{
  for(;;){
   const {done,value}=await stream.read();
   if(done)break;
   size+=value.byteLength;
   if(size>limit)throw Error('size');
   text+=decode.decode(value,{stream:true});
  }
  return JSON.parse(text+decode.decode());
 }catch(e){try{void stream.cancel().catch(()=>{});}catch{} throw e;}
 finally{stream.releaseLock();}
}

function eligible(data){
 if(data?.id!==MODEL||!Array.isArray(data.endpoints))return false;
 const matches=data.endpoints.filter(e=>e?.tag===ROUTE&&e.provider_name===NAME);
 if(matches.length!==1)return false;
 const e=matches[0],p=e.pricing;
 return e.status===0&&Array.isArray(e.supported_parameters)&&e.supported_parameters.includes('response_format')&&
  p&&typeof p==='object'&&!Array.isArray(p)&&zero(p.prompt)&&zero(p.completion)&&
  Object.entries(p).every(([k,v])=>k==='discount'||zero(v));
}

// Owner-approved for Saturn chat only. Recursive may retain these messages;
// the request still forbids training and any other model or provider.
// The adapter receives only a static system message and the current typed prompt.
async function complete({prompt,system},env,deps){
 const key=typeof env.SATURN_OPENROUTER_KEY==='string'?env.SATURN_OPENROUTER_KEY.trim():'';
 if(!key||env.SATURN_FLINT_BACKUP==='off')throw stop('Saturn’s $0 backup is unavailable.');
 const F=deps.fetch||fetch, signal=AbortSignal.timeout(20000), opts={redirect:'manual',signal};
 let stage='catalogue';
 try{
  const catalog=await F(ORIGIN+'/models/'+MODEL+'/endpoints',{...opts,headers:{Accept:'application/json'}});
  if(!eligible((await json(catalog,65536)).data))throw Error('catalogue');
  stage='allowance';
  const reservation=await deps.creditFence.reserve(env,0);
  if(reservation?.state==='limit')throw stop('Astraea’s shared AI allowance is full.',429);
  if(reservation?.state!=='reserved'||signal.aborted)throw Error('allowance');
  stage='reply';
  const r=await F(ORIGIN+'/chat/completions',{...opts,method:'POST',
   headers:{Authorization:'Bearer '+key,'Content-Type':'application/json',Accept:'application/json'},
   body:JSON.stringify({model:MODEL,messages:[{role:'system',content:system},{role:'user',content:prompt}],max_tokens:1100,
    response_format:{type:'json_object'},
    provider:{only:[ROUTE],order:[ROUTE],allow_fallbacks:false,require_parameters:true,data_collection:'deny',zdr:false,
     max_price:{prompt:0,completion:0,request:0,image:0}}})});
  if(r.status===429)throw stop('Saturn’s $0 backup is also rate limited.',429);
  const a=await json(r,65536),c=a?.choices?.[0],text=c?.message?.content;
  if(a?.model!==MODEL||a?.provider!==NAME||!zero(a?.usage?.cost)||c?.finish_reason!=='stop'||
   typeof text!=='string'||!text.trim()||text.length>10000||text.includes(key)||text.includes(String(env.testeropenrouter||'').trim()||key))throw Error('reply');
  return {text};
 }catch(e){
  if(e?.status===429)throw e;
  throw stop(stage==='catalogue'?'Saturn could not verify the backup model is free.':stage==='allowance'?
   'The shared Astraea AI allowance is unavailable.':'Saturn’s $0 backup did not return a verified reply.');
 }
}
module.exports={complete};
