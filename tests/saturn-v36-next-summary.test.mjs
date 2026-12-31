import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeNextStops}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const stop={market:'xag',frame:'30m',matches:3,urgent:2};
test('Next chart options preserve tie ordering and give a navigation decision without quoting commands',()=>{
 const reply=describeNextStops([stop,{...stop,market:'xau',frame:'1h'}]);
 assert.match(reply,/tie for highest priority.*choose a chart number to open.*option 1, silver 30m, 3 ready goals, 2 due.*option 2, gold 1h, 3 ready goals, 2 due/i);
 assert.doesNotMatch(reply,/["“”]|complete/i);
});
test('Next chart options distinguish a unique highest priority chart from a tie',()=>{
 const reply=describeNextStops([{...stop,matches:1,urgent:0}]);
 assert.match(reply,/highest priority.*option 1, silver 30m, 1 ready goal, 0 due.*goal status stays unchanged/i);
 assert.doesNotMatch(reply,/choose|tie for/i);
});
test('Next chart options keep goal details private and reject invalid choices',()=>{
 const secret='private goal';
 assert.equal(describeNextStops([{...stop,title:secret}]),describeNextStops([stop]));
 for(const field of ['market','frame','matches','urgent']){
  assert.doesNotMatch(describeNextStops([{...stop,[field]:secret}]),/private goal|option 1/i);
 }
 assert.match(describeNextStops([]),/no linked chart/i);
});
