import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const panels=[{market:'xau',frame:'1h'},{market:'nq',frame:'15m'},{market:'btc',frame:'5m'},{market:'es',frame:'1h'}];
const sources=[
 {source:1,drawings:['draw a blue box','draw purple fibonacci']},
 {source:2,drawings:['draw a red box','draw green fibonacci']}
];
const command='copy the box to Gold in teal and the Fibonacci to ES in orange';
const parse=q=>tasks.sourcedPanelDrawings(q,panels,sources);
function pending(q=command){
 const {choices,subject,position}=parse(q);
 assert.equal(choices.length,2);
 return {choices,subject,position};
}
const answer=(q,prompt)=>tasks.combinedSourceReply(q,panels,sources,prompt);
function expectPlan(q,box,fib){
 const prompt=pending(),before=structuredClone(prompt);
 const reply=answer(q,prompt);
 assert.ok(reply?.command,q);
 assert.deepEqual(parse(reply.command),{steps:[
  {source:box,index:0,drawing:'draw a teal box'},
  {source:fib,index:3,drawing:'draw orange fibonacci'}
 ]},q);
 assert.deepEqual(prompt,before);
}

test('resolve both sources by market or panel number without changing destinations or colours',()=>{
 for(const q of ['Bitcoin for the box and Nasdaq for Fibonacci','box from panel 3, Fibonacci from panel 2'])
  expectPlan(q,2,1);
});

test('reverse answers are assigned by drawing name and keep original execution order',()=>{
 expectPlan('Nasdaq for Fibonacci and Bitcoin for the box',2,1);
 expectPlan('Fibonacci from panel 3, box from panel 2',1,2);
});

test('one explicitly named panel may supply both drawings',()=>{
 expectPlan('use Bitcoin for both',2,2);
 expectPlan('use Nasdaq for both',1,1);
});

test('duplicate, unoffered or surplus assignments cannot yield a runnable command',()=>{
 for(const q of ['Bitcoin for the box and Nasdaq for the box','box from panel 3, Fibonacci from panel 4',
  'Gold for the box and Nasdaq for Fibonacci','use Gold for both',
  'box from panel 3, Fibonacci from panel 2, trend line from panel 3']){
  const result=answer(q,pending());
  assert.ok(result?.error,q);
  assert.equal(Object.hasOwn(result,'command'),false,q);
 }
});

test('simple replies pass through and mixed or negated instructions cannot authorize copying',()=>{
 for(const q of ['panel 3','from panel 3','from Bitcoin','show my drawings'])assert.equal(answer(q,pending()),null,q);
 for(const q of ['do not use Bitcoin for both','use Bitcoin for both then buy gold',
  'Bitcoin for the box and Nasdaq for Fibonacci and cancel orders',
  'box from panel 3, Fibonacci from panel 2, clear the chart'])
  assert.equal(answer(q,pending()),null,q);
});
