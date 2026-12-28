import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const high='Draw a trend line through the last two swing highs on visible candles';
const low='Connect the last two visible swing lows';
function screen(){
 const bars=[1,1,1,4,1,1,6,1,1,7,1,1,9,1,1].map((n,i)=>({time:1700000000+i*3600,open:20,close:20,high:20+n,low:20-n}));
 const range={from:bars[1].time,to:bars[10].time},layers=[],ops=[];
 const cx={market:()=>'xau',interval:()=>'1h',TZ:0,replay:()=>false,bars:()=>bars,
  chart:{timeScale:()=>({getVisibleRange:()=>({...range}),timeToCoordinate:t=>(t-bars[0].time)/3600})},
  series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1),priceToCoordinate:p=>100-p}};
 const env={drawingChart:()=>cx,chartState:()=>({market:'xau',frame:'1h',ready:true,activeChart:1,layout:1}),now:()=>1000};
 const ask=q=>tasks.run(tasks.planContext(q,env)||tasks.plan(q),env);
 const context={};for(const k of ['save','beginPath','moveTo','lineTo','stroke','restore'])context[k]=(...a)=>ops.push([k,...a]);
 const paint=()=>layers.at(-1).paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:500}})});
 return {ask,range,layers,ops,bars,paint,cx};
}
for(const [command,y1,y2] of [[high,76,74],[low,84,86]]){
 test(command,async()=>{
  const p=screen();
  const preview=await p.ask(command);assert.ok(preview.ok,preview.text);
  assert.equal(p.layers.length,0);
  const done=await p.ask('approve drawing');assert.ok(done.ok,done.text);
  p.paint();
  assert.deepEqual(p.ops.find(a=>a[0]==='moveTo'),['moveTo',3,y1]);
  assert.deepEqual(p.ops.find(a=>a[0]==='lineTo'),['lineTo',6,y2]);
  await p.ask('undo Saturn drawing');assert.equal(p.layers.length,0);
 });
}
test('The forming candle cannot confirm a pivot at the right edge',async()=>{
 const p=screen();p.range.to=p.bars.at(-1).time;
 assert.ok((await p.ask('Can you connect the last two confirmed swing highs on my screen?')).ok);
 assert.ok((await p.ask('approve drawing')).ok);p.paint();
 assert.deepEqual(p.ops.find(a=>a[0]==='lineTo'),['lineTo',9,73]);
});
test('Pan, revised pivot and hidden panel each invalidate a pending line',async()=>{
 for(const change of [p=>p.range.to=p.bars[11].time,p=>p.bars[6].high++,p=>p.cx.visible=()=>false]){
  const p=screen();assert.ok((await p.ask(high)).ok);change(p);
  assert.equal((await p.ask('approve drawing')).ok,false);
  assert.equal(p.layers.length,0);
 }
});
test('Short or pivotless slices and unsupported commands never draw',async()=>{
 const p=screen();p.range.to=p.bars[9].time;
 assert.equal((await p.ask(low)).ok,false);
 p.range.to=p.bars[10].time;p.bars[3].low=19;
 assert.equal((await p.ask(low)).ok,false);
 assert.equal((await p.ask('approve drawing')).ok,false);
 for(const q of [high+' and approve it','Connect the last three visible swing highs','Draw a trendline over visible candles'])
  assert.equal(tasks.chartDrawingIntent(q),null,q);
});
