import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {routineCosts,bridgeSnapshot}=createRequire(import.meta.url)('../assets/pet-tasks.js');
function chart(market,frame,...indicators){
  const state={ready:true,market,frame,indicators};
  return {...bridgeSnapshot(state),state};
}
const reference=chart('gold','1h','EMA 20','SMA 10');
const silver=chart('silver','30m','EMA 42','SMA 20'),oil=chart('oil','1h','EMA 20','SMA 10');
const euro=chart('eurusd','1h');
function routine(slot,views,limit,tolerance=0){
  return {slot,uses:8-slot,affinity:2,adapted:{targets:views.map(({market,frame})=>({market,frame})),limit,tolerance}};
}

test('Routine pricing orders survey views by destination and retains the cheapest alternative',()=>{
  const ranked=[routine(1,[silver,oil],1),routine(2,[oil,silver],0)];
  const views=[oil,silver],before=JSON.stringify([reference,ranked,views]);
  const result=routineCosts(reference,ranked,views);
  assert.deepEqual(result,[
    {...ranked[0],plan:{tolerance:0,cost:1,counts:[1,0]},minimum:0},
    {...ranked[1],plan:{tolerance:5,cost:0,counts:[0,0]},minimum:0}
  ]);
  assert.equal(JSON.stringify([reference,ranked,views]),before);
});
test('Routine pricing sorts by affordability, tolerance, cost and previous rank',()=>{
  const ranked=[routine(1,[euro],1),routine(2,[silver],0),routine(3,[euro],2),
    routine(5,[oil],0),routine(4,[oil],1),routine(6,[silver],1)];
  const result=routineCosts(reference,ranked,[silver,euro,oil]);
  assert.deepEqual(result.map(x=>x.slot),[5,4,6,3,2,1]);
  assert.equal(result.at(-1).plan,null);
  assert.equal(result.at(-1).minimum,2);
});
test('Routine pricing cannot quote missing, ambiguous or full charts',()=>{
  const full=chart('oil','30m',...Array(11).fill('ATR 5'));
  const ranked=[routine(1,[silver],8),routine(2,[oil],8),routine(3,[full],8)];
  assert.deepEqual(routineCosts(reference,ranked,[oil,oil,full]),ranked.map(item=>({...item,plan:null,minimum:null})));
});
