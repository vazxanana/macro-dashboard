import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeGoalPreference}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const row={market:'xau',frame:'1h',target:'xag',interval:'30m',day:20000};
test('Goal preference summary reports the numbered tied choice and manual controls',()=>{
 const reply=describeGoalPreference(row,1);
 assert.match(reply,/saved preference from gold 1h to silver 30m.*option 2 among the tied choices.*navigation stays manual.*forget goal preference here/i);
 assert.match(describeGoalPreference(row,0),/option 1 /i);
});
test('Goal preference summary preserves an ineligible preference without offering a numbered choice',()=>{
 const reply=describeGoalPreference(row,-1);
 assert.match(reply,/gold 1h to silver 30m.*currently ineligible.*forget goal preference here/i);
 assert.doesNotMatch(reply,/option \d/i);
});
test('Goal preference summary rejects untrusted values without echoing private metadata',()=>{
 const empty=describeGoalPreference(null,-1);
 assert.match(empty,/no verified goal preference/i);
 for(const key of Object.keys(row))assert.equal(describeGoalPreference({...row,[key]:'private'},0),empty);
 assert.equal(describeGoalPreference(row,-2),empty);
 assert.equal(describeGoalPreference({...row,title:'private'},0),describeGoalPreference(row,0));
});
