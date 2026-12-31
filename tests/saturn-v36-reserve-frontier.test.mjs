import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const functions=['reserveFrontier','solveDueGoal','constrainedDueGroups','dueGroupOptions','reservedSpaces','durationCoverage','sharedStudyPlan'].map(name=>source.match(new RegExp('function '+name+'\\([^)]*\\)\\{[\\s\\S]*?\\n  \\}'))[0]);
const frontier=runInNewContext(functions.join('\n')+'\nreserveFrontier');
const chart=(ema,used=ema.length)=>({frame:'1h',families:{ema,sma:[],wma:[],hma:[]},state:{indicators:Array(used)}});
const views=[chart([10],11),chart([10],6),chart([]),chart([])];
const read=(limit,minimum=2)=>structuredClone(frontier(chart([10]),views,views.map(()=>({matches:1})),limit,minimum,1));
test('Reserve frontier retains the highest feasible reserve at each distinct minimum cost',()=>{
  assert.deepEqual(read(8),[{cost:0,reserve:0},{cost:1,reserve:5},{cost:2,reserve:10}]);
});
test('Reserve frontier stops at the budget and allows zero-cost plans',()=>{
  assert.deepEqual(read(1),[{cost:0,reserve:0},{cost:1,reserve:5}]);
  assert.deepEqual(read(0),[{cost:0,reserve:0}]);
});
test('Reserve frontier returns no points when constraints are impossible',()=>{
  assert.deepEqual(read(8,5),[]);
  assert.deepEqual(read(0,3),[]);
});
