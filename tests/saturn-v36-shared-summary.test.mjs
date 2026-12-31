import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeSharedPlans}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const plan={labels:['EMA 10','WMA 500','HMA 2','SMA 30'],cost:2};
test('Shared plans explain one feasible result and handle an empty budget without claiming approval',()=>{
 const reply=describeSharedPlans([plan],3);
 assert.match(reply,/addition limit, 3.*due charts.*EMA 10, WMA 500, HMA 2, SMA 30.*additions needed, 2/i);
 assert.doesNotMatch(reply,/option|approved|applied/i);
 assert.match(describeSharedPlans([],0),/limit, 0.*no feasible/i);
});
test('Shared plans show the first ten ties and report the full count',()=>{
 const plans=Array.from({length:12},(_,i)=>({labels:['EMA '+(i+2)],cost:1}));
 const reply=describeSharedPlans(plans,1);
 assert.match(reply,/12 plans tie.*first 10.*option 1, EMA 2.*option 10, EMA 11/i);
 assert.doesNotMatch(reply,/option 11|EMA 12/i);
});
test('Shared plans reject unsupported labels, untrusted values and invalid prices',()=>{
 for(const label of ['EMA 1','HMA 501','RSI 5','SMA 10 private',null]){
  assert.match(describeSharedPlans([{...plan,labels:[label]}],2),/could not verify/i);
 }
 assert.match(describeSharedPlans([{...plan,cost:'private'}],2),/could not verify/i);
});
