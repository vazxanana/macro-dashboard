import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

function fixture(){
 const d=Date.UTC(2026,11,18)/86400000;
 let now=new Date(2026,11,18,23,59,40).getTime(),writes=0;
 let data={items:[{id:1,kind:'mistake',text:'chasing entries',at:d-100,days:[],kept:[]}]};
 const c=Coach.create({u:'report',now:()=>now,store:()=>({
  getItem:()=>JSON.stringify(data),setItem:(k,v)=>{data=JSON.parse(v);writes++;}
 })});
 return {d,get row(){return data.items[0];},get writes(){return writes;},
  pause(){data.paused=true;},release:c.release,tick:ms=>now+=ms,
  ask(q){c.heard(q);const reply=c.turn(q);if(reply)assert.equal(reply.private,true);return reply?.text||'';}};
}

test('a named correction stays on the original day and undo restores the slip',()=>{
 const f=fixture();
 f.ask('I chased yesterday');
 assert.match(f.ask("Actually, I didn't chase"),/yesterday as held/);
 assert.deepEqual(f.row.days,[]);
 assert.deepEqual(f.row.kept,[f.d-1]);
 f.ask('undo that');
 assert.deepEqual(f.row.days,[f.d-1]);
 assert.deepEqual(f.row.kept,[]);
});
test('reverse a held outcome and make a repeated correction idempotent',()=>{
 const f=fixture();
 f.ask("I didn't chase today");
 f.ask('I meant a slip, not a hold');
 assert.deepEqual(f.row.days,[f.d]);
 assert.deepEqual(f.row.kept,[]);
 assert.match(f.ask('actually, I chased'),/already recorded/);
 assert.equal(f.writes,2);
});
test('a combined day and outcome correction restores the existing source result',()=>{
 const f=fixture();
 f.ask("I didn't chase today");
 f.ask('I chased today');
 f.ask('mark that as held yesterday');
 assert.deepEqual(f.row.days,[]);
 assert.deepEqual(f.row.kept,[f.d-1,f.d]);
 f.ask('actually, I slipped');
 assert.deepEqual(f.row.days,[f.d-1]);
 assert.deepEqual(f.row.kept,[f.d]);
 f.ask('undo');
 assert.deepEqual(f.row.kept,[f.d-1,f.d]);
});
test('moving again uses the original history without leaving phantom days',()=>{
 const f=fixture();
 f.ask('I chased today');
 f.ask('I meant yesterday');
 f.ask('actually, I kept it today');
 assert.deepEqual(f.row.days,[]);
 assert.deepEqual(f.row.kept,[f.d]);
});
test('occupied destinations, contradictory labels and another topic cannot overwrite history',()=>{
 const f=fixture();
 f.ask('I chased yesterday');
 f.ask('I chased today');
 assert.match(f.ask('count that as held yesterday'),/already a report/);
 for(const q of ['I meant a hold, not a success','actually I overtraded','actually I kept it?'])f.ask(q);
 assert.equal(f.writes,2);
});
test('stale corrections cannot expose a renamed memory or write to it',()=>{
 for(const change of [f=>f.tick(120000),f=>f.tick(-1),f=>f.pause(),f=>f.release(),f=>f.row.text='private replacement',f=>f.ask('show goals')]){
  const f=fixture();
  f.ask('I chased today');
  change(f);
  assert.doesNotMatch(f.ask('actually I kept it'),/private replacement/);
  assert.equal(f.writes,1);
 }
});
test('a retraction has to refer to a current report and the correct day',()=>{
 const f=fixture();
 f.ask('I chased today');
 f.ask("that wasn't my chart");
 f.ask("don't count that");
 assert.equal(f.writes,1);
 f.ask('I chased yesterday');
 f.ask("don't count today");
 assert.equal(f.writes,2);
 f.ask("that wasn't my trade");
 assert.deepEqual(f.row.days,[f.d]);
});
test('crossing midnight leaves an undated correction on the actual report date',()=>{
 const f=fixture();
 f.ask('I chased yesterday');
 f.tick(30000);
 assert.match(f.ask('actually I kept it'),/17 Dec/);
 assert.deepEqual(f.row.kept,[f.d-1]);
});
