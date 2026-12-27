import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {pausedBudget,routeAuditStop,bridgeSnapshot}=createRequire(import.meta.url)('../assets/pet-tasks.js');
function chart(market,...indicators){
  const state={ready:true,market,frame:'1h',indicators};
  return {...bridgeSnapshot(state),state};
}
const source=chart('gold','EMA 20','SMA 10');
const rows=[routeAuditStop(source,chart('silver','SMA 10'),0),routeAuditStop(source,chart('oil','EMA 20'),0)];
const remaining=[chart('eurusd','EMA 21','SMA 12')];

test('Paused budget reserves repairs before choosing the smallest affordable tolerance',()=>{
  const original=JSON.stringify([source,rows,remaining]);
  const exact={tolerance:0,cost:2,counts:[2]};
  assert.deepEqual(pausedBudget(source,rows,remaining,0,3),{
    repair:2,exact,affordable:{tolerance:5,cost:1,counts:[1]},blocked:false
  });
  assert.deepEqual(pausedBudget(source,rows,remaining,0,4).affordable,exact);
  assert.equal(pausedBudget(source,rows,remaining,0,1).affordable,null);
  assert.equal(JSON.stringify([source,rows,remaining]),original);
});
test('Paused budget keeps a relaxed fit distinct from an impossible original tolerance',()=>{
  const full=chart('silver','EMA 21','SMA 10',...Array(9).fill('RSI 14'));
  assert.deepEqual(pausedBudget(source,[],[full],0,0),{
    repair:0,exact:null,affordable:{tolerance:5,cost:0,counts:[0]},blocked:false
  });
  assert.deepEqual(pausedBudget(source,[],[full],5,0).exact,{tolerance:5,cost:0,counts:[0]});
});
test('Paused budget flags blocked completed charts independently of future chart estimates',()=>{
  const blocked=routeAuditStop(source,chart('silver',...Array(11).fill('RSI 14')),0);
  assert.deepEqual(pausedBudget(source,[blocked],remaining,0,8),{
    repair:2,exact:{tolerance:0,cost:2,counts:[2]},affordable:null,blocked:true
  });
  assert.deepEqual(pausedBudget(source,rows,[],0,8),{repair:2,exact:null,affordable:null,blocked:false});
});
