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
test('a shorter reading budget previews lost subjects and keeps the open citation',async()=>{
 const p=await session();
 p.ask('what can i read in 10 seconds at 60 wpm');
 p.ask('first chart citation');
 const trial=p.ask('what if i cut 5 seconds');
 assert.match(trial.status,/Lose • position sizing.*allow 10 seconds total.*Reading plan unchanged/);
 assert.match(trial.status,/Chart citation 1 of 2/);
 assert.match(p.ask('why this passage').status,/Only here in this plan • .*entry/);
 assert.equal(p.calls(),1);
});
test('revisions are reversible and questions leave redo available',async()=>{
 const p=await session();
 p.ask('what can i read in 5 seconds at 60 wpm');
 assert.equal(p.ask('add 5 seconds').rows.length,2);
 assert.equal(p.ask('add 1 minute').rows.length,3);
 assert.equal(p.ask('previous reading plan').rows.length,2);
 assert.equal(p.ask('previous reading plan').rows.length,1);
 assert.match(p.ask('what if i require topic three').status,/Gain • position sizing.*Reading plan unchanged/);
 assert.equal(p.ask('redo reading plan change').rows.length,2);
 p.ask('read at 120 wpm');
 assert.match(p.ask('next reading plan').status,/No later reading plan/);
});
test('preview a source exclusion and explain a committed skip',async()=>{
 const p=await session();
 const v=p.ask('what should i read first');
 const id=v.status.match(/Passage (\d+) •/)[1];
 p.ask('first chart citation');
 assert.match(p.ask('what if i skip this source').status,/remaining excerpts cannot retain all current topics/);
 p.ask('skip this passage');
 assert.match(p.ask('why passage '+id).status,/You skipped it/);
 p.state.frame='4h';
 assert.match(p.ask('undo reading plan change').status,/chart changed/);
 assert.deepEqual(p.view().rows,[]);
});
