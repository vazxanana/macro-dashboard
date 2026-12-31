import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {minimalStudyReading}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const coverage=(...matches)=>({matched:matches.map((rows,i)=>({t:'ema',n:i+2,rows}))});

test('Minimal study reading chooses fewer passages before shorter total length',()=>{
  const matched=coverage([1,2],[1,3],[1,4]);
  assert.deepEqual(minimalStudyReading(matched,[4000,10,10,10]),[1]);
  const greedyTrap=coverage([1,2],[1,2],[1,3],[1,3],[2],[3]);
  assert.deepEqual(minimalStudyReading(greedyTrap,[1,50,50]),[2,3]);
});
test('Minimal study reading breaks ties by total characters and then earliest differing row',()=>{
  const matched=coverage([1,2],[1,3],[4,2],[4,3]);
  const original=JSON.stringify(matched);
  assert.deepEqual(minimalStudyReading(matched,[8,4,5,2]),[2,3]);
  assert.deepEqual(minimalStudyReading(matched,[7,4,5,2]),[1,4]);
  assert.equal(JSON.stringify(matched),original);
});
test('Minimal study reading supports twelve passages, repeated references and multi-digit indices',()=>{
  const sizes=Array(12).fill(20);
  assert.deepEqual(minimalStudyReading(coverage([12,12],[10,2,2],[2,10]),sizes),[2,12]);
  assert.deepEqual(minimalStudyReading(coverage([1,12],[11,12]),sizes),[12]);
});
test('Minimal study reading returns no list for impossible or invalid coverage',()=>{
  for(const value of [null,coverage(),coverage([]),coverage([0]),coverage([3]),coverage([1.5]),coverage([1],[])])
    assert.deepEqual(minimalStudyReading(value,[10,20]),[]);
  for(const sizes of [[],[-1],[NaN],Array(13).fill(20)])assert.deepEqual(minimalStudyReading(coverage([1]),sizes),[]);
});
