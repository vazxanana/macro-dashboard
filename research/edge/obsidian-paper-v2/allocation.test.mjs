import {test} from 'node:test';
import assert from 'node:assert/strict';
import {allocate} from './allocation.mjs';

const row=(t,end,direction=1,market='gold')=>({id:String(t),market,t,end,direction,net:1,cost:0.1});
const policy={skip:(_,s)=>s.gap===0 && s.same && !s.repeat};
test('A same-time flip leaves capacity for the next eligible trade',()=>{
  const a=row(0,300),b=row(300,900,-1),c=row(600,900,-1);
  assert.deepEqual(allocate([b,a,c],policy),[a,c]);
});
test('Switching market or repeating direction is allowed',()=>{
  const a=row(0,300);
  for(const b of [row(300,600),row(300,600,-1,'nasdaq')])
    assert.deepEqual(allocate([a,b],policy),[a,b]);
});
test('No closing P&L at the boundary, no overlap and no future refill',()=>{
  const a=row(0,300),b=row(300,600),open={...row(600,null),net:null};
  assert.deepEqual(allocate([a,row(100,200),b,open,row(900,1200)],{
    skip:(_,s)=>s.prior!==null
  }),[a,b,open]);
});
test('Sizing scales costs and returns without changing admissions',()=>{
  const a=row(0,600);
  assert.deepEqual(allocate([a,row(300,500)],{weight:()=>0.5}),[{...a,net:0.5,cost:0.05}]);
  assert.equal(a.net,1);
});
