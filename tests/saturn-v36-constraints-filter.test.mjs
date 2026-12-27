import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function constrainedDueGroups\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const filter=runInNewContext(body+'\nconstrainedDueGroups');
const options=Object.freeze([
  {indices:[0,1],goals:8,count:2,cost:0},
  {indices:[0,2],goals:5,count:4,cost:1},
  {indices:[1,2],goals:4,count:6,cost:2}
]);
test('Both constraints are inclusive and preserve option order',()=>{
  assert.deepEqual(structuredClone(filter(options,4,4)),{matches:options.slice(1),goalsAtPeriods:5,periodsAtGoals:6});
  assert.equal(filter(options,0,0).matches.length,3);
});
test('Independent maxima explain conflicting or impossible constraints',()=>{
  assert.deepEqual(structuredClone(filter(options,6,4)),{matches:[],goalsAtPeriods:5,periodsAtGoals:2});
  for(const list of [options,[]])assert.deepEqual(structuredClone(filter(list,9,7)),{matches:[],goalsAtPeriods:0,periodsAtGoals:0});
});
test('Invalid options or thresholds cannot produce recommendations',()=>{
  for(const invalid of [{indices:[0,0]},{indices:[0,10]},{count:0},{goals:1.5},{cost:9}])
    assert.equal(filter([{...options[0],...invalid}],1,1),null);
  for(const args of [[null,1,1],[options,-1,2],[options,1,NaN],[options,1,'2']])assert.equal(filter(...args),null);
});
