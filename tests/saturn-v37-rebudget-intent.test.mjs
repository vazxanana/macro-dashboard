import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {replacementBudgetIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Replacement budget comparison distinguishes minimum from explicit limits',()=>{
  assert.deepEqual(replacementBudgetIntent('Compare with the minimum replacement budget?'),{mode:'minimumReplacement'});
  for(const [value,limit] of [['one addition',1],['5 additions',5],['EIGHT additions!',8],['8 additions',8]])
    assert.deepEqual(replacementBudgetIntent('compare replacements with up to '+value),{mode:'reviseReplacement',limit});
});
test('Invalid limits and chained commands do not revise a replacement budget',()=>{
  for(const input of [null,{},'compare with the minimum replacement budget and apply','compare replacements with up to 2',
    ...['0','9','nine','05','1.5','two or three'].map(value=>'compare replacements with up to '+value+' additions')])
    assert.equal(replacementBudgetIntent(input),null);
});
