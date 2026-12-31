const assert=require('node:assert/strict');
const {test}=require('node:test');
const {DatabaseSync}=require('node:sqlite');
const sw=require('../api/_obsidian-v3-switches');
const demo='D'.repeat(43),live='L'.repeat(43),now=1797800000000;
function db(t){
  const sqlite=new DatabaseSync(':memory:');t.after(()=>sqlite.close());
  return {prepare(sql){const s=sqlite.prepare(sql);const run=(...x)=>({meta:{changes:s.run(...x).changes}});
    return {run,bind:(...x)=>({run:()=>run(...x),first:()=>s.get(...x),all:()=>({results:s.all(...x)})}),all:()=>({results:s.all()})};}};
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
      who:async()=>user?{u:user}:null,store:{get:async()=>({accessToken:'view-only',scope:'trade',exp:Date.now()+100000})},
      readAccounts:async()=>linked,verifyV3OrderReadiness:verifier
    }});
    return r;
  }
  const keys=(await act('obsidian-v3-check')).body.accounts;
  const a=keys[0],b=keys[1];
  const payload=(v,epoch,confirmation)=>({plan:'x',riskBps:25,account:v.key,kind:v.kind,epoch,confirmation,enabled:true});
  assert.equal((await act('obsidian-auto-set',payload(a,0,'DEMO'))).code,409);
  const s=await act('obsidian-auto-status');
  assert.deepEqual(s.body,{epoch:0,stopped:true,enabled:[],available:false,original:[],breakouts:[],risk:{},riskLimits:{min:5,max:50},riskDefaults:{x:25,y:25,original:50,breakouts:25}});
  assert.equal((await act('obsidian-auto-stop-all',{},'https://elsewhere.test')).code,403);
  user='fred';assert.equal((await act('obsidian-auto-stop-all')).code,403);user=null;
  assert.equal((await act('obsidian-auto-status')).code,401);user='owner';
  verifier=async x=>{verifies++;return {ready:true,key:x.key,kind:x.kind,riskBps:25};};
  assert.equal((await act('obsidian-auto-set',payload(b,0,'DEMO'))).code,400);assert.equal(verifies,0);
  verifier=async x=>{verifies++;return {ready:true,key:x.key,kind:x.kind,riskBps:25,tooSmall:{gold:18000,nasdaq:null,private:1}};};
  const d1=await act('obsidian-auto-set',payload(a,0,'DEMO'));assert.equal(d1.code,200);
  assert.deepEqual(d1.body.tooSmall,{gold:18000,nasdaq:null});
  verifier=async x=>{verifies++;return {ready:true,key:x.key,kind:x.kind,riskBps:25};};
  assert.equal((await act('obsidian-auto-set',{...payload(a,1,'DEMO'),plan:'v3'})).code,400);
  assert.equal((await act('obsidian-auto-set',{...payload(a,1,'DEMO'),plan:'y',riskBps:45})).code,409);
  const l1=await act('obsidian-auto-set',payload(b,1,'LIVE'));assert.equal(l1.code,400);
  const second=await act('obsidian-auto-set',{...payload(a,1,'DEMO'),plan:'y'});
  assert.deepEqual(second.body.enabled,[{key:a.key,kind:'demo',x:true,y:true}]);
  assert.doesNotMatch(JSON.stringify(l1.body),/7777|8888|riskBps|armedAt|view-only/);
  const stopped=await act('obsidian-auto-stop-all');assert.equal(stopped.code,200);
  assert.deepEqual(stopped.body,{epoch:3,stopped:true,enabled:[],available:true,original:[],breakouts:[],risk:{},riskLimits:{min:5,max:50},riskDefaults:{x:25,y:25,original:50,breakouts:25}});
  assert.equal((await act('obsidian-auto-set',payload(b,2,'LIVE'))).code,400);
  let release, seen;
  const waiting=new Promise(ok=>{release=ok;}), entered=new Promise(ok=>{seen=ok;});
  verifier=async x=>{seen();await waiting;return {ready:true,key:x.key,kind:x.kind,riskBps:25};};
  const delayed=act('obsidian-auto-set',payload(a,3,'DEMO'));await entered;
  assert.equal((await act('obsidian-auto-stop-all')).code,200);
  release();assert.equal((await delayed).code,409);
  assert.deepEqual((await act('obsidian-auto-status')).body.enabled,[]);
});

test('Original and the breakouts: demo accounts only, beside V3 or not, Stop All covers it, and only the council reads the list',async t=>{
  const d=db(t),L=require('../api/ctrader-link'),{handle}=L,original=require('../api/_obsidian-original-switches');
  const env={CTRADER_CLIENT_ID:'cid',CTRADER_CLIENT_SECRET:'secret',CTRADER_LINK_KEY:'32-test-character-ctrader-link-key',BLOB_READ_WRITE_TOKEN:'blob'};
  let user='owner',during=null,grant={accessToken:'secret-token',refreshToken:'never-sent',scope:'trade',exp:Date.now()+1e7};
  const send=async(q)=>{const r={headers:{},setHeader(){},status(n){r.code=n;return r;},json(x){r.body=x;return r;}};
    await handle(q,r,{env,demoDb:d,deps:{who:async()=>user?{u:user}:null,store:{get:async()=>q.method==='GET'?{box:L._t.seal(env,grant)}:grant},
      readAccounts:async()=>{if(during)await during();return [{id:'77',login:'7777',live:false,demoEligible:true},{id:'88',login:'8888',live:true}];},
      verifyV3OrderReadiness:async x=>({ready:true,key:x.key,kind:x.kind,riskBps:25})}});return r;};
  const act=(action,p={})=>send({method:'POST',headers:{host:'x.test',origin:'https://x.test'},body:{action,...p}});
  const [demoAcc,liveAcc]=(await act('obsidian-v3-check')).body.accounts;
  const on=(a,epoch,x={})=>act('obsidian-original-set',{account:a.key,kind:a.kind,enabled:true,epoch,confirmation:'DEMO',...x});
  assert.equal((await on(liveAcc,0)).code,400);assert.equal((await on(liveAcc,0,{kind:'demo'})).code,404);   // a live account called demo
  assert.equal((await on(demoAcc,0,{confirmation:null})).code,400);
  user='fred';assert.equal((await on(demoAcc,0)).code,403);user='owner';
  grant={...grant,scope:'accounts'};assert.equal((await on(demoAcc,0)).code,409);grant={...grant,scope:'trade'};
  let r=await on(demoAcc,0);assert.equal(r.code,200);assert.equal(r.body.original[0].on,true);assert.doesNotMatch(JSON.stringify(r.body),/"77"|7777/);
  // the breakouts on the same account: the same steps, their own list, and both are told that they share it
  assert.equal((await act('breakouts-set',{account:liveAcc.key,kind:'live',enabled:true,epoch:0,confirmation:'DEMO'})).code,400);
  user='fred';assert.equal((await act('breakouts-set',{account:demoAcc.key,kind:'demo',enabled:true,epoch:0,confirmation:'DEMO'})).code,403);user='owner';
  assert.equal((await act('breakouts-set',{account:demoAcc.key,kind:'demo',enabled:true,epoch:0,confirmation:'DEMO'})).body.breakouts[0].on,true);
  const get=k=>send({method:'GET',headers:{'x-box-key':k},query:{'trade-original':'1'}});
  assert.equal((await get('wrong')).code,403);
  r=await get(L._t.originalKey(env));assert.deepEqual(r.body.breakouts.map(a=>[a.id,a.on,a.shared,a.risk]),[['77',true,true,0.0025]]);assert.equal(r.body.accounts[0].shared,true);assert.notEqual(r.body.accounts[0].ref,r.body.breakouts[0].ref);
  assert.deepEqual(r.body.accounts.map(a=>[a.id,a.on]),[['77',true]]);
  assert.deepEqual(L._t.councilOpen(r.body.box,env),{accessToken:'secret-token'});
  r=await act('obsidian-auto-stop-all');assert.equal(r.body.original[0].on,false);assert.equal(r.body.breakouts[0].on,false);assert.equal(r.body.epoch,1);
  assert.equal((await on(demoAcc,0)).code,409,'a confirmation from before Stop All');
  during=async()=>{during=null;await act('obsidian-auto-stop-all');};
  assert.equal((await on(demoAcc,1)).code,409);assert.equal((await original.list(d))[0].on,false,'Stop All pressed meanwhile wins');
  await act('obsidian-auto-set',{plan:'x',riskBps:25,account:demoAcc.key,kind:'demo',enabled:true,epoch:2,confirmation:'DEMO'});
  r=await on(demoAcc,3);assert.equal(r.code,200,'V3 and Original together');assert.equal(r.body.enabled.length,1);assert.equal(r.body.original[0].on,true);
  grant={...grant,exp:1};assert.equal((await get(L._t.originalKey(env))).body.box,null);
});
