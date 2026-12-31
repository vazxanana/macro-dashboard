import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {coverageIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Due chart comparison stays separate from opening the biggest gap',()=>{
 assert.deepEqual(coverageIntent('Compare my due charts with this setup?'),{mode:'coverage'});
 assert.deepEqual(coverageIntent('OPEN THE BIGGEST STUDY GAP!'),{mode:'gap'});
});
test('Study gap selections accept one-based numbers from 1 through 10',()=>{
 for(let n=1;n<=10;n++)assert.deepEqual(coverageIntent('Open study gap '+n+'.'),{mode:'gapChoice',index:n-1});
 for(const n of ['0','11','02','1.5','two'])assert.equal(coverageIntent('open study gap '+n),null);
});
test('Due chart comparison rejects ambiguous, negated and chained commands',()=>{
 for(const text of [null,{},42,'','open study gap','compare my charts with this setup','do not open the biggest study gap',
  'compare my due charts with this setup then apply','open study gap 2 and 3','open the biggest study gap now'])
  assert.equal(coverageIntent(text),null);
});
