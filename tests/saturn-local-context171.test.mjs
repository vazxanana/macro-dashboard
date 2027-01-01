import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
async function context(excerpts,indicators=['EMA 20','SMA 50']){
 const state={ready:true,market:'xau',frame:'1h',indicators};
 let view,allowed=true,calls=0;
 const reader=tasks.sourceReader({chartStudies:()=>state,allowed:()=>allowed,clock:()=>1000,storage:()=>null,paint:v=>view=v,
 lookup:async()=>{calls++;return {references:excerpts.map((excerpt,i)=>({file:'Source '+i,offset:0,excerpt:'Momentum '+excerpt}))}}});
 reader.handle('search my notes for momentum');await new Promise(resolve=>setImmediate(resolve));
 const button=label=>view.controls.find(c=>c.label===label)?.run;
 button('Check chart context')();
 return {state,reader,view:()=>view,button,calls:()=>calls,deny:()=>allowed=false};
}
test('only count studies near an unambiguous chart reference',async()=>{
 const p=await context(['Gold H1 EMA 20 and SMA 50. Silver H1 EMA 60.','XAU/USD 1 hour EMA 30.','Silver H1 EMA 20.']);
 assert.match(p.view().status,/Matching periods.*EMA 20.*SMA 50.*Different periods.*EMA 30/s);
 assert.doesNotMatch(p.view().status,/EMA 60|Source/);
 p.button('Multiple chart contexts')();assert.equal(p.view().rows.length,1);
 p.button('All chart contexts')();p.button('Different settings nearby')();
 assert.match(p.view().rows[0].excerpt,/EMA 30/);
 assert.equal(p.calls(),1);
});
test('separate incomplete and crossed labels even without indicators',async()=>{
 const p=await context(['Gold H4 and Silver H1.','Gold moves.','H1 chart.','No settings here.'],[]);
 for(const label of ['Unpaired references','Market only','Interval only','No chart labels']){
  p.button(label)();assert.equal(p.view().rows.length,1);p.button('All chart contexts')();
 }
 assert.equal(p.button('Explicit chart pair'),undefined);
 p.button('Back to reading')();
 assert.equal(p.view().controls.filter(c=>c.label==='Check chart context').length,1);
});
test('filtering uses the original permission and chart snapshot',async()=>{
 const p=await context(['Gold H1 EMA 20','Silver H1 EMA 30']);
 p.state.frame='4h';p.button('Explicit chart pair')();assert.deepEqual(p.view().rows,[]);
 const q=await context(['Gold H1 EMA 20','Silver H1 EMA 30']);
 const old=q.view();q.deny();q.button('Explicit chart pair')();assert.equal(q.view(),old);
});
