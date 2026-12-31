import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeReserveFallback}=createRequire(import.meta.url)('../assets/pet-tasks.js');

test('Reserve guidance states the maximum per chart, preserves both minimums and leaves the choice open',()=>{
  const text=describeReserveFallback({reserve:1,result:{minimum:1}});
  assert.match(text,/within budget.*largest reserve.*both minimums.*1 free slot per destination chart.*1 addition\./i);
  assert.match(text,/To choose it, say “use the feasible reserve”/);
});
test('Reserve guidance includes zero and both upper bounds',()=>{
  for(const [reserve,minimum] of [[0,0],[10,8]]){
    const text=describeReserveFallback({reserve,result:{minimum}});
    assert.ok(text.includes(reserve+' free slots per destination chart'));
    assert.ok(text.includes(minimum+' additions.'));
  }
});
test('Reserve guidance stays silent for missing or invalid estimates',()=>{
  for(const option of [null,undefined,{},{reserve:1},...[[-1,0],[11,1],[0,-1],[1,9],[1,0.5],[2.5,1],['1',1],[1,'2'],[0,null]].map(([reserve,minimum])=>({reserve,result:{minimum}}))]){
    assert.equal(describeReserveFallback(option),'');
  }
});
