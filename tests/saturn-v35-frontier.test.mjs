import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {routeFrontier,bridgeSnapshot}=createRequire(import.meta.url)('../assets/pet-tasks.js');
function chart(market,frame,...indicators){
  const state={ready:true,market,frame,indicators};
  return {...bridgeSnapshot(state),state};
}

test('Route frontier shows each distinct savings threshold in stop order',()=>{
  const source=chart('gold','1h','EMA 20','SMA 30');
  const views=[chart('silver','30m','EMA 42','SMA 60'),chart('oil','1h','EMA 24','SMA 31')];
  const original=JSON.stringify([source,views]);
  const plans=routeFrontier(source,views,0);
  assert.deepEqual(plans,[
    {tolerance:0,cost:3,counts:[1,2]},
    {tolerance:3.34,cost:2,counts:[1,1]},
    {tolerance:5,cost:1,counts:[0,1]},
    {tolerance:20,cost:0,counts:[0,0]}
  ]);
  assert.deepEqual(routeFrontier(source,views,9),[{tolerance:9,cost:1,counts:[0,1]},plans[3]]);
  assert.equal(JSON.stringify([source,views]),original);
});

test('Route frontier skips infeasible and duplicate budgets and includes exactly 25 percent',()=>{
  const source=chart('gold','1h','EMA 20','SMA 20','WMA 20');
  const views=['silver','oil','eurusd'].map(market=>chart(market,'1h','EMA 25'));
  assert.deepEqual(routeFrontier(source,views,0),[{tolerance:25,cost:6,counts:[2,2,2]}]);
  assert.deepEqual(routeFrontier(source,views,25),[{tolerance:25,cost:6,counts:[2,2,2]}]);
  assert.deepEqual(routeFrontier(source,views.map(v=>chart(v.market,'1h')),0),[]);
});

test('Route frontier respects local capacity even when the total fits',()=>{
  const source=chart('gold','1h','EMA 20');
  const full=chart('silver','1h','EMA 21',...Array(10).fill('RSI 14'));
  assert.deepEqual(routeFrontier(source,[full],0),[{tolerance:5,cost:0,counts:[0]}]);
  assert.deepEqual(routeFrontier(source,[chart('oil','1h',...Array(11).fill('RSI 14'))],0),[]);
  assert.deepEqual(routeFrontier(source,[chart('oil','1w')],0),[]);
  assert.deepEqual(routeFrontier(source,[],0),[]);
});
