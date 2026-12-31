import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {recommendIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Routine suggestions separate opting in, opting out and dismissing one suggestion',()=>{
 assert.deepEqual(recommendIntent('Suggest routines automatically.'),{action:'enable',slot:0});
 assert.deepEqual(recommendIntent('stop suggesting routines'),{action:'disable',slot:0});
 assert.deepEqual(recommendIntent('skip this suggestion'),{action:'dismiss',slot:0});
});
test('Asking for the best routine and previewing a suggestion are distinct requests',()=>{
 assert.deepEqual(recommendIntent('  Which routine  fits here? '),{action:'rank',slot:0});
 assert.deepEqual(recommendIntent('preview suggested routine'),{action:'suggested',slot:0});
});
test('Routine suggestions reject unrelated, chained and negated instructions',()=>{
 for(const text of [null,{},123,'','constructor','__proto__','do not suggest routines automatically',
  'stop suggesting routines and preview','which routine fits here then apply','preview suggested routine 1',
  'skip this suggestion and run','suggest routines','preview routine 1 here'])
  assert.equal(recommendIntent(text),null);
});
