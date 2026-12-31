import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function dueScope\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const scope=runInNewContext(body+'\ndueScope');
const rank=(counts,size)=>structuredClone(scope(Object.freeze(counts.map(matches=>({matches}))),size));

test('Only ties that cross the cutoff require a choice',()=>{
  assert.deepEqual(rank([2,4,2,1,2],3),{fixed:[1],tied:[0,2,4],needed:2});
  assert.deepEqual(rank([3,3,3],1),{fixed:[],tied:[0,1,2],needed:1});
});
test('Fixed winners keep stable original indices in descending match order',()=>{
  assert.deepEqual(rank([2,4,4,1,1],3),{fixed:[1,2,0],tied:[],needed:0});
  assert.deepEqual(rank([1,3,1,2],4),{fixed:[1,3,0,2],tied:[],needed:0});
});
test('Invalid sizes and match counts cannot select a scope',()=>{
  for(const size of [0,1.5,5,2])assert.equal(rank([1],size),null);
  for(const count of [0,-1,NaN,1.5,'1'])assert.equal(rank([count],1),null);
  assert.equal(scope(null,1),null);
  assert.equal(rank([],1),null);
});
