import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {recoverOutcomeIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Chart goal recovery accepts spoken and numeric addition limits',()=>{
  for(const [value,limit] of [['one addition',1],['3 additions',3],['EIGHT additions!',8],['8 additions.',8]])
    assert.deepEqual(recoverOutcomeIntent('Recover my chart goal with up to '+value),{mode:'recoverOutcome',limit});
});
test('Recovery rejects repair, invalid budgets and additional instructions',()=>{
  for(const text of [null,{},'repair my chart goal with up to 3 additions','recover my chart goal',
    'recover my chart goal with up to 2 additions then apply',
    ...['0','9','nine','04','1.5','one or two'].map(value=>'recover my chart goal with up to '+value+' additions')])
    assert.equal(recoverOutcomeIntent(text),null);
});
