import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {balancedCoverage,bridgeSnapshot}=createRequire(import.meta.url)('../assets/pet-tasks.js');
function chart(market,frame,...indicators){
  const state={ready:true,market,frame,indicators};
  return {...bridgeSnapshot(state),state};
}
test('Balanced coverage trades an incompatible chart for a larger exact study set',()=>{
  const reference=chart('gold','1h','EMA 20','SMA 21','WMA 30');
  const views=[chart('silver','1h'),chart('oil','4h'),chart('eurusd','30m')];
  const before=JSON.stringify([reference,views]);
  const best=balancedCoverage(reference,views,6);
  assert.deepEqual(best.indices,[0,2]);assert.equal(best.score,6);assert.equal(best.fit.kept.length,3);
  const all=balancedCoverage(reference,views,6,3);
  assert.deepEqual(all.indices,[0,1,2]);assert.equal(all.score,3);
  assert.equal(balancedCoverage(reference,views,6,3,2),null);
  assert.equal(JSON.stringify([reference,views]),before);
});
test('Balanced coverage prefers more charts on equal score, then lower cost and original order',()=>{
  const reference=chart('gold','1h','EMA 20','SMA 21');
  const views=[chart('silver','1h','EMA 20','SMA 21'),chart('oil','4h')];
  const wide=balancedCoverage(reference,views,1);
  assert.deepEqual(wide.indices,[0,1]);assert.equal(wide.score,2);assert.equal(wide.fit.cost,1);
  const options=[chart('eurusd','1h'),chart('oil','30m','EMA 40'),chart('silver','1h','EMA 20')];
  const lowerCost=balancedCoverage(reference,options.slice(0,2),2,1,2);
  assert.deepEqual(lowerCost.indices,[1]);assert.equal(lowerCost.fit.cost,1);
  const cheap=balancedCoverage(reference,options,2,1,2);
  assert.deepEqual(cheap.indices,[1,2]);assert.equal(cheap.fit.cost,2);
  const single=balancedCoverage(reference,options,1,1,2);
  assert.deepEqual(single.indices,[1]);assert.equal(single.fit.cost,1);
});
test('Balanced coverage rejects impossible minimums, invalid budgets and unsupported chart counts',()=>{
  const source=chart('gold','1h','EMA 20'),view=chart('oil','1h');
  for(const args of [[[],1],[[view],0],[[view],-1],[[view],1,2],[[view],1,1,2],[[view],1,1.5],[Array(5).fill(view),8]])
    assert.equal(balancedCoverage(source,...args),null);
});
