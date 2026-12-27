import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {visibleDrawingBars}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const bars=Object.freeze(Array.from({length:305},(_,i)=>Object.freeze({time:100+i*5})));
const scale=(from,to)=>({getVisibleRange:()=>({from,to})});
test('Visible drawing candles include exact boundaries and tolerate endpoints in gaps',()=>{
  assert.deepEqual(visibleDrawingBars(bars,scale(105,125)),bars.slice(1,6));
  assert.deepEqual(visibleDrawingBars(bars,scale(101,128)),bars.slice(1,6));
  assert.deepEqual(visibleDrawingBars(bars,scale(1,1595)),bars.slice(0,300));
});
test('Empty, short, oversized or invalid viewports return no drawing history',()=>{
  for(const bounds of [[105,120],[1,99],[100,1600],[300,100],[100,100],[0,200],['100',200],[100,NaN],[{},{}]]){
    assert.equal(visibleDrawingBars(bars,scale(...bounds)),null);
  }
  for(const bad of [null,{}, {getVisibleRange:()=>null},{getVisibleRange(){throw new Error('chart closed');}}]){
    assert.equal(visibleDrawingBars(bars,bad),null);
  }
});
test('The entire timeline must be ordered even outside the viewport',()=>{
  for(const bad of [null,[],[null,...bars],... [0,100,1620,1621.5,Infinity].map(time=>[...bars,{time}])]){
    assert.equal(visibleDrawingBars(bad,scale(100,125)),null);
  }
});
