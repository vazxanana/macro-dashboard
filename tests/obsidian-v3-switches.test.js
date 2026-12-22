const assert=require('node:assert/strict');
const {test}=require('node:test');
const {DatabaseSync}=require('node:sqlite');
const sw=require('../api/_obsidian-v3-switches');
const demo='D'.repeat(43),live='L'.repeat(43),now=1797800000000;
function db(t){
  const sqlite=new DatabaseSync(':memory:');t.after(()=>sqlite.close());
  return {prepare(sql){const s=sqlite.prepare(sql);const run=(...x)=>({meta:{changes:s.run(...x).changes}});
    return {run,bind:(...x)=>({run:()=>run(...x),first:()=>s.get(...x)})};}};
}
test('independent demo and live settings, plus immediate master stop, are bound to account and kind',async t=>{
  const d=db(t);await sw.ensure(d);
  assert.equal((await sw.state(d)).stopped,true);
  const row1={key:demo,kind:'demo',accountId:'77',enabled:true,epoch:0,riskBps:25,now};
  const row2={key:live,kind:'live',accountId:'88',enabled:true,epoch:1,riskBps:25,now};
  assert.equal((await sw.setAccount(d,row1)).enabled.length,1);
  assert.equal((await sw.setAccount(d,row2)).enabled.length,2);
  assert.equal((await sw.readArm(d,row1)).armed,true);
  assert.equal((await sw.readArm(d,{...row1,accountId:'88'})).armed,false);
  assert.equal((await sw.readArm(d,{...row1,kind:'live'})).armed,false);
  assert.equal((await sw.setAccount(d,{...row1,enabled:false,epoch:2})).enabled.length,1);
  assert.equal((await sw.readArm(d,row1)).armed,false);assert.equal((await sw.readArm(d,row2)).armed,true);
  const stopped=await sw.stopAll(d);
  assert.deepEqual(stopped,{stopped:true,epoch:4,enabled:[]});
  assert.equal((await sw.readArm(d,row2)).armed,false);
  assert.equal(await sw.setAccount(d,{...row1,epoch:3}),null,'pre-stop confirmation cannot re-arm');
  assert.deepEqual((await sw.setAccount(d,{...row1,epoch:4})).enabled.map(a=>a.key),[demo]);
  assert.equal((await sw.readArm(d,row2)).armed,false,'restarting one account does not restart others');
});
test('a missing or corrupt control store fails closed; Stop All repairs a corrupt state',async t=>{
  const d=db(t);assert.equal((await sw.readArm(d,{key:demo,kind:'demo',accountId:'77'})).armed,false);
  await sw.ensure(d);d.prepare('UPDATE obsidian_v3_switches SET state=?').bind('broken').run();
  assert.equal((await sw.readArm(d,{key:demo,kind:'demo',accountId:'77'})).armed,false);
  assert.equal((await sw.stopAll(d)).stopped,true);
});

test('control endpoint is owner-only; live and demo require confirmation and race-free readiness',async t=>{
  const d=db(t);
  const {handle}=require('../api/ctrader-link');
  const env={CTRADER_CLIENT_ID:'cid',CTRADER_CLIENT_SECRET:'secret',CTRADER_LINK_KEY:'32-test-character-ctrader-link-key',BLOB_READ_WRITE_TOKEN:'blob'};
  let user='owner',verifier,verifies=0;
  const linked=[{id:'77',login:'7777',live:false,demoEligible:true},{id:'88',login:'8888',live:true}];
  async function act(action,params={},origin='https://x.test'){
    const r={headers:{}};
    r.setHeader=(k,v)=>{r.headers[k]=v;};
    r.status=n=>{r.code=n;return r;};
    r.json=d=>{r.body=d;return r;};
    await handle({method:'POST',headers:{host:'x.test',origin},body:{action,...params}},r,{env,demoDb:d,deps:{
      who:async()=>user?{u:user}:null,store:{get:async()=>({accessToken:'view-only'})},
      readAccounts:async()=>linked,verifyV3OrderReadiness:verifier
    }});
    return r;
  }
  const keys=(await act('obsidian-v3-check')).body.accounts;
  const a=keys[0],b=keys[1];
  const payload=(v,epoch,confirmation)=>({account:v.key,kind:v.kind,epoch,confirmation,enabled:true});
  assert.equal((await act('obsidian-auto-set',payload(a,0,'DEMO'))).code,409);
  const s=await act('obsidian-auto-status');
  assert.deepEqual(s.body,{epoch:0,stopped:true,enabled:[],available:false});
  assert.equal((await act('obsidian-auto-stop-all',{},'https://elsewhere.test')).code,403);
  user='macro';assert.equal((await act('obsidian-auto-stop-all')).code,403);user=null;
  assert.equal((await act('obsidian-auto-status')).code,401);user='owner';
  verifier=async x=>{verifies++;return {ready:true,key:x.key,kind:x.kind,riskBps:25};};
  assert.equal((await act('obsidian-auto-set',payload(b,0,'DEMO'))).code,400);assert.equal(verifies,0);
  verifier=async x=>{verifies++;return {ready:true,key:x.key,kind:x.kind,riskBps:25,tooSmall:{gold:18000,nasdaq:null,private:1}};};
  const d1=await act('obsidian-auto-set',payload(a,0,'DEMO'));assert.equal(d1.code,200);
  assert.deepEqual(d1.body.tooSmall,{gold:18000,nasdaq:null});
  verifier=async x=>{verifies++;return {ready:true,key:x.key,kind:x.kind,riskBps:25};};
  const l1=await act('obsidian-auto-set',payload(b,1,'LIVE'));assert.equal(l1.code,200);
  assert.deepEqual(l1.body.enabled.map(x=>x.kind),['demo','live']);
  assert.doesNotMatch(JSON.stringify(l1.body),/7777|8888|riskBps|armedAt|view-only/);
  const stopped=await act('obsidian-auto-stop-all');assert.equal(stopped.code,200);
  assert.deepEqual(stopped.body,{epoch:3,stopped:true,enabled:[],available:true});
  assert.equal((await act('obsidian-auto-set',payload(b,2,'LIVE'))).code,409);
  let release, seen;
  const waiting=new Promise(ok=>{release=ok;}), entered=new Promise(ok=>{seen=ok;});
  verifier=async x=>{seen();await waiting;return {ready:true,key:x.key,kind:x.kind,riskBps:25};};
  const delayed=act('obsidian-auto-set',payload(a,3,'DEMO'));await entered;
  assert.equal((await act('obsidian-auto-stop-all')).code,200);
  release();assert.equal((await delayed).code,409);
  assert.deepEqual((await act('obsidian-auto-status')).body.enabled,[]);
});
