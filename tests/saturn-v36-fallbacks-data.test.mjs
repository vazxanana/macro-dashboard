import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const functions=['solveFallbacks','dueGroupOptions','reservedSpaces','durationCoverage','sharedStudyPlan'].map(name=>source.match(new RegExp('function '+name+'\\([^)]*\\)\\{[\\s\\S]*?\\n  \\}'))[0]);
const solve=runInNewContext(functions.join('\n')+'\nsolveFallbacks');
const chart=ema=>({frame:'1h',families:{ema,sma:[],wma:[],hma:[]},state:{indicators:ema}});
const read=(views,goals,limit,minGoals,minPeriods)=>structuredClone(solve(chart([10,20,30]),views.map(chart),goals.map(matches=>({matches})),limit,minGoals,minPeriods));
test('Fallbacks keep one minimum each within the original budget',()=>{
  assert.deepEqual(read([[10,20],[10,20],[10]],[1,1,5],0,6,2),{
    byGoals:{indices:[0,1,2],count:1,goals:7,cost:0},
    byPeriods:{indices:[0,1],count:2,goals:2,cost:0}
  });
});
test('Fallbacks minimize edits before secondary coverage and use the cheapest qualifying plan',()=>{
  assert.deepEqual(read([[10,20],[10,20],[10]],[1,1,5],1,2,1),{
    byGoals:{indices:[0,1],count:2,goals:2,cost:0},
    byPeriods:{indices:[0,1,2],count:1,goals:7,cost:0}
  });
});
test('Missing fallback options return null independently',()=>{
  const views=[[10],[10]],goals=[1,1];
  assert.equal(read(views,goals,1,3,1).byGoals,null);
  assert.equal(read(views,goals,1,2,2).byPeriods,null);
  assert.deepEqual(read(views,goals,1,3,2),{byGoals:null,byPeriods:null});
});
