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
const edit='move point two to high six candles ago';
async function preview(){
 const p=chart();
 const result=await p.ask(line);
 assert.match(result.text,/high 5 candles ago at 29.*approve drawing/i);
 const queued=tasks.planContext(edit,p.env);
 assert.ok(queued?.length,'Expected a contextual anchor revision');
 return {...p,queued};
}
for(const [event,change] of [
 ['clock expiry',p=>p.env.now=()=>31000],
 ['clock rollback',p=>p.env.now=()=>999],
 ['market switch',p=>p.state.market='nas100'],
 ['timeframe switch',p=>p.state.frame='4h'],
 ['panel switch',p=>p.state.activeChart++],
 ['layout change',p=>p.state.layout=2],
 ['replay',p=>p.cx.replay=()=>true],
 ['chart replacement',p=>p.env.drawingChart=()=>({...p.cx})],
 ['loading',p=>p.state.ready=false],
 ['first point revision',p=>p.bars[1].low--],
 ['last point revision',p=>p.bars[10].close++],
 ['rollover',p=>p.bars.push({...p.bars.at(-1),time:112})]
]){
 for(const phase of ['edit','approval'])test('pending anchor '+phase+' rejects '+event,async()=>{
  const p=await preview();
  if(phase==='approval')assert.ok((await tasks.run(p.queued,p.env)).ok);
  change(p);
  const original=structuredClone(p.bars);
  if(phase==='edit')assert.equal((await tasks.run(p.queued,p.env)).ok,false);
  assert.equal((await p.ask(approve)).ok,false);
  assert.equal(p.layers.length,0);
  assert.deepEqual(p.bars,original);
 });
}
test('an edit cannot erase evidence of a changed original interior point',async()=>{
 const p=await preview();
 p.bars[6].high++;
 assert.equal((await tasks.run(p.queued,p.env)).ok,false);
 assert.equal((await p.ask(approve)).ok,false);
 assert.equal(p.layers.length,0);
});
test('a change at the revised interior point revokes approval',async()=>{
 const p=await preview();
 assert.ok((await tasks.run(p.queued,p.env)).ok);
 p.bars[5].high++;
 assert.equal((await p.ask(approve)).ok,false);
 assert.equal(p.layers.length,0);
});
test('a delayed point edit cannot extend approval beyond the first preview',async()=>{
 const p=await preview();
 p.env.now=()=>30900;
 p.bars.at(-1).high++;
 const changed=await tasks.run(p.queued,p.env);
 assert.match(changed.text,/high 6 candles ago at 28.*approve drawing/i);
 p.env.now=()=>31000;
 assert.equal((await p.ask(approve)).ok,false);
 assert.equal(p.layers.length,0);
});
test('queued edit cannot consume a replacement path or its approval',async()=>{
 const p=await preview();
 const changed=await p.ask(line.replace('high 5','high 4'));
 assert.match(changed.text,/high 4 candles ago at 30.*approve drawing/i);
 assert.equal((await tasks.run(p.queued,p.env)).ok,false);
 assert.equal(p.layers.length,0);
 assert.ok((await p.ask(approve)).ok);
 assert.deepEqual(p.paint().filter(([k])=>k!=='fillRect'),[['moveTo',10,81],['lineTo',70,70],['lineTo',100,69]]);
});
for(const [point,offset] of [['two','ten'],['two','eleven'],['two','one'],['two','zero'],['one','twelve'],['four','three']]){
 test('reject invalid point '+point+' at offset '+offset,async()=>{
  const p=await preview();
  const q='move point '+point+' to high '+offset+' candles ago';
  const plan=tasks.planContext(q,p.env)||tasks.plan(q);
  if(plan?.length)assert.equal((await tasks.run(plan,p.env)).ok,false);
  assert.equal(p.layers.length,0);
 });
}
