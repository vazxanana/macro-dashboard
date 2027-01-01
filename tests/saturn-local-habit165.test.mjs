import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

function fixture(){
 let now=new Date(2026,11,20,12).getTime();
 const d=Date.UTC(2026,11,20)/86400000;
 const key='aureum.saturn.learning.v2:owner',data=new Map();
 const chart={market:'xau',frame:'1h'};
 const goals=['Check my plan','Review notes'];
 const charts=[1,2,3,8,9].map(n=>({...chart,day:d-n})).concat(
  [1,4,5,6].map(n=>({market:'xag',frame:'1h',day:d-n})));
 data.set(key,JSON.stringify({goals,on:true,charts,personal:{profile:{goalCoach:true,recap:true},
   habitPrompts:{enabled:true},goals:goals.map((text,i)=>({text,chart,next:i?'Open notes':'Read checklist',
     days:(i?[1,3,8]:[1,2,8,9]).map(n=>d-n)}))}}));
 const store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
 const brain=tasks.brain('owner',store,store,()=>now);
 assert.match(brain.observe([{do:'chart',...chart}],{ok:true}),/private habit check/);
 return {ask(q){const r=brain.respond(q);assert.equal(r?.private,true,q);return r.text;},
   snapshot:()=>data.get(key),expire(){now+=120000;},change(fn){
     const v=JSON.parse(data.get(key));fn(v);data.set(key,JSON.stringify(v));
   }};
}
test('compare shared dates without changing the selected goal or saving activity',()=>{
 const f=fixture(),before=f.snapshot();
 assert.match(f.ask('list chart habit matches'),/Check my plan.*4 of 5.*Review notes.*3 of 5/s);
 assert.match(f.ask('next chart habit'),/Open notes/);
 assert.match(f.ask('compare chart habits 1 and 2'),/Both matched • 2026-12-12, 2026-12-19.*alone • 2026-12-11, 2026-12-18.*alone • 2026-12-17/s);
 assert.match(f.ask('review chart habit'),/Open notes/);
 assert.equal(f.snapshot(),before);
});
test('identify fragile matches without forgetting a date',()=>{
 const f=fixture(),before=f.snapshot();
 assert.match(f.ask('how stable is this chart habit'),/any single/);
 f.ask('review chart habit 2');
 assert.match(f.ask('how stable is this chart habit'),/2026-12-12, 2026-12-17, 2026-12-19/);
 assert.match(f.ask('would that still count without yesterday?'),/fewer than three.*2 of 4/);
 assert.match(f.ask('would that still count without 2026-12-18?'),/yes.*3 of 4/);
 assert.equal(f.snapshot(),before);
});
test('separate nonmatches from unknown behavior and avoid double counting other charts',()=>{
 const f=fixture();
 assert.match(f.ask('which chart days did not match'),/2026-12-17/);
 assert.match(f.ask('show the other chart days'),/2026-12-14, 2026-12-15, 2026-12-16.*80.0%.*0.0%/s);
 assert.match(f.ask('is this chart habit getting stronger'),/2 of 2.*2 of 3.*fell/);
});
test('recheck privacy, expiry and same-count date changes before disclosing evidence',()=>{
 for(const fn of [v=>{v.personal.profile.hide=true;},v=>{v.charts.at(-2).day--;} ]){
  const f=fixture();f.change(fn);
  assert.doesNotMatch(f.ask('list chart habit matches'),/Check my plan|2026/);
 }
 const f=fixture();f.expire();
 assert.doesNotMatch(f.ask('review chart habit'),/Check my plan/);
});
