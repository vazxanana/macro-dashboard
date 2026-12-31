import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeGoalHabit}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Goal habit summary numbers the tied option and explains the daily first visit window',()=>{
 const reply=describeGoalHabit({index:1,days:3,total:5});
 assert.match(reply,/daily first visits.*previous 28 days.*option 2 followed this chart on 3 of 5 days with a next visit.*open my usual goal chart/i);
 assert.match(describeGoalHabit({index:0,days:15,total:28}),/option 1 followed this chart on 15 of 28/i);
});
test('Goal habit summary avoids unsupported claims for missing, tied or insufficient history',()=>{
 for(const [days,total] of [[2,2],[3,6],[3,8],[5,4],[28,29],[3.5,4],[3,'5']]){
  assert.equal(describeGoalHabit({index:0,days,total}),describeGoalHabit(null));
 }
 assert.match(describeGoalHabit(null),/no clear pattern/i);
});
test('Goal habit summary rejects invalid option numbers and ignores unrelated private data',()=>{
 const habit={index:2,days:3,total:4};
 assert.equal(describeGoalHabit({...habit,name:'private'}),describeGoalHabit(habit));
 for(const index of [-1,1.5,Infinity,'private'])assert.equal(describeGoalHabit({...habit,index}),describeGoalHabit(null));
});
