import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeRoutineCosts}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const adapted={targets:[{market:'xau',frame:'1h'},{market:'xag',frame:'30m'}],limit:2,tolerance:0};
const row={slot:3,adapted,plan:{cost:1,counts:[0,1],tolerance:2.5},minimum:0};
test('Routine pricing distinguishes chosen tolerance, total cost and per-chart additions',()=>{
 const reply=describeRoutineCosts([row]);
 assert.match(reply,/routine 3.*1 addition at 2\.5% tolerance.*gold 1h, 0 additions.*silver 30m, 1 addition.*budget, 2 additions/i);
 assert.doesNotMatch(reply,/short by|blocked/i);
});
test('Routine pricing lists shortfalls and blocked options without inventing per-chart costs',()=>{
 const reply=describeRoutineCosts([{...row,plan:null,minimum:3},{...row,slot:1,plan:null,minimum:null}]);
 assert.match(reply,/routine 3.*minimum, 3 additions.*budget, 2 additions.*short by 1 addition\. routine 1\. blocked/i);
 assert.doesNotMatch(reply,/gold|silver|null|undefined/i);
});
test('Routine pricing retains zero-edit options and handles no routines',()=>{
 assert.match(describeRoutineCosts([{...row,plan:{cost:0,counts:[0,0],tolerance:0}}]),/0 additions at 0% tolerance.*silver 30m, 0 additions/i);
 assert.match(describeRoutineCosts([]),/no routines/i);
});
