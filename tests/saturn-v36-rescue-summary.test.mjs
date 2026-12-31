import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeGroupRescue}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const row={size:2,limit:4,extra:3,delta:0};
test('Group rescue numbers alternatives and distinguishes budget increases from changes in chart count',()=>{
 const reply=describeGroupRescue([row,{size:3,limit:2,extra:1,delta:1},{size:4,limit:1,extra:0,delta:2}]);
 assert.match(reply,/preserve both minimums.*option 1, 2 charts and up to 4 additions.*same group size, 3 extra additions/i);
 assert.match(reply,/option 2, 3 charts and up to 2 additions.*changes by 1, 1 extra addition\. option 3, 4 charts and up to 1 addition\. group size changes by 2, no extra additions.*settings are unchanged/i);
});
test('Group rescue identifies the supported limits when no option fits',()=>{
 assert.match(describeGroupRescue([]),/no group of 2 to 4 charts.*both minimums within 8 additions.*unchanged/i);
});
test('Group rescue rejects invalid alternatives without suggesting a change',()=>{
 for(const patch of [{size:5},{size:1},{limit:0},{limit:9},{extra:5},{extra:-1},{delta:3},{delta:'private'}]){
  assert.match(describeGroupRescue([{...row,...patch}]),/could not verify/i);
 }
 assert.match(describeGroupRescue([row,row,row,row]),/could not verify/i);
});
