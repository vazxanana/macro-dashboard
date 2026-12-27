import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {markerBounds}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const time=i=>1700000000+i*60+(i>=10?7200:0);
const bars=Object.freeze(Array.from({length:20},(_,i)=>Object.freeze({time:time(i)})));
test('Marker bounds count candles across gaps and return exact timestamps',()=>{
  assert.deepEqual(markerBounds(bars,time(9)),{from:time(4),to:time(14)});
  assert.equal(markerBounds(bars,time(9)+60),null);
});
test('Marker bounds clip each side independently at the history edges',()=>{
  assert.deepEqual(markerBounds(bars,time(0)),{from:time(0),to:time(5)});
  assert.deepEqual(markerBounds(bars,time(19)),{from:time(14),to:time(19)});
  assert.deepEqual(markerBounds(bars.slice(0,2),time(1)),{from:time(0),to:time(1)});
});
test('Marker lookup rejects unsafe or disordered history even after a match',()=>{
  for(const value of [time(19),time(4),time(20)+0.5,Number.MAX_SAFE_INTEGER+1,NaN]){
    assert.equal(markerBounds([...bars,{time:value}],time(0)),null);
  }
  for(const data of [null,[],[bars[0]],[null,...bars],[{time:0},...bars]])assert.equal(markerBounds(data,time(0)),null);
  for(const invalid of [0,null,String(time(2)),time(1)+0.5])assert.equal(markerBounds(bars,invalid),null);
});
