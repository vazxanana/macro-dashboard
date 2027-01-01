import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const parse=tasks.chartBatchIntent;
const grid='open Gold 1h and Bitcoin 4h side by side, ';
const snapshot={panels:[{market:'xau',frame:'1h'},{market:'btc',frame:'4h'}],activeChart:2};
const length={field:'length',value:12},mult={field:'multiplier',value:2.5};
const saved=(...inputs)=>({t:'saved',name:'london lines',inputs});
const ema={t:'ema',n:20},fib={drawing:'draw fibonacci'};

test('native studies stay separate from named input overrides before a drawing',()=>{
 for(const settings of ['length 12','input length set to 12','Length to 12','length=12','input "Length" 12']){
  const q='open Gold 1h and add saved indicator London Lines with '+settings+' and EMA 20 then draw Fibonacci';
  assert.deepEqual(parse(q),{market:'xau',frame:'1h',steps:[{indicators:[saved(length),ema]},fib]},q);
 }
 assert.deepEqual(parse('add custom indicator London Lines with length 12')?.steps,[{indicators:[saved(length)]}]);
 assert.deepEqual(parse('add saved indicator London Lines with input RSI 14 and RSI 14')?.steps,
  [{indicators:[saved({field:'rsi',value:14}),{t:'rsi',n:14}]}]);
});

test('several typed inputs apply across a new or existing chart grid',()=>{
 const q='add saved indicator London Lines with length 12 and multiplier 2.5 and EMA 20 on both then draw Fibonacci on Gold';
 for(const plan of [tasks.chartPanelsIntent(grid+q),tasks.chartPanelFollowup(q,snapshot)]){
  assert.deepEqual(plan?.panelSteps,[{indicators:[saved(length,mult),ema]},{index:0,...fib}]);
 }
 const data=parse('apply saved script “High & Low” with input “MA Length” 10, multiplier -0.5 and enabled off then draw Fibonacci');
 assert.deepEqual(data?.steps,[{indicators:[{t:'saved',name:'high & low',inputs:[
  {field:'ma length',value:10},{field:'multiplier',value:-.5},{field:'enabled',value:false}
 ]}]},fib]);
});

test('false and zero survive, and up to six fields can be named',()=>{
 const q='add saved indicator London Lines with a 0, b false, c on, d off, e true and f .5';
 assert.deepEqual(parse(q)?.steps,[{indicators:[saved(...[0,false,true,false,true,.5].map((value,i)=>({field:'abcdef'[i],value})))]}]);
 assert.equal(parse(q+' and g 7'),null);
});

test('invalid fields, repeated scripts, malformed studies and trading clauses reject the complete group',()=>{
 for(const suffix of ['length 12 and Length 50','length 12 and input "LENGTH" 13','constructor 1','__proto__ 1',
  'length NaN','length Infinity','length 1e999','length 99999999999999999','length 10 and EMA 999','length 10 and EMA 0',
  'length 10 and fib 40','length 10 and buy 3','length 10 and cancel order 12','length 10 then close 3',
  'length 12 and saved indicator London Lines with length 20','length 12 and custom indicator London Lines']){
  const q='add saved indicator London Lines with '+suffix;
  assert.equal(parse(q+' then draw Fibonacci'),null,suffix);
  assert.equal(tasks.chartPanelsIntent(grid+q+' on both'),null,suffix);
  assert.equal(tasks.chartPanelFollowup(q+' on both',snapshot),null,suffix);
 }
});
