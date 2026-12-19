'use strict';
const crypto=require('node:crypto');
const {plan}=require('./_tester-personal-routes');
const ACTORS=new Set(['owner','fred','macro']);
const PROVIDERS=new Set(['gemini','nvidia','requesty','openrouter']);
const ACTIONS=new Set(['aiKeysList','aiKeySave','aiKeyDelete']);
const LIMIT=5, DOMAIN='aureumdesk/astraea/provider-key-vault/v1';
const CREATE=`CREATE TABLE IF NOT EXISTS astraea_provider_keys_v1 (
 actor TEXT NOT NULL,
 slot INTEGER NOT NULL CHECK(typeof(slot)='integer' AND slot BETWEEN 1 AND 5),
 provider TEXT NOT NULL CHECK(provider IN ('gemini','nvidia','requesty','openrouter')),
 sealed TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 revision TEXT NOT NULL,
 PRIMARY KEY(actor,slot)
)`;
const LIST='SELECT slot,provider,updated_at,revision FROM astraea_provider_keys_v1 WHERE actor=?1 ORDER BY slot';
const READ='SELECT provider,sealed,updated_at,revision FROM astraea_provider_keys_v1 WHERE actor=?1 AND slot=?2';
const PUT=`INSERT INTO astraea_provider_keys_v1 (actor,slot,provider,sealed,updated_at,revision)
 VALUES (?1,?2,?3,?4,?5,?6)
 ON CONFLICT(actor,slot) DO UPDATE SET provider=excluded.provider,sealed=excluded.sealed,updated_at=excluded.updated_at,revision=excluded.revision`;
const DELETE='DELETE FROM astraea_provider_keys_v1 WHERE actor=?1 AND slot=?2';
const initialized=new WeakMap();
const validSlot=s=>Number.isInteger(s)&&s>=1&&s<=LIMIT;
const validRevision=r=>typeof r==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(r);
const validKey=s=>typeof s==='string'&&s.length>=16&&s.length<=4096&&!/[^!-~]/.test(s);
const locked=()=>Object.assign(new Error('Private key vault is unavailable.'),{status:503});
const absent=()=>Object.assign(new Error('Not found.'),{status:404});
const b64=b=>b.toString('base64url');
const aad=(actor,slot,provider,at,rev)=>Buffer.from(JSON.stringify([DOMAIN,actor,slot,provider,at,rev]));
function seal(key,actor,slot,provider,at,rev,value){
 const iv=crypto.randomBytes(12), cipher=crypto.createCipheriv('aes-256-gcm',key,iv,{authTagLength:16});
 cipher.setAAD(aad(actor,slot,provider,at,rev));
 const encrypted=Buffer.concat([cipher.update(value,'utf8'),cipher.final()]);
 return ['v1',b64(iv),b64(cipher.getAuthTag()),b64(encrypted)].join('.');
}
function open(key,actor,slot,provider,at,rev,box){
 if(typeof box!=='string'||/\s/.test(box)||!/^v1\.[\w-]{16}\.[\w-]{22}\.[\w-]{22,5462}$/.test(box))throw locked();
 const [,iv,tag,encrypted]=box.split('.');
 const cipher=crypto.createDecipheriv('aes-256-gcm',key,Buffer.from(iv,'base64url'),{authTagLength:16});
 cipher.setAAD(aad(actor,slot,provider,at,rev));
 cipher.setAuthTag(Buffer.from(tag,'base64url'));
 const plain=Buffer.concat([cipher.update(Buffer.from(encrypted,'base64url')),cipher.final()]).toString('utf8');
 if(!validKey(plain))throw locked();
 return plain;
}
async function vault(env,d){
 const db=d.providerKeyDb, secret=d.providerKeySecret??env.ASTRAEA_KEY_VAULT_SECRET;
 if(!db||typeof db.prepare!=='function'||typeof secret!=='string'||!(/^[A-Za-z0-9_-]{43}$/.test(secret)))throw locked();
 const bytes=Buffer.from(secret,'base64url');
 if(bytes.length!==32||b64(bytes)!==secret)throw locked();
 const key=crypto.createHmac('sha256',bytes).update(DOMAIN).digest();
 let ready=initialized.get(db);
 if(!ready){
  ready=Promise.resolve().then(()=>db.prepare(CREATE).run()).then(r=>{if(r?.success!==true)throw locked();})
   .catch(()=>{initialized.delete(db);throw locked();});
  initialized.set(db,ready);
 }
 await ready;
 return {db,key};
}
function metadata(slot,provider,at,rev){
 if(!validSlot(slot)||!validRevision(rev)||!PROVIDERS.has(provider)||typeof at!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(at))throw locked();
 return {slot,provider,updatedAt:at,revision:rev};
}
const changed=r=>r?.success===true&&Number.isInteger(r.meta?.changes)?r.meta.changes:-1;
const publicEntry=(env,account,entry)=>({...entry,draft:plan(env,account,entry)});

// Internal only. Never returned by the public action switch below. Caller
// must pass the authenticated account from the server session resolver.
async function readSelectedKey(env,verifiedAccount,slot,d={}){
 const actor=verifiedAccount?.u;
 if(!ACTORS.has(actor)||!validSlot(slot))throw absent();
 try{
  const {db,key}=await vault(env,d);
  const row=await db.prepare(READ).bind(actor,slot).first();
  if(row===null)return null;
  metadata(slot,row?.provider,row?.updated_at,row?.revision);
  return {provider:row.provider,revision:row.revision,key:open(key,actor,slot,row.provider,row.updated_at,row.revision,row.sealed)};
 }catch{throw locked();}
}

async function handle(req,res,env,verifiedAccount,body,d={}){
 res.setHeader('Cache-Control','private, no-store');
 const actor=verifiedAccount?.u;
 if(!ACTORS.has(actor))return res.status(404).json({error:'Not found.'});
 const {origin,host}=req.headers||{};
 if(req.method!=='POST'||typeof host!=='string'||!host||origin!=='https://'+host)return res.status(403).json({error:'Not allowed.'});
 const {action,slot,provider,key:value}=body;
 if(!ACTIONS.has(action))return res.status(404).json({error:'Not found.'});
 if(action!=='aiKeysList'&&!validSlot(slot))return res.status(400).json({error:'Choose a key slot from 1 to 5.'});
 if(action==='aiKeySave'&&(!PROVIDERS.has(provider)||!validKey(value)))return res.status(400).json({error:'Choose a supported provider and enter a valid key.'});
 try{
  const {db,key}=await vault(env,d);
  if(action==='aiKeysList'){
   const list=await db.prepare(LIST).bind(actor).all();
   if(list?.success!==true||!Array.isArray(list.results)||list.results.length>LIMIT)throw locked();
   return res.status(200).json({keys:list.results.map(r=>publicEntry(env,verifiedAccount,metadata(r.slot,r.provider,r.updated_at,r.revision))),limit:LIMIT});
  }
  if(action==='aiKeyDelete'){
   const n=changed(await db.prepare(DELETE).bind(actor,slot).run());
   if(n!==0&&n!==1)throw locked();
   return res.status(200).json({deleted:n===1});
  }
  const at=new Date().toISOString(), rev=crypto.randomUUID();
  const sealed=seal(key,actor,slot,provider,at,rev,value);
  if(changed(await db.prepare(PUT).bind(actor,slot,provider,sealed,at,rev).run())!==1)throw locked();
  return res.status(200).json({entry:publicEntry(env,verifiedAccount,metadata(slot,provider,at,rev))});
 }catch{return res.status(503).json({error:'Private key vault is unavailable.'});}
}
module.exports={handle,readSelectedKey,validRevision};
