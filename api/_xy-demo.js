// Independent demo controls. Never infer consent from an old V3 switch.
'use strict';
const {keyOk}=require('./_obsidian-v3-switches');
const {ok}=require('./_obsidian-risk');
const REVISION='xy-demo-1';
const kindOk=k=>k==='demo';
const plans=['x','y'];
const validId=n=>typeof n==='string'&&/^[1-9]\d{0,18}$/.test(n);
const validTime=n=>Number.isSafeInteger(n)&&n>0;
async function ensure(db){
  await db.prepare('CREATE TABLE IF NOT EXISTS obsidian_v3_switches (revision TEXT PRIMARY KEY, epoch INTEGER NOT NULL, state TEXT NOT NULL)').run();
  await db.prepare('INSERT OR IGNORE INTO obsidian_v3_switches (revision,epoch,state) VALUES (?,0,?)').bind(REVISION,'{"enabled":[]}').run();
}
async function state(db){
  const row=await db.prepare('SELECT epoch,state FROM obsidian_v3_switches WHERE revision=?').bind(REVISION).first();
  const {enabled}=JSON.parse(row.state);
  if(!Number.isSafeInteger(row.epoch)||row.epoch<0||!Array.isArray(enabled)||enabled.length>4||
    new Set(enabled.map(a=>a.key)).size!==enabled.length||new Set(enabled.map(a=>a.accountId)).size!==enabled.length||
    enabled.some(a=>!keyOk(a.key)||!kindOk(a.kind)||!validId(a.accountId)||!plans.some(p=>a[p])||
      plans.some(p=>a[p]!=null&&(!validTime(a[p].armedAt)||!ok(a[p].riskBps)))))throw Error('Invalid demo controls');
  return {epoch:row.epoch,enabled,stopped:!enabled.length};
}
async function stopAll(db){
  await ensure(db);
  const out=await db.prepare('UPDATE obsidian_v3_switches SET epoch=epoch+1,state=? WHERE revision=?').bind('{"enabled":[]}',REVISION).run();
  if(out.meta?.changes!==1)throw Error('Stop failed');
  return state(db);
}
async function commit(db,cur){
  const out=await db.prepare('UPDATE obsidian_v3_switches SET epoch=epoch+1,state=? WHERE revision=? AND epoch=?')
    .bind(JSON.stringify({enabled:cur.enabled}),REVISION,cur.epoch).run();
  return out.meta?.changes===1?state(db):null;
}
async function setAccount(db,{key,kind,accountId,enabled,epoch,riskBps,now,plan}){
  if(!keyOk(key)||!kindOk(kind)||!plans.includes(plan)||typeof enabled!=='boolean'||(enabled&&(!validId(accountId)||!validTime(now)||!ok(riskBps))))throw Error('Invalid demo switch');
  await ensure(db);
  const cur=await state(db);
  if(epoch!==cur.epoch)return null;
  let a=cur.enabled.find(a=>a.key===key);
  if(enabled){
    if(!a){
      if(cur.enabled.length>=4||cur.enabled.some(a=>a.accountId===accountId))return null;
      a={key,kind,accountId};cur.enabled.push(a);
    }
    if(a.accountId!==accountId)return null;
    a[plan]??={riskBps,armedAt:now};
  }else if(a){
    delete a[plan];
    if(!a.x&&!a.y)cur.enabled=cur.enabled.filter(r=>r!==a);
  }
  return commit(db,cur);
}
async function setRisk(db,{key,plan,riskBps,epoch}){
  if(!keyOk(key)||!plans.includes(plan)||!ok(riskBps))throw Error('Invalid risk');
  const cur=await state(db);
  if(cur.epoch!==epoch)return null;
  const a=cur.enabled.find(a=>a.key===key);
  if(a?.[plan])a[plan].riskBps=riskBps;
  return commit(db,cur);
}
async function readArm(db,{key,kind,accountId},plan){
  const cur=await state(db),a=cur.enabled.find(r=>r.key===key&&r.kind===kind&&r.accountId===accountId);
  const slot=a?.[plan||'x']||(!plan&&a?.y);
  if(!slot)return {armed:false,halted:true};
  return {armed:true,halted:false,accountId,controlEpoch:cur.epoch,...slot,plans:{x:!!a.x,y:!!a.y}};
}
module.exports={ensure,state,stopAll,setAccount,setRisk,readArm,keyOk,kindOk,REVISION};
