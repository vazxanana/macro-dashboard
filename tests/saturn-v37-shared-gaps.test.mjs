import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {sharedGaps}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const gap=(low,high,from=1,side='up',partial=false)=>Object.freeze({from,to:10,side,low,high,partial});
test('Intersections keep left anchors, propagate partial fills and sort by time then low',()=>{
  const left=Object.freeze([gap(5,15,10),gap(8,16,3,'down',true)]);
  const right=Object.freeze([gap(11,20,2,'up',true),gap(9,13,5,'down'),gap(2,10,1)]);
  assert.deepEqual(sharedGaps(left,right),[gap(9,13,3,'down',true),gap(5,10,10),gap(11,15,10,'up',true)]);
});
test('Opposite directions and touching edges do not intersect, while adjacent inputs are valid',()=>{
  assert.deepEqual(sharedGaps([gap(1,5)],[gap(5,7),gap(1,5,2,'down')]),[]);
  assert.deepEqual(sharedGaps([gap(1,5),gap(5,7)],[gap(2,6)]),[gap(2,5),gap(5,6)]);
  assert.deepEqual(sharedGaps([],[]),[]);
});
test('Overlapping same-side intervals and malformed gap records invalidate either input',()=>{
  const list=Array.from({length:301},(_,i)=>gap(i+1,i+2));
  assert.deepEqual(sharedGaps(list.slice(1),[]),[]);
  for(const invalid of [null,[null],list,[gap(1,5),gap(4,7)],...[{low:0},{high:1},{from:11},{to:1.5},
    {high:NaN},{partial:1},{side:'both'}].map(p=>[{...gap(1,5),...p}])]){
    assert.equal(sharedGaps(invalid,[]),null);
    assert.equal(sharedGaps([],invalid),null);
  }
});
