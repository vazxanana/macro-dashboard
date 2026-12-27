import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const functions=['bestDueGroups','dueGroupOptions','reservedSpaces','rankDueGroups','durationCoverage','sharedStudyPlan'].map(name=>source.match(new RegExp('function '+name+'\\([^)]*\\)\\{[\\s\\S]*?\\n  \\}'))[0]);
const read=runInNewContext(functions.join('\n')+'\nbestDueGroups');
const chart=(ema,frame='1h',used=ema.length)=>({frame,families:{ema,sma:[],hma:[],wma:[]},state:{indicators:Array(used)}});
const rank=(views,counts,size=2,limit=1)=>structuredClone(read(chart([10,20]),views,counts.map(matches=>({matches})),size,limit));
const full=chart([10,20]),half=chart([20],'30m');
test('Group coverage compares elapsed durations and honors capacity before goals',()=>{
  assert.deepEqual(rank([full,half,chart([10],'1h',11)],[1,1,9]),[{indices:[0,1],count:2,goals:2,cost:1}]);
});
test('Group ranking prefers linked goals then lower cost and preserves all ties',()=>{
  assert.deepEqual(rank([full,full,half],[1,1,3]),[
    {indices:[0,2],count:2,goals:4,cost:1},{indices:[1,2],count:2,goals:4,cost:1}
  ]);
  assert.deepEqual(rank([full,full,half],[1,1,1]),[{indices:[0,1],count:2,goals:2,cost:0}]);
  assert.equal(rank(Array(10).fill(full),Array(10).fill(1),4).length,210);
});
test('Groups require exact size and nonzero coverage',()=>{
  assert.deepEqual(rank([chart([]),chart([])],[1,1]),[]);
  assert.deepEqual(rank([full,half],[1,2],3),[]);
  assert.deepEqual(rank([full,half],[1,2],2,0),[{indices:[0,1],count:1,goals:3,cost:0}]);
});
