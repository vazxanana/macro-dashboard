import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const choices=[{t:'ema',name:'EMA 20'},{t:'rsi',name:'RSI 14'},{t:'wma',name:'WMA 30'}];
const parse=(text,list=choices)=>tasks.chartStudyDrawingChanges(text,list);
const hide={index:1,action:'hide'},show={index:1,action:'show'};
const edit={index:0,action:'edit',inputs:[{field:'length',value:30}]};
const add={action:'add',study:{t:'ema',n:100}};
const replace={index:0,action:'replace',study:{t:'sma',n:50}};

test('existing indicator changes and drawings preserve order and canonical names',()=>{
 for(const [q,changes,drawings] of [
  ['hide RSI, change EMA to 30, then draw Fibonacci',[hide,edit],['draw fibonacci']],
  ['replace EMA with SMA 50 and draw key levels',[replace],['draw key levels']],
  ['remove WMA and add EMA 100 then draw Fibonacci',[{index:2,action:'remove'},add],['draw fibonacci']],
  ['show RSI then mark support and resistance and draw Fibonacci',[show],['mark support and resistance','draw fibonacci']],
  ['Saturn, could you please change E M A to thirty then plot fib?',[edit],['draw fibonacci']],
  ['adjust EMA to 30 and show RSI then show supply and demand',[edit,show],['mark supply and demand']],
  ['plot EMA 100 and hide RSI then draw trend lines and a box',[add,hide],['draw trend lines','draw a box']],
  ['hide RSI and map supply and demand with Fibonacci',[hide],['map supply and demand with fibonacci']],
  ['hide RSI then highlight highs and lows over the last 30 candles',[hide],['mark highs and lows over the last 30 candles']]
 ])assert.deepEqual(parse(q),{changes,drawings},q);
});
test('an existing copy must be named unambiguously before a drawing is queued',()=>{
 const copies=[...choices,{t:'ema',name:'EMA 100'}];
 assert.equal(parse('hide EMA then draw fibonacci',copies),null);
 assert.deepEqual(parse('hide EMA 100 then draw fibonacci',copies),{changes:[{index:3,action:'hide'}],drawings:['draw fibonacci']});
 assert.deepEqual(parse('hide EMA then draw fibonacci',[copies[3]]),{changes:[{index:0,action:'hide'}],drawings:['draw fibonacci']});
});
test('one combined request is limited to eight actions and no repeated drawings',()=>{
 const q='hide RSI then draw fibonacci, key levels, trend lines, a box, supply, demand, liquidity';
 assert.equal(parse(q)?.drawings.length,7);
 assert.equal(parse(q+', support'),null);
 assert.equal(parse('hide RSI then plot fib and draw Fibonacci'),null);
 assert.equal(parse('hide RSI and remove RSI then draw Fibonacci'),null);
});
test('never emit partial plans for unsupported targets, trades or drawings',()=>{
 for(const q of [
  'add SMA 50 then draw Fibonacci','plot EMA 100 and show key levels','draw Fibonacci then hide RSI',
  'set the length to 30 then draw Fibonacci','hide RSI and draw Fibonacci then show EMA',
  'hide RSI then draw Fibonacci then buy gold','hide RSI and sell 2 then draw Fibonacci',
  'remove WMA then draw support and cancel all orders','hide RSI then draw key levels if price rises',
  'hide RSI and draw Fibonacci on chart 2','hide RSI on gold then draw Fibonacci',
  'add saved indicator my test then hide RSI then draw a box','hide RSI then draw a box and my thing',
  'show RSI and mark highs over the last 3 candles','hide RSI then mark trend lines?',
  'hide RSI then draw fib then add EMA 100','hide RSI then draw fib and draw nonsense','hide RSI then draw fib\n'
 ])assert.equal(parse(q),null,q);
});
