import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const choices=[{t:'ema',name:'EMA 20'},{t:'rsi',name:'RSI 14'},{t:'wma',name:'WMA 30'}];
const parse=(text,list=choices)=>tasks.chartOrderedStudyDrawings(text,list);
const fib={drawing:'draw fibonacci'},box={drawing:'draw a box'};
const hide={index:1,action:'hide'},edit={index:0,action:'edit',inputs:[{field:'length',value:30}]};
const add={action:'add',study:{t:'ema',n:100}},remove={index:2,action:'remove'};

test('ordered plans keep each drawing between its original study transactions',()=>{
 for(const [q,expected] of [
  ['draw Fibonacci then hide RSI then draw a box then change EMA to 30',[fib,{changes:[hide]},box,{changes:[edit]}]],
  ['hide RSI then draw Fibonacci then change EMA to 30',[{changes:[hide]},fib,{changes:[edit]}]],
  ['draw a box then hide RSI, change EMA to 30',[box,{changes:[hide,edit]}]],
  ['Saturn, could you please plot fib and then change E M A to thirty?',[fib,{changes:[edit]}]],
  ['mark support and resistance and draw a box, then hide RSI and add EMA 100',[{drawing:'mark support and resistance'},box,{changes:[hide,add]}]],
  ['add EMA 100 then draw Fibonacci then hide RSI',[{changes:[add]},fib,{changes:[hide]}]],
  ['hide RSI then draw fib then add EMA 100',[{changes:[hide]},fib,{changes:[add]}]],
  ['draw Fibonacci then replace EMA with SMA 50 and show RSI then draw a box',[fib,{changes:[{index:0,action:'replace',study:{t:'sma',n:50}},{index:1,action:'show'}]},box]],
  ['remove WMA then draw Fibonacci then change EMA to 30 then draw a box',[{changes:[remove]},fib,{changes:[edit]},box]],
  ['remove EMA then draw Fibonacci then hide RSI then draw a box then remove WMA',[{changes:[{index:0,action:'remove'}]},fib,{changes:[hide]},box,{changes:[remove]}]]
 ])assert.deepEqual(parse(q),expected,q);
});

test('ambiguous copies require a unique existing name or narrowed picker snapshot',()=>{
 const copies=choices.concat({t:'ema',name:'EMA 100'});
 assert.equal(parse('draw fib then hide EMA',copies),null);
 assert.deepEqual(parse('draw fib then hide EMA 100',copies),[fib,{changes:[{index:3,action:'hide'}]}]);
 assert.deepEqual(parse('draw fib then hide EMA',[copies[3]]),[fib,{changes:[{index:0,action:'hide'}]}]);
});

test('action budget counts expanded drawing and indicator lists across all blocks',()=>{
 const q='draw Fibonacci, key levels, trend lines, a box, supply, demand then hide RSI and remove WMA';
 assert.equal(parse(q)?.length,7);
 assert.equal(parse(q+' then draw liquidity'),null);
 assert.equal(parse(q+' and change EMA to 30'),null);
});

test('ordered plans reject partial operations, duplicate targets, trades and other routing scopes',()=>{
 for(const q of [
  'draw Fibonacci','hide RSI then draw Fibonacci','add SMA 50 then draw Fibonacci',
  'draw Fibonacci then add SMA 50','draw Fibonacci then draw key levels','change EMA to 30 then hide RSI',
  'hide RSI then draw fib then show RSI','plot fib then hide RSI then draw Fibonacci',
  'draw a box then hide RSI then add EMA 100 then draw Fibonacci then add EMA 100',
  'draw fib then hide RSI then change RSI to 10','draw fib then hide RSI then buy gold',
  'draw fib and sell gold then hide RSI','draw a box then remove WMA and cancel my orders',
  'ask before drawing then hide RSI','draw Fibonacci then remove WMA if gold rises',
  'draw Fibonacci on chart 2 then remove WMA','draw a box then hide unknown then remove WMA',
  'draw key levels then add saved indicator test then remove WMA','draw fib then change the length to 30',
  'draw Fibonacci then hide the second one','draw Fibonacci then hide RSI then',
  'draw Fibonacci then hide RSI then draw a box and invalid','draw fib then hide RSI?','draw fib then hide RSI\n'
 ])assert.equal(parse(q),null,q);
});
