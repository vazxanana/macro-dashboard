import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

function fixture(){
 let clock=new Date(2026,11,29,12).getTime(),writes=0;
 const d=Date.UTC(2026,11,29)/86400000;
 let record={items:[
  {kind:'goal',text:'daily checklist',id:3,at:d-7,days:[d-3,d-1],kept:[d]},
  {kind:'mistake',text:'skip checks',id:5,at:d-5,days:[d-2],kept:[d-2,d]}
 ]};
 const c=Coach.create({u:'local',now:()=>clock,store:()=>({
  getItem:()=>JSON.stringify(record),setItem:(_,value)=>{writes++;record=JSON.parse(value);}
 })});
 return {d,ask:q=>{c.heard(q);return c.turn(q)?.text||'';},tick:n=>clock+=n,get record(){return record;},get writes(){return writes;}};
}
test('outcome edits require explicit confirmation and support immediate undo',()=>{
 const f=fixture();
 assert.match(f.ask('correct goal one yesterday to met'),/2026-12-28.*missed → met/);
 assert.match(f.ask('yes'),/Nothing changed/);
 assert.match(f.ask('confirm correction?'),/Nothing changed/);
 assert.equal(f.writes,0);
 assert.match(f.ask('confirm correction'),/Corrected/);
 assert.deepEqual(f.record.items[0].kept,[f.d-1,f.d]);
 assert.deepEqual(f.record.items[0].days,[f.d-3]);
 assert.match(f.ask('undo that'),/Undid/);
 assert.deepEqual(f.record.items[0].days,[f.d-3,f.d-1]);
});
test('resolve contradictory records or mark a report unreported with exact date',()=>{
 const f=fixture();
 assert.match(f.ask('change my report for mistake two on 2026-12-27 to avoided'),/conflicting/);
 f.ask('confirm correction');
 assert.deepEqual(f.record.items[1].days,[]);
 f.ask('fix mistake 2 for 2 days ago to unknown');
 f.ask('review correction');
 f.ask('confirm correction');
 assert.deepEqual(f.record.items[1].kept,[f.d]);
 assert.equal(f.writes,2);
});
test('do not create reports, infer a different item, or silently normalize invalid dates',()=>{
 const f=fixture();
 for(const prompt of ['correct goal 2 today to missed','fix goal 1 on 2026-02-31 to met','fix goal 1 on 2026-12-30 to met','fix goal 1 5 days ago to missed','fix goal 1 8 days ago to missed','fix goal 1 today to slipped','fix goal 1 today to missed?']){
  f.ask(prompt);f.ask('confirm correction');
 }
 assert.equal(f.writes,0);
});
test('changed list, cancellation, pause, expiry and unrelated interjections retire corrections',()=>{
 for(const mutate of [f=>f.record.items.reverse(),f=>f.record.items[0].days.pop(),f=>f.record.paused=true,f=>f.tick(120000),f=>f.tick(-10),f=>f.ask('cancel correction'),f=>f.ask('show my memory')]){
  const f=fixture();
  f.ask('fix goal 1 yesterday to met');
  mutate(f);f.ask('confirm correction');
  assert.equal(f.writes,0);
 }
});
