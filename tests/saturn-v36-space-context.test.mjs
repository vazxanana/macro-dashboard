import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {spaceContextKey}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const origin=Object.freeze({market:'xau',frame:'1h',title:'private'});
const a=Object.freeze({market:'xau',frame:'4h',matches:1,notes:'private'});
const b=Object.freeze({market:'xag',frame:'1h',matches:2});
const stops=Object.freeze([a,b]);

test('Space context is independent of destination order and private data',()=>{
  const key=spaceContextKey(origin,stops,3,2);
  assert.deepEqual(JSON.parse(key),['xau','1h',3,2,[['xag','1h',2],['xau','4h',1]]]);
  assert.equal(key,spaceContextKey({...origin,title:'changed'},[b,{...a,notes:'changed'}],3,2));
});
test('Space context distinguishes source, minimums and goal counts',()=>{
  const key=spaceContextKey(origin,stops,3,2);
  for(const args of [[{...origin,frame:'1d'},stops,3,2],[origin,stops,2,2],[origin,stops,3,1],[origin,[a,{...b,matches:1}],3,2]]){
    assert.notEqual(spaceContextKey(...args),key);
  }
});
test('Space context rejects unsupported charts, duplicates and invalid counts',()=>{
  for(const bad of [null,[],[a],[a,null],[a,{...a,matches:2}],[a,{...origin,matches:1}],
    ...[{market:'constructor'},{frame:'2h'},{matches:0},{matches:'1'},{matches:1.5},{matches:11}].map(p=>[a,{...b,...p}])]){
    assert.equal(spaceContextKey(origin,bad,3,2),null);
  }
  for(const source of [null,{...origin,frame:'toString'},{...origin,market:'unknown'}])assert.equal(spaceContextKey(source,stops,3,2),null);
  for(const pair of [[0,1],[11,2],[1,12],[3,0],[2,'1']])assert.equal(spaceContextKey(origin,stops,...pair),null);
});
