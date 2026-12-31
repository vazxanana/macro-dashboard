import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {spaceOfferIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Chart goal suggestion preferences are distinct from individual responses',()=>{
  assert.deepEqual(spaceOfferIntent('Suggest my usual chart goals.'),{mode:'autoSpace'});
  assert.deepEqual(spaceOfferIntent('STOP suggesting my usual chart goals!'),{mode:'stopSpace'});
  assert.deepEqual(spaceOfferIntent('preview suggested chart goal'),{mode:'acceptSpace'});
  assert.deepEqual(spaceOfferIntent('Skip suggested chart goal?'),{mode:'skipSpace'});
});
test('Chart goal suggestions reject negated, incomplete and chained commands',()=>{
  for(const input of [null,{},'','do not suggest my usual chart goals','stop suggesting my usual goals',
    'preview suggested chart goal then apply','skip suggested chart goal and stop suggesting my usual chart goals'])
    assert.equal(spaceOfferIntent(input),null);
});
