import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {goalRoutineChoices}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const gold={market:'xau',frame:'1h'},silver={market:'xag',frame:'30m'},oil={market:'wtico',frame:'4h'};
const row=(slot,targets,tolerance=0,cost=0)=>({slot,adapted:{targets,limit:3},plan:{cost,tolerance}});
const goals=[{...silver,urgent:true},{...oil,urgent:false},{...gold,urgent:false}];

test('Goal routine choices rank urgent coverage above total matches and then favor broader coverage',()=>{
  const rows=[row(1,[gold,oil]),row(2,[silver]),row(3,[silver,gold],5,3)];
  const before=structuredClone([rows,goals]);
  assert.deepEqual(goalRoutineChoices(rows,goals),[
    {...rows[2],matches:2,urgent:1},{...rows[1],matches:1,urgent:1},{...rows[0],matches:2,urgent:0}
  ]);
  assert.deepEqual([rows,goals],before);
});
test('Goal routine choices sort equal coverage by tolerance then cost and retain earlier ties',()=>{
  const rows=[row(1,[silver],5),row(2,[silver],0,2),row(4,[silver],0,1),row(3,[silver],0,1)];
  assert.deepEqual(goalRoutineChoices(rows,goals).map(x=>x.slot),[4,3,2,1]);
});
test('Goal routine choices require exact affordable targets and count distinct goals sharing one chart',()=>{
  const rows=[row(1,[{...silver,frame:'1h'}]),{...row(2,[silver]),plan:null},row(3,[silver],0,4),row(4,[silver])];
  const sameChart=[{...silver,urgent:true},{...silver,urgent:false}];
  assert.deepEqual(goalRoutineChoices(rows,sameChart),[{...rows[3],matches:2,urgent:1}]);
  assert.deepEqual(goalRoutineChoices(rows,[]),[]);
  assert.deepEqual(goalRoutineChoices([],goals),[]);
});
