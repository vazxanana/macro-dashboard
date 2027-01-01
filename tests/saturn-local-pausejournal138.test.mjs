import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-proactive.js';

async function fixture(){
 let now=Date.UTC(2026,5,2,10),reads=0,chart=true;
 const key='aureum.saturn.proactive.v1:alice';
 const disk=new Map([['ms-acct','{"u":"alice"}']]);
 const store=()=>({getItem:k=>disk.get(k),setItem:(k,v)=>disk.set(k,v)});
 const entries=['yes','no','no','no','yes'].map((plan,i)=>({
  id:'private-id-'+i,symbol:'gold',lesson:'do not repeat this',plan,closedAt:new Date(now-i*60000).toISOString()
 }));
 const world={alerts:()=>[],lines:()=>[],events:()=>[],journal(){reads++;return entries;}};
 const c=P.create({u:'alice',now:()=>now,store,world,desk:{key:k=>k,name:k=>k}});
 assert.match(await c.suggest({market:'gold',sameChart:()=>chart}),/show the marks/);
 const after=disk.get(key),ask=q=>c.heard(q)?.text;
 ask('show the marks');
 ask('exclude entry 4');
 return {ask,c,entries,disk,key,tick:n=>now+=n,chart:value=>chart=value,
  unchanged(){assert.equal(reads,1);assert.equal(disk.get(key),after);}};
}

test('resume the original snapshot with exclusions and undo intact after an interruption',async()=>{
 const {ask,entries,unchanged}=await fixture();
 assert.match(ask('pause this review'),/Review paused/);
 assert.equal(ask('show the marks'),undefined);
 assert.equal(ask('what time is it?'),undefined);
 entries[1].plan='yes';
 const resumed=ask('resume journal review');
 assert.match(resumed,/2 of 4.*4\..*excluded/s);
 assert.doesNotMatch(resumed,/private-id|do not repeat this/);
 assert.match(ask('undo review change'),/3 of 5/);
 unchanged();
});
test('resume a manual comparison and its original entry references',async()=>{
 const {ask,unchanged}=await fixture();
 ask('compare entries 3 and 1');
 ask('hold the journal review');
 assert.equal(ask('why the first one?'),undefined);
 assert.match(ask('continue my journal review'),/entry 3 .*entry 1 /);
 assert.match(ask('why the first one?'),/entry 3 .*matches/);
 unchanged();
});
test('question punctuation does not discard a review and explicit discard retires the snapshot',async()=>{
 const {ask,unchanged}=await fixture();
 ask('pause journal review');
 assert.match(ask('discard journal review?'),/review is paused/);
 assert.match(ask('discard journal review'),/Discarded/);
 assert.match(ask('resume journal review'),/no current/);
 assert.equal(ask('undo review change'),undefined);
 unchanged();
});
test('repeated pauses display remaining time and never renew delivery expiry',async()=>{
 const {ask,tick}=await fixture();
 tick(450000);
 assert.match(ask('pause journal review'),/2m 30s/);
 tick(149999);
 assert.match(ask('resume journal review'),/2 of 4/);
 ask('pause journal review');
 tick(1);
 assert.match(ask('resume journal review'),/no current/);
});
for(const reason of ['account','chart','reset','missing delivery','mute','clear','clock rollback']){
 test('a paused review cannot be recovered after '+reason,async()=>{
  const {ask,c,disk,key,tick,chart}=await fixture();
  ask('pause journal review');
  if(reason==='account')disk.set('ms-acct','{"u":"bob"}');
  if(reason==='chart')chart(false);
  if(reason==='reset')disk.set(key,JSON.stringify({...JSON.parse(disk.get(key)),patternReset:{'gold:plan':1}}));
  if(reason==='missing delivery')disk.delete(key);
  if(reason==='mute')ask('stop volunteering');
  if(reason==='clear')c.clearSession();
  if(reason==='clock rollback')tick(-1);
  ask('what time is it?');
  chart(true);disk.set('ms-acct','{"u":"alice"}');
  assert.match(ask('resume journal review'),/no current/);
  assert.equal(ask('show the marks'),undefined);
 });
}
