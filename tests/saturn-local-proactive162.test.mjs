import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-proactive.js';

function rig(){
 const disk=new Map([['ms-acct','{"u":"alice"}']]);
 const state={disk,reads:0};
 state.at=(day,h,m=0)=>state.now=new Date(2026,4,day,h,m).getTime();
 state.at(8,22); // Friday
 const world={alerts:()=>[],lines:()=>[],events:()=>[],accountAlerts:()=>({u:'alice',alerts:[]}),
  journal:()=>{
   state.reads++;
   const closedAt=new Date(state.now-60000).toISOString();
   state.onRead?.();
   return [{u:'alice',symbol:'xau',closedAt,lesson:'Review my notes.'}];
  }};
 const open=()=>P.create({u:'alice',now:()=>state.now,world,desk:{key:k=>k,name:()=> 'Gold'},
  store:()=>({getItem:k=>disk.get(k)??null,setItem:(k,v)=>{if(state.fail)throw Error();disk.set(k,v);}})});
 const c=open();
 return Object.assign(state,{ask:q=>c.heard(q)?.text,allowed:()=>c.previewHintsAllowed(),
  suggest:()=>c.suggest({market:'xau'}),open});
}

const key='aureum.saturn.proactive.v1:alice';

test('use already delivered lessons, survive reopening, and release the oldest slot at local midnight',async()=>{
 const p=rig();
 assert.match(await p.suggest(),/Review my notes/);
 assert.match(p.ask('limit remarks like this to two per week'),/journal .*1 used, limit 2 in 7/);
 p.at(9,8);
 assert.match(await p.suggest(),/Review my notes/);
 p.at(14,23,59);
 const c=p.open();
 assert.equal(await c.suggest({market:'xau'}),'');
 assert.equal(p.reads,2);
 assert.match(c.heard('why no journal remarks?').text,/rolling limit.*2 used.*15 May/s);
 p.at(15,0);
 assert.match(await c.suggest({market:'xau'}),/Review my notes/);
 assert.equal(p.reads,3);
});

test('preview changes, lower an existing limit, and keep other topics on selective removal',async()=>{
 const p=rig();
 await p.suggest();
 p.at(9,8);
 await p.suggest();
 const prior=[...p.disk];
 assert.match(p.ask('space journal remarks three days apart?'),/Preview only.*2 used.*12 May/);
 assert.deepEqual([...p.disk],prior);
 assert.match(p.ask('space journal remarks three days apart'),/12 May/);
 assert.match(p.ask('no more than one release suggestion per week'),/release .*limit 1 in 7/);
 assert.match(p.ask('show proactive settings'),/release .*journal /);
 assert.match(p.ask('clear journal remark limit'),/No extra journal/);
 assert.match(p.ask('show topic limits'),/release .*limit 1/);
 assert.equal(await p.suggest(),'');
 assert.match(p.ask('clear all remark limits'),/No extra remark/);
 assert.equal(JSON.parse(p.disk.get(key)).topicCaps,undefined);
});

test('a capped first topic leaves alternatives available and archived repeat dates are counted once',async()=>{
 const p=rig();
 p.ask('prioritize price alert remarks');
 p.ask('limit price alert remarks to two every 30 days');
 const s=JSON.parse(p.disk.get(key)),day=Math.round(Date.UTC(2026,4,8)/864e5);
 s.told={'alert:xau:1':day-1,'topicDay:alert:previous':day-8,'alert:xau:2':day-1};
 p.disk.set(key,JSON.stringify(s));
 assert.match(p.ask('show price alert remark limits'),/2 used, limit 2/);
 assert.match(await p.suggest(),/Review my notes/);
 assert.match(p.ask('why no price alert remarks?'),/rolling limit/);
});

test('preserve user intent across expired context, storage failures and a changed limit during lookup',async()=>{
 const p=rig();
 assert.match(p.ask('limit remarks like this to one per week'),/Name the topic/);
 assert.match(p.ask('limit journal tips to 2 every 31 days'),/Nothing changed/);
 assert.match(p.ask('clear remark limits'),/Name the topic/);
 await p.suggest();
 p.at(9,9);
 p.onRead=()=>p.open().heard('limit journal tips to one per week');
 assert.equal(await p.suggest(),'');
 p.onRead=null;
 const old=[...p.disk];
 p.fail=true;
 assert.match(p.ask('clear all remark limits'),/couldn’t save/);
 assert.deepEqual([...p.disk],old);
 p.disk.set('ms-acct','{"u":"bob"}');
 assert.match(p.ask('show topic limits'),/Sign back in/);
});
