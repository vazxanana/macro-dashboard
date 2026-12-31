import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {groupConstraintIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Group minimums accept spoken and numeric goals and durations',()=>{
  for(const [text,minGoals,minPeriods] of [['cover at least 3 goals and 2 durations',3,2],
    ['Cover at least ONE goal and 1 duration?',1,1],['cover at least ten goals and eleven durations.',10,11],
    ['cover at least 10 goals and 11 durations',10,11]])
    assert.deepEqual(groupConstraintIntent(text),{mode:'constrainGroups',minGoals,minPeriods});
  assert.deepEqual(groupConstraintIntent('Clear group constraints!'),{mode:'clearConstraints'});
});
test('Invalid limits and chained commands do not alter constraints',()=>{
  for(const text of [null,42,'clear group constraints now','cover at least 2 goals and 1 duration then apply',
    ...['0 goals and 1 duration','eleven goals and 2 durations','11 goals and 1 duration','1 goal and 12 durations',
    '1 goal and zero durations','1 goal and twelve durations','01 goal and 1 duration'].map(x=>'cover at least '+x)])
    assert.equal(groupConstraintIntent(text),null);
});
