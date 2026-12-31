import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {dueScopeIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Due chart priority scope accepts sizes one through four as words or numbers',()=>{
 const words=['one','two','three','four'];
 for(let size=1;size<=4;size++)for(const n of [size,words[size-1]])
  assert.deepEqual(dueScopeIntent('Prioritize top '+n+(size===1?' chart.':' charts!')),{mode:'dialogueAnswer',size});
 for(const bad of ['0','5','02','five','1.5'])assert.equal(dueScopeIntent('prioritize top '+bad+' charts'),null);
});
test('Explicit due chart choices preserve spoken order with zero-based output',()=>{
 for(const [q,indices] of [['include chart 3',[2]],['Include charts 2 and 4.',[1,3]],['include charts 1, 2 and 5',[0,1,4]],
  ['INCLUDE CHARTS 10, 8, 4, AND 1?',[9,7,3,0]]])assert.deepEqual(dueScopeIntent(q),{mode:'dialogueAnswer',indices});
});
test('Due chart scope rejects duplicates, excessive selections and extra commands',()=>{
 for(const text of [null,{},42,'','include chart 0','include chart 11','include charts 1 and 1','include charts 1, 2, 3, 4 and 5',
  'include chart 1 and 2','include chart 02','include charts 1 and 2 then run','do not include chart 2','prioritize top 3 charts and apply'])
  assert.equal(dueScopeIntent(text),null);
});
