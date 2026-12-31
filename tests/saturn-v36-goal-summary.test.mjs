import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeGoalChoices}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const row={slot:3,matches:2,urgent:1,plan:{cost:1,tolerance:2.5}};
test('Goal choices report counts, costs and tolerance in ranked order',()=>{
 const summary=describeGoalChoices([row,{slot:1,matches:1,urgent:0,plan:{cost:0,tolerance:0}}]);
 assert.match(summary,/routine 3 matches 2 goals, 1 due\. 1 addition at 2\.5% tolerance\. routine 1 matches 1 goal, 0 due\. 0 additions at 0% tolerance/i);
 assert.match(summary,/visits do not mark goals complete/i);
});
test('Goal choices omit names and reject untrusted data in numeric fields',()=>{
 const secret='private goal';
 const clean=describeGoalChoices([row]);
 assert.equal(describeGoalChoices([{...row,name:secret,plan:{...row.plan,title:secret}},{...row,slot:secret},{...row,matches:secret},{...row,urgent:secret},{...row,plan:{cost:secret,tolerance:0}},{...row,plan:{cost:1,tolerance:secret}}]),clean);
});
test('Goal choices handle empty results and zero matches',()=>{
 assert.match(describeGoalChoices([]),/no priced routines.*do not mark goals complete/i);
 assert.match(describeGoalChoices([{...row,matches:0,urgent:0}]),/matches 0 goals, 0 due/i);
});
