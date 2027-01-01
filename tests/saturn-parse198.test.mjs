import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const toggle=tasks.chartSavedFollowup,correct=tasks.chartSavedCorrection;
const labels=value=>({field:'labels',value});
test('an indicator reference can toggle labels in either word order',()=>{
 for(const text of ['turn its labels off','turn off its labels','switch its labels off',
   'switch off its labels','hide its labels','Saturn, could you please hide its labels?'])
  assert.deepEqual(toggle(text),[labels(false)],text);
 for(const text of ['turn its labels on','switch its labels on','switch on its labels','show its labels'])
  assert.deepEqual(toggle(text),[labels(true)],text);
});
test('explicit switches and numeric input corrections keep their order and types',()=>{
 assert.deepEqual(toggle('change length to 20 and turn its labels off'),
  [{field:'length',value:20},labels(false)]);
 assert.deepEqual(toggle('turn its labels on, set multiplier to two point five and disable its input Gate'),
  [labels(true),{field:'multiplier',value:2.5},{field:'gate',value:false}]);
 assert.deepEqual(toggle('switch on input "Use filter"'),[{field:'use filter',value:true}]);
 assert.deepEqual(toggle('turn its input Show Labels off'),[{field:'show labels',value:false}]);
});
test('unscoped chart visibility, trade instructions and malformed switches are not indicator edits',()=>{
 for(const text of ['hide labels','hide the labels','turn labels off','turn it off','turn off the chart',
  'turn its orders off','turn off its input risk','enable its input buy','hide its labels and close 2 trades',
  'turn its labels on and hide its labels','turn off its labels on','hide its labels?','turn its labels off then sell',
  'turn its labels on and add EMA 20','set length to 20 and switch to 4h','switch its labels on if price rises'])
  assert.equal(toggle(text),null,text);
});
test('a short correction returns one typed value without choosing a target',()=>{
 for(const [text,value] of [['make that 20',20],['actually 20',20],['make it twenty',20],['no, 20 instead',20],
  ['Saturn, make that one hundred and five.',105],['actually, minus zero point five',-.5],['make it .25',.25],
  ['make it zero',0],['actually off',false],['make that true',true],['no, on instead',true],
  ['Can you make that two point zero five?',2.05]]){
  assert.deepEqual(correct(text),{value},text);
  assert.equal(toggle(text),null,text);
 }
});
test('bare replies and mixed corrections never choose a saved indicator setting',()=>{
 for(const text of [null,{},'20','on','off','twenty','actually','make that 1e999','make it 2.5%','make it 0.5 lots',
  'no, 20 instead then sell','actually open Gold','make it 20 and multiplier to 3','actually 20 and 30',
  'make it 12 if it falls','make that twenty?','actually two point thirty','no, cancel all orders','make it 20\n'])
  assert.equal(correct(text),null,String(text));
});
