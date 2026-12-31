import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {talk35} from './helpers/talk.mjs';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const line='draw a trend line from low 10 candles ago to high 5 candles ago to close 1 candle ago';
const approve='approve drawing';
function chart(){
 const state={market:'xau',frame:'1h',ready:true,activeChart:1,layout:1};
 const layers=[],bars=Array.from({length:12},(_,i)=>({
  time:100+i,open:20+i,close:21+i,high:23+i,low:18+i
 }));
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
  chart:{timeScale:()=>({timeToCoordinate:t=>10*(t-100)})},
  series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1),priceToCoordinate:p=>100-p}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const ask=q=>tasks.run(tasks.planContext(q,env)||tasks.plan(q),env);
 function paint(){
  const ops=[],context={};
  for(const name of ['save','beginPath','moveTo','lineTo','fillRect','stroke','restore'])
   context[name]=(...args)=>ops.push([name,...args]);
  layers.at(-1).paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:500}})});
  return ops.filter(([name])=>['moveTo','lineTo','fillRect'].includes(name));
 }
 return {ask,paint,state,bars,layers,env,cx};
}
test('mixed anchors preview prices and render one fixed path with handles, independently undoable',async()=>{
 const p=chart();
 await p.ask('draw a box around the last 10 candles');
 assert.ok((await p.ask(approve)).ok);
 const box=p.layers[0];
 assert.match((await p.ask(line)).text,/low 10 candles ago at 19 to high 5 candles ago at 29 to close 1 candle ago at 31.*approve drawing/);
 assert.equal(p.layers.length,1);
 p.bars.at(-1).high=99;
 assert.ok((await p.ask(approve)).ok);
 assert.equal(p.layers.length,2);
 assert.equal((await p.ask(line)).ok,false);
 p.bars.push({...p.bars.at(-1),time:112});
 const ops=p.paint();
 assert.deepEqual(ops.filter(([k])=>k!=='fillRect'),[['moveTo',10,81],['lineTo',60,71],['lineTo',100,69]]);
 assert.equal(ops.filter(([k])=>k==='fillRect').length,3);
 p.cx.series.priceToCoordinate=v=>v===29?null:v;
 assert.deepEqual(p.paint(),[]);
 await p.ask('undo Saturn drawing');
 assert.deepEqual(p.layers,[box]);
});
test('recheck interior anchor, bar rollover, expiry and chart identity before attaching',async()=>{
 for(const change of [p=>p.bars[6].high++,p=>p.bars.push({...p.bars.at(-1),time:112}),
  p=>p.bars[6].time=105,p=>p.env.now=()=>31000,p=>p.state.activeChart++]){
  const p=chart();
  assert.ok((await p.ask(line)).ok);
  change(p);
  assert.equal((await p.ask(approve)).ok,false);
  assert.equal(p.layers.length,0);
 }
});
test('only two to five distinct completed candles in order, within loaded history',async()=>{
 const command=offsets=>'plot trendline from '+offsets.map(n=>'open '+n+' candles ago').join(' to ');
 for(const offsets of [[1],[2,2],[1,2],[3,0],[301,1],[6,5,4,3,2,1]])
  assert.equal(tasks.chartDrawingIntent(command(offsets)),null);
 assert.equal(tasks.chartDrawingIntent(line+' then approve drawing'),null);
 const p=chart();
 assert.equal((await p.ask(command([12,1]))).ok,false);
 assert.ok((await p.ask(command([11,1]))).ok);
 assert.ok((await p.ask(command([11,8,7,3,1]))).ok);
 assert.ok((await p.ask(approve)).ok);
 assert.equal(p.paint().filter(([k])=>k==='lineTo').length,4);
});
test('spoken command reaches the chart preview without attaching a layer',async t=>{
 const p=chart();
 const a=await talk35(false,{speechChart:()=>p.state,receipt:p.ask});
 t.after(()=>a.live.dispose());
 assert.match(await a.voice('Draw a trend line from low ten candles ago to high five candles ago to close one candle ago.'),/low 10 candles ago at 19.*approval command on screen/i);
 assert.equal(p.layers.length,0);
});
