import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {pausedTradeoff}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const exact={cost:4,tolerance:0},affordable={cost:2,tolerance:2.5};
test('Paused route tradeoff includes repairs in both estimates and compares against the remaining budget',()=>{
 const text=pausedTradeoff({repair:1,exact,affordable,blocked:false},3);
 assert.match(text,/remaining, 3.*repairs needed, 1.*0 percent.*stops need 4.*total, 5.*short by 2/i);
 assert.match(text,/2\.5 percent tolerance.*2 for remaining stops.*would fit.*total, 3/i);
});
test('Paused route tradeoff avoids repeating the same affordable plan',()=>{
 const text=pausedTradeoff({repair:0,exact,affordable:exact,blocked:false},6);
 assert.equal(text.match(/percent tolerance/g).length,1);
 assert.match(text,/budget left after completion, 2/i);assert.doesNotMatch(text,/short by/i);
});
test('Paused route tradeoff handles blocked repairs and unavailable alternatives',()=>{
 assert.match(pausedTradeoff({repair:1,exact,affordable,blocked:true},5),/cannot be repaired.*estimate is unavailable/i);
 assert.match(pausedTradeoff({repair:1,exact:null,affordable,blocked:false},3),/no plan available.*2\.5 percent.*total, 3/i);
 assert.match(pausedTradeoff({repair:2,exact:null,affordable:null,blocked:false},0),/repairs alone exceed the budget by 2.*no affordable alternative/i);
});
