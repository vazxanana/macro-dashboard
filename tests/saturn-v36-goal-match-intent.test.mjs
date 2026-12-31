import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {goalMatchIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Goal study matching separates due charts from all charts and bounds additions',()=>{
 for(const dueOnly of [true,false])for(let limit=0;limit<=8;limit++){
  const q='Match these studies on my '+(dueOnly?'due ':'')+'goal charts with up to '+limit+(limit===1?' addition.':' additions.');
  assert.deepEqual(goalMatchIntent(q),{dueOnly,limit});
 }
 for(const invalid of ['-1','9','10','02','1.5'])assert.equal(goalMatchIntent('match these studies on my goal charts with up to '+invalid+' additions'),null);
});
test('Goal chart selection preserves spoken order and converts chart numbers to indices',()=>{
 for(const [list,indices] of [['1',[0]],['10 and 1',[9,0]],['1, 2 and 4',[0,1,3]],['5, 6, 8, and 10',[4,5,7,9]],['1,2,3,4',[0,1,2,3]]])
  assert.deepEqual(goalMatchIntent('use goal charts '+list),{indices});
});
test('Goal chart matching rejects invalid choices, duplicates and chained actions',()=>{
 for(const invalid of ['0','11','01','2 and 2','10, 2, 10','1,2,3,4 and 5','1 and 3 and 4','1,','1 2','1 then apply','2 and run'])
  assert.equal(goalMatchIntent('use goal charts '+invalid),null);
 for(const text of [null,{},123,'use goal charts','match these studies on my goal charts',
  'do not use goal charts 2','match these studies on my due goal charts with up to 2 additions then apply'])
  assert.equal(goalMatchIntent(text),null);
});
