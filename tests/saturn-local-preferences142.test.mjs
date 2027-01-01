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
test('numbered edits change only one preference, preserving date and unrelated settings',()=>{
 const f=setup();
 assert.match(f.ask('show remark feedback'),/1\. xau.*2\. xag/s);
 assert.match(f.ask('move feedback two later'),/original expiry/);
 assert.deepEqual(f.read().remarkOrder,[f.rows[0],{...f.rows[1],direction:-1}]);
 assert.deepEqual(f.read().off,{alert:true});
 assert.equal(f.read().day,4);
 assert.deepEqual(f.read().told,{k:4});
 assert.match(f.ask('explain feedback 2?'),/xag.*later.*price alert, release, journal/);
 assert.match(f.ask('undo preference edit'),/Restored xag/);
 assert.deepEqual(f.read().remarkOrder,f.rows);
 assert.match(f.ask('undo preference edit'),/no preference edit/);
});
test('selective reset supports undo even for the only row',()=>{
 const f=setup(1);
 f.ask('show remark feedback');
 assert.match(f.ask('reset feedback 1'),/No active/);
 assert.equal(f.read().remarkOrder,undefined);
 f.ask('undo preference edit');
 assert.deepEqual(f.read().remarkOrder,f.rows);
});
test('only displayed numbers can be edited and numbering survives page navigation',()=>{
 const f=setup(8);
 assert.doesNotMatch(f.ask('show remark feedback'),/7\. m6/);
 assert.match(f.ask('clear feedback 7'),/this page/);
 assert.match(f.ask('next feedback page'),/7\. m6/);
 assert.match(f.ask('reset feedback 1'),/this page/);
 assert.match(f.ask('next feedback page'),/No further/);
 f.ask('remove feedback seven');
 assert.deepEqual(f.read().remarkOrder,f.rows.filter((_,i)=>i!==6));
 assert.match(f.ask('previous feedback page'),/1\. xau/);
});
test('speculative requests, invalid instructions and failed writes preserve saved rows',()=>{
 const f=setup();
 f.ask('show remark feedback');
 for(const q of ['reset feedback 1?','move feedback 1','reset feedback 1 earlier','change feedback 1 earlier']){
  f.ask(q);
  assert.deepEqual(f.read().remarkOrder,f.rows);
 }
 f.fail();
 assert.match(f.ask('move feedback 1 later'),/couldn’t save/);
 assert.deepEqual(f.read().remarkOrder,f.rows);
});
test('stale lists cannot change settings after a topic, identity, time or session change',()=>{
 for(const change of [f=>f.ask('new topic'),f=>f.c.release(),f=>f.c.leaveTopic(),f=>f.advance(-1),
   f=>f.disk.set('ms-acct','{"u":"bob"}'),f=>{f.advance(119999);f.ask('show feedback 1');f.advance(1);}]){
  const f=setup();f.ask('show remark feedback');change(f);
  assert.match(f.ask('reset feedback 1'),/current list/);
  assert.deepEqual(f.read().remarkOrder,f.rows);
 }
});
test('another session changing the list prevents both stale edit and stale undo',()=>{
 const f=setup();
 f.ask('show remark feedback');
 const other=f.create();
 other.heard('show remark feedback');
 other.heard('move feedback one later');
 assert.match(f.ask('reset feedback 1'),/current list/);
 assert.equal(f.read().remarkOrder[0].direction,-1);
 f.ask('show remark feedback');f.ask('remove feedback 1');
 assert.match(other.heard('undo preference edit').text,/current list/);
 assert.deepEqual(f.read().remarkOrder,[f.rows[1]]);
});
test('a reset entry cannot be restored past its original expiry',()=>{
 const f=setup(1);
 const state=f.read();state.remarkOrder[0].at-=29*day-1000;
 f.disk.set(key,JSON.stringify(state));
 f.ask('show remark feedback');f.ask('reset feedback 1');f.advance(1000);
 assert.match(f.ask('undo preference edit'),/current list/);
 assert.equal(f.read().remarkOrder,undefined);
});
