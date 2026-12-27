import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {retracementLevels}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const bar=(time,low=140,high=160)=>({time,open:150,close:150,low,high});
const up=[bar(1,10,900),bar(2),bar(3,100),bar(4),bar(5,140,200),bar(6)];
function rounded(bars,count){
  const {from,to,levels}=retracementLevels(bars,count);
  return {from,to,levels:levels.map(price=>Number(price.toFixed(10)))};
}
test('Rising swings retrace downward from the high and end at the latest bar',()=>{
  assert.deepEqual(rounded(up,5),{from:3,to:6,levels:[200,176.4,161.8,150,138.2,121.4,100]});
});
test('A repeated low after the high reverses retracement direction',()=>{
  const bars=[...up,bar(7,100),bar(8)];
  assert.deepEqual(rounded(bars,6),{from:5,to:8,levels:[100,123.6,138.2,150,161.8,178.6,200]});
});
test('Ambiguous extremes, invalid candles and insufficient history do not produce levels',()=>{
  assert.equal(retracementLevels([...up,bar(7,100,200)],6),null);
  assert.equal(retracementLevels([...up,bar(5)],6),null);
  assert.equal(retracementLevels(up,7),null);
  assert.equal(retracementLevels(null,5),null);
});
