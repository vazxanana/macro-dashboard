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

const box='draw a box around the last 12 candles';
const group=box+' then create a 5-candle range midpoint indicator';
test('One approval draws a grouped box and midpoint line with a single undo',async()=>{
 const p=drawingPage();
 const preview=await p.ask(group);
 assert.equal(preview.ok,true,preview.text);
 assert.equal(p.layers.length,0);
 const approval=await p.ask('approve drawing');
 assert.equal(approval.ok,true,approval.text);
 assert.equal(p.layers.length,1);
 p.paint();
 assert.deepEqual(p.ops.filter(op=>op[0]==='rect'),[['rect',0,71,11,18]]);
 assert.deepEqual(p.ops.filter(op=>op[0]==='lineTo').at(-1),['lineTo',11,80]);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal((await p.ask('undo Saturn drawing')).ok,true);
 assert.equal(p.layers.length,0);
});
test('An ambiguous Fibonacci component leaves no partial box to approve',async()=>{
 const p=drawingPage();
 const preview=await p.ask(box+' then draw Fibonacci extensions over 12 candles');
 assert.equal(preview.ok,false,preview.text);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
test('A changed historical box high blocks the entire drawing group at approval',async()=>{
 const p=drawingPage();
 const preview=await p.ask(group);
 assert.equal(preview.ok,true,preview.text);
 p.bars[0].high=35;
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
test('Mixed drawing groups cannot navigate, edit indicators or approve an old preview',async()=>{
 for(const q of ['open gold then add EMA 20 then '+box,box+' then open silver',box+' then approve drawing',box+' then '+box]){
  const p=drawingPage();
  assert.equal((await p.ask(box)).ok,true);
  const blocked=[{do:'chartDrawing',kind:'invalidGroup'}];
  assert.deepEqual(tasks.plan(q),blocked);
  assert.deepEqual(tasks.planContext(q,p.env),blocked);
  const r=await p.ask(q);
  assert.equal(r.ok,false);
  assert.match(r.text,/Nothing applied/);
  assert.equal((await p.ask('approve drawing')).ok,false);
  assert.equal(p.layers.length,0);
 }
});
async function failedExtensionGroup(){
 const p=drawingPage();
 const failed=await p.ask(box+' then draw Fibonacci extensions over 12 candles');
 assert.equal(failed.ok,false,failed.text);
 assert.equal(p.layers.length,0);
 return p;
}
test('Remaining drawings require a fresh preview before applying only the valid box',async()=>{
 const p=await failedExtensionGroup();
 assert.equal((await p.ask('approve drawing')).ok,false);
 const remaining=await p.ask('preview remaining drawings');
 assert.equal(remaining.ok,true,remaining.text);
 assert.equal(p.layers.length,0);
 const approved=await p.ask('approve drawing');
 assert.equal(approved.ok,true,approved.text);
 assert.equal(p.layers.length,1);
 p.paint();
 assert.deepEqual(p.ops.filter(op=>op[0]==='rect'),[['rect',0,71,11,18]]);
 assert.equal(p.ops.filter(op=>op[0]==='fillText').length,0);
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,0);
});
test('Retry drawing group recalculates both components after the original extremes separate',async()=>{
 const p=await failedExtensionGroup();
 p.bars[11].low=18;
 const retry=await p.ask('retry drawing group');
 assert.equal(retry.ok,true,retry.text);
 assert.equal(p.layers.length,0);
 const approved=await p.ask('approve drawing');
 assert.equal(approved.ok,true,approved.text);
 assert.equal(p.layers.length,1);
 p.paint();
 assert.deepEqual(p.ops.filter(op=>op[0]==='rect'),[['rect',0,71,11,16]]);
 assert.equal(p.ops.filter(op=>op[0]==='fillText').length,4);
});
test('Drawing group recovery expires after thirty seconds or a changed timeframe',async()=>{
 for(const command of ['preview remaining drawings','retry drawing group']){
  for(const change of [p=>p.env.now=()=>31000,p=>p.state.frame='30m']){
   const p=await failedExtensionGroup();
   p.bars[11].low=18;
   change(p);
   assert.equal((await p.ask(command)).ok,false);
   assert.equal((await p.ask('approve drawing')).ok,false);
   assert.equal(p.layers.length,0);
  }
 }
});
test('Group recovery speech leaves follow-up commands available to the echo filter',async()=>{
 const {spoken,echo}=createRequire(import.meta.url)('../assets/companion-live.js');
 const p=drawingPage();
 const reply=await p.ask(box+' then draw Fibonacci extensions over 12 candles');
 const speech=spoken(reply.text).join(' ');
 assert.match(speech,/recovery options/);
 for(const q of ['retry drawing group','preview remaining drawings']){
  assert.ok(reply.text.includes(q));
  assert.equal(echo(q,speech),false);
 }
});
