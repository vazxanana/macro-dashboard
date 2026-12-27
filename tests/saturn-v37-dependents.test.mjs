import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {drawingDependents}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Transitive overlay dependencies follow references and retain one-based display order',()=>{
  const root=Object.freeze({kind:'box'}),a=Object.freeze({boxSource:root}),b=Object.freeze({indicatorSource:a});
  const c=Object.freeze({zoneSource:root,trendSource:b}),d=Object.freeze({trendSource:c});
  const entries=Object.freeze([d,b,root,a,c,{boxSource:{kind:'box'}},{other:root}]);
  assert.deepEqual(drawingDependents(entries,3),[1,2,4,5]);
  assert.deepEqual(drawingDependents(entries,4),[1,2,5]);
  assert.deepEqual(drawingDependents(entries,1),[]);
});
test('Cycles terminate without including the selection or duplicating descendants',()=>{
  const root={},other={indicatorSource:root};
  root.zoneSource=other;
  root.boxSource=root;
  assert.deepEqual(drawingDependents([root,other,{trendSource:root,zoneSource:other}],1),[2,3]);
});
test('Invalid arrays, duplicates, malformed entries and out-of-range selections are rejected',()=>{
  const root={},entries=Array.from({length:20},()=>({}));
  assert.deepEqual(drawingDependents(entries,20),[]);
  for(const input of [null,[],[root,root],[null],[[]],[true],Array(1),[...entries,root]]){
    assert.equal(drawingDependents(input,1),null);
  }
  for(const index of [0,21,'1',1.5])assert.equal(drawingDependents(entries,index),null);
});
