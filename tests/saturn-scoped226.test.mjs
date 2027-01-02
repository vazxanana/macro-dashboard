import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const panels=[{market:'xau',frame:'1h'},{market:'nq',frame:'15m'}];
const resolve=(q,targets=panels,active=1)=>tasks.scopedDrawingUndo(q,targets,active);
function unavailable(q,targets,active){
 const result=resolve(q,targets,active);
 assert.ok(typeof result?.error==='string'&&result.error.trim(),q);
 assert.ok(!Object.hasOwn(result,'index'),q);
}

test('match the original market and optional interval without switching the active chart',()=>{
 const before=structuredClone(panels);
 for(const [q,index] of [
  ['remove those drawings from Gold',0],['remove your last drawings from Gold 1h',0],
  ['undo those drawings on NQ',1],['remove those drawings from NQ 15m',1]
 ])assert.deepEqual(resolve(q,panels,2),{index},q);
 assert.deepEqual(panels,before);
});

test('numbered, ordinal and relative references resolve to zero-based drawing targets',()=>{
 for(const [q,active,index] of [
  ['undo those drawings on panel 2',1,1],['undo those drawings on the first chart',2,0],
  ['undo those drawings on the second chart',1,1],['undo those drawings on the active chart',2,1],
  ['undo everything you just drew on the other chart',1,1],['undo everything you just drew on the other chart',2,0]
 ])assert.deepEqual(resolve(q,panels,active),{index},q);
});

test('duplicate markets require a unique interval and never fall back to the active chart',()=>{
 const targets=[panels[0],{market:'xau',frame:'15m'},panels[1]];
 unavailable('remove those drawings from Gold',targets,1);
 unavailable('remove your last drawings from Gold 4h',targets,2);
 assert.deepEqual(resolve('remove those drawings from Gold 15m',targets,1),{index:1});
 assert.deepEqual(resolve('remove those drawings from Gold 1h',targets,2),{index:0});
 unavailable('undo everything you just drew on the other chart',targets,1);
});

test('unavailable destinations and nonexistent panel numbers yield an explanation',()=>{
 for(const q of ['remove those drawings from Bitcoin','undo those drawings on panel 3',
  'remove your last drawings from NQ 1h'])unavailable(q);
 unavailable('undo those drawings on the active chart',panels,3);
 unavailable('undo those drawings on the other chart',[panels[0]],1);
});

test('unrelated, unscoped, manual, mixed and negated requests never select a panel',()=>{
 for(const q of ['undo those drawings','undo','draw a box on Gold','remove my drawings from Gold',
  'clear all drawings on NQ','do not undo those drawings on panel 2',"don't remove your last drawings from Gold",
  'remove those drawings from Gold then buy NQ','undo those drawings on panel 2 and draw a box',
  'undo those drawings on NQ?','remove those drawings from Gold and cancel orders'])
  assert.equal(resolve(q),null,q);
});
