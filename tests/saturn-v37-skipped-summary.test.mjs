import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeSkippedVisits}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Skipped visits preserve the order and show the original skip allowance',()=>{
  const text=describeSkippedVisits(Object.freeze(['xag','xau']),3);
  assert.match(text,/Skipped Silver, Gold.*2 of 3 allowed market skips/);
  assert.doesNotMatch(text,/edit|added|applied/i);
  assert.match(describeSkippedVisits(['xau'],1),/1 of 1 allowed market skip\./);
});
test('Invalid limits, duplicates and excessive skips have no summary',()=>{
  for(const limit of [0,1.5,4,'2',null])assert.equal(describeSkippedVisits(['xau'],limit),'');
  for(const markets of [null,[],['xau','xau'],['xau','xag','eurusd'],['private'],['constructor'],[['xau']],Array(1)]){
    assert.equal(describeSkippedVisits(markets,2),'');
  }
});
