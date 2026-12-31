import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function describeGoalInterruption\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const help=runInNewContext(body+'\ndescribeGoalInterruption');
test('Interruption gives a recovery command using the remaining budget',()=>{
  const text=help({spent:3,remaining:5,allowed:2},false);
  assert.match(text,/“recover my chart goal with up to 5 additions”/);
  assert.doesNotMatch(text,/preview route reversal/);
  assert.match(help({spent:3,remaining:1,allowed:1},true),/“recover my chart goal with up to 1 addition”.*“preview route reversal”/);
});
test('Exhausted budgets suppress recovery while retaining verified reversal guidance',()=>{
  const text=help({spent:5,remaining:0,allowed:0},true);
  assert.match(text,/exhausted.*“preview route reversal”/);
  assert.doesNotMatch(text,/recover my chart goal/);
});
test('Unverified budgets and undo flags offer no commands',()=>{
  for(const invalid of [null,{spent:4,remaining:5,allowed:1},{spent:1,remaining:2,allowed:3}])
    assert.doesNotMatch(help(invalid,'true'),/recover my chart goal|preview route reversal/);
});
