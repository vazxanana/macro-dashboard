import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {recipeIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Route routine slots support saving, forgetting, local previews and local comparisons',()=>{
 for(let slot=1;slot<=4;slot++){
  assert.deepEqual(recipeIntent('save route as routine '+slot),{action:'save',slot});
  assert.deepEqual(recipeIntent('forget route routine '+slot),{action:'forget',slot});
  for(const action of ['preview','compare'])assert.deepEqual(recipeIntent(action+' routine '+slot+' here'),{action,slot});
 }
 assert.deepEqual(recipeIntent('  Review route routines. '),{action:'review',slot:0});
});
test('Routine slots reject out-of-range, fractional and ambiguous identifiers',()=>{
 for(const value of ['0','-1','5','01','2.5','one','']){
  assert.equal(recipeIntent('save route as routine '+value),null);
  assert.equal(recipeIntent('forget route routine '+value),null);
  assert.equal(recipeIntent('preview routine '+value+' here'),null);
  assert.equal(recipeIntent('compare routine '+value+' here'),null);
 }
});
test('Route routine actions reject extra instructions and incomplete local requests',()=>{
 for(const text of [null,{},123,'preview routine 1','compare routine 2','review routines now','forget route routine 1 here',
  'save routine 1','save route as routine 1 then run','do not forget route routine 3','forget route routine 3 and 4',
  'compare routine 1 here then apply','preview routine 1 here and run'])
  assert.equal(recipeIntent(text),null);
});
