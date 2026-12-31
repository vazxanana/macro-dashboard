import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeDuePause}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const target={market:'xag',frame:'30m'};
test('Interrupted due comparisons explain the failed destination and original deadline',()=>{
 const reply=describeDuePause(target,2,10);
 assert.match(reply,/due comparison interrupted.*verified 2 of 10.*could not verify silver 30m/i);
 assert.match(reply,/resume due comparison.*return from due comparison.*within 30 seconds of the original start/i);
 assert.match(describeDuePause(target,0,1),/verified 0 of 1/i);
});
test('Interrupted due comparisons distinguish a return failure from a missing destination check',()=>{
 const reply=describeDuePause(target,3,3);
 assert.match(reply,/verified 3 of 3.*could not return to the starting chart, silver 30m/i);
 assert.doesNotMatch(reply,/comparison complete|could not verify silver/i);
});
test('Interrupted due comparisons reject invalid chart details or progress without suggesting actions',()=>{
 for(const args of [[null,0,2],[{...target,frame:'private'},1,2],[{...target,market:'private'},1,2],[target,0,0],[target,1,11],[target,3,2],[target,-1,3],[target,0.5,1]]){
  assert.doesNotMatch(describeDuePause(...args),/private|resume due comparison|return from due comparison/i);
 }
});
