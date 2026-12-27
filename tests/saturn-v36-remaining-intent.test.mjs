import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {remainingIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const resume='continue remaining goal charts with up to ';
test('Reviewing goal chart coverage does not request continuation',()=>{
 assert.deepEqual(remainingIntent('  Review goal  chart coverage? '),{review:true});
});
test('Continuing remaining goal charts requires a budget of zero through eight additions',()=>{
 for(let limit=0;limit<=8;limit++)assert.deepEqual(remainingIntent(resume+limit+(limit===1?' addition':' additions')),{limit});
 for(const bad of ['9','02','-1','2.5','10','two'])assert.equal(remainingIntent(resume+bad+' additions'),null);
});
test('Remaining goal chart commands reject incomplete, negated and chained instructions',()=>{
 for(const bad of [null,{},123,'review goal coverage','continue remaining goal charts','do not review goal chart coverage',
  'review goal chart coverage then apply',resume+'2 additions and run','continue goal charts with up to 3 additions'])
  assert.equal(remainingIntent(bad),null);
});
