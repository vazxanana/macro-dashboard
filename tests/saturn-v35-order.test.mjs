import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {visitOrder}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const steps=[
  {market:'xag',frame:'30m',additions:[1,2]},
  {market:'wtico',frame:'1h',additions:[1]},
  {market:'xau',frame:'30m',additions:[]},
  {market:'eurusd',frame:'1h',additions:[1]}
];

test('Visit order counts the starting interval and keeps stable ties without mutation',()=>{
  const original=structuredClone(steps);
  assert.deepEqual(visitOrder(steps,'1h','switches'),[1,3,0,2]);
  assert.deepEqual(visitOrder(steps,'30m','switches'),[0,2,1,3]);
  assert.deepEqual(visitOrder(steps,'4h','switches'),[0,2,1,3]);
  assert.deepEqual(visitOrder(steps,'1h','light'),[2,1,3,0]);
  assert.deepEqual(steps,original);
});
test('Visit order honors a unique endpoint while minimizing interval switches',()=>{
  assert.deepEqual(visitOrder(steps,'1h','first','xau'),[2,0,1,3]);
  assert.deepEqual(visitOrder(steps,'1h','last','wtico'),[0,2,3,1]);
  assert.deepEqual(visitOrder(steps,'1h','last','xag'),[1,3,2,0]);
  assert.deepEqual(visitOrder([steps[0]],'1h','last','xag'),[0]);
});
test('Visit order rejects ambiguous or absent endpoints and malformed routes',()=>{
  const repeated=[steps[0],{...steps[1],market:'xag'}];
  for(const mode of ['first','last']){
    assert.equal(visitOrder(repeated,'1h',mode,'xag'),null);
    assert.equal(visitOrder(steps,'1h',mode,'missing'),null);
  }
  for(const bad of [null,[],[...steps,steps[0]],[undefined],[{...steps[0],additions:null}]])
    assert.equal(visitOrder(bad,'1h','switches'),null);
  assert.equal(visitOrder(steps,'1h','other'),null);
  assert.equal(visitOrder(steps,'3h','switches'),null);
});
