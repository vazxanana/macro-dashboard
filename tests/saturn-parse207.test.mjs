import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const choices=[
 {t:'wma',name:'WMA 30'}, {t:'ema',name:'EMA 20'}, {t:'rsi',name:'RSI 14'},
 {t:'macd',name:'MACD 12/26/9'}, {t:'bb',name:'Bollinger Bands 20/2'}
];
const parse=(q,list=choices)=>tasks.chartReplaceStudies(q,list);
const replace=(index,study)=>({index,action:'replace',study});
const sma={t:'sma',n:50},ema={t:'ema',n:100},macd={t:'macd',f:12,s:26,g:9};

test('replacement clauses resolve old names and preserve new parameters',()=>{
 for(const [q,expected] of [
  ['replace EMA with SMA 50',[replace(1,sma)]],
  ['Saturn, could you please replace E M A with simple moving average fifty?',[replace(1,sma)]],
  ['swap WMA for EMA 100 and hide RSI',[replace(0,ema),{index:2,action:'hide'}]],
  ['replace EMA with SMA 50 and replace RSI with MACD 12 26 9',[replace(1,sma),replace(2,macd)]],
  ['remove WMA then swap EMA with SMA 50, then show RSI',[{index:0,action:'remove'},replace(1,sma),{index:2,action:'show'}]],
  ['replace EMA with SMA 50 and set MACD fast to 8 and slow to 21',[replace(1,sma),{index:3,action:'edit',inputs:[{field:'fast',value:8},{field:'slow',value:21}]}]],
  ['set RSI to 21 and replace EMA with MACD 12, 26, 9',[{index:2,action:'edit',inputs:[{field:'length',value:21}]},replace(1,macd)]]
 ])assert.deepEqual(parse(q),expected,q);
 assert.deepEqual(parse('replace EMA with SMA 50',[choices[1]]),[replace(0,sma)]);
});
test('duplicate copies need a named period, never a guess or repeated target',()=>{
 const list=choices.concat({t:'ema',name:'EMA 50'});
 assert.equal(parse('replace EMA with SMA 50',list),null);
 assert.deepEqual(parse('replace EMA 50 with SMA 50',list),[replace(5,sma)]);
 assert.equal(parse('replace EMA 20 with SMA 50 then hide EMA 20',list),null);
 assert.equal(parse('replace EMA with SMA 50 then set EMA to 35'),null);
 assert.equal(parse('replace EMA with SMA 50 then replace SMA with EMA 10'),null);
});
test('invalid, custom and unrelated instructions never return a partial replacement',()=>{
 for(const q of ['hide RSI and set EMA to 25','replace the first one with SMA 50','swap RSI for','replace all with SMA 50',
  'swap EMA for RSI 14 and SMA 50','replace EMA with saved indicator Alpha','replace EMA with custom indicator Alpha',
  'replace EMA with SMA 501','replace EMA with MACD 26 12 9','replace EMA with SMA 50 and buy gold',
  'replace EMA with SMA 50 then cancel orders','replace EMA with RSI 14 if gold rises','replace EMA with SMA 50 and hide unknown',
  'replace EMA with SMA 50 then hide RSI and sell','replace EMA with SMA 50 on chart 2','replace EMA with SMA 50?'])
  assert.equal(parse(q),null,q);
 assert.equal(parse('replace Alpha with SMA 50',[{t:'custom',name:'Alpha'}]),null);
 assert.equal(tasks.chartMixedStudies('hide RSI and change EMA to 30 and replace WMA with SMA 50',choices),null);
});
