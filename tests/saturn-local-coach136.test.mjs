import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-coach.js';

function fixture(){
 const d=Date.UTC(2026,11,18)/86400000;
 const row=(id,kind,text,days=[])=>({id,kind,text,at:d-16,kept:[],days});
 const data={items:[row(1,'goal','Read notes'),row(2,'mistake','Chase price',[d-3,d-2]),row(3,'habit','Keep records',[d-1])],next:4,focus:1};
 let reads=0,writes=0;
 const store=()=>({
  getItem:key=>{assert.equal(key,'aureum.saturn.coach.v1:alex');reads++;return JSON.stringify(data);},
  setItem:(key,text)=>{writes++;Object.assign(data,JSON.parse(text));}
 });
 const coach=C.create({u:'alex',store,now:()=>new Date(2026,11,18,12).getTime()});
 return {coach,data,ask:q=>{coach.heard(q);return coach.turn(q)?.text;},totals:()=>[reads,writes]};
}
test('general chat and chart requests leave coaching storage unopened',()=>{
 const f=fixture();
 for(const q of ['Thanks','How are you?','Show a trade opportunity','Where is gold now?','Draw a box on this chart','What is the current timeframe?']){
  assert.equal(f.ask(q),undefined,q);
 }
 assert.deepEqual(f.totals(),[0,0]);
});
test('fresh snapshots across turns and one read for a filtered list with original numbers',()=>{
 const f=fixture();
 assert.match(f.ask('show my habits'),/2\..*Chase price[\s\S]*3\..*Keep records/);
 assert.deepEqual(f.totals(),[1,0]);
 f.data.items[0].text='Edited elsewhere';
 assert.match(f.ask('show goals'),/Edited elsewhere/);
 assert.deepEqual(f.totals(),[2,0]);
});
test('write-first style updates retain all previous reports and settings',()=>{
 const f=fixture();
 const previous=structuredClone(f.data.items);
 f.ask('keep it short');
 assert.equal(f.data.length,'short');
 assert.equal(f.data.focus,1);
 assert.deepEqual(f.data.items.map(({works,...row})=>row),previous);
 assert.deepEqual(f.totals(),[1,1]);
});
test('suggestion polling waits for a confirmation without opening storage and honours a new pause',()=>{
 const f=fixture();
 f.ask('my goal is to study ranges');
 assert.ok(f.coach.asking());
 const before=f.totals();
 f.data.paused=true;
 assert.equal(f.coach.suggest({market:'xau'}),'');
 assert.deepEqual(f.totals(),before);
 f.ask('yes');
 assert.equal(f.data.items.length,3);
 assert.equal(f.totals()[1],0);
});
test('ranking prioritizes focus over frequency, then uses recent dates without reordering storage',()=>{
 const f=fixture();
 assert.match(f.ask('coach me'),/Read notes/);
 f.data.focus=0;
 assert.match(f.ask('coach me'),/Chase price/);
 assert.deepEqual(f.data.items.map(x=>x.id),[1,2,3]);
});
