import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {solveFallbackIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Due fallback requests preserve the selected minimum',()=>{
  assert.deepEqual(solveFallbackIntent('Keep the goal minimum.'),{mode:'keepGoals'});
  assert.deepEqual(solveFallbackIntent('KEEP the duration minimum?'),{mode:'keepPeriods'});
});
test('Raising the addition limit accepts words and digits',()=>{
  for(const [value,limit] of [['one addition',1],['4 additions',4],['eight additions',8],['8 additions!',8]])
    assert.deepEqual(solveFallbackIntent('raise the limit to '+value),{mode:'raiseLimit',limit});
});
test('Invalid limits and chained actions are rejected',()=>{
  for(const text of [null,{},'keep the goal minimum and apply','keep the duration minimum now','raise the limit to 3',
    ...['0','9','nine','04','1.5','four or five'].map(value=>'raise the limit to '+value+' additions')])
    assert.equal(solveFallbackIntent(text),null);
});
