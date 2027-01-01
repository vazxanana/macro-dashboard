import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import tasks from '../assets/pet-tasks.js';
import voice from '../assets/saturn-voice.js';

const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const start=src.indexOf('   const spoken=!check&&typeof q===');
const end=src.indexOf('},stop:stopActive',start);
function spoken(q,chartPage=false,check){
 const ask=(text,guard)=>{assert.equal(guard,check);return text;};
 return runInNewContext('(function(){'+src.slice(start,end)+'})()',{window:{AureumPetTasks:tasks},chartPage,ask,q,check});
}
test('spoken multi-step handoff keeps named market, interval, colour, order and count on Desk and chart',()=>{
 const q=voice.fix('Open charts on Nas Dak on the fifteen minute and draw a green fib a nachi over forty bars then mark the high and the low');
 for(const chart of [true,false]){
  const route=spoken(q,chart);
  assert.deepEqual(tasks.chartBatchIntent(route),{market:'nas100',frame:'15m',steps:[
   {drawing:'draw green fibonacci over the last 40 candles'},{drawing:'mark highs and lows'}]});
 }
});
for(const [name,key] of [['N Q','nq'],['X A U U S D','xau'],['bit coin','btc'],['E U R U S D','eurusd']]){
 test('letter and word boundaries in '+name,()=>{
  const q=spoken(voice.fix('Open charts on '+name+' and draw a blue box over the last forty candles'));
  assert.deepEqual(tasks.chartMarkupIntent(q),{market:key,frame:null,drawing:'draw a blue box over the last 40 candles'});
 });
}
test('voice guard, ambiguous markets and partial clauses cannot turn into a new chart command',()=>{
 const start='Open charts on bit coin then draw fib a nachi';
 assert.equal(spoken(start,false,()=>false),start);
 for(const q of [start+'?',start+' then sell',start+' then cancel my trades',start+' and do not mark highs',start+' over zero bars',
  'Open charts on gold or bitcoin and draw a fibo','Open charts on not gold and mark highs and lowes','Open charts on gold and draw a fibo then erase everything']){
  assert.equal(spoken(q),q);
 }
 assert.equal(spoken('draw a trend lime',false),'draw a trend lime');
 assert.equal(spoken('draw a trend lime',true),'draw a trend line');
});
