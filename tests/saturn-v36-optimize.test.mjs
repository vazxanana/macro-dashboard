import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {bridgeSnapshot,optimizeGoals}=createRequire(import.meta.url)('../assets/pet-tasks.js');
function chart(market,frame,...indicators){
  const state={ready:true,market,frame,indicators};
  return {...bridgeSnapshot(state),state};
}
const source=chart('gold','1h','EMA 20','SMA 10');
const views=[chart('silver','30m'),chart('oil','1h','EMA 20'),chart('eurusd','1h','SMA 10')];
const goal=({market,frame},matches,urgent)=>({market,frame,matches,urgent});
test('Goal optimizer prioritizes urgent goals and prices exact matches in original stop order',()=>{
  const stops=[goal(views[0],7,1),goal(views[1],1,1),goal(views[2],1,1)];
  const before=structuredClone([stops,views]);
  assert.deepEqual(optimizeGoals(source,stops,[...views].reverse(),2),[
    {indices:[1,2],urgent:2,matches:2,plan:{cost:2,tolerance:0,counts:[1,1]}}
  ]);
  assert.deepEqual(optimizeGoals(source,stops,views,2,0)[0].indices,[0]);
  assert.deepEqual(optimizeGoals(source,stops,views,3).map(c=>c.indices),[[0,1],[0,2]]);
  assert.deepEqual([stops,views],before);
});
test('Goal optimizer favors more matches, fewer edits and then fewer stops',()=>{
  const stops=[goal(views[0],2,2),goal(views[1],1,1),goal(views[2],1,1)];
  assert.deepEqual(optimizeGoals(source,stops,views,2).map(c=>c.indices),[[0]]);
  const alternative=chart('gbpusd','1h','EMA 20');
  const extended=[...stops.slice(0,1),goal(alternative,2,2)];
  assert.deepEqual(optimizeGoals(source,extended,[views[0],alternative],2)[0].indices,[1]);
  extended[0].matches++;
  assert.deepEqual(optimizeGoals(source,extended,[views[0],alternative],2)[0].indices,[0]);
});
test('Goal optimizer limits coverage to four charts and preserves all optimal ties',()=>{
  const charts=['silver','oil','eurusd','gbpusd','gold'].flatMap(m=>[chart(m,'30m','EMA 40','SMA 20'),chart(m,'15m','EMA 80','SMA 40')]);
  const stops=charts.map(c=>goal(c,1,0));
  const choices=optimizeGoals(source,stops,charts,0);
  assert.equal(choices.length,210);assert.deepEqual(choices[0].indices,[0,1,2,3]);
  assert.equal(optimizeGoals(source,stops,charts,0,9).length,84);
});
test('Goal optimizer excludes missing, incompatible and full charts and refuses an impossible requirement',()=>{
  const full=chart('oil','30m',...Array(11).fill('RSI 14')),invalid=chart('silver','4h');
  const charts=[views[0],full,invalid],stops=[...charts,views[2]].map(c=>goal(c,1,0));
  assert.deepEqual(optimizeGoals(source,stops,charts,2)[0].indices,[0]);
  for(const required of [1,2,3,4,-1])assert.deepEqual(optimizeGoals(source,stops,charts,2,required),[]);
  assert.deepEqual(optimizeGoals(source,[stops[0],stops[0]],charts,2),[]);
});
