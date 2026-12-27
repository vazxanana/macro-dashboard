import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeGoalStops}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const stop={market:'xau',frame:'1h',matches:2,urgent:1};
test('Goal stops distinguish intervals on the same market and preserve numbered option order',()=>{
 const reply=describeGoalStops([stop,{...stop,frame:'4h',matches:1,urgent:0},{...stop,market:'xag',urgent:2}]);
 assert.match(reply,/3 distinct charts linked to goals.*option 1, gold 1h, 2 linked goals, 1 due.*option 2, gold 4h, 1 linked goal, 0 due.*option 3, silver 1h, 2 linked goals, 2 due/i);
 assert.match(reply,/visits do not mark goals complete/i);
});
test('Goal stops ignore private metadata and unsupported markets, intervals and counts',()=>{
 const secret='private goal';
 const extra=['market','frame','matches','urgent'].map(field=>({...stop,[field]:secret}));
 assert.equal(describeGoalStops([{...stop,title:secret},...extra,null,{...stop,urgent:3},{...stop,market:'constructor'}]),describeGoalStops([stop]));
});
test('Goal stops handle an empty list without offering an invalid option',()=>{
 const reply=describeGoalStops([]);
 assert.match(reply,/no linked charts.*do not mark goals complete/i);
 assert.doesNotMatch(reply,/option/i);
});
