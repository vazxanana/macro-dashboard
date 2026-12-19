'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {handle}=require('../api/tester.js');
const S=require('../api/_session.js'), A=require('../api/_accounts.js'), guard=require('../api/_guard.js');
const env={SESSION_SECRET:'offline-session-fixture-only',testerrequesty:'rq-fixture',testeropenrouter:'or-fixture'};
const host='readiness.fixture.invalid',origin='https://'+host;
const urls=['https://api-v2.requesty.ai/v1/manage/apikey/self','https://openrouter.ai/api/v1/key'];
const users={fred:{hash:'a'.repeat(64)},macro:{hash:'b'.repeat(64)}};
const session=u=>S.issue(env,u,u==='owner'?A.OWNER_HASH:users[u].hash,{name:u,role:u==='owner'?'owner':'viewer'});
const cookie=u=>S.COOKIE+'='+session(u);
function response(){
 const headers={};
 return {headers,setHeader(k,v){headers[k]=v;},status(n){this.code=n;return this;},json(body){this.body=body;return this;}};
}
async function run(fetcher,{actor='owner',headers={},method='POST',body={action:'aiProviderReadiness'},bindings=env}={}){
 const res=response();
 await handle({method,headers:{host,origin,...(actor?{cookie:cookie(actor)}:{}),...headers},body},res,{
  env:bindings,deps:{users},store:{async get(){return null;}},providerReadinessFetch:fetcher,
 });
 return res;
}
const state=(credential,providerCap='unchecked')=>({credential,providerCap});
const view=(a,b)=>({checks:[a,b],accountBilling:'unverified'});

test('a signed-in exact owner can issue two fixed metadata GETs; output is only safe classifications',async()=>{
 guard._reset();
 const calls=[];
 const mock=async(url,init)=>{
  calls.push({url,init});
  return Response.json(url===urls[0]?
   {id:'never-show-rq',monthly_limit:20,monthly_spend:20,owner:'hidden-owner',logging:true}:
   {data:{label:'never-show-or',limit:5,limit_remaining:2,usage:3,credits:240}});
 };
 const r=await run(mock,{body:{action:'aiProviderReadiness',url:'https://bad.invalid/',key:'not-the-runtime-key'}});
 assert.equal(r.code,200);
 assert.equal(r.headers['Cache-Control'],'private, no-store');
 assert.deepEqual(r.body,view(state('accepted','exhausted'),state('accepted','present')));
 assert.deepEqual(calls.map(x=>x.url),urls);
 for(const [i,{init}] of calls.entries()){
  assert.equal(init.method,'GET');
  assert.equal(init.redirect,'manual');
  assert.equal(init.cache,'no-store');
  assert.equal(init.body,undefined);
  assert.equal(init.headers.Authorization,'Bearer '+(i===0?env.testerrequesty:env.testeropenrouter));
 }
 const again=await run(mock);
 assert.equal(again.code,429);
 assert.ok(Number(again.headers['Retry-After'])>0);
 assert.equal(calls.length,2,'cooldown sends no additional request');
});

test('anonymous, Fred, Macro, tampered sessions, missing or cross-site origin and GET cannot call providers',async()=>{
 guard._reset();
 let calls=0;
 const mock=async()=>{calls++;throw Error('Readiness should be blocked.');};
 const spoof={action:'aiProviderReadiness',actor:'owner',account:{u:'owner'},verifiedQuotaAccount:{u:'owner'}};
 for(const [options,status] of [
  [{actor:null,body:spoof},401],
  [{actor:'fred',body:spoof},404],
  [{actor:'macro',body:spoof},404],
  [{headers:{cookie:cookie('owner')+'tampered'},body:spoof},401],
  [{headers:{origin:undefined}},403],
  [{headers:{origin:'https://unrelated.fixture.invalid'}},403],
  [{headers:{origin:'http://'+host}},403],
  [{method:'GET'},200],
 ]){
  assert.equal((await run(mock,options)).code,status);
 }
 assert.equal(calls,0);
});

test('rejection, missing credentials, redirects and unreadable/big responses never retry or leak',async()=>{
 for(const [first,second,want] of [
  [()=>new Response('secret details',{status:403}),()=>Response.redirect('https://other.invalid/'),view(state('rejected'),state('unchecked'))],
  [()=>new Response('broken',{status:200,headers:{'content-type':'application/json'}}),()=>Response.json({data:{limit:2,limit_remaining:7}}),view(state('unchecked'),state('accepted'))],
  [()=>Response.json({desc:'x'.repeat(16*1024)}),()=>Response.json({data:{limit:null,limit_remaining:null}}),view(state('unchecked'),state('accepted'))],
  [()=>new Response('{}',{status:200,headers:{'content-type':'application/json','content-length':'999999'} }),()=>{throw Error('provider response marker');},view(state('unchecked'),state('unchecked'))],
 ]){
  guard._reset();
  const calls=[];
  const res=await run(async url=>{calls.push(url);return url===urls[0]?first():second();});
  assert.deepEqual(res.body,want);
  assert.deepEqual(calls,urls);
 }
 guard._reset();
 let calls=0;
 const res=await run(async()=>{calls++;throw Error('Missing credential should not send.');},{bindings:{SESSION_SECRET:env.SESSION_SECRET}});
 assert.deepEqual(res.body,view(state('missing'),state('missing')));
 assert.equal(calls,0);
});

test('both attempts have bounded cancellation with no retry or exception text',async()=>{
 guard._reset();
 let count=0,aborts=0;
 const res=await run(async(_,init)=>{
  count++;
  return new Promise((resolve,reject)=>init.signal.addEventListener('abort',()=>{
   aborts++;reject(Error('secret-shaped timeout exception'));
  },{once:true}));
 });
 assert.deepEqual(res.body,view(state('unchecked'),state('unchecked')));
 assert.equal(count,2);
 assert.equal(aborts,2);
});
