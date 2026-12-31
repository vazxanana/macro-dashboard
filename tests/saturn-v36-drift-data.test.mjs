import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function groupDrift\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const drift=runInNewContext(body+'\ngroupDrift');
const snapshot=(keys,groups=[],count=2)=>({views:keys.map(key=>({key})),groups:groups.map(indices=>({indices:Object.freeze(indices),count,cost:1,goals:3}))});
const old=snapshot(['a','b','c'],[[0,1],[1,2]]);
test('Group drift compares membership independently of ranking, ordering and study counts',()=>{
  const next=snapshot(['x','b','z'],[[0,2],[1,0]],3);
  assert.deepEqual(structuredClone(drift(old,next)),{changed:[0,2],retained:1,previous:2,current:2,before:2,after:3});
});
test('Empty rankings have zero coverage and no retained groups',()=>{
  const empty=snapshot(['a','b','c']);
  assert.deepEqual(structuredClone(drift(old,empty)),{changed:[],retained:0,previous:2,current:0,before:2,after:0});
  assert.equal(drift(empty,old).before,0);
});
test('Group drift rejects invalid snapshots, mismatched chart sets and duplicate memberships',()=>{
  for(const next of [null,{},snapshot(['a']),snapshot(['a','b',null]),snapshot(['a','b','c'],[[1,3]]),
    snapshot(['a','b','c'],[[0,0]]),snapshot(['a','b','c'],[[0,1],[1,0]]),snapshot(['a','b','c'],[[1,2]],NaN)])
    assert.equal(drift(old,next),null);
});
