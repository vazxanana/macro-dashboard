import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeDueSolution}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const group={indices:[0,1],count:3,goals:4,cost:1};
test('Due solution summary identifies minimum additions and supported group sizes without implying approval',()=>{
 const reply=describeDueSolution({groups:[group,{...group,indices:[1,2,3]}],minimum:1},4);
 assert.match(reply,/2 or 3 charts.*minimum needed, 1 addition within a budget of 4 additions/i);
 assert.doesNotMatch(reply,/approved|applied/i);
 assert.match(describeDueSolution({groups:[{...group,cost:0}],minimum:0},1),/minimum needed, 0 additions/i);
});
test('Due solution summary separates insufficient budget from no feasible solution',()=>{
 assert.match(describeDueSolution({groups:[],minimum:5},3),/at least 5 additions.*short by 2 additions/i);
 assert.match(describeDueSolution({groups:[],minimum:null},8),/no group of 2 to 4 charts.*within 8 additions/i);
});
test('Due solution summary rejects invalid limits, costs and indices',()=>{
 for(const patch of [{indices:[0]},{indices:[0,0]},{indices:[1,10]},{cost:2},{count:'private'}]){
  assert.match(describeDueSolution({groups:[{...group,...patch}],minimum:1},3),/could not verify/i);
 }
 for(const limit of [0,9,'2'])assert.match(describeDueSolution({groups:[group],minimum:1},limit),/could not verify/i);
});
