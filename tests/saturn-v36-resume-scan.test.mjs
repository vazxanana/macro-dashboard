import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {resumeScanIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Routine scan recovery distinguishes retry, skip and return actions',()=>{
 assert.equal(resumeScanIntent('retry routine comparison'),'retry');
 assert.equal(resumeScanIntent('skip unavailable routines'),'skip');
 assert.equal(resumeScanIntent('return to comparison source'),'return');
});
test('Routine scan recovery accepts speech casing, punctuation and extra whitespace',()=>{
 assert.equal(resumeScanIntent('  Retry   routine comparison! '),'retry');
 assert.equal(resumeScanIntent('Skip unavailable routines.'),'skip');
 assert.equal(resumeScanIntent('RETURN TO COMPARISON SOURCE?'),'return');
});
test('Routine scan recovery rejects incomplete, negated and chained actions',()=>{
 for(const text of [null,{},123,'','retry','return to source','skip unavailable routine','do not retry routine comparison',
  'skip unavailable routines then run','retry routine comparison and apply','return to comparison source now'])
  assert.equal(resumeScanIntent(text),null);
});
