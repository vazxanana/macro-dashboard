import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeGroupTradeoff}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const coverage={count:5,goals:4,cost:3},goals={count:4,goals:6,cost:1},edits={count:1,goals:2,cost:0};
test('Group comparison explains every priority using actual coverage and addition counts',()=>{
 const reply=describeGroupTradeoff({coverage,goals,edits});
 assert.match(reply,/most shared durations, 5 shared durations, 4 goals and 3 additions/i);
 assert.match(reply,/most goals covered, 4 shared durations, 6 goals and 1 addition\./i);
 assert.match(reply,/fewest additions, 1 shared duration, 2 goals and 0 additions/i);
});
test('Group comparison condenses identical outcomes to a single result',()=>{
 const reply=describeGroupTradeoff({coverage,goals:{...coverage},edits:{...coverage}});
 assert.match(reply,/no tradeoff.*5 shared durations, 4 goals and 3 additions/i);
 assert.equal(reply.match(/5 shared durations/g).length,1);
});
test('Group comparison identifies missing and malformed results without inventing options',()=>{
 assert.match(describeGroupTradeoff({}),/no feasible/i);
 assert.match(describeGroupTradeoff({coverage,edits}),/most goals covered, no result.*fewest additions, 1 shared duration/i);
 for(const change of [{count:'private'},{cost:9},{goals:-1}]){
  assert.match(describeGroupTradeoff({coverage:{...coverage,...change}}),/could not verify/i);
 }
});
