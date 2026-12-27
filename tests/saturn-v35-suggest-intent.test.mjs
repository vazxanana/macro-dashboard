import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {frameSuggestionIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Interval preferences map to distinct suggestion modes',()=>{
 for(const mode of ['faster','slower','closest'])assert.deepEqual(frameSuggestionIntent('Choose '+mode+' intervals.'),{mode});
});
test('Comparison and explicit acceptance are distinct after speech normalization',()=>{
 assert.deepEqual(frameSuggestionIntent('  Compare  interval choices? '),{mode:'compare'});
 assert.deepEqual(frameSuggestionIntent('Use suggested intervals!'),{mode:'accept'});
});
test('Interval requests reject partial commands, unrelated tails and quoted instructions',()=>{
 for(const text of [null,{},42,'','choose faster','choose closest intervals and apply','choose finer intervals',
  'compare interval choices then confirm','please use suggested intervals','do not use suggested intervals',
  'use suggested intervals for gold','use suggested intervals. Continue route','"use suggested intervals"'])
  assert.equal(frameSuggestionIntent(text),null);
});
