import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {drawingWindow}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const time=i=>1700000000+i*60;
const bars=Object.freeze(Array.from({length:40},(_,i)=>Object.freeze({time:time(i)})));
test('Logical padding rounds up ten percent of the inclusive span and has a two-bar minimum',()=>{
  assert.deepEqual(drawingWindow(bars,time(5),time(25)),{from:2,to:28});
  assert.deepEqual(drawingWindow(bars,time(5),time(24)),{from:3,to:26});
  assert.deepEqual(drawingWindow(bars,time(7),time(7)),{from:5,to:9});
});
test('Clipping keeps both anchors visible at the edges of the history',()=>{
  assert.deepEqual(drawingWindow(bars,time(0),time(1)),{from:0,to:3});
  assert.deepEqual(drawingWindow(bars,time(38),time(39)),{from:36,to:39});
  assert.deepEqual(drawingWindow(bars.slice(0,2),time(0),time(0)),{from:0,to:1});
});
test('Both anchors must match exactly and the entire timeline must be valid',()=>{
  for(const [from,to] of [[time(1)+1,time(3)],[time(2),time(5)-1],[time(2),time(1)],[0,time(4)],[time(1),'4']]){
    assert.equal(drawingWindow(bars,from,to),null);
  }
  for(const value of [time(39),time(3),time(40)+0.5,Number.MAX_SAFE_INTEGER+1,NaN]){
    assert.equal(drawingWindow([...bars,{time:value}],time(0),time(2)),null);
  }
  for(const data of [null,[],[bars[0]],[{time:0},...bars],[null,...bars]])assert.equal(drawingWindow(data,time(0),time(0)),null);
});
