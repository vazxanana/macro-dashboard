import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeGroupDrift}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const stops=[{market:'xau',frame:'1h'},{market:'xag',frame:'30m'},{market:'xau',frame:'4h'}];
const diff={changed:[2,1],retained:1,previous:3,current:2,before:4,after:2};
test('Group changes describe affected chart intervals and retained leaders',()=>{
 const reply=describeGroupDrift(diff,stops);
 assert.match(reply,/changed charts, gold 4h, silver 30m.*1 of 3 previous leaders.*current leaders, 2.*common periods before, 4.*now, 2/i);
 assert.doesNotMatch(reply,/gold 1h/i);
});
test('Group changes handle unchanged charts and missing leaders',()=>{
 const empty={changed:[],retained:0,previous:0,current:0,before:0,after:0};
 assert.match(describeGroupDrift(empty,stops),/no chart changes detected.*no previous leaders.*current leaders, 0/i);
});
test('Group changes reject duplicate or invalid indices, counts and chart metadata',()=>{
 for(const patch of [{changed:[0,0]},{changed:[3]},{retained:3},{previous:0},{current:-1},{after:'private'},{before:0.5}]){
  assert.match(describeGroupDrift({...diff,...patch},stops),/could not verify/i);
 }
 assert.match(describeGroupDrift(diff,[...stops.slice(0,2),{market:'private',frame:'1h'}]),/could not verify/i);
});
