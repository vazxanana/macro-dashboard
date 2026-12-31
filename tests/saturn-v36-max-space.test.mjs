import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const functions=['maximumDueReserve','solveDueGoal','constrainedDueGroups','dueGroupOptions','reservedSpaces','durationCoverage','sharedStudyPlan'].map(name=>source.match(new RegExp('function '+name+'\\([^)]*\\)\\{[\\s\\S]*?\\n  \\}'))[0]);
const search=runInNewContext(functions.join('\n')+'\nmaximumDueReserve');
const chart=(ema,used=ema.length)=>({frame:'1h',families:{ema,sma:[],wma:[],hma:[]},state:{indicators:Array(used)}});
const run=(used,limit=1,ceiling)=>structuredClone(search(chart([10,20]),[chart([10,20]),chart([10],used)],[{matches:1},{matches:1}],limit,2,2,ceiling));
test('Maximum reserve accounts for the slot needed for each addition',()=>{
  assert.deepEqual(run(4),{reserve:6,result:{groups:[{indices:[0,1],count:2,goals:2,cost:1}],minimum:1}});
  assert.equal(run(10).reserve,0);
});
test('Maximum reserve honors ceilings including zero',()=>{
  assert.equal(run(1,1,4).reserve,4);
  assert.equal(run(1,1,0).reserve,0);
});
test('Maximum reserve rejects infeasible work and invalid ceilings',()=>{
  assert.equal(run(11),null);
  assert.equal(run(1,0),null);
  for(const ceiling of [-1,11,1.5,null,'3'])assert.equal(run(1,1,ceiling),null);
});
