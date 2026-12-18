'use strict';
const crypto=require('node:crypto');
const {secret}=require('./_session');
const ALIASES=Object.freeze({o:'owner',m:'macro',f:'fred'});
const MAX=10, MAX_BYTES=256*1024, TOKEN=/^[omf]\.[A-Za-z0-9_-]{24}\.[A-Za-z0-9_-]{22}$/;
const SIZE=x=>Buffer.byteLength(JSON.stringify(x),'utf8');
const mint=(env,account)=>{
 const slot=Object.keys(ALIASES).find(key=>ALIASES[key]===account), key=secret(env);
 if(!key||!slot)throw Object.assign(Error('Pine publishing is not configured.'),{status:503});
 const body=slot+'.'+crypto.randomBytes(18).toString('base64url');
 return body+'.'+mac(key,body);
};
const mac=(key,body)=>crypto.createHmac('sha256',key).update('aureumdesk/pine-publish/v1|'+body).digest('base64url').slice(0,22);
function accountOf(env,token){
 if(typeof token!=='string'||!TOKEN.test(token))return null;
 const key=secret(env);if(!key)return null;
 const [slot,nonce,tag]=token.split('.');
 return crypto.timingSafeEqual(Buffer.from(tag),Buffer.from(mac(key,slot+'.'+nonce)))?ALIASES[slot]:null;
}
const records=cur=>Array.isArray(cur?.pinePublications)?cur.pinePublications:[];
const project=({token,name,kind,visibility,publishedAt})=>({token,name,kind,visibility,publishedAt});
const fail=(res,n,error)=>res.status(n).json({error});
const absent=res=>fail(res,404,'This Pine publication is unavailable or has been revoked.');
async function read(body,env,store,res){
 res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');
 const owner=accountOf(env,body.token);
 if(!owner)return absent(res);
 const row=records(await store.get(owner)).find(x=>x.token===body.token);
 if(!row||row.visibility!=='unlisted')return absent(res);
 return res.status(200).json({publication:{...project(row),source:row.source}});
}
async function ownerAction(body,env,u,store,serialWrite,res){
 if(body.action==='pinePublications')return res.status(200).json({publications:records(await store.get(u)).map(project)});
 if(body.action==='pineUnpublish'){
  // Ownership comes from the authenticated account's own list. Permit removal
  // even after a session-key rotation has invalidated the shared link.
  if(typeof body.token!=='string'||!TOKEN.test(body.token))return absent(res);
  return serialWrite(u,async()=>{
   const cur=await store.get(u), prior=records(cur), rows=prior.filter(x=>x.token!==body.token);
   if(rows.length===prior.length)return absent(res);
   await store.put(u,{...cur,pinePublications:rows},cur);
   return res.status(200).json({revoked:true});
  });
 }
 if(!secret(env))return fail(res,503,'Pine publishing is not configured.');
 const name=typeof body.name==='string'?body.name.trim():'', source=body.source;
 if(body.visibility!=='unlisted'||!name||name.length>60||/[<>\u0000-\u001f]/.test(name)||
   typeof source!=='string'||!source.trim()||source.length>20000||SIZE(source)>96*1024)
  return fail(res,400,'Choose an unlisted link and enter a name and up to 20,000 characters of Pine source.');
 // Admit a single top-level declaration while preserving the exact original text.
 // This establishes the nominal kind, not TradingView compilation or runtime compatibility.
 const declarations=[...source.matchAll(/^(strategy|indicator|study)\s*\(/gm)];
 if(declarations.length!==1)return fail(res,400,'Publish a complete Pine indicator or strategy with one declaration.');
 const kind=declarations[0][1]==='strategy'?'strategy':'indicator';
 return serialWrite(u,async()=>{
  const prior=await store.get(u),rows=records(prior).filter(row=>accountOf(env,row.token)===u);
  const duplicate=rows.find(x=>x.name===name&&x.source===source);
  if(duplicate)return res.status(200).json({publication:project(duplicate)});
  const row={token:mint(env,u),name,kind,visibility:'unlisted',publishedAt:new Date().toISOString(),source};
  if(rows.length>=MAX||SIZE([...rows,row])>MAX_BYTES)return fail(res,409,'Publication limit reached. Revoke a link before publishing another script.');
  await store.put(u,{...(prior||{strategies:[]}),pinePublications:[...rows,row]},prior);
  return res.status(201).json({publication:project(row)});
 });
}
module.exports={read,ownerAction};
