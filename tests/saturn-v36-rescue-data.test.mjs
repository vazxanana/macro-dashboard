import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const functions=['groupRescue','constrainedDueGroups','dueGroupOptions','reservedSpaces','durationCoverage','sharedStudyPlan'].map(name=>source.match(new RegExp('function '+name+'\\([^)]*\\)\\{[\\s\\S]*?\\n  \\}'))[0]);
const rescue=runInNewContext(functions.join('\n')+'\ngroupRescue');
const chart=ema=>({frame:'1h',families:{ema,sma:[],wma:[],hma:[]},state:{indicators:ema}});
const views=[chart([10,20]),chart([10]),chart([]),chart([])];
const read=(size,limit,minGoals=2,minPeriods=2)=>structuredClone(rescue(chart([10,20,30]),views,views.map(()=>({matches:1})),size,limit,{minGoals,minPeriods}));
test('Rescue returns only minimal tradeoffs, cheapest extra budget first',()=>{
  assert.deepEqual(read(4,1),[
    {size:2,limit:1,extra:0,delta:2},
    {size:3,limit:3,extra:2,delta:1},
    {size:4,limit:5,extra:4,delta:0}
  ]);
  assert.deepEqual(read(4,4),[{size:3,limit:4,extra:0,delta:1},{size:4,limit:5,extra:1,delta:0}]);
});
test('Rescue increases group size for goals and discards dominated options',()=>{
  assert.deepEqual(read(2,1,3),[{size:3,limit:3,extra:2,delta:1}]);
});
test('Rescue skips already feasible, impossible or invalid requests',()=>{
  assert.deepEqual(read(3,3),[]);
  assert.deepEqual(read(4,2,4,3),[]);
  assert.deepEqual(read(2,1,5),[]);
  assert.deepEqual(read(2,-1),[]);
});
