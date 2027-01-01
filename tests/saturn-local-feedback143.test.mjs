import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-proactive.js';

const key='aureum.saturn.proactive.v1:alice',day=86400000;
function setup(size=2){
 let now=new Date(2026,5,8,11).getTime(),fail=false;
 const rows=Array.from({length:size},(_,i)=>({market:i===0?'xau':i===1?'xag':'m'+i,kind:'journal',direction:1,at:now-day-i}));
 const disk=new Map([['ms-acct','{"u":"alice"}'],[key,JSON.stringify({remarkOrder:rows,off:{alert:true},day:4,told:{k:4}})]]);
 const store=()=>({getItem:k=>disk.get(k),setItem:(k,v)=>{if(fail)throw Error();disk.set(k,v);}});
 const create=()=>P.create({u:'alice',now:()=>now,store,desk:{key:k=>k,name:k=>k},world:{alerts:()=>[],lines:()=>[]}});
 const c=create(),ask=q=>c.heard(q)?.text||'';
 return {ask,c,disk,rows,read:()=>JSON.parse(disk.get(key)),advance:t=>now+=t,fail:()=>fail=true,create};
}
function park(f){
 f.ask('show remark feedback');
 f.ask('pause feedback review');
 return f.c.pausedFeedback();
}
test('a topic change preserves only an explicitly paused numbered page',()=>{
 const f=setup(8);
 f.ask('show remark feedback');f.ask('next feedback page');
 assert.match(f.ask('pause feedback review'),/paused on page 2/);
 const parked=f.c.pausedFeedback();
 assert.deepEqual(Object.keys(parked).sort(),['remainingMs','token']);
 assert.deepEqual(Object.keys(parked.token),[]);
 assert.ok(Object.isFrozen(parked.token));
 assert.equal(parked.remainingMs,120000);
 f.c.leaveTopic();f.ask('compare my charts');
 assert.match(f.ask('move feedback 7 later'),/current list/);
 assert.deepEqual(f.read().remarkOrder,f.rows);
 assert.equal(f.c.pausedFeedback().token,parked.token);
 assert.match(f.ask('resume feedback review'),/7\. m6.*Page 2/s);
 assert.equal(f.c.pausedFeedback(),null);
 assert.match(f.ask('move feedback 7 later'),/Moved m6/);
});
test('resuming can restore a single removed row but cannot renew its lifetime',()=>{
 const f=setup(1);
 f.ask('show remark feedback');f.ask('remove feedback one');
 f.ask('pause feedback review');f.c.leaveTopic();
 assert.match(f.ask('resume feedback review'),/undo preference edit/);
 assert.match(f.ask('undo preference edit'),/Restored xau/);
 assert.deepEqual(f.read().remarkOrder,f.rows);
 const g=setup(1);
 const data=g.read();data.remarkOrder[0].at-=29*day-500;
 g.disk.set(key,JSON.stringify(data));
 g.ask('show remark feedback');g.ask('reset feedback one');g.ask('pause feedback review');
 assert.equal(g.c.pausedFeedback().remainingMs,500);
 g.advance(500);
 assert.equal(g.c.pausedFeedback(),null);
 assert.match(g.ask('resume feedback review'),/No current/);
 assert.equal(g.read().remarkOrder,undefined);
});
test('pausing twice preserves the deadline and token, reopening creates a new token',()=>{
 const f=setup(),first=park(f);
 f.advance(20000);f.ask('pause feedback review');
 assert.equal(f.c.pausedFeedback().token,first.token);
 assert.equal(f.c.pausedFeedback().remainingMs,100000);
 f.ask('resume feedback review');f.ask('pause feedback review');
 assert.notEqual(f.c.pausedFeedback().token,first.token);
 f.advance(100000);
 assert.equal(f.c.pausedFeedback(),null);
 assert.match(f.ask('resume feedback review'),/No current/);
});
test('discard affects the temporary review only and questions are read-only',()=>{
 const f=setup(),saved=f.disk.get(key),first=park(f);
 assert.match(f.ask('discard feedback review?'),/is paused/);
 assert.match(f.ask('resume feedback review?'),/is paused/);
 assert.equal(f.c.pausedFeedback().token,first.token);
 assert.match(f.ask('discard feedback review'),/Discarded/);
 assert.equal(f.c.pausedFeedback(),null);
 assert.equal(f.disk.get(key),saved);
});
test('a replaced list, session loss and storage changes invalidate a parked selection',()=>{
 for(const invalidate of [f=>f.c.release(),f=>f.c.clearSession(),f=>f.advance(-1),f=>f.ask('show remark feedback'),
   f=>f.disk.set(key,'broken'),f=>f.disk.set('ms-acct','{"u":"bob"}'),
   f=>{const other=f.create();other.heard('show remark feedback');other.heard('move feedback 1 later');}]){
  const f=setup();park(f);invalidate(f);
  const before=f.disk.get(key);
  assert.equal(f.c.pausedFeedback(),null);
  assert.match(f.ask('resume feedback review'),/No current/);
  assert.equal(f.disk.get(key),before);
 }
});
test('the preference switch and review pause remain independent',()=>{
 const f=setup();park(f);
 assert.equal(f.read().ignoreRemarkOrder,undefined);
 f.ask('pause remark feedback');
 assert.equal(f.read().ignoreRemarkOrder,true);
 assert.equal(f.c.pausedFeedback(),null);
 park(f);
 assert.match(f.ask('resume feedback review'),/Paused/);
 assert.equal(f.read().ignoreRemarkOrder,true);
});
test('an empty list without undo and a review left unpaused cannot be resumed',()=>{
 const f=setup(0);assert.equal(park(f),null);
 const g=setup();g.ask('show remark feedback');g.c.leaveTopic();
 assert.match(g.ask('resume feedback review'),/No current/);
});

test('feedback progress keeps the original page and conceals settings',()=>{
 const f=setup(8);
 f.ask('show remark feedback');f.ask('next feedback page');f.ask('pause feedback review');
 const {token}=f.c.pausedFeedback();
 const text=f.c.pausedProgress(token);
 assert.match(text,/Page 2 of 2/);
 assert.doesNotMatch(text,/journal|xau|xag|alice/);
 assert.equal(f.c.pausedFeedback().token,token);
 f.advance(120000);
 assert.equal(f.c.pausedProgress(token),null);
});
