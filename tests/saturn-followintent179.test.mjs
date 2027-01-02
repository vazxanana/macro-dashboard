import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
const {chartPanelFollowup:parse,chartPanelReference:reference}=tasks;
const gold={market:'xau',frame:'1h'},btc={market:'btc',frame:'4h'},eth={market:'eth',frame:'1m'};
const grid={panels:[gold,btc],activeChart:1},three={panels:[gold,btc,eth],activeChart:2};
const rsi={t:'rsi',n:14},bb={t:'bb',n:20,k:2};
test('shared indicator groups and individual drawings keep spoken order and leave the snapshot alone',()=>{
 const before=structuredClone(grid);
 for(const [study,expected] of [['RSI',rsi],['R S I fourteen',rsi],['Bollinger Bands 20 2',bb]]){
  const q='add '+study+' to both then draw Fibonacci on the second chart';
  assert.deepEqual(parse(q,grid),{panels:[{...gold,drawings:[]},{...btc,drawings:['draw fibonacci']}],
   indicators:[expected],panelSteps:[{indicators:[expected]},{index:1,drawing:'draw fibonacci'}]});
 }
 assert.deepEqual(grid,before);
});
test('explicit ordinal, spoken number, chart name, market and panel references target only the requested panel',()=>{
 for(const q of ['please draw demand on panel 2','mark demand on the second chart','now please plot demand on the 2nd panel',
  'could you mark demand on chart two?','mark demand on Bitcoin','also mark demand on BTC 4h','then mark demand on the active panel']){
  assert.deepEqual(parse(q,three)?.panelSteps,[{index:1,drawing:'mark demand'}],q);
 }
 const q='mark supply on panel 3 then add RSI to all and draw key levels on Gold';
 assert.deepEqual(parse(q,three).panelSteps,[{index:2,drawing:'mark supply'},{indicators:[rsi]},{index:0,drawing:'draw key levels'}]);
});
test('other chart uses original focus and all panels preserve their own order',()=>{
 for(const activeChart of [1,2]){
  assert.deepEqual(parse('plot Fibonacci on the other chart',{...grid,activeChart}).panelSteps,[{index:2-activeChart,drawing:'draw fibonacci'}]);
 }
 const four={panels:[...three.panels,{market:'xag',frame:'5m'}],activeChart:4};
 assert.deepEqual(parse('mark supply across all charts',four).panelSteps,[0,1,2,3].map(index=>({index,drawing:'mark supply'})));
 assert.equal(parse('mark supply on the other chart',three),null);
 assert.equal(parse('mark supply on both',three),null);
});
test('multiple timeframes require an unambiguous match',()=>{
 const chart={panels:[gold,{...gold,frame:'4h'}],activeChart:2};
 assert.equal(parse('mark supply on Gold',chart),null);
 assert.deepEqual(parse('draw key levels on Gold 4h',chart).panelSteps,[{index:1,drawing:'draw key levels'}]);
 assert.equal(parse('mark supply on Gold 1m',chart),null);
});
test('unsupported and partially scoped actions never produce partial plans',()=>{
 for(const q of ['mark supply','draw Fibonacci on the third chart','show demand on BTC then open Gold',
  'mark demand then draw Fibonacci on BTC','add RSI to both then mark demand','add RSI to both and sell gold',
  'draw a box on both then cancel all orders','add EMA 20 on Gold','put RSI on the second chart',
  'draw Fibonacci on BTC then draw Fibonacci on the other chart','draw demand on Gold?',
  'add RSI to both then add RSI 14 on all','compare Gold and BTC with RSI 14','undo indicators',
  'mark supply on ETH','mark supply on panel 0','show supply on panel 2 then close my trades']){
   assert.equal(parse(q,grid),null,q);
 }
});
test('malformed and out-of-range snapshots do not resolve',()=>{
 for(const snap of [null,{},[],{...grid,activeChart:0},{...grid,activeChart:3},{...grid,activeChart:'1'},
  {panels:[gold],activeChart:1},{...grid,panels:[gold,gold]},{...grid,panels:[gold,null]},
  {...grid,panels:[gold,{...btc,frame:'bad'}]},{...grid,panels:[gold,btc,eth,gold,btc]}]){
   assert.equal(parse('draw key levels on both',snap),null);
 }
});
test('scope guard catches panel references even when the action is unavailable',()=>{
 for(const q of ['please add RSI to both','now mark demand on the first chart','also draw Fibonacci on panel 9',
  'then add RSI on chart three','could you draw supply on the other panel?','apply RSI to all charts']){
  assert.equal(reference(q),true,q);
 }
 for(const q of ['add RSI 14 to Gold','mark supply on Bitcoin then add RSI to Gold','draw a box on BTC 1h']){
  assert.equal(reference(q,grid),true,q);assert.equal(reference(q),false,q);
 }
 for(const q of ['open Gold and BTC','add RSI to ETH','draw supply','close all positions','remove all indicators',
  'compare Gold and BTC with RSI 14','sell BTC on both','can you explain RSI on both?'])assert.equal(reference(q,grid),false,q);
});

test('other workspace actions and references to a single active chart keep their existing routes',()=>{
 for(const q of ['add alert for Gold','show open trades on Gold']){
  assert.equal(reference(q,grid),false,q);
  assert.equal(parse(q,grid),null,q);
 }
 assert.equal(reference('draw Fibonacci on the current chart'),false);
 assert.equal(reference('draw Fibonacci on the current chart',{panels:[gold],activeChart:1}),false);
});
