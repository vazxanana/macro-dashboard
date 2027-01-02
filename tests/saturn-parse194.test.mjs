import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const parse=tasks.chartBatchIntent;
const grid='open Gold 1h and Bitcoin 4h side by side, ';
const snapshot={panels:[{market:'xau',frame:'1h'},{market:'btc',frame:'4h'}],activeChart:2};
const saved={t:'saved',name:'london lines'},ema={t:'ema',n:20},fib={drawing:'draw fibonacci'};

test('saved indicators share one ordered group with native studies before drawings',()=>{
 for(const name of ['saved indicator London Lines','custom indicator named LONDON Lines','my saved chart script London Lines','script called "London Lines"']){
  const q='open Gold 1h and add '+name+' and EMA 20 then draw Fibonacci';
  assert.deepEqual(parse(q),{market:'xau',frame:'1h',steps:[{indicators:[saved,ema]},fib]},q);
 }
 assert.deepEqual(parse('add EMA 20 and saved indicator London Lines then draw Fibonacci')?.steps,[{indicators:[ema,saved]},fib]);
 assert.deepEqual(parse('add saved indicator London Lines')?.steps,[{indicators:[saved]}]);
});

test('literal titles with punctuation remain one name and normalize for lookups',()=>{
 const q='add custom indicator "High & Low" and saved script named “Sa\u0303o Paulo, 2” then draw Fibonacci';
 assert.deepEqual(parse(q)?.steps,[{indicators:[{t:'saved',name:'high & low'},{t:'saved',name:'são paulo, 2'}]},fib]);
});

test('a named script applies to the whole grid, drawings can target one panel',()=>{
 const q='add saved indicator London Lines and EMA 20 on both then draw Fibonacci on Gold';
 for(const plan of [tasks.chartPanelsIntent(grid+q),tasks.chartPanelFollowup(q,snapshot)]){
  assert.deepEqual(plan?.panelSteps,[{indicators:[saved,ema]},{index:0,...fib}]);
 }
 assert.deepEqual(tasks.chartPanelsIntent('compare Gold and Bitcoin with saved indicator London Lines')?.indicators,[saved]);
 assert.equal(tasks.chartPanelFollowup('add saved indicator London Lines on Gold',snapshot),null);
 assert.equal(tasks.chartPanelsIntent(grid+'add saved indicator London Lines on panel 1'),null);
});

test('standalone script library commands keep their original routes and case',()=>{
 for(const q of ['apply saved script London Lines','add custom indicator London Lines','add saved custom indicator London Lines']){
  assert.equal(parse(q),null,q);
  assert.deepEqual(tasks.chartScriptsIntent(q),{action:'apply',name:'London Lines'},q);
 }
});

test('ambiguous, duplicate, source and mixed trading requests never build partial chart groups',()=>{
 for(const title of ['#1','2','number 2','"plot(close)"','foo=bar','"unclosed','London Lines then sell Gold',
  'London Lines and cancel all orders','London Lines then place a buy order','London Lines and close trades',
  'London Lines and saved script LONDON LINES','London Lines then add custom indicator "London Lines"',
  'London Lines unless price rises','a'.repeat(41)]){
  const q='add saved indicator '+title;
  assert.equal(parse('open Gold and '+q+' then draw Fibonacci'),null,title);
  assert.equal(tasks.chartPanelsIntent(grid+q+' on both'),null,title);
  assert.equal(tasks.chartPanelFollowup(q+' on both',snapshot),null,title);
 }
 assert.equal(parse('add saved indicator London Lines then draw Fibonacci then add custom indicator London Lines'),null);
 assert.equal(parse('show saved indicator London Lines then draw Fibonacci'),null);
});
