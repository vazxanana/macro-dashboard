import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import core from '../assets/cp-core.js';
const setup=tasks.chartSetupIntent,interval=tasks.chartIntervalIntent;
test('chart setup commands preserve exact names and separate read from load',()=>{
 for(const [q,want] of [
  ['save this chart setup as London',{action:'save',name:'London'}],
  ['Saturn, please save the current chart setup as Tokyo 5m.',{action:'save',name:'Tokyo 5m'}],
  ['load chart setup London',{action:'load',name:'London'}],
  ['apply my saved chart setup “NY & Asia”',{action:'load',name:'NY & Asia'}],
  ['list my chart setups',{action:'list'}],
  ['show me saved chart setups?',{action:'list'}],
  ['what is in chart setup London?',{action:'inspect',name:'London'}],
  ['inspect chart setup São Paulo',{action:'inspect',name:'São Paulo'}],
  ['rename chart setup London to Morning',{action:'rename',name:'London',to:'Morning'}],
  ['undo chart setup',{action:'undo'}]
 ])assert.deepEqual(setup(q),want,q);
});
test('setup commands never take drawings, layouts, trades, or incomplete names',()=>{
 for(const q of [null,'save this chart setup','rename chart setup X to','load setup London','save chart layout as London',
  'draw trade setup','list my setups','show setups','open trade panel','load chart setup London and buy',
  'load chart setup London then switch to NQ','load chart setup London?','save chart setup as <script>',
  'save chart setup as London, open orders','save chart setup as '+ 'x'.repeat(25),'save chart setup as demo\nthen sell',
  'rename chart setup A to B to C','do not load chart setup London','use chart setup London if bullish'])
  assert.equal(setup(q),undefined,String(q));
});
test('timeframe edits map words and native units without conflating minutes and months',()=>{
 for(const t of core.TFS)assert.deepEqual(interval('pin '+t.id),{action:'pin',tf:t.id});
 for(const [q,action,tf] of [
  ['pin 15m to my favourite timeframes','pin','15m'],['pin 60m','pin','1h'],['pin 1 month','pin','1M'],
  ['unpin 1h','unpin','1h'],['unpin 15 minutes from my favorites','unpin','15m'],
  ['create a 7 minute timeframe','create','7m'],['create custom timeframe 7m','create','7m'],
  ['add a 3-month interval','create','3M'],['remove custom timeframe 7m','remove','7m'],
  ['remove my custom 2 day timeframe','remove','2d'],['use my custom timeframe 7m','select','7m'],
  ['switch to my favourite timeframe 15m','select','15m'],['select my pinned interval 4h','select','4h']
 ])assert.deepEqual(interval(q),{action,tf},q);
 assert.deepEqual(interval('list my timeframes'),{action:'list'});
 assert.deepEqual(interval('undo timeframe changes'),{action:'undo'});
});
test('timeframe parser refuses unrelated navigation, incompatible units and mixed commands',()=>{
 for(const q of ['switch to 15m','use my timeframe 7m','switch to my custom timeframe 1h then sell','select 5m',
  'pin 15','pin 1h and show NQ','pin 2h from my favourites','unpin 15m to favorites','pin 1h?',
  'pin 2.5h','pin 0m','create a 9999999 hour timeframe','pin 33M','remove timeframe 15m','delete 5m interval',
  'never pin 7m','pin 7m unless busy','list my layouts','open timeframe menu','draw 5m levels',null])
  assert.equal(interval(q),undefined,String(q));
});
