import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeDurationBudgets}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const point=(cost,count,choices)=>({limit:cost,cost,count,choices});
test('Duration budget summary distinguishes newly shared durations from the available plan count',()=>{
 const reply=describeDurationBudgets([point(1,1,3),point(4,2,1)]);
 assert.match(reply,/1 addition gives 1 new common duration, 3 equally good plans.*4 additions give 2 new common durations, one best plan/i);
 assert.match(reply,/eight additions.*no further gain/i);
});
test('Duration budget summary handles no solution and a gain at the highest budget',()=>{
 assert.match(describeDurationBudgets([]),/no new common durations fit/i);
 const reply=describeDurationBudgets([point(8,3,2)]);
 assert.match(reply,/8 additions give 3 new common durations, 2 equally good plans/i);
 assert.doesNotMatch(reply,/no further gain/i);
});
test('Duration budget summary rejects unsupported or untrusted breakpoints',()=>{
 for(const rows of [[point(9,3,1)],[point(2,1,'private')],[point(2,1,1),point(1,2,1)]]){
  assert.match(describeDurationBudgets(rows),/could not verify/i);
 }
});
