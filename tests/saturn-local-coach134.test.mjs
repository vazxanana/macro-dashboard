import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

function fixture(patch={}){
 const d=Date.UTC(2026,11,18)/86400000;
 let now=new Date(2026,11,18,23,59,40).getTime();
 let data={items:[{id:1,kind:'mistake',text:'chasing entries',at:d-100,days:[],kept:[],...patch}]};
 let writes=0;
 const c=Coach.create({u:'date',now:()=>now,store:()=>({
   getItem:()=>JSON.stringify(data),setItem:(k,v)=>{writes++;data=JSON.parse(v);}
 })});
 return {d,get row(){return data.items[0];},get writes(){return writes;},tick:ms=>now+=ms,
   ask:q=>{c.heard(q);return c.turn(q)?.text||'';}};
}
test('yesterday before or after a report uses the same local day in progress',()=>{
 const f=fixture();
 assert.match(f.ask('Yesterday, I chased again'),/yesterday/);
 f.ask('I chased yesterday');
 assert.equal(f.writes,1);
 f.ask("I didn't chase today");
 assert.deepEqual(f.row.days,[f.d-1]);
 assert.deepEqual(f.row.kept,[f.d]);
 assert.match(f.ask('how am I doing with chasing'),/happened on 1 of 2 reported days/);
});
test('correcting yesterday leaves today intact and retract restores the previous report',()=>{
 const f=fixture();
 f.ask('I chased today');
 f.ask('I chased yesterday');
 f.ask("Yesterday I didn't chase");
 assert.deepEqual(f.row.kept,[f.d-1]);
 assert.deepEqual(f.row.days,[f.d]);
 f.ask("don't count that");
 assert.deepEqual(f.row.days,[f.d-1,f.d]);
 assert.deepEqual(f.row.kept,[]);
});
test('immediate date correction restores any overwritten result and can itself be undone',()=>{
 const f=fixture();
 f.ask("I didn't chase today");
 f.ask('I chased again today');
 f.ask('actually, that was yesterday, not today');
 assert.deepEqual(f.row.days,[f.d-1]);
 assert.deepEqual(f.row.kept,[f.d]);
 f.ask('undo that');
 assert.deepEqual(f.row.days,[f.d]);
 assert.deepEqual(f.row.kept,[]);
});
test('an occupied date cannot be overwritten by moving a report',()=>{
 const f=fixture();
 f.ask("I didn't chase yesterday");
 f.ask('I chased again today');
 assert.match(f.ask('I meant yesterday'),/already a report/);
 assert.equal(f.writes,2);
 f.ask('undo');
 assert.deepEqual(f.row.kept,[f.d-1]);
 assert.deepEqual(f.row.days,[]);
});
test('undo across midnight restores even an evicted sixtieth day',()=>{
 const f=fixture();
 const prior=Array.from({length:60},(_,i)=>f.d-60+i);
 f.row.days=prior;
 f.ask('I chased today');
 f.tick(30000);
 f.ask('undo');
 assert.deepEqual(f.row.days,prior);
});
test('ambiguous or speculative dates cannot create reports',()=>{
 for(const q of ['I broke my rule yesterday and today','I chased again last week','Yesterday I almost chased','I chased yesterday?','I broke my rule yesterday but I kept it today']){
  const f=fixture();f.ask(q);assert.equal(f.writes,0,q);
 }
 const f=fixture();f.row.at=f.d;f.ask('I chased yesterday');assert.equal(f.writes,0);
});
test('expired, changed and interrogative date corrections leave reports alone',()=>{
 for(const change of [f=>f.tick(120000),f=>f.tick(-1),f=>f.row.text='overtrading']){
  const f=fixture();f.ask('I chased today');change(f);f.ask('that was yesterday');
  assert.equal(f.writes,1);
 }
 const f=fixture();f.ask('I chased today');f.ask('that was yesterday?');assert.equal(f.writes,1);
});
