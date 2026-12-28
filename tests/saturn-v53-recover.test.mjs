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
const broken='draft a box over eleven candles then a midpoint over fifty candles';
async function failGroup(p,group=broken){
 await p.voice(group);const response=await p.voice('preview drawings');
 assert.match(response,/repair drawings/);assert.equal(p.layers.length,0);
 return p.voice('repair drawings');
}
test('fit failed window, preview and separately approve',async t=>{
 const p=await setup(t);assert.match(await failGroup(p),/Drawing 2.*midpoint.*Try 11/);
 assert.match(await p.voice('what worked'),/box, 11/);
 assert.match(await p.voice('why did it fail'),/valid candles/);
 assert.match(await p.voice('fit failed drawings'),/box, 11.*midpoint, 11/);
 assert.equal(p.layers.length,0);await p.voice('preview drawings');assert.equal(p.asked.length,2);
 assert.ok((await p.ask('approve drawing')).ok);p.paint();
 assert.ok(p.ops.some(x=>x[0]==='rect'));assert.ok(p.ops.some(x=>x[0]==='lineTo'));
});
for(const [action,re] of [
 ['what failed',/Drawing 2.*midpoint.*Try 11/],
 ['make it six candles',/box, 11.*midpoint, 6/],
 ['drop failed drawings',/box, 11.*preview/],
 ['fit drawing two',/midpoint, 11/],
 ['fit drawing one',/did not fail/],
 ['replace it with highs and lows over ten candles',/highs and lows, 10/],
 ['drop it',/box, 11.*preview/],
 ['approve drawing',/preview drawings/]
])test('recover via '+action,async t=>{
 const p=await setup(t);await failGroup(p);assert.match(await p.voice(action),re);
 assert.equal(p.asked.length,1);assert.equal(p.layers.length,0);
});
test('undo and redo a fit then disallow stale guidance',async t=>{
 const p=await setup(t);await failGroup(p);await p.voice('fit failed drawings');
 assert.match(await p.voice('what failed'),/Preview the current/);
 assert.match(await p.voice('undo'),/midpoint, 50/);assert.match(await p.voice('what failed'),/Try 11/);
 assert.match(await p.voice('redo'),/midpoint, 11/);
});
test('fit several windows while retaining the ready item',async t=>{
 const p=await setup(t);await failGroup(p,broken+' then a channel over forty candles');
 assert.match(await p.voice('what failed'),/Drawing 2.*Try 11.*Drawing 3.*Try 11/);
 assert.match(await p.voice('fit failed drawings'),/box, 11.*midpoint, 11.*channel, 11/);
 assert.match(await p.voice('preview drawings'),/approval command|approve drawing/);
});
test('drop all failures to a single preview',async t=>{
 const p=await setup(t);await failGroup(p,broken+' then a channel over forty candles');
 await p.voice('keep ready drawings');await p.voice('preview drawings');
 assert.equal(p.asked[1],'draw a box around the last 11 candles');assert.equal(p.layers.length,0);
});
test('no partial fitting when one recipe cannot be verified',async t=>{
 const p=await setup(t);await failGroup(p,broken+' then demand over sixty candles');
 assert.match(await p.voice('fit failed drawings'),/No verified window for drawing 3/);
 assert.match(await p.voice('review drawings'),/midpoint, 50.*demand, 60/);
 assert.match(await p.voice('fit drawing two'),/midpoint, 11.*demand, 60/);
});
test('when all fail keep draft and explain',async t=>{
 const p=await setup(t);await failGroup(p,'draft a midpoint over fifty candles then a channel over forty candles');
 assert.match(await p.voice('what worked'),/No drawings/);
 assert.match(await p.voice('drop failed drawings'),/kept the draft/);
 assert.match(await p.voice('review drawings'),/midpoint, 50.*channel, 40/);
});
test('no duplicate suggestions applied together',async t=>{
 const p=await setup(t);await failGroup(p,broken+' then a midpoint over forty candles');
 assert.match(await p.voice('fit failed drawings'),/box, 11.*midpoint, 11.*midpoint, 10/);
 assert.match(await p.voice('preview drawings'),/approval command|approve drawing/);
 assert.equal(p.layers.length,0);
});
test('a window already in the draft is unavailable',async t=>{
 const p=await setup(t);await failGroup(p,broken+' then a midpoint over eleven candles');
 assert.match(await p.voice('fit failed drawings'),/box, 11.*midpoint, 10.*midpoint, 11/);
 assert.match(await p.voice('preview drawings'),/approval command|approve drawing/);
 assert.equal(p.layers.length,0);
});
for(const event of ['expired','market','activeChart','frame','layout','new preview','hangup','new draft'])test('discard superseded repair '+event,async t=>{
 const p=await setup(t);await p.voice(broken);await p.voice('preview drawings');
 if(event==='expired')p.advance(30000);
 else if(event==='hangup'){p.tap();await p.flush();await p.start();}
 else if(event==='new draft'){await p.voice('draft a box');await p.voice('cancel');}
 else if(event==='new preview')await p.ask('draw a box around the last 10 candles');
 else p.state[event]='other';
 assert.match(await p.voice('repair drawings'),/expired|no failed/i);
 assert.equal(p.asked.length,1);assert.equal(p.layers.length,0);
});
test('recovery respects original deadline',async t=>{
 const p=await setup(t);await p.voice(broken);p.advance(29000);await p.voice('preview drawings');
 await p.voice('repair drawings');p.advance(1000);assert.match(await p.voice('preview drawings'),/expired/);
 assert.equal(p.asked.length,1);
});
test('copied receipt cannot trigger recovery',async t=>{
 const p=await setup(t,r=>({...r}));await p.voice(broken);await p.voice('preview drawings');
 assert.match(await p.voice('repair drawings'),/no failed/);
});
test('recheck pending chart preview on fit',async t=>{
 const p=await setup(t);await failGroup(p);await p.ask('draw a box around the last 10 candles');
 assert.match(await p.voice('fit failed drawings'),/Preview the current/);
});
for(const success of [true,false])for(const event of ['appended','revised','replay','replaced','expired','changed engine'])test('invalidate '+(success?'successful':'failed')+' receipt after '+event,async()=>{
 const p=drawingPage();
 const r=await p.ask('draw a box around the last 11 candles then create a '+(success?5:50)+'-candle range midpoint indicator');
 const valid=()=>success?tasks.drawingPreviewMatches(r):tasks.drawingFailure(r);
 assert.equal(valid(),true);
 if(event==='appended')p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600});
 if(event==='revised')p.bars[4].high++;
 if(event==='replay')p.cx.replay=()=>true;
 if(event==='replaced')await p.ask('draw a box around the last 10 candles');
 if(event==='expired')p.env.now=()=>31000;
 if(event==='changed engine')p.env.drawingChart=()=>({...p.cx});
 assert.ok(!valid());
});
