import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');

function drawingPage(){
 const state={market:'xau',frame:'1h',ready:true,activeChart:1,layout:1};
 const layers=[],ops=[];
 const bars=[1,1,5,1,1,7,1,1,4,1,1,9].map((width,i)=>({
  time:1700000000+i*3600,open:20,close:20,high:20+width,low:20-width
 }));
 const cx={
  market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
  chart:{timeScale:()=>({timeToCoordinate:time=>(time-1700000000)/3600})},
  series:{
   attachPrimitive:layer=>layers.push(layer),
   detachPrimitive:layer=>{const i=layers.indexOf(layer);if(i>=0)layers.splice(i,1);},
   priceToCoordinate:price=>100-price
  }
 };
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const ask=text=>tasks.run(tasks.planContext(text,env)||tasks.plan(text),env);
 const context={};
 for(const key of ['save','beginPath','moveTo','lineTo','rect','fillRect','stroke','restore','fillText'])
  context[key]=(...args)=>ops.push([key,...args]);
 const paint=()=>{
  for(const layer of layers)for(const pane of layer.paneViews())
   pane.renderer()?.draw({useMediaCoordinateSpace:draw=>draw({context,mediaSize:{width:500}})});
 };
 return {ask,paint,ops,state,cx,bars,layers,env};
}

import {talk35} from './helpers/talk.mjs';
async function setup(t,replace){
 const p=drawingPage();let now=1000;
 const a=await talk35(false,{speechChart:()=>p.state,receipt:replace?async text=>replace(await p.ask(text)):p.ask,setup:w=>{w.Date=class extends Date{static now(){return now}}}});
 t.after(()=>a.live.dispose());return {...p,...a,advance:ms=>now+=ms};
}
const box='draft a box over eleven candles';
const group=box+' then a midpoint over five candles';
async function train(p,phrase=box,times=2){
 for(let i=0;i<times;i++){
  await p.voice(phrase);await p.voice('preview drawings');
 }
}
test('learn a repeated verified preview on the third draft',async t=>{
 const p=await setup(t);await train(p);
 assert.match(await p.voice('draft a box'),/previewed 11 candles 2 times/);
 assert.match(await p.voice('review drawing habits'),/range box, 11 candles from 2 previews/);
 await p.voice('yes');await p.voice('preview drawings');assert.equal(p.asked.length,2);
 assert.match(await p.voice('use my usual count'),/box, 11/);
 await p.voice('preview drawings');assert.equal(p.asked.length,3);assert.equal(p.layers.length,0);
 assert.match(await p.voice('draft a box'),/11 candles 2 times/);
});
test('two kinds of drawings learn independently from a bundle',async t=>{
 const p=await setup(t);await train(p,group);
 assert.match(await p.voice('draft a midpoint then a box'),/previewed 5 candles/);
 assert.match(await p.voice('use my usual count'),/previewed 11 candles/);
 assert.match(await p.voice('use my usual count'),/midpoint, 5.*box, 11/);
});
test('one preview cannot set a habit',async t=>{
 const p=await setup(t);await train(p,box,1);assert.match(await p.voice('draft a box'),/How many/);
});
test('cancelled drafts cannot set a habit',async t=>{
 const p=await setup(t);for(let i=0;i<2;i++){await p.voice(box);await p.voice('cancel');}
 assert.match(await p.voice('draft a box'),/How many/);
});
test('failed chart previews do not teach',async t=>{
 const p=await setup(t);await train(p,'draft a midpoint over fifty candles');
 assert.match(await p.voice('draft a midpoint'),/How many/);
});
test('copies of receipts do not count as genuine previews',async t=>{
 const p=await setup(t,r=>({...r}));await train(p);assert.match(await p.voice('draft a box'),/How many/);
});
test('mismatched genuine preview cannot teach a different drawing',async t=>{
 const other=drawingPage();const result=await other.ask('draw a box around the last 10 candles');
 assert.equal(result.ok,true);assert.equal(tasks.drawingPreviewMatches(result),true);
 const p=await setup(t,()=>result);await train(p);assert.match(await p.voice('draft a box'),/How many/);
});
test('conflicting direct preview retires the suggestion',async t=>{
 const p=await setup(t);await train(p);await p.voice('draft a box');await p.voice('ten');await p.voice('preview drawings');
 assert.match(await p.voice('draft a box'),/How many/);
});
for(const field of ['market','activeChart','frame','layout','expired','clock','hangup'])test('scope drawing habit to '+field,async t=>{
 const p=await setup(t);await train(p);
 if(field==='expired')p.advance(600000);
 else if(field==='clock')p.advance(-1);
 else if(field==='hangup'){p.tap();await p.flush();await p.start();}
 else p.state[field]='other';
 assert.match(await p.voice('draft a box'),/How many/);
});
test('reject expired habit on acceptance',async t=>{
 const p=await setup(t);await train(p);p.advance(599000);await p.voice('draft a box');p.advance(1000);
 assert.match(await p.voice('use my usual count'),/check the window.*How many/);
});
test('multiple same kind windows never teach a default',async t=>{
 const p=await setup(t);await train(p,box+' then a box over ten candles');
 assert.match(await p.voice('draft a box'),/How many/);
});
test('prefer explicit numbers or a mishearing prompt over a habit',async t=>{
 const p=await setup(t);await train(p);
 assert.match(await p.voice('draft a box over nine candles'),/box, 9/);await p.voice('cancel');
 assert.match(await p.voice('draft a box over ate candles'),/mean 8/);await p.voice('cancel');
 assert.match(await p.voice('draft a box over four candles'),/How many/);
});
test('skip a suggestion that would duplicate an existing window',async t=>{
 const p=await setup(t);await train(p);assert.match(await p.voice(box+' then a box'),/How many/);
});
test('review and forget outside drafts',async t=>{
 const p=await setup(t);await train(p);assert.match(await p.voice('review drawing habits'),/2 previews/);
 assert.match(await p.voice('forget drawing habits'),/Cleared/);assert.match(await p.voice('draft a box'),/How many/);
});
test('pause and restart learning',async t=>{
 const p=await setup(t);await p.voice('stop learning drawing habits');await train(p);
 assert.match(await p.voice('draft a box'),/How many/);await p.voice('resume learning drawing habits');await p.voice('cancel');
 await train(p);assert.match(await p.voice('draft a box'),/previewed 11/);
});
test('read back before bulk acceptance and undo together',async t=>{
 const p=await setup(t);await train(p,group);
 await p.voice('draft a midpoint then a box then demand over twenty candles');
 assert.match(await p.voice('use my usual counts'),/midpoint, 5.*box, 11.*fill/);
 assert.match(await p.voice('use my usual counts'),/midpoint, 5.*box, 11.*demand, 20/);
 await p.voice('undo');assert.match(await p.voice('what is missing'),/midpoint.*box/);assert.equal(p.asked.length,2);
});
test('avoid partial bulk fill',async t=>{
 const p=await setup(t);await train(p);await p.voice('draft a box then demand');
 assert.match(await p.voice('suggest my usual counts'),/separate/);
 assert.match(await p.voice('what is missing'),/box.*demand/);
});
