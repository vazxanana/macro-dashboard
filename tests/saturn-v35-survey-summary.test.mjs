import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {surveySummary}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const targets=[{market:'xau',frame:'1h'},{market:'xag',frame:'30m'}];
const plans=[{tolerance:2,cost:5,counts:[3,2]},{tolerance:4.25,cost:3,counts:[1,2]},{tolerance:12,cost:1,counts:[0,1]}];
test('Survey summarizes the current tolerance and the lowest affordable tolerance with savings',()=>{
 const reply=surveySummary({targets,limit:3,tolerance:3},plans);
 assert.match(reply,/at 3% tolerance.*needs 5 additions.*lowest tolerance within budget, 4.25% for 3 additions/i);
 assert.match(reply,/cheapest plan, 1 addition at 12%.*gold 1h, 1.*silver 30m, 2.*saves 2 additions compared with 2%/i);
});
test('Survey reports an impossible tolerance separately from a budget shortfall',()=>{
 const reply=surveySummary({targets,limit:0,tolerance:1},plans);
 assert.match(reply,/cannot match.*first feasible tolerance is 2%.*no plan fits.*short by 1 addition.*gold 1h, 0.*silver 30m, 1/i);
 assert.doesNotMatch(reply,/lowest tolerance within budget/i);
 assert.match(surveySummary({targets,limit:8,tolerance:10},[]),/no surveyed plan/i);
});
test('Survey reports a zero-edit plan without inventing another alternative',()=>{
 const reply=surveySummary({targets,limit:0,tolerance:5},[{tolerance:0,cost:0,counts:[0,0]}]);
 assert.match(reply,/needs 0 additions.*within budget, 0%.*gold 1h, 0.*silver 30m, 0/i);
 assert.doesNotMatch(reply,/saves|cheapest plan|short by/i);
});
