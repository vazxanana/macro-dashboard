import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

function setup(){
 let now=new Date(2026,10,10,12).getTime();
 const data=new Map();
 const store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
 const open=()=>{
  const brain=tasks.brain('owner',store,store,()=>now);
  return q=>{
   const result=brain.respond(q);
   assert.equal(result?.private,true,q);
   return result.text;
  };
 };
 const ask=open();
 for(const q of ['learn my habits','enable goal coaching','enable evening goal reviews','add goal Review entries'])ask(q);
 return {ask,open,advance:ms=>now+=ms};
}
const preview='preview week correction for goal 1 on 2026-11-10 progress logged';
const apply='apply week correction',undo='undo week correction';

test('goal progress correction is private, requires approval and survives reopening until undone',()=>{
 const {ask,open}=setup();
 assert.match(ask(preview),/unlogged → logged/);
 assert.match(open()(preview),/unlogged → logged/);
 assert.match(ask(apply),/Correction saved/);
 assert.match(open()(preview),/already matches/);
 assert.match(ask(undo),/Correction undone/);
 assert.match(open()(preview),/unlogged → logged/);
});

test('approval expires exactly two minutes after preview',()=>{
 const {ask,open,advance}=setup();
 assert.match(ask(preview),/within two minutes/);
 advance(120000);
 assert.match(ask(apply),/expired|last two minutes/);
 assert.match(open()(preview),/unlogged → logged/);
});

test('a concurrent progress correction blocks an older approval without losing the newer change',()=>{
 const {ask,open}=setup(),other=open(),yesterday=preview.replace('11-10','11-09');
 assert.match(ask(preview),/unlogged → logged/);
 assert.match(other(yesterday),/unlogged → logged/);
 assert.match(other(apply),/Correction saved/);
 assert.match(ask(apply),/changed/);
 assert.match(open()(preview),/unlogged → logged/);
 assert.match(open()(yesterday),/already matches/);
});

test('another session cannot undo a later correction by replaying its own older undo',()=>{
 const {ask,open}=setup(),yesterday=preview.replace('11-10','11-09');
 ask(preview);
 assert.match(ask(apply),/Correction saved/);
 const other=open();
 other(yesterday);
 assert.match(other(apply),/Correction saved/);
 assert.match(ask(undo),/changed/);
 assert.match(open()(preview),/already matches/);
 assert.match(open()(yesterday),/already matches/);
});

for(const mode of ['pending','applied'])test('forget goals clears '+mode+' correction when a goal is recreated with the same name',()=>{
 const {ask,open}=setup();
 ask(preview);
 if(mode==='applied')assert.match(ask(apply),/Correction saved/);
 assert.match(ask('forget goals'),/confirm forget all my goals/);
 assert.match(ask('confirm forget all my goals'),/cleared/);
 assert.match(open()('show goals'),/No current goals/);
 ask('add goal Review entries');
 assert.match(ask(mode==='applied'?undo:apply),/expired|last two minutes|changed/);
 assert.match(open()(preview),/unlogged → logged/);
});

test('cancelled preview cannot be approved and does not erase the goal',()=>{
 const {ask,open}=setup();
 ask(preview);
 assert.match(ask('cancel week correction'),/preview closed/);
 assert.match(ask(apply),/expired|last two minutes/);
 assert.match(open()('show goals'),/1\. Review entries/);
 assert.match(open()(preview),/unlogged → logged/);
});

test('forgetting and recreating an identical goal in another session invalidates prior approval',()=>{
 const {ask,open,advance}=setup(),other=open();
 assert.match(ask(preview),/unlogged → logged/);
 advance(1000);
 assert.match(other('forget goals'),/confirm forget all my goals/);
 assert.match(other('confirm forget all my goals'),/cleared/);
 assert.match(other('add goal Review entries'),/Goal saved/);
 const result=ask(apply);
 assert.doesNotMatch(result,/Correction saved/);
 assert.match(open()(preview),/unlogged → logged/);
});
