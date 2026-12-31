import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {duePriorityIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Comparing group priorities leaves the choice open',()=>{
 assert.deepEqual(duePriorityIntent('Compare group priorities?'),{mode:'groupTradeoff'});
});
test('Due priorities distinguish goal coverage, fewer edits and shared durations',()=>{
 for(const [choice,priority] of [['goal coverage','goals'],['fewer edits','edits'],['shared durations','coverage']])
  assert.deepEqual(duePriorityIntent('PRIORITIZE '+choice+'!'),{mode:'groupPriority',priority});
});
test('Priority requests reject incomplete, negated and chained choices',()=>{
 for(const text of [null,{},42,'','compare priorities','prioritize goals','do not prioritize fewer edits',
  'prioritize goal coverage and fewer edits','compare group priorities then apply','prioritize shared durations now'])
  assert.equal(duePriorityIntent(text),null);
});
