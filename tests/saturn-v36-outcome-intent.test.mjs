import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {dueOutcomeIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Chart goal verification and limited repair are separate requests',()=>{
  assert.deepEqual(dueOutcomeIntent('Verify my chart goal?'),{mode:'verifyOutcome'});
  for(const [value,limit] of [['one addition',1],['3 additions',3],['EIGHT additions!',8],['8 additions.',8]])
    assert.deepEqual(dueOutcomeIntent('repair my chart goal with up to '+value),{mode:'repairOutcome',limit});
});
test('Chart goal repair rejects omitted or invalid limits and chained actions',()=>{
  for(const text of [null,{},'verify my chart goal and repair','repair my chart goal','repair my chart goal with up to 2 additions then apply',
    ...['0','9','nine','04','1.5','one or two'].map(value=>'repair my chart goal with up to '+value+' additions')])
    assert.equal(dueOutcomeIntent(text),null);
});
