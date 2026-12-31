import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function replacementBudgetGap\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const gap=runInNewContext(body+'\nreplacementBudgetGap');
test('Search returns the first feasible budget and the ranking at that exact cap',()=>{
  for(let limit=0;limit<8;limit++)for(let minimum=limit+1;minimum<=8;minimum++){
    const calls=[];
    const result=gap(limit,cap=>{calls.push(cap);return cap>=minimum?[{cap}]:[];});
    assert.deepEqual(structuredClone(result),{limit,minimum,rows:[{cap:minimum}]});
    assert.ok(calls.length<=4&&calls.every(n=>n>limit&&n<=8));
  }
});
test('No budget is suggested when every higher cap fails or the limit is exhausted',()=>{
  assert.equal(gap(0,()=>[]),null);
  assert.equal(gap(8,()=>assert.fail('unexpected ranking')),null);
});
test('Invalid limits, callbacks and rankings fail closed',()=>{
  for(const limit of [null,-1,1.5,9,'3'])assert.equal(gap(limit,()=>assert.fail('invalid limit')),null);
  assert.equal(gap(3,null),null);
  assert.equal(gap(3,()=>({length:1})),null);
});
