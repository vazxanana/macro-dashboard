import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ctx={window:{}};
vm.runInNewContext(fs.readFileSync(new URL('../assets/companion-research.js',import.meta.url),'utf8'),ctx);
const {researchAnswer,evidenceOrder,evidencePacket,localReview}=ctx.window.AureumResearch;
const angles=Array.from({length:9},(_,i)=>Object.freeze({text:'finding '+i,detail:'measured '+i,challenge:'verify '+i,topic:'day'}));
const memory={goal:'Study gaps',next:'Check March'};

test('separate research goal, pending task and resumption',()=>{
 const ask=q=>researchAnswer(q,angles[8],memory);
 assert.equal(ask('What is my goal?'),memory.goal);
 assert.equal(ask('What’s our saved follow-up?'),memory.next);
 assert.equal(ask('Where were we?'),memory.next);
 assert.equal(researchAnswer('What is my goal?',null,{next:memory.next}),'There’s no goal saved yet.');
 assert.equal(researchAnswer('Where were we?',null,{goal:memory.goal}),memory.goal);
});
test('ground spoken replies in the requested finding without running a model',()=>{
 const ask=q=>researchAnswer(q,angles[8],memory);
 assert.equal(ask('Repeat that finding'),'finding 8');
 assert.equal(ask('Where did those numbers come from?'),'measured 8');
 assert.equal(ask('What are you basing that on?'),'measured 8');
 assert.equal(ask('How should we verify this?'),'verify 8');
 assert.equal(ask('Repeat that finding and run another test'),'');
 assert.match(researchAnswer('How did you calculate that?',null,memory),/don’t have supporting details/);
});
test('prioritise the selected finding beyond both model limits without matching stale topics',async()=>{
 const item={angles:Object.freeze(angles)};
 const order=evidenceOrder(item,angles[8]);
 const payload=JSON.parse(evidencePacket(order,memory,[]));
 assert.deepEqual(payload.observations.map(x=>x[0]),['finding 8','finding 0','finding 1','finding 2']);
 assert.equal(evidenceOrder(item,{...angles[8]})[0],angles[0]);
 const prompts=[];
 const model={availability:async()=>'available',create:async()=>({prompt:async p=>{prompts.push(p);return 'hypothesis';},destroy(){}})};
 await localReview(model,memory.goal,order,new AbortController().signal,()=>{});
 assert.equal(prompts.length,3);
 for(const p of prompts){
  assert.match(p,/"observations":\[\["finding 8","measured 8"\]/);
  assert.doesNotMatch(p,/finding 7/);
 }
});
test('retain complete observations and newest turns under response limits',()=>{
 const packet=evidencePacket([angles[4],{text:'x'.repeat(5300)}],memory,[['first','y'.repeat(5200)],['recent','answer']]);
 assert.ok(packet.length<=5200);
 const facts=JSON.parse(packet);
 assert.deepEqual(facts.observations,[['finding 4','measured 4']]);
 assert.deepEqual(facts.recent,[['recent','answer']]);
 assert.throws(()=>evidencePacket([{detail:'y'.repeat(5100)},angles[1]],memory),/too long/);
});
