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
const copy='copy drawing preview from one hour';
async function session(t,target='15m',phrase=group){
 const p=await setup(t);await train(p,phrase,1);p.state.frame=target;return p;
}
test('list, review and check duration without submitting anything',async t=>{
 const p=await session(t);
 assert.match(await p.voice('list drawing timeframes'),/1 hour/);
 assert.match(await p.voice('review drawing preview from h one'),/box, 11.*midpoint, 5/);
 assert.match(await p.voice('check drawing preview from one hour'),/nominal duration.*box, 44.*midpoint, 20/);
 assert.equal(p.asked.length,1);
});
test('require an explicit choice before copying',async t=>{
 const p=await session(t);assert.match(await p.voice(copy),/keeping duration.*keeping counts/);
 assert.match(await p.voice(copy+' keeping duration'),/box, 44.*midpoint, 20/);
 assert.match(await p.voice('make the box twenty candles'),/box, 20/);
 assert.match(await p.voice('undo'),/box, 44/);assert.equal(p.asked.length,1);
});
test('fresh preview uses the new timeframe and still needs approval',async t=>{
 const p=await session(t);assert.match(await p.voice(copy+' keeping candle counts'),/box, 11.*midpoint, 5/);
 await p.voice('approve drawing');assert.equal(p.asked.length,1);assert.equal(p.layers.length,0);
 assert.match(await p.voice('preview drawings'),/15 minute/i);
 assert.equal(p.layers.length,0);assert.ok((await p.ask('approve drawing')).ok);assert.equal(p.layers.length,1);
});
test('copy from an older preview by number',async t=>{
 const p=await setup(t);await train(p,box,1);await train(p,box.replace('eleven','ten'),1);p.state.frame='30m';
 assert.match(await p.voice('copy drawing preview two from 1h keeping duration'),/box, 22/);
});
test('merge into a draft and compare to the source',async t=>{
 const p=await session(t);await p.voice('draft a box over forty four candles');
 assert.match(await p.voice('merge drawing preview from one hour keeping duration'),/box, 44.*midpoint, 20/);
 assert.match(await p.voice('compare drawing preview from one hour'),/11 to 44.*5 to 20/);
 assert.match(await p.voice('merge drawing preview from one hour keeping duration'),/already/);
 assert.doesNotMatch(await p.voice('undo'),/midpoint/);
});
for(const [target,phrase,reason] of [
 ['4h',group,/whole candles/],['4h',box.replace('eleven','eight'),/5 to 300/],
 ['1m',group,/660 candles/],['1d',box,/Choose/]
])test('reject incompatible conversion '+target+phrase,async t=>{
 const p=await session(t,target,phrase);await p.voice('draft a box over ten candles');
 assert.match(await p.voice(copy+' keeping duration'),reason);
 assert.match(await p.voice('review drawings'),/box, 10/);assert.equal(p.asked.length,1);
});
for(const field of ['market','activeChart','layout','expiry'])test('reject unrelated source '+field,async t=>{
 const p=await session(t);if(field==='expiry')p.advance(600000);else p.state[field]='other';
 assert.match(await p.voice(copy+' keeping duration'),/No recent/);assert.equal(p.asked.length,1);
});
test('reject a group merge above the limit without partial changes',async t=>{
 const p=await session(t);await p.voice('draft supply then demand then a box then a channel');
 assert.match(await p.voice('merge drawing preview from one hour keeping counts'),/exceed five/);
 assert.match(await p.voice('how many drawings'),/4 of 5/);
});
for(const option of ['keep duration','keep counts'])test('brief choice '+option,async t=>{
 const p=await session(t);await p.voice(copy);
 assert.match(await p.voice(option),option==='keep duration'?/box, 44/:/box, 11/);assert.equal(p.asked.length,1);
});
for(const event of ['expiry','panel'])test('stale frame choice '+event,async t=>{
 const p=await session(t);await p.voice(copy);
 if(event==='expiry')p.advance(30000);else p.state.activeChart=2;
 assert.match(await p.voice('keep counts'),/expired or changed/);assert.equal(p.asked.length,1);
});
const suggest='suggest closest windows from one hour';
test('list all exact alternatives and rule out overflow and fractional frames',async t=>{
 const p=await session(t,'4h');
 const r=await p.voice('which timeframes fit from one hour');
 assert.match(r,/5 minutes, 15 minutes, 30 minutes/);assert.doesNotMatch(r,/1 minute|4 hours/);
 assert.match(await p.voice(copy+' keeping duration'),/Exact alternatives.*closest windows/);
 assert.equal(p.asked.length,1);
});
test('no exact alternatives for a five minute span on a one minute chart',async t=>{
 const p=await setup(t);p.state.frame='1m';await train(p,'draft a box over five candles',1);p.state.frame='5m';
 assert.match(await p.voice('list compatible timeframes from one minute'),/No other/);
});
test('offer, read back and accept approximate windows as draft only',async t=>{
 const p=await session(t,'4h');
 assert.match(await p.voice(suggest),/box, 5 candles, 540 minutes longer.*midpoint, 5 candles, 900 minutes longer/);
 assert.match(await p.voice('review proposed windows'),/540 minutes longer/);
 assert.match(await p.voice('use proposed windows'),/Draft only.*box, 5.*midpoint, 5/);
 assert.equal(p.asked.length,1);assert.equal(p.layers.length,0);
 await p.voice('preview drawings');assert.equal(p.asked.length,2);assert.equal(p.layers.length,0);
});
test('cap oversized count, keep exact windows and disclose shorter duration',async t=>{
 const p=await session(t,'1m');
 assert.match(await p.voice(suggest),/box, 300 candles, 360 minutes shorter.*midpoint, 300 candles, exact/);
});
test('distinct windows minimize absolute error and preserve original display order',async t=>{
 const p=await session(t,'4h',box+' then a box over five candles then a box over nine candles');
 assert.match(await p.voice(suggest),/box, 7 candles.*box, 5 candles.*box, 6 candles/);
 assert.match(await p.voice('use proposed windows'),/box, 7.*box, 5.*box, 6/);
});
test('choose older preview and undo accepted plan in a live draft',async t=>{
 const p=await setup(t);await train(p,group,1);await train(p,box,1);p.state.frame='15m';
 await p.voice('draft a box over seven candles');
 assert.match(await p.voice('suggest closest windows for drawing preview two from one hour'),/44 candles, exact.*20 candles, exact/);
 assert.match(await p.voice('use proposed windows'),/box, 44.*midpoint, 20/);
 assert.match(await p.voice('undo'),/box, 7/);
});
for(const event of ['cancel','cancel proposed windows','expired','panel','new request','stop learning drawing habits'])test('stale plan after '+event,async t=>{
 const p=await session(t,'4h');await p.voice(suggest);
 if(event==='expired')p.advance(30000);
 else if(event==='panel')p.state.activeChart=2;
 else await p.voice(event==='new request'?'review drawing habits':event);
 assert.match(await p.voice('use proposed windows'),/No current/);
 assert.equal(p.asked.length,1);
});
test('proposal review cannot extend expiry',async t=>{
 const p=await session(t,'4h');await p.voice(suggest);p.advance(29000);
 await p.voice('review proposed windows');p.advance(1000);
 assert.match(await p.voice('use proposed windows'),/No current/);
});
test('follow up on an impossible conversion with closest windows then open proposal',async t=>{
 const p=await session(t,'4h');
 await p.voice(copy+' keeping duration');
 assert.match(await p.voice('closest windows'),/540 minutes longer.*open proposal/);
 assert.match(await p.voice('open proposal'),/Draft only.*box, 5.*midpoint, 5/);
 assert.equal(p.asked.length,1);
});
test('recover original counts after impossible copy',async t=>{
 const p=await session(t,'4h');await p.voice(copy+' keeping duration');
 assert.match(await p.voice('keep counts'),/box, 11.*midpoint, 5/);
});
for(const choice of ['closest windows','keep counts'])test('preserve merge intent after fallback '+choice,async t=>{
 const p=await session(t,'4h');await p.voice('draft demand over twenty candles');
 await p.voice('merge drawing preview from one hour keeping duration');
 const result=await p.voice(choice);
 assert.match(choice==='closest windows'?await p.voice('open proposal'):result,/demand, 20.*box.*midpoint/);
 assert.equal(p.asked.length,1);
});
