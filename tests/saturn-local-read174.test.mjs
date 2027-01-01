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
async function session(){
 const p=await context(['Gold H1 entry invalidation.','Gold H1 position size.','Gold H1 stop loss. Silver H1 profit targets.'],[]);
 const ask=q=>{assert.equal(p.reader.handle(q),true,q);return p.view();};
 ask('trade plan checklist for this chart');
 return {...p,ask};
}
test('optimize chart topics by total reading time and keep outside evidence separate',async()=>{
 const p=await session();
 const timed=p.ask('what can I read in 5 seconds at 60 wpm?');
 assert.equal(timed.rows.length,1);
 assert.match(timed.rows[0].excerpt,/entry invalidation/);
 assert.match(timed.status,/Covers 2 of 5 topics in 5 words.*Outside the time limit .*position sizing.*stop loss.*No local wording .*profit targets.*allow 10 seconds/s);
 assert.equal(p.ask('read at 120 wpm').rows.length,2);
 const all=p.ask('remove the reading time limit');
 assert.match(all.status,/Covers 4 of 5.*120 words per minute/s);
 assert.equal(all.rows.length,3);
 assert.equal(p.calls(),1);
});
test('require a topic, protect it when skipping, then undo without fetching',async()=>{
 const p=await session();
 p.ask('what can i read in 5 seconds at 60 wpm');
 const focused=p.ask('require topic three');
 assert.match(focused.rows[0].excerpt,/position size/);
 const id=focused.status.match(/Passage (\d+) •/)[1];
 assert.match(p.ask('skip passage '+id).status,/cannot cover all required/);
 assert.match(p.ask('require topic five').status,/cannot cover all required/);
 assert.match(p.ask('what can i read in 1 second').status,/need at least 5 seconds/);
 assert.match(p.ask('undo reading plan change').rows[0].excerpt,/entry invalidation/);
 assert.equal(p.calls(),1);
});
test('walk the planned order and reject stale plans on changed charts',async()=>{
 const p=await session();
 const plan=p.ask('what should i read first');
 assert.equal(plan.rows.length,3);
 assert.match(p.ask('first chart citation').rows[0].excerpt,/entry invalidation/);
 assert.equal(p.ask('back to chart sources').rows.length,3);
 p.state.frame='4h';
 assert.match(p.ask('read at 180 words per minute').status,/chart changed/);
 assert.deepEqual(p.view().rows,[]);
});
test('distinguish deliberately skipped evidence from time and chart gaps',async()=>{
 const p=await session();
 const full=p.ask('plan my chart reading');
 const n=full.status.match(/Passage (\d+) • .*adds position sizing/)[1];
 const less=p.ask('skip passage '+n);
 assert.match(less.status,/Only in skipped passages • position sizing/);
 assert.equal(less.rows.length,2);
 assert.equal(p.ask('restore passage '+n).rows.length,3);
});
