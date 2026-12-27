import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeGoalReturn}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const origin={market:'xau',frame:'1h'},destination={market:'xag',frame:'30m'};
test('Goal return summary distinguishes ready navigation from changed studies requiring confirmation',()=>{
 assert.match(describeGoalReturn(origin,destination,'ready'),/starting chart, gold 1h.*goal chart, silver 30m.*return from goal chart/i);
 assert.match(describeGoalReturn(origin,destination,'changed'),/gold 1h.*silver 30m.*studies changed.*will not undo.*confirm goal return.*within 30 seconds/i);
});
test('Goal return summary handles other charts and a completed return without prompting navigation',()=>{
 assert.match(describeGoalReturn(origin,destination,'away'),/gold 1h.*revisit silver 30m first/i);
 assert.match(describeGoalReturn(origin,destination,'home'),/gold 1h.*silver 30m.*already at the starting chart/i);
});
test('Goal return summary never echoes unknown values or offers unverified navigation',()=>{
 const bad={market:'private',frame:'private'};
 for(const args of [[origin,bad,'ready'],[bad,destination,'changed'],[null,destination,'home'],[origin,destination,'private']]){
  assert.doesNotMatch(describeGoalReturn(...args),/private|return from goal chart|confirm goal return/i);
 }
});
