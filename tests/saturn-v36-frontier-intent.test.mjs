import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {frontierIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Combination budget comparison supports an optional required routine',()=>{
 assert.deepEqual(frontierIntent('Compare combination budgets?'),{minimum:0,required:[]});
 assert.deepEqual(frontierIntent('compare combination budgets keeping routine 1'),{minimum:0,required:[1]});
});
test('Minimum previews distinguish requested routine count from required slot',()=>{
 for(let minimum=2;minimum<=4;minimum++){
  const q='preview minimum for '+minimum+' routines';
  assert.deepEqual(frontierIntent(q),{minimum,required:[]});
  for(let slot=1;slot<=4;slot++)assert.deepEqual(frontierIntent(q+' keeping routine '+slot),{minimum,required:[slot]});
 }
});
test('Combination budget requests reject invalid counts, extra commands and multiple required slots',()=>{
 for(const count of ['0','1','5','02','2.5'])assert.equal(frontierIntent('preview minimum for '+count+' routines'),null);
 for(const tail of ['routine 0','routine 5','routine 02','routines 1 and 2','routine 1 then run'])
  assert.equal(frontierIntent('compare combination budgets keeping '+tail),null);
 for(const text of [null,{},'preview minimum for 3','compare combination budgets and apply','please preview minimum for 2 routines'])
  assert.equal(frontierIntent(text),null);
});
