import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {optimizeIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const budget='prioritize my goal charts with up to ';
test('Goal prioritization accepts explicit addition limits from zero through eight',()=>{
 for(let limit=0;limit<=8;limit++)assert.deepEqual(optimizeIntent(budget+limit+(limit===1?' addition':' additions')),{optimize:true,limit});
 for(const bad of ['9','02','-1','2.5','10'])assert.equal(optimizeIntent(budget+bad+' additions'),null);
});
test('Required goal charts accept one-based numbers from 1 through 10',()=>{
 for(let number=1;number<=10;number++)assert.deepEqual(optimizeIntent('Prioritize goal chart '+number+'.'),{optimize:true,required:number-1});
 for(const bad of ['0','11','02','1.5','3 and 4'])assert.equal(optimizeIntent('prioritize goal chart '+bad),null);
});
test('Goal prioritization rejects incomplete, negated and chained instructions',()=>{
 for(const bad of [null,{},123,'prioritize goal chart','prioritize my goal charts','do not prioritize goal chart 3',
  'prioritize goal chart 3 then apply',budget+'2 additions and run','prioritize my goal chart 1'])
  assert.equal(optimizeIntent(bad),null);
});
