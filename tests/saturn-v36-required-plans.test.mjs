import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const functions=['requiredDurationPlans','sharedStudyPlan'].map(name=>source.match(new RegExp('function '+name+'\\([^)]*\\)\\{[\\s\\S]*?\\n  \\}'))[0]);
const read=runInNewContext(functions.join('\n')+'\nrequiredDurationPlans');
const a='EMA 20',b='SMA 10',c='HMA 30',d='EMA 100';
const report={shared:[d],excluded:['WMA 3'],rows:[{missing:[a,b]},{missing:[b,c]}]};
const plan=(spaces,limit,label)=>structuredClone(read(report,spaces,limit,label));
test('Required duration plans reserve mandatory edits before optimizing every tied choice',()=>{
  const spaces=[2,2],original=structuredClone(report);
  assert.deepEqual(plan(spaces,3,b),[{labels:[a,b],cost:3},{labels:[b,c],cost:3}]);
  assert.deepEqual(plan(spaces,4,b),[{labels:[a,b,c],cost:4}]);
  assert.deepEqual(plan([1,2],4,b),[{labels:[b,c],cost:3}]);
  assert.deepEqual(spaces,[2,2]);assert.deepEqual(report,original);
});
test('Required duration plans allow just the mandatory label or reuse one already shared',()=>{
  assert.deepEqual(plan([1,1],2,b),[{labels:[b],cost:2}]);
  assert.deepEqual(plan([1,1],2,d),[{labels:[a,c],cost:2}]);
  assert.deepEqual(plan([1,0],1,a),[{labels:[a],cost:1}]);
});
test('Required duration plans reject missing capacity, insufficient budget and unknown or excluded labels',()=>{
  assert.deepEqual(plan([0,1],2,b),[]);
  assert.deepEqual(plan([1,1],1,b),[]);
  assert.deepEqual(plan([1,1],2,'WMA 3'),[]);
  assert.deepEqual(plan([1,1],2,'EMA 99'),[]);
});
