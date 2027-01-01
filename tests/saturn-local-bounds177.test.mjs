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
async function review(rows){
 const p=await context(rows.map((s,i)=>'Reference '+i+'. '+s),[]);
 return {...p,ask(q){assert.equal(p.reader.handle(q),true,q);return p.view();}};
}
test('strict equality conflict, source drilldown and alternative scenarios',async()=>{
 const p=await review(['Gold H1 RSI 14 above 55.','XAU/USD 1 hour RSI 14 at most 55.','Gold H1 RSI 14 above 40.']);
 const v=p.ask('compare thresholds');
 assert.match(v.status,/RSI 14.*No common value.*> 55.*≤ 55/);
 const first=p.ask('first threshold');
 const id=first.status.match(/> 55 \(passage (\d+)\)/)[1];
 assert.match(p.ask('which passages cause this conflict').status,/Smallest exclusions.*Overlapping bounds.*Hypothetical only/s);
 assert.match(p.ask('without passage '+id).status,/Without passage .*Overlapping bounds/);
 assert.equal(p.ask('show lower bound sources').rows.length,1);
 assert.equal(p.ask('show upper bound sources').rows.length,1);
 assert.equal(p.calls(),1);
});
test('isolate periods, chart pairs and percent units and retain equality',async()=>{
 const p=await review(['Gold H1 RSI 14 >= 50. Gold H4 RSI 14 below 20.',
  'Gold H1 RSI 14 at most 50. Gold H1 RSI 7 below 40.',
  'Gold H1 RSI 14 below 30%. Silver H1 RSI 14 below 30.']);
 const v=p.ask('show overlapping thresholds');
 assert.match(v.status,/Only 50 fits both/);
 assert.equal(v.rows.length,2);
 assert.equal(p.ask('show conflicting thresholds').rows.length,0);
 const one=p.ask('show one-sided thresholds');
 assert.match(one.status,/RSI 7/);assert.match(one.status,/RSI 14 \(%\)/);
});
test('do not strip qualifications, questions, negation or mismatched labels',async()=>{
 const p=await review(['Gold H1 price above 20 if confirmed.','Gold H1 price below 10?',
  'Gold H1 price is not above 30.','Gold H4 price above 50.']);
 assert.equal(p.ask('compare chart thresholds').rows.length,0);
});
test('a sole inconsistent source stays intact and a stale chart closes the comparison',async()=>{
 const p=await review(['Gold H1 price > 20.25. Gold H1 price <= 20.25.']);
 p.ask('compare chart thresholds');
 assert.match(p.ask('isolate this conflict').status,/internal conflict/);
 p.state.frame='4h';
 assert.match(p.ask('first threshold').status,/chart changed/);
 assert.deepEqual(p.view().rows,[]);
});
