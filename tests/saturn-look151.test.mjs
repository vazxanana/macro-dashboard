import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import core from '../assets/cp-core.js';
const parse=tasks.chartLookIntent;
test('every chart palette button and displayed palette name maps to the native chart preset',()=>{
 for(const {id,name} of core.PRESETS){
  for(const q of ['use the '+id+' chart preset','switch to the '+name+' chart theme','set chart look to '+name])
   assert.deepEqual(parse(q),{action:'apply',preset:id,patch:{}},q);
 }
 assert.deepEqual(parse('use the Eclipse chart preset and hide grid lines'),{action:'apply',preset:'eclipse',patch:{grid:false}});
 assert.deepEqual(parse('Saturn, please apply the Night chart preset, show grid lines and set chart background to #011.'),{action:'apply',preset:'night',patch:{grid:true,bg:'#001111'}});
});
test('chart appearance controls cover menu, inspection, undo, reset and grid visibility',()=>{
 for(const [q,action] of [['list chart themes','list'],['what are my chart colours','inspect'],['What are my chart colors?','inspect'],['undo chart colours','undo'],['reset chart colours','reset']])
  assert.deepEqual(parse(q),{action},q);
 for(const [q,grid] of [['show grid lines',true],['hide grid lines',false],['turn off the chart grid',false],['switch grid lines on',true]])
  assert.deepEqual(parse(q),{action:'apply',patch:{grid}},q);
});
test('whole candles set body, border and wick for the requested direction only',()=>{
 assert.deepEqual(parse('make bullish candles teal and bearish candles red'),{action:'apply',patch:{
  up:'#008080',bUp:'#008080',wUp:'#008080',dn:'#ff0000',bDn:'#ff0000',wDn:'#ff0000'}});
 assert.deepEqual(parse('paint rising candlesticks #A4F'),{action:'apply',patch:{up:'#aa44ff',bUp:'#aa44ff',wUp:'#aa44ff'}});
});
test('individual chart parts and grid can change together without overwriting other colours',()=>{
 for(const [q,patch] of [
  ['set chart background to #112233',{bg:'#112233'}],
  ['make candle wicks white',{wUp:'#ffffff',wDn:'#ffffff'}],
  ['change candle bodies to dark blue, set bearish borders to white and hide the grid',{up:'#00008b',dn:'#00008b',bDn:'#ffffff',grid:false}],
  ['set up candle wick to #AABBCC then make falling wicks red',{wUp:'#aabbcc',wDn:'#ff0000'}],
  ['change the rising candle body colour to #112233 and the down candle outline to orange',{up:'#112233',bDn:'#ffa500'}]
 ])assert.deepEqual(parse(q),{action:'apply',patch},q);
});
test('a conflict, unsafe continuation or unknown phrase cannot partially apply a colour change',()=>{
 for(const q of [
  'show grid lines and turn off the grid','set chart background red and set chart background blue',
  'make candles blue and bearish wicks white','make bullish candles red,','make bullish candleswick blue',
  'make candle wicks white then buy gold','show grid and close my position','show grid lines if the price drops',
  'do not change chart background to red','make chart background red?','set chart background to #12345',
  'make the page background white','use dark mode','set theme to dark','use the blue chart preset and use the paper chart preset',
  'show chart types','use a custom chart preset','paint borders gold','show chart colours','change chart type to candles',
  'make bullish candles blue and bearish candles chartreuse','set chart background to constructor','',null,{},'show grid\nhide grid'
 ])assert.equal(parse(q),undefined,q);
});
