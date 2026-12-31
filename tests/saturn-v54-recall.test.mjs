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
const older=box.replace('eleven','ten');
test('resume as editable copy with fresh confirmation',async t=>{
 const p=await setup(t);await train(p,group,1);
 assert.match(await p.voice('resume last drawing preview'),/Draft only.*box, 11.*midpoint, 5/);
 await p.voice('approve drawing');assert.equal(p.layers.length,0);assert.equal(p.asked.length,1);
 await p.voice('make the box ten candles');await p.voice('preview drawings');
 assert.match(p.asked[1],/last 10 candles/);assert.equal(p.layers.length,0);
 await p.ask('approve drawing');assert.equal(p.layers.length,1);p.paint();
 assert.ok(p.ops.some(x=>x[0]==='rect'));assert.ok(p.ops.some(x=>x[0]==='lineTo'));
});
test('compare the last two distinct previews',async t=>{
 const p=await setup(t);await train(p,older,1);await train(p,group,2);
 assert.match(await p.voice('compare drawing previews'),/box changed from 10 to 11.*Added range midpoint/);
 assert.match(await p.voice('list recent drawing previews'),/Preview 1.*box, 11.*Preview 2.*box, 10/);
 assert.match(await p.voice('review drawing preview three'),/no preview 3/);
 assert.match(await p.voice('reopen previous drawing preview'),/Draft only.*box, 10/);
 assert.match(await p.voice('compare draft to last preview'),/11 to 10.*Removed range midpoint/);
});
test('compare order and restore inside draft with undo',async t=>{
 const p=await setup(t);await train(p,group,1);await p.voice('resume last drawing preview');
 assert.match(await p.voice('compare draft to last preview'),/Same drawings and order/);
 await p.voice('move the box last');
 assert.match(await p.voice('compare draft to last preview'),/different order.*midpoint.*box/);
 assert.match(await p.voice('restore drawing preview one'),/box.*midpoint/);
 assert.match(await p.voice('undo'),/midpoint.*box/);
});
test('merge skips existing pairs and preserves different windows',async t=>{
 const p=await setup(t);await train(p,group,1);await p.voice(box+' then a box over ten candles');
 assert.match(await p.voice('merge last drawing preview'),/box, 11.*box, 10.*midpoint, 5/);
 assert.match(await p.voice('merge last drawing preview'),/already/);
 assert.doesNotMatch(await p.voice('undo'),/midpoint/);
});
test('merging respects cap and incomplete items',async t=>{
 const p=await setup(t);await train(p,group,1);await p.voice('draft a box then demand then supply then a channel');
 assert.match(await p.voice('merge last drawing preview'),/exceed five/);
 assert.match(await p.voice('how many drawings'),/4 of 5/);
 assert.match(await p.voice('compare draft to last preview'),/missing windows/);
});
test('bounded recall and selective forget',async t=>{
 const p=await setup(t);for(const n of [6,7,8,9])await train(p,box.replace('eleven',n),1);
 const list=await p.voice('list recent drawing previews');assert.match(list,/box, 9.*box, 8.*box, 7/);assert.doesNotMatch(list,/box, 6/);
 assert.match(await p.voice('forget drawing preview two'),/Forgot preview 2/);
 assert.match(await p.voice('review drawing preview two'),/box, 7/);
 assert.match(await p.voice('forget recent drawing previews'),/Cleared/);
 assert.match(await p.voice('resume last drawing preview'),/No recent/);
});
for(const field of ['market','frame','layout','activeChart','expired','hangup','pause'])test('isolate preview history after '+field,async t=>{
 const p=await setup(t);await train(p,group,1);
 if(field==='expired')p.advance(600000);
 else if(field==='hangup'){p.tap();await p.flush();await p.start();}
 else if(field==='pause')await p.voice('stop learning drawing habits');
 else p.state[field]='other';
 assert.match(await p.voice('resume last drawing preview'),/No recent/);
 assert.equal(p.asked.length,1);
});
test('failed previews never replace successful history',async t=>{
 const p=await setup(t);await train(p,group,1);await train(p,group.replace('five','fifty'),1);
 assert.match(await p.voice('review last drawing preview'),/midpoint, 5 candles/);
});
test('recall does not count as a new habit vote',async t=>{
 const p=await setup(t);await train(p,group,1);await p.voice('resume last drawing preview');await p.voice('preview drawings');
 assert.match(await p.voice('review drawing habits'),/No repeated/);
});
