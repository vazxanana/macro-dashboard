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

test('night belongs to its starting weekday and does not use the daily allowance',async()=>{
 const p=rig();
 assert.match(p.ask('set quiet hours from 10 pm to 7 am on weekdays'),/active until Saturday 07:00/);
 assert.equal(p.open().previewHintsAllowed(),false);
 assert.equal(await p.suggest(),'');
 p.at(9,6,59);
 assert.equal(await p.suggest(),'');
 assert.equal(p.reads,0);
 assert.match(p.ask('why no proactive remarks?'),/Saturday 07:00/);
 p.at(9,7);
 assert.match(await p.suggest(),/Review my notes/);
 assert.equal(await p.suggest(),'');
 p.at(9,22);
 assert.equal(p.allowed(),true);
});

test('overlapping windows join and only the requested starting days are replaced',()=>{
 const p=rig();
 p.ask('set quiet hours from 22:00 to 08:00');
 p.ask('set quiet hours from 06:00 to 09:30 on weekends');
 assert.match(p.ask('show proactive settings'),/active until Saturday 09:30/);
 assert.match(p.ask('clear quiet hours on Saturday?'),/Preview only.*Saturday 08:00/);
 assert.match(p.ask('show my quiet hours'),/Saturday 09:30/);
 p.ask('clear quiet hours on Saturdays');
 p.at(9,8);
 assert.equal(p.allowed(),true);
 p.at(10,8);
 assert.equal(p.allowed(),false);
 p.ask('clear quiet hours');
 assert.equal(p.allowed(),true);
});

test('no announcement when the schedule starts during a source read',async()=>{
 const p=rig();
 p.at(8,21,59);
 p.ask('set quiet hours from 22:00 to 23:00 on Friday');
 p.onRead=()=>p.at(8,22);
 assert.equal(await p.suggest(),'');
 assert.equal(p.reads,1);
 p.onRead=null;
 p.at(8,23);
 assert.match(await p.suggest(),/Review my notes/);
});

test('ambiguous times, bad state, failed writes and switched accounts cannot overwrite preferences',()=>{
 const p=rig();
 p.ask('set quiet hours from 22:00 to 07:00');
 const key='aureum.saturn.proactive.v1:alice',saved=p.disk.get(key);
 for(const value of ['10 to 7','23:61 to 02:00','12 am to 00:00','13 pm to 4 pm','10 pm to 8 am on holiday'])
  assert.match(p.ask('set quiet hours from '+value),/Nothing changed/);
 p.fail=true;
 assert.match(p.ask('clear quiet hours'),/couldn’t save/);
 p.fail=false;
 p.disk.set('ms-acct','{"u":"bob"}');
 assert.match(p.ask('clear quiet hours'),/Sign back in/);
 assert.equal(p.disk.get(key),saved);
 p.disk.set('ms-acct','{"u":"alice"}');
 p.disk.set(key,'{broken');
 assert.match(p.ask('clear quiet hours'),/couldn’t read/);
 assert.equal(p.disk.get(key),'{broken');
});
