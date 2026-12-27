import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {drawingRecipe}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Drawing recipes copy only reusable settings, never coordinates or live references',()=>{
  for(const kind of ['range','box','mid','highTrend','lowTrend','channel','fib','sr','supply','demand','zones']){
    const entry={kind,count:20,cx:{},layer:{},zoneData:{},bounds:{from:10,to:100},box:{high:15,low:12}};
    assert.deepEqual(drawingRecipe(entry),{do:'chartDrawing',kind,count:20});
  }
  for(const includeSR of [true,false])assert.deepEqual(drawingRecipe({kind:'zoneMap',count:10,includeSR,fib:{levels:[7]}}),
    {do:'chartDrawing',kind:'zoneMap',count:10,includeSR});
});
test('Blend recipes reconstruct distinct validated averages independently of the source',()=>{
  const parts=[{type:'ema',weight:60,period:2},{type:'sma',weight:40,period:3}];
  const entry={kind:'blend',count:3,parts:parts.map(part=>({...part,price:42}))};
  const recipe=drawingRecipe(entry);
  assert.deepEqual(recipe,{do:'chartDrawing',kind:'blend',count:3,parts});
  assert.notEqual(recipe.parts[0],entry.parts[0]);
  assert.equal(drawingRecipe({...entry,count:4}),null);
  for(const patch of [{type:'other'},{period:1},{weight:39},{type:'ema',period:2}]){
    assert.equal(drawingRecipe({...entry,parts:[parts[0],{...parts[1],...patch}]}),null);
  }
});
test('Band and regression recipes accept supported half-step multipliers only',()=>{
  for(const kind of ['deviation','regression']){
    const entry={kind,count:5,multiplier:0.5};
    assert.deepEqual(drawingRecipe(entry),{do:'chartDrawing',...entry});
    for(const multiplier of [0,1.25,4.5,'2'])assert.equal(drawingRecipe({...entry,multiplier}),null);
  }
});
test('Dependent, derived, unsupported or malformed drawings have no recipe',()=>{
  for(const key of ['zoneSource','boxSource','trendSource','indicatorSource','retest','searched','searchLimit','scan','expected','fit','pair','panels']){
    assert.equal(drawingRecipe({kind:'box',count:30,[key]:true}),null);
  }
  for(const entry of [null,{kind:'unknown',count:20},{kind:'markGaps',count:30},{kind:'zoneMap',count:20},
    {kind:'highTrend',count:9},{kind:'box',count:4},{kind:'range',count:301},{kind:'mid',count:'5'}]){
    assert.equal(drawingRecipe(entry),null);
  }
});
