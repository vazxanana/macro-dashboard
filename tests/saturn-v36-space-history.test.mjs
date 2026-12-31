import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeSpaceHistory}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const event={minGoals:1,minPeriods:2,reserve:0,limit:3,at:123456,context:'private',title:'secret'};
test('Space history reviews the newest five records without disclosing metadata or changing inputs',()=>{
  const events=Object.freeze(Array.from({length:6},(_,i)=>Object.freeze({...event,reserve:i,at:event.at+i})));
  const text=describeSpaceHistory(events);
  assert.match(text,/this page.*last 30 minutes.*newest first.*Latest choice for undo.*1 due goal and 2 shared durations.*5 free slots per chart, up to 3 additions/);
  assert.deepEqual([...text.matchAll(/([0-9]+) free slots?/g)].map(m=>m[1]),['5','4','3','2','1']);
  assert.match(text,/Undo affects learning history only/);
  assert.doesNotMatch(text,/private|secret|12345/);
});
test('Space history handles zero reserve and valid upper bounds',()=>{
  const text=describeSpaceHistory([event,{...event,minGoals:10,minPeriods:11,reserve:10,limit:8}]);
  assert.match(text,/10 due goals and 11 shared durations, 10 free slots per chart, up to 8 additions.*0 free slots/);
});
test('Empty or malformed space history offers no undo',()=>{
  for(const events of [null,[],{},[null],...[{minGoals:0},{minPeriods:12},{reserve:11},{limit:'2'},{at:NaN},{context:''}].map(p=>[{...event,...p}])]){
    assert.match(describeSpaceHistory(events),/^No matching chart space history/);
  }
});
