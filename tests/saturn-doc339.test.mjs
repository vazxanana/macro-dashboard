import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const {parse,verify}=new Function(src.slice(src.indexOf(' function historyFocusRequest('),src.indexOf(' function impactQuestion('))+'return {parse:historyFocusRequest,verify:verifiedHistoryBar}')();
const series=[{time:100,close:7},{time:200,close:10},{time:5000,close:12,live:true}];
test('focus the closed candle preceding a decision across a market gap',()=>{
 assert.deepEqual(verify(series,[{time:1,close:8},...series],5000),{time:200,close:10});
 assert.deepEqual(verify(series,series,200),{time:100,close:7});
 assert.equal(verify(series,series,100),null);
 assert.equal(verify(series,series,4000),null);
});
test('reject stale values, incomplete bars, duplicate boundaries and missing history',()=>{
 for(const patch of [{close:11},{time:201},{high:33},{live:true},{complete:false}]){
  const live=structuredClone(series);Object.assign(live[1],patch);
  assert.equal(verify(series,live,5000),null);
 }
 assert.equal(verify(series,[...series,series.at(-1)],5000),null);
 assert.equal(verify(series,series.slice(0,2),5000),null);
});
test('only direct focus and clear requests are handled',()=>{
 for(const q of ['Show me that candle','Highlight this bar on my chart','Go to the selected result','Show it on the chart.'])assert.equal(parse(q),'focus');
 for(const q of ['Clear highlight','Remove the candle highlight'])assert.equal(parse(q),'clear');
 for(const q of ['Clear chart','Show that candle then buy','Draw a box','Previous candle','Highlight my last trade'])assert.equal(parse(q),null);
});
