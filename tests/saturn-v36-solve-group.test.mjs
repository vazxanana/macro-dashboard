import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const functions=['solveDueGoal','constrainedDueGroups','dueGroupOptions','reservedSpaces','durationCoverage','sharedStudyPlan'].map(name=>source.match(new RegExp('function '+name+'\\([^)]*\\)\\{[\\s\\S]*?\\n  \\}'))[0]);
const solve=runInNewContext(functions.join('\n')+'\nsolveDueGoal');
const chart=ema=>({frame:'1h',families:{ema,sma:[],wma:[],hma:[]},state:{indicators:ema}});
const read=(views,goals,limit,minGoals,minPeriods)=>structuredClone(solve(chart([10,20,30]),views.map(chart),goals.map(matches=>({matches})),limit,minGoals,minPeriods));
test('Solver reports minimum over budget and null for unreachable goals',()=>{
  const views=[[10,20],[10],[]];
  assert.deepEqual(read(views,[1,1,1],2,3,2),{groups:[],minimum:3});
  assert.deepEqual(read(views,[1,1,1],8,4,2),{groups:[],minimum:null});
  assert.deepEqual(read([[],[],[]],[1,1,1],8,3,3),{groups:[],minimum:null});
});
test('Solver prioritizes low edits then more goals across sizes',()=>{
  assert.deepEqual(read([[10,20],[10,20],[10],[]],[1,1,1,10],8,2,1),{
    groups:[{indices:[0,1,2],count:1,goals:3,cost:0}],minimum:0
  });
});
test('Solver retains all tied groups and prefers more shared durations at equal cost and goals',()=>{
  assert.deepEqual(read([[10,20],[10,20],[10,20],[10,20],[10,20],[10]],[1,1,1,1,1,1],0,4,1),{
    groups:[[0,1,2,3],[0,1,2,4],[0,1,3,4],[0,2,3,4],[1,2,3,4]].map(indices=>({indices,count:2,goals:4,cost:0})),minimum:0
  });
});
test('Solver breaks remaining ties with fewer charts',()=>{
  assert.deepEqual(read([[10],[10],[20],[20],[20]],[2,1,1,1,1],0,3,1),{
    groups:[{indices:[0,1],count:1,goals:3,cost:0}],minimum:0
  });
});
