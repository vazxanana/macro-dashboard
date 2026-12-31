import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {blendPath}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const bars=closes=>closes.map((close,i)=>Object.freeze({time:i+1,close}));
const parts=Object.freeze([Object.freeze({type:'ema',period:2,weight:60}),Object.freeze({type:'sma',period:3,weight:40})]);
test('Blended path seeds EMA with a simple mean and aligns the two series after warmup',()=>{
  const data=Object.freeze(bars([2,4,9,5]));
  const result=blendPath(data,parts);
  assert.deepEqual(result.map(p=>p[0]),[3,4]);
  assert.ok(Math.abs(result[0][1]-6.2)<1e-12);
  assert.ok(Math.abs(result[1][1]-5.8)<1e-12);
  assert.deepEqual(blendPath(data,[...parts].reverse()),result);
  assert.equal(blendPath(data.slice(0,3),parts),null);
});
test('Same period across different types and distinct periods of one type are supported',()=>{
  const data=bars([2,4,9,5]);
  assert.ok(blendPath(data,[parts[0],{...parts[1],period:2}]));
  for(const type of ['ema','sma'])assert.ok(blendPath(data,parts.map(p=>({...p,type}))));
});
test('History is bounded at 1200 bars and the last 600 points retain their earlier EMA state',()=>{
  const data=bars([NaN,...Array(600).fill(3),...Array(600).fill(10)]);
  const result=blendPath(data,parts.map(p=>({...p,period:300})));
  assert.equal(result.length,600);
  assert.equal(result[0][0],602);
  assert.equal(result.at(-1)[0],1201);
  assert.ok(Math.abs(result[0][1]-(3+0.6*14/301+0.4*7/300))<1e-12);
});
test('Invalid bar values, time ordering and malformed blends return null',()=>{
  const data=bars([2,4,9,5]);
  for(const patch of [{time:0},{time:1},{time:0.5},{close:NaN},{close:Infinity},{close:0},{close:'5'}]){
    assert.equal(blendPath([...data,{time:5,close:5,...patch}],parts),null);
  }
  for(const patch of [{type:'wma'},{period:1},{period:301},{period:2.5},{weight:0},{weight:61},{weight:'60'},{type:'sma',period:3}]){
    assert.equal(blendPath(data,[{...parts[0],...patch},parts[1]]),null);
  }
  for(const invalid of [null,[],[parts[0]],[...parts,parts[0]],[undefined,parts[1]]])assert.equal(blendPath(data,invalid),null);
});
