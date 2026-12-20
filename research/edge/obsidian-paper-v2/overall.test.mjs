import test from 'node:test';
import assert from 'node:assert/strict';
import {mask,measure} from './overall.mjs';

test('Nasdaq flags require a reclaim or a fresh break',()=>{
  assert.equal(mask(null,null,false),0);
  assert.equal(mask({opposite:true,z:-.5},{prior:.51,z:1.2},false),0);
  assert.equal(mask({opposite:true,z:-.49},{prior:.5,z:.51},false),3);
  assert.equal(mask(null,{prior:.4,z:.5},false),0);
});
test('gold ignores Nasdaq signals and requires strict extension',()=>{
  const a={opposite:true,z:0};
  assert.equal(mask(a,null,true),0);
  assert.equal(mask(a,{prior:0,z:1},true),0);
  assert.equal(mask(a,{prior:0,z:1.01},true),4);
});
test('one slot reopens at exit and doubled costs apply once more',()=>{
  const row=(t,end,net)=>({market:'gold',t,end,net,cost:.1});
  const first=row(1,3,2),last=row(3,5,-1);
  assert.deepEqual(measure([[last,row(2,4,8),first]]),
    {n:2,net:1,dd:1,stress:.8,stressDD:1.1,rows:[first,last]});
});
