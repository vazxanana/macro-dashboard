import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function goalFailureState\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const state=runInNewContext(body+'\ngoalFailureState');
const origin={market:'xau',frame:'1h',key:'before',panel:'[1,1]'};
const target={market:'xag',frame:'30m'};
const after={...target,key:'after',panel:origin.panel};
test('Goal navigation distinguishes unavailable state and changed panels before confirming arrival',()=>{
  assert.equal(state(null,target,after),'unavailable');
  assert.equal(state(origin,null,after),'unavailable');
  assert.equal(state(origin,target,null),'unavailable');
  assert.equal(state(origin,target,{...after,panel:'[2,1]'}),'panel');
  assert.equal(state(origin,target,after),'arrived');
});
test('Goal navigation identifies changes on the starting chart even for a same-market request',()=>{
  const next={market:'xau',frame:'4h'};
  assert.equal(state(origin,next,{...origin}),'unchanged');
  assert.equal(state(origin,next,{...origin,key:'changed'}),'edited');
  assert.equal(state(origin,next,{...origin,...next,key:'new'}),'arrived');
});
test('Goal navigation distinguishes a wrong target interval from diversion to a different market',()=>{
  assert.equal(state(origin,target,{...after,frame:'4h'}),'interval');
  assert.equal(state(origin,target,{...after,market:'wtico'}),'diverted');
});
