import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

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
const second='move point two to high six candles ago';
const first='change point 1 to open';
const last='move the last point to 2 bars ago';
async function preview(p,...steps){
 for(const step of [line,...steps]){
  const result=await p.ask(step);
  assert.ok(result.ok,step+' — '+result.text);
  assert.equal(p.layers.length,0);
 }
}
async function points(p,pattern){
 const reply=await p.ask('what are the points');
 assert.ok(reply.ok,reply.text);
 assert.match(reply.text,pattern);
 assert.equal(p.layers.length,0);
}
function path(p){
 const ops=p.paint();
 assert.equal(ops.filter(([k])=>k==='fillRect').length,3);
 return ops.filter(([k])=>k!=='fillRect');
}
test('edit field, candle and both together, then approve exactly the revised path',async()=>{
 const p=chart(),bars=structuredClone(p.bars);
 await preview(p,second,first,last);
 await points(p,/open 10 candles ago at 21.*high 6 candles ago at 28.*close 2 candles ago at 30/i);
 assert.ok((await p.ask('undo that edit')).ok);
 await points(p,/open 10 candles ago at 21.*high 6 candles ago at 28.*close 1 candle ago at 31/i);
 assert.ok((await p.ask('redo that edit')).ok);
 await points(p,/open 10 candles ago at 21.*high 6 candles ago at 28.*close 2 candles ago at 30/i);
 assert.ok((await p.ask(approve)).ok);
 assert.equal(p.layers.length,1);
 assert.deepEqual(path(p),[['moveTo',10,79],['lineTo',50,72],['lineTo',90,70]]);
 assert.ok((await p.ask('undo Saturn drawing')).ok);
 assert.equal(p.layers.length,0);
 assert.deepEqual(p.bars,bars);
});
test('editing after undo discards the old future and retains the new pending path',async()=>{
 const p=chart();
 await preview(p,second,first,'undo that edit',last);
 const redo=await p.ask('redo that edit');
 assert.equal(redo.ok,false,redo.text);
 await points(p,/low 10 candles ago at 19.*high 6 candles ago at 28.*close 2 candles ago at 30/i);
 assert.ok((await p.ask(approve)).ok);
 assert.equal(p.layers.length,1);
 assert.deepEqual(path(p),[['moveTo',10,81],['lineTo',50,72],['lineTo',90,70]]);
});
test('cancelling an edited preview leaves existing chart drawings untouched',async()=>{
 const p=chart();
 await preview(p,first);
 assert.ok((await p.ask(approve)).ok);
 const earlier=p.layers[0],original=path(p);
 for(const step of [line,second,last,'undo that edit','cancel preview']){
  const result=await p.ask(step);
  assert.ok(result.ok,step+' — '+result.text);
  assert.deepEqual(p.layers,[earlier]);
 }
 assert.equal((await p.ask(approve)).ok,false);
 assert.deepEqual(p.layers,[earlier]);
 assert.deepEqual(path(p),original);
});
test('insert chronologically, limit to five, remove, renumber and approve new endpoints',async()=>{
 const p=chart();
 await p.ask(line);
 assert.match((await p.ask('add a point at low eight candles ago')).text,/Point 2 is low 8 candles ago at 21.*Point 3 is high 5/);
 assert.ok((await p.ask('insert point open eleven bars ago')).ok);
 for(const cmd of ['add point close three bars ago','move the first point to high eleven bars ago then approve drawing','move point 2 to low ten bars ago'])
   assert.equal((await p.ask(cmd)).ok,false);
 assert.ok((await p.ask('remove the last point')).ok);
 assert.ok((await p.ask('remove point two')).ok);
 assert.ok((await p.ask('delete the third point')).ok);
 assert.equal((await p.ask('remove point one')).ok,false);
 assert.equal(p.layers.length,0);
 assert.ok((await p.ask(approve)).ok);
 assert.deepEqual(p.paint().filter(([k])=>k!=='fillRect'),[['moveTo',0,80],['lineTo',30,79]]);
});
test('undo and redo several edits, preserve the current preview on delayed input',async()=>{
 const p=chart();
 await p.ask(line);
 const queued=tasks.planContext(first,p.env);
 for(const cmd of [second,last,'undo that edit','undo that edit','redo that edit','redo that edit'])
   assert.ok((await p.ask(cmd)).ok);
 assert.equal((await tasks.run(queued,p.env)).ok,false);
 await points(p,/low 10 candles ago.*high 6 candles ago.*close 2 candles ago/);
});
test('completed price corrections invalidate a preview even if the old selected high is unchanged',async()=>{
 const p=chart();
 await p.ask(line);
 p.bars[6].open--;
 assert.equal((await p.ask(approve)).ok,false);
 assert.equal(p.layers.length,0);
});
