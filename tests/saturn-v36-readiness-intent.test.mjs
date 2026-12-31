import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {readinessIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const prefix='plan my actionable goal charts with up to ';
test('Reviewing goal chart readiness does not request a plan',()=>{
 assert.deepEqual(readinessIntent(' Review goal chart  readiness? '),{readiness:true});
});
test('Actionable goal plans accept explicit addition limits between zero and eight',()=>{
 for(let limit=0;limit<=8;limit++)assert.deepEqual(readinessIntent(prefix+limit+(limit===1?' addition':' additions')),{optimize:true,actionable:true,limit});
 for(const invalid of ['9','02','-1','2.5','10','two'])assert.equal(readinessIntent(prefix+invalid+' additions'),null);
});
test('Readiness requests reject incomplete, negated and chained instructions',()=>{
 for(const invalid of [null,{},123,'review goal chart coverage','plan my actionable goal charts','do not review goal chart readiness',
  'review goal chart readiness then apply',prefix+'2 additions and run','plan my goal charts with up to 3 additions'])
  assert.equal(readinessIntent(invalid),null);
});
