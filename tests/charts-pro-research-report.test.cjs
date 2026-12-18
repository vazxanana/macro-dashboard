'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const H=require('../api/_hyperion');
test('typed chart reports are bounded and non-executing',()=> {
 for(const topic of ['candles','backtest'])assert.deepEqual(H.validateAction({type:'chartResearchReport',topic}),{type:'chartResearchReport',topic});
 assert.throws(()=>H.validateAction({type:'chartResearchReport',topic:'orders'}),/Unsupported/);
 assert.deepEqual(H.validateAction({type:'runChartBacktest'}),{type:'runChartBacktest'});
 assert.throws(()=>H.validateAction({type:'runChartBacktest',source:'private Pine'}),/Unexpected/);
 assert.throws(()=>H.validateAction({type:'chartResearchReport',topic:'backtest',account:'owner'}),/Unexpected/);
 assert.throws(()=>H.validateAction({type:'chartResearchReport',topic:'backtest',run:true}),/Unexpected/);
});
test('explicit report requests are local and do not call AI or substitute a new run',async()=> {
 const deps={complete(){throw Error('Unexpected provider request');}};
 const owner={u:'owner'};
 assert.deepEqual(await H.plan('Run the current chart backtest',{},deps,undefined,owner),{source:'local',actions:[{type:'runChartBacktest'}]});
 for(const [prompt,topic] of [['Show chart data coverage','candles'],['Summarize the last chart backtest','backtest']]){
  assert.deepEqual(await H.plan(prompt,{},deps,undefined,owner),{source:'local',actions:[{type:'chartResearchReport',topic}]});
 }
});
