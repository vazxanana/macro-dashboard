import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {bridgeSnapshot,routeSubsets}=createRequire(import.meta.url)('../assets/pet-tasks.js');
function view(market,period){
  const state={ready:true,market,frame:'1h',indicators:['EMA '+period]};
  return {...bridgeSnapshot(state),state};
}
const source=view('gold',20);
const views=[view('silver',20),view('oil',21),view('eurusd',45),view('gbpusd',24)];

test('Route subsets rank all feasible combinations by coverage, tolerance, cost and stop order',()=>{
  const original=JSON.stringify(views);
  const choices=routeSubsets(source,views,0,1);
  assert.equal(choices.length,15);
  assert.deepEqual(choices[0],{indices:[0,1,2,3],plan:{tolerance:20,cost:1,counts:[0,0,1,0]}});
  assert.deepEqual(choices.slice(1,5).map(x=>x.indices),[[0,1,2],[0,1,3],[0,2,3],[1,2,3]]);
  assert.deepEqual(choices.at(-4).indices,[0]);
  assert.equal(JSON.stringify(views),original);
});

test('Route subsets keep the required stop and drop combinations that exceed the budget',()=>{
  assert.deepEqual(routeSubsets(source,views,0,0,2),[]);
  const choices=routeSubsets(source,views,0,0,0);
  assert.deepEqual(choices.map(x=>x.indices),[[0,1,3],[0,1],[0,3],[0]]);
  assert.deepEqual(choices[0].plan,{tolerance:20,cost:0,counts:[0,0,0]});
  assert.deepEqual(routeSubsets(source,[views[1]],5,1,0),[{indices:[0],plan:{tolerance:5,cost:0,counts:[0]}}]);
});

test('Route subsets prioritize lower cost over earlier indices at the same tolerance and reject invalid selections',()=>{
  assert.deepEqual(routeSubsets(source,[views[2],views[0]],0,1).map(x=>x.indices),[[0,1],[1],[0]]);
  for(const required of [-1,0.5,4])assert.deepEqual(routeSubsets(source,views,0,1,required),[]);
  assert.deepEqual(routeSubsets(source,[],0,1),[]);
  assert.deepEqual(routeSubsets(source,[...views,source],0,1),[]);
});
