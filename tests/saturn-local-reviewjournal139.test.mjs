import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-proactive.js';

async function session(){
 let clock=Date.UTC(2026,5,2,10),reads=0,writes=0,same=true;
 const key='aureum.saturn.proactive.v1:alice',disk=new Map([['ms-acct','{"u":"alice"}']]);
 const store=()=>({getItem:k=>disk.get(k),setItem(k,v){writes++;disk.set(k,v);}});
 const entries=['yes','no','no','no'].map((plan,n)=>({
  symbol:'gold',id:'private-row-'+n,lesson:'private note',plan,closedAt:new Date(clock-n*60000).toISOString()
 }));
 const world={alerts:()=>[],events:()=>[],lines:()=>[],journal(){reads++;return entries;}};
 const c=P.create({u:'alice',now:()=>clock,store,world,desk:{key:k=>k,name:k=>k}});
 assert.equal(c.pausedReview(),null);
 assert.match(await c.suggest({market:'gold',sameChart:()=>same}),/show the marks/);
 const before=writes;
 return {c,ask:q=>c.heard(q)?.text,tick:ms=>clock+=ms,leave:()=>same=false,
  patch:data=>disk.set(key,JSON.stringify({...JSON.parse(disk.get(key)),...data})),
  switchUser:()=>disk.set('ms-acct','{"u":"bob"}'),
  unchanged(){assert.equal(writes,before);assert.equal(reads,1);}};
}
test('only a paused snapshot exposes a stable opaque reference with the original deadline',async()=>{
 const {c,ask,tick,unchanged}=await session();
 ask('show the marks');
 ask('exclude entry 3');
 assert.equal(c.pausedReview(),null);
 tick(1234);
 ask('pause journal review');
 const first=c.pausedReview();
 assert.deepEqual(Object.keys(first).sort(),['remainingMs','token']);
 assert.equal(typeof first.token,'object');
 assert.ok(Object.isFrozen(first.token));
 assert.deepEqual(Reflect.ownKeys(first.token),[]);
 assert.equal(JSON.stringify(first),'{"token":{},"remainingMs":598766}');
 tick(20);
 ask('hold this review');
 const second=c.pausedReview();
 assert.equal(second.token,first.token);
 assert.equal(second.remainingMs,598746);
 assert.match(ask('resume journal review'),/excluded/);
 assert.equal(c.pausedReview(),null);
 ask('pause journal review');
 assert.notEqual(c.pausedReview().token,first.token);
 ask('discard journal review');
 assert.equal(c.pausedReview(),null);
 unchanged();
});
for(const cause of ['account','chart','reset','missing delivery','quiet','topic disabled','topic snoozed','clock rollback','expiry','release']){
 test('the picker hides invalid journal work after '+cause,async()=>{
  const {c,ask,tick,patch,leave,switchUser,unchanged}=await session();
  ask('pause journal review');
  assert.ok(c.pausedReview());
  if(cause==='account')switchUser();
  if(cause==='chart')leave();
  if(cause==='reset')patch({patternReset:{'gold:plan':1}});
  if(cause==='missing delivery')patch({told:{}});
  if(cause==='quiet')patch({quiet:true});
  if(cause==='topic disabled')patch({off:{journal:true}});
  if(cause==='topic snoozed')patch({snoozes:{journal:Date.UTC(2026,5,2,11)}});
  if(cause==='clock rollback')tick(-1);
  if(cause==='expiry'){tick(599999);assert.equal(c.pausedReview().remainingMs,1);tick(1);}
  if(cause==='release')c.release();
  assert.equal(c.pausedReview(),null);
  unchanged();
 });
}

test('journal progress avoids identifying entries or fetching more examples',async()=>{
 const {c,ask,unchanged}=await session();
 ask('show the marks');ask('exclude entry 3');ask('pause journal review');
 const {token}=c.pausedReview();
 assert.equal(c.pausedProgress({}),null);
 const text=c.pausedProgress(token);
 assert.match(text,/3 of 4 entries included/);
 assert.doesNotMatch(text,/gold|private/);
 unchanged();
});
