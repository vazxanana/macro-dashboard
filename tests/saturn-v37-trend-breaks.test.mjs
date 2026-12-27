import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {trendBreaks}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const time=i=>100+i+(i>6?1000:0);
const sample=()=>[10,10,20,10,10,17,10,10,14,14,14,10,12,10].map((close,i)=>({time:time(i),open:close,close,high:close,low:close}));
const geometry={from:time(2),to:time(5),start:20,end:17};
test('A descending high line uses candle indices, counts distinct upward breaks and excludes the live bar',()=>{
  const bars=sample();
  assert.deepEqual(trendBreaks(bars,geometry,'highTrend'),{events:[
    {time:time(9),price:14,side:'up'},{time:time(12),price:12,side:'up'}
  ],level:10,to:time(12)});
  assert.deepEqual(trendBreaks(bars.slice(0,13),geometry,'highTrend').events,[{time:time(9),price:14,side:'up'}]);
});
test('Low trend breaks use the inverse crossing and exclude moves during confirmation',()=>{
  const data=sample().map(({time,close})=>({time,open:30-close,close:30-close,high:30-close,low:30-close}));
  const low={...geometry,start:10,end:13};
  assert.deepEqual(trendBreaks(data,low,'lowTrend'),{events:[
    {time:time(9),price:16,side:'down'},{time:time(12),price:18,side:'down'}
  ],level:20,to:time(12)});
  for(const i of [7,8])Object.assign(data[i],{open:14,close:14,low:14,high:14});
  assert.deepEqual(trendBreaks(data,low,'lowTrend').events,[{time:time(12),price:18,side:'down'}]);
});
test('Unconfirmed or changed anchors, malformed history and unsafe projections fail closed',()=>{
  assert.equal(trendBreaks(sample().slice(0,9),geometry,'highTrend'),null);
  assert.equal(trendBreaks(sample(),{...geometry,start:19},'highTrend'),null);
  assert.equal(trendBreaks(sample(),geometry,'other'),null);
  for(const [i,patch] of [[0,{high:20}],[7,{high:17}],[8,{low:0}],[9,{time:time(8)}],[10,{close:Infinity}]]){
    const bars=sample();
    Object.assign(bars[i],patch);
    assert.equal(trendBreaks(bars,geometry,'highTrend'),null);
  }
  const steep=sample();
  steep[2].high=40;
  assert.equal(trendBreaks(steep,{...geometry,start:40},'highTrend'),null);
});
