import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {partialRoutines}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const gold={market:'xau',frame:'1h'},silver={market:'xag',frame:'30m'},oil={market:'wtico',frame:'1h'};
const rank=(slot,...targets)=>({slot,adapted:{targets,limit:3,tolerance:0},uses:2,affinity:1});

test('Partial routine results preserve rank and separate unvisited charts from the failed destination',()=>{
  const ranked=[rank(4,silver,gold),rank(1,silver,oil),rank(3,gold),rank(2,gold,{market:'xag',frame:'1h'})];
  const views=[{...gold,key:'gold'},{...silver,key:'silver'}];
  const before=structuredClone([ranked,views]);
  assert.deepEqual(partialRoutines(ranked,views,{...oil}),{
    ready:[ranked[0],ranked[2]],blocked:[1],remaining:[ranked[3]]
  });
  assert.deepEqual([ranked,views],before);
});
test('Partial routine results block every dependency even when a prior observation exists',()=>{
  const other={market:'wtico',frame:'4h'};
  const ranked=[rank(3,oil),rank(1,other),rank(4,oil,gold),rank(2,silver)];
  assert.deepEqual(partialRoutines(ranked,[oil,other],oil),{
    ready:[ranked[1]],blocked:[3,4],remaining:[ranked[3]]
  });
});
test('Partial routine results retain complete remaining routes after a first-stop failure',()=>{
  const ranked=[rank(1,gold,silver),rank(2,oil),rank(3,silver)];
  assert.deepEqual(partialRoutines(ranked,[],oil),{ready:[],blocked:[2],remaining:[ranked[0],ranked[2]]});
  assert.deepEqual(partialRoutines([],[],oil),{ready:[],blocked:[],remaining:[]});
});
