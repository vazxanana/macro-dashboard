import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {goalReadiness}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const ready={state:'ready',urgent:false,stepDue:false};
const completed={text:'Read notes',due:1,completed:0};
const blocked={text:'Review examples',due:3,block:'Waiting'};
const open={text:'Practice',due:11};
test('Goal readiness distinguishes the goal deadline from an actionable milestone deadline',()=>{
  assert.deepEqual(goalReadiness({},10),ready);
  assert.deepEqual(goalReadiness({due:10},10),{...ready,urgent:true});
  const goal={due:15,milestones:[completed,blocked,open]};
  const before=structuredClone(goal);
  assert.deepEqual(goalReadiness(goal,10),ready);
  assert.deepEqual(goalReadiness(goal,11),{state:'ready',urgent:true,stepDue:true});
  assert.deepEqual(goal,before);
});
test('Goal readiness suppresses overdue alerts for fully blocked or completed goals',()=>{
  assert.deepEqual(goalReadiness({due:4,milestones:[completed,blocked]},10),{...ready,state:'blocked'});
  assert.deepEqual(goalReadiness({due:4,milestones:[completed]},10),{...ready,state:'finished'});
  assert.deepEqual(goalReadiness({due:4,milestones:[completed,blocked,open]},10),{...ready,urgent:true});
});
test('Goal readiness ignores malformed milestones, noninteger dates and items beyond the journal limit',()=>{
  const invalid=[null,{},...['','  ','a\nb','x'.repeat(161),123].map(text=>({text,due:1,block:'waiting'}))];
  assert.deepEqual(goalReadiness({due:'1',milestones:invalid},10),ready);
  assert.deepEqual(goalReadiness({milestones:[...invalid,{...open,due:1.5}]},10),ready);
  assert.deepEqual(goalReadiness({milestones:[...invalid,...Array(15).fill(completed),open]},12),{...ready,state:'finished'});
  assert.deepEqual(goalReadiness({milestones:[{...open,due:3,completed:'yesterday'}]},12),{...ready,urgent:true,stepDue:true});
});
