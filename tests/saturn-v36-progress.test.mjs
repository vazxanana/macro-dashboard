import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeGoalProgress}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const stop={market:'xag',frame:'30m',matches:1,urgent:0};
const progress={remaining:[stop,{...stop,market:'xau',frame:'4h',urgent:1}],covered:3,due:2,total:5,totalDue:3};
test('Goal progress identifies historical coverage and unfinished visits without marking goals complete',()=>{
 const reply=describeGoalProgress(progress);
 assert.match(reply,/previously verified chart visits covered 3 of 5 linked goals, including 2 of 3 due.*remaining charts, silver 30m, gold 4h/i);
 assert.match(reply,/visits do not mark goals complete.*current chart settings are unverified/i);
});
test('Goal progress distinguishes a fully visited list from current verification',()=>{
 const reply=describeGoalProgress({...progress,remaining:[],covered:5,due:3});
 assert.match(reply,/5 of 5 linked goals.*3 of 3 due.*remaining charts, none.*unverified/i);
});
test('Goal progress never echoes arbitrary goal names or unsupported chart values',()=>{
 const secret='private reminder';
 const privateProgress={...progress,title:secret,remaining:progress.remaining.map(x=>({...x,title:secret}))};
 assert.equal(describeGoalProgress(privateProgress),describeGoalProgress(progress));
 for(const sample of [{...progress,covered:secret},{...progress,remaining:[{...stop,market:secret}]},{...progress,remaining:[{...stop,frame:secret}]}]){
  assert.doesNotMatch(describeGoalProgress(sample),/private reminder/i);
 }
});
