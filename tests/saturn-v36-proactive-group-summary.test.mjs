import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeGroupOffer}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const offer={priority:'goals',count:3,total:5,size:4,limit:8};
test('Optional group offer specifies the exact comparison and acceptance window',()=>{
 assert.match(describeGroupOffer(offer),/you can compare 4 due charts with up to 8 additions.*most goals.*Compare suggested group.*within 30 seconds/i);
});
test('Optional group offer includes the selected priority at minimum size and budget',()=>{
 const small={...offer,size:2,limit:1,count:2,total:3};
 assert.match(describeGroupOffer({...small,priority:'coverage'}),/2 due charts with up to 1 addition,.*most shared study durations/i);
 assert.match(describeGroupOffer({...small,priority:'edits'}),/fewest additions/i);
});
test('Optional group offer stays silent for tied, unverified and malformed history',()=>{
 assert.equal(describeGroupOffer(null),'');
 for(const patch of [{priority:'constructor'},{priority:'private'},{count:1,total:1},{count:2,total:4},{count:4,total:6},{count:6},{size:1},{size:5},{size:2.5},{limit:0},{limit:9},{limit:'2'}]){
  assert.equal(describeGroupOffer({...offer,...patch}),'');
 }
});
