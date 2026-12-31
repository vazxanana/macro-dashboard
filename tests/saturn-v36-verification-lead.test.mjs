import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function goalVerificationLead\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const lead=runInNewContext(body+'\ngoalVerificationLead');
const result={goals:4,shared:1,missingGoals:0,missingPeriods:0,met:true};
test('Verified speech includes both counts without private labels',()=>{
  assert.equal(lead({...result,name:'private'}),'Approved and verified, 4 eligible goals and 1 shared duration.');
});
test('Shortfalls report only missing amounts',()=>{
  const short={...result,met:false};
  assert.match(lead({...short,missingGoals:1}),/short by 1 eligible goal\.$/);
  assert.match(lead({...short,missingPeriods:2}),/short by 2 shared durations\.$/);
  assert.match(lead({...short,missingGoals:2,missingPeriods:1}),/short by 2 eligible goals and 1 shared duration\.$/);
});
test('Invalid or contradictory outcomes cannot produce spoken claims',()=>{
  assert.equal(lead(null),null);
  for(const change of [{met:false},{met:1},{shared:12},{goals:-1},{goals:'4'},{missingGoals:1},{missingPeriods:0.5}])
    assert.equal(lead({...result,...change}),null);
});
