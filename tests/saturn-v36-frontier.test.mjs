import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {combinationFrontier,bridgeSnapshot}=createRequire(import.meta.url)('../assets/pet-tasks.js');
function chart(market,frame,...indicators){
  const state={ready:true,market,frame,indicators};
  return {...bridgeSnapshot(state),state};
}
const source=chart('gold','1h','EMA 20');
const views=[chart('silver','1h','EMA 20'),chart('oil','1h','EMA 20'),chart('eurusd','1h'),chart('gbpusd','1h'),chart('silver','30m')];
const routine=(slot,...indices)=>({slot,adapted:{targets:indices.map(i=>({market:views[i].market,frame:views[i].frame})),limit:8,tolerance:0}});
test('Combination frontier retains the first budget for each routine count including zero and tied choices',()=>{
  const rows=[routine(1,0),routine(2,1),routine(3,2),routine(4,3)];
  const before=JSON.stringify([source,rows,views]);
  const points=combinationFrontier(source,rows,views);
  assert.deepEqual(points.map(p=>[p.limit,p.choices.map(c=>c.slots)]),[
    [0,[[1,2]]],[1,[[1,2,3],[1,2,4]]],[2,[[1,2,3,4]]]
  ]);
  assert.equal(JSON.stringify([source,rows,views]),before);
  assert.deepEqual(combinationFrontier(source,rows,views,[3,4]),[points[2]]);
});
test('Combination frontier includes increased chart coverage at the same routine count and skips unchanged budgets',()=>{
  const rows=[routine(1,0),routine(2,1,2),routine(3,3,4)];
  const points=combinationFrontier(source,rows,views);
  assert.deepEqual(points.map(({limit,choices})=>[limit,choices[0].slots,choices[0].targets.length]),[
    [1,[1,2],3],[3,[2,3],4]
  ]);
  assert.deepEqual(combinationFrontier(source,rows,views,[1,2,3]),[]);
});
test('Combination frontier accepts an exact eight-addition budget and rejects missing destinations',()=>{
  const ref=chart('gold','1h','EMA 20','SMA 30','WMA 40','HMA 50');
  const rows=[routine(1,2),routine(2,3)];
  assert.deepEqual(combinationFrontier(ref,rows,views).map(p=>p.limit),[8]);
  assert.deepEqual(combinationFrontier(ref,rows,[]),[]);
});
