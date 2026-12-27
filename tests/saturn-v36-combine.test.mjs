import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {combineRoutines,bridgeSnapshot}=createRequire(import.meta.url)('../assets/pet-tasks.js');
function chart(market,frame,...indicators){
  const state={ready:true,market,frame,indicators};
  return {...bridgeSnapshot(state),state};
}
const source=chart('gold','1h','EMA 20');
const views=[chart('silver','30m'),chart('oil','1h'),chart('eurusd','1h'),chart('gbpusd','1h','EMA 20'),chart('oil','30m')];
const targets=ids=>ids.map(i=>({market:views[i].market,frame:views[i].frame}));
const routine=(slot,ids,limit=8)=>({slot,adapted:{targets:targets(ids),tolerance:0,limit}});
test('Combined routines share chart edits, retain target order and maximize routine count',()=>{
  const rows=[routine(2,[1,0]),routine(1,[0,3]),routine(3,[0]),routine(4,[2,4])];
  const before=JSON.stringify([rows,views]);
  assert.deepEqual(combineRoutines(source,rows,views,2),[{
    slots:[2,1,3],targets:targets([1,0,3]),plan:{tolerance:0,cost:2,counts:[1,1,0]},saved:2
  }]);
  assert.equal(JSON.stringify([rows,views]),before);
});
test('Combined routines return every optimal tie and honor mandatory slots',()=>{
  const rows=[routine(1,[0]),routine(2,[1]),routine(3,[2])];
  assert.deepEqual(combineRoutines(source,rows,views,2).map(x=>x.slots),[[1,2],[1,3],[2,3]]);
  assert.deepEqual(combineRoutines(source,rows,views,2,[3]).map(x=>x.slots),[[1,3],[2,3]]);
  assert.deepEqual(combineRoutines(source,rows,views,2,[4]),[]);
  assert.deepEqual(combineRoutines(source,rows,views,2,[2,2]),[]);
});
test('Combined routines enforce individual exact limits and reject infeasible or oversized unions',()=>{
  const rows=[routine(1,[0],0),routine(2,[1])];
  rows[0].adapted.tolerance=5;
  assert.deepEqual(combineRoutines(source,rows,[chart('silver','30m','EMA 42'),views[1]],8),[]);
  assert.deepEqual(combineRoutines(source,[routine(1,[0,1,2]),routine(2,[3,4])],views,8),[]);
  assert.deepEqual(combineRoutines(source,[routine(1,[0]),routine(1,[1])],views,8),[]);
  assert.deepEqual(combineRoutines(source,[routine(1,[0]),routine(2,[1])],views.slice(1),8),[]);
});
test('Combined routines prefer more distinct charts and then lower exact cost',()=>{
  const rows=[routine(1,[0,1]),routine(2,[2,3]),routine(3,[2,4])];
  assert.deepEqual(combineRoutines(source,rows,views,8).map(x=>x.slots),[[1,2]]);
});
