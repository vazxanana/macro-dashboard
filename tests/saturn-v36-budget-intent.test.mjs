import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {durationBudgetIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Comparing duration budgets is distinct from previewing a budget of 1 through 8',()=>{
 assert.deepEqual(durationBudgetIntent('COMPARE STUDY DURATION BUDGETS?'),{mode:'budgets'});
 for(let limit=1;limit<=8;limit++)assert.deepEqual(durationBudgetIntent('Preview duration budget '+limit+'.'),{mode:'budgetPick',limit});
 for(const invalid of ['0','9','02','1.5','-1'])assert.equal(durationBudgetIntent('preview duration budget '+invalid),null);
});
test('Duration minimums accept one through eleven including singular phrasing',()=>{
 for(let count=1;count<=11;count++)assert.deepEqual(durationBudgetIntent('Share at least '+count+' more '+(count===1?'duration':'durations')+'!'),{mode:'minimum',count});
 for(const invalid of ['0','12','02','1.5','-1'])assert.equal(durationBudgetIntent('share at least '+invalid+' more durations'),null);
});
test('Duration budget commands reject incomplete, negated and chained requests',()=>{
 for(const text of [null,{},42,'','compare duration budgets','share at least 2 durations','do not compare study duration budgets',
  'preview duration budget 3 then apply','compare study duration budgets and choose','share at least 1 more duration now'])
  assert.equal(durationBudgetIntent(text),null);
});
