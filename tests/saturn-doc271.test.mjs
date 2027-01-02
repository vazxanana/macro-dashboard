import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';
import core from '../assets/cp-core.js';
const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const {compileStrategyDocument,checkStrategyConditions,strategyFrames}=window.AureumCompanionLibrary;
const compile=q=>compileStrategyDocument('Timeframe: H4\nCondition: '+q+'\nMark fair value gaps',tools);
const bar=(low=9,high=11,open=10,close=10)=>({low,high,open,close});
const series=(...tail)=>[...Array.from({length:25},()=>bar()),...tail].map((b,i)=>({...b,time:14400*(i+1)}));
const low=bar(7,10),high=bar(10,13),up=bar(12,14,12,13),down=bar(6,8,8,7),live=bar(1,20);
const passes=(q,data)=>checkStrategyConditions(compile(q).conditions,data,core)?.pass;
const pair='bullish liquidity sweep followed by a bullish FVG within three candles';
test('sequence is ordered, excludes the live bar, and includes the exact time limit',()=>{
 assert.equal(passes(pair,series(low,bar(),bar(),up,live)),true);
 assert.equal(passes(pair,series(low,bar(),bar(),bar(),up,live)),false);
 assert.equal(passes(pair,series(low,bar(),bar(),up)),false);
 assert.equal(passes(pair,series(up,bar(),bar(),low,live)),false);
 assert.equal(passes(pair,series(bar(),bar(),bar(),up,live)),false);
 assert.equal(passes('bearish sweep then bearish fair value gap within 3 bars',series(high,bar(),bar(),down,live)),true);
});
test('open gaps use the chart tool’s strict wick boundaries',()=>{
 for(const b of [up,down,bar(11,13,11,12),bar(6,9,7,8),bar()]){
  const candles=series(bar(),bar(),b,live);
  const last=tools.openGaps(candles,10).find(g=>g.from===candles.at(-2).time);
  assert.equal(passes('bullish fair value gap',candles),last?.side==='up');
  assert.equal(passes('bearish FVG',candles),last?.side==='down');
 }
});
test('sweep conditions match the X Charts wick sweep tool, including ambiguous candles',()=>{
 for(const b of [low,high,bar(7,13),bar(7,10,10,9),bar(9,13,10,11),bar()]){
  const candles=series(b,live);
  const mark=tools.wickSweeps(candles,20,5).find(e=>e.time===candles.at(-2).time);
  assert.equal(passes('sell-side liquidity sweep',candles),mark?.side==='up');
  assert.equal(passes('buy side sweep',candles),mark?.side==='down');
  assert.equal(passes('two-sided sweep',candles),mark?.side==='both');
  assert.equal(passes('liquidity sweep',candles),!!mark);
 }
});
test('previous-candle sweeps and body engulfing are distinct from a full outside bar',()=>{
 const bars=series(bar(7,13,11,9),bar(8,12,8,12),live);
 assert.equal(passes('bullish engulfing candle',bars),true);
 assert.equal(passes('inside bar',bars),true);
 assert.equal(passes('outside bar',bars),false);
 assert.equal(passes('price sweeps the previous low',series(low,live)),true);
 assert.equal(passes('sweep of the prior high',series(high,live)),true);
});
test('bad data, incomplete history and unsupported sequence wording do not pass',()=>{
 assert.equal(passes(pair,series(low,bar(),bar(),up,live).slice(-10)),undefined);
 assert.equal(passes(pair,series(low,bar(),bar(),{...up,high:8},live)),undefined);
 for(const q of ['bullish sweep then buy','bullish sweep then FVG','sweep then FVG within 51 candles','sweep over 301 bars','liquidity sweep without a close'])
  assert.equal(compile(q).command,null,q);
});
test('a sequence can run on a different timeframe from the chart',async()=>{
 const rules=compile('H4 '+pair).conditions;
 const higher=series(low,bar(),bar(),up,live);
 const base=series(bar(),bar(),live).map((b,i,rows)=>({...b,time:higher.at(-1).time-(rows.length-1-i)*900}));
 const frames=await strategyFrames(rules,'15m',base,async()=>higher);
 assert.equal(checkStrategyConditions(rules,base,core,frames).pass,true);
});
