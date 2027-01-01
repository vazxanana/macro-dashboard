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
const examples=['Gold H1 entry if confirmed. Silver H1 stop loss.','XAU/USD 1 hour position size.','Silver H1 invalidation and profit targets.','Gold H4 exit.'];
test('keep entry and risk labels bound to their own market and interval',async()=>{
 const p=await context(examples,[]);
 const ask=q=>{assert.equal(p.reader.handle(q),true,q);return p.view();};
 const plan=ask('show trade plan checklist for this chart');
 assert.match(plan.status,/2 of 5 topics.*entry wording — passage.*stop loss — no local mention.*outside this context/s);
 assert.equal(plan.rows.length,2);
 assert.equal(ask('show topic four here').rows.length,0);
 const elsewhere=ask('show topic four elsewhere');
 assert.equal(elsewhere.rows.length,1);
 assert.match(elsewhere.rows[0].excerpt,/Silver H1 stop loss/);
 assert.match(ask('what is only mentioned elsewhere').status,/profit targets/);
 assert.equal(ask('back to the chart checklist').rows.length,2);
 assert.equal(p.calls(),1);
});
test('retain the original wording for risk limits and preserve citations in filtered views',async()=>{
 const p=await context(['Gold H1 daily loss limit.','Gold H1 maximum risk.','Silver H1 risk per trade.']);
 const ask=q=>{assert.equal(p.reader.handle(q),true,q);return p.view();};
 assert.match(ask('risk checklist for my chart').status,/risk limits — passage .*2 local file labels/);
 assert.equal(ask('which topics have only one source').rows.length,0);
 assert.equal(ask('show topic three here').rows.length,2);
 assert.match(ask('first chart citation').status,/Original passage numbers in display order/);
 assert.equal(ask('back to chart sources').rows.length,2);
});
test('checklist controls fail closed on a chart change or revoked reading access',async()=>{
 const p=await context(examples);
 p.button('Setup for this chart')();
 p.state.frame='15m';p.button('Missing on this chart')();
 assert.match(p.view().status,/chart changed/);
 assert.deepEqual(p.view().rows,[]);
 const other=await context(examples);
 const previous=other.view();other.deny();other.button('Setup for this chart')();
 assert.equal(other.view(),previous);
});
