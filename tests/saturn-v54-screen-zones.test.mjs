import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const both='Mark supply and demand zones on the visible candles';
const supply='Draw the visible supply zone';
const demand='Could you show me demand on my screen?';
function zoneScreen(){
 const bars=Array.from({length:24},(_,i)=>({time:1700000000+i*3600,open:10,close:10,high:11,low:9,
  ...({6:{open:12,close:11,high:15,low:10},8:{close:9},9:{open:8,close:9,high:10,low:5},11:{close:11},
  16:{open:10,close:16,high:17},19:{open:10,close:4,low:3}})[i]}));
 const range={from:bars[4].time,to:bars[14].time},layers=[],ops=[];
 const cx={market:()=>'xau',interval:()=>'1h',TZ:0,replay:()=>false,bars:()=>bars,
  chart:{timeScale:()=>({getVisibleRange:()=>({...range}),timeToCoordinate:t=>(t-bars[0].time)/3600})},
  series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1),priceToCoordinate:p=>100-p}};
 const env={drawingChart:()=>cx,chartState:()=>({market:'xau',frame:'1h',ready:true,activeChart:1,layout:1}),now:()=>1000};
 const ask=q=>tasks.run(tasks.planContext(q,env)||tasks.plan(q),env);
 const context={};for(const k of ['save','beginPath','rect','stroke','fillRect','restore'])context[k]=(...a)=>ops.push([k,...a]);
 const paint=()=>layers.at(-1).paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:500}})});
 return {ask,range,layers,ops,bars,paint,cx};
}
const upper=['rect',6,85,494,3],lower=['rect',9,92,491,3];
for(const [q,expected] of [[supply,[upper]],[demand,[lower]],[both,[upper,lower]]]){
 test(q+' ignores later offscreen breaks',async()=>{
  const p=zoneScreen();
  const preview=await p.ask(q);assert.ok(preview.ok,preview.text);
  assert.equal(p.layers.length,0);
  const done=await p.ask('approve drawing');assert.ok(done.ok,done.text);
  p.paint();assert.deepEqual(p.ops.filter(a=>a[0]==='rect'),expected);
  await p.ask('undo Saturn drawing');assert.equal(p.layers.length,0);
 });
}
test('Pan, revised visible edge and hidden panel invalidate preview',async()=>{
 for(const change of [p=>p.range.to=p.bars[15].time,p=>p.bars[6].high++,p=>p.cx.visible=()=>false]){
  const p=zoneScreen();assert.ok((await p.ask(both)).ok);change(p);
  assert.equal((await p.ask('approve drawing')).ok,false);
  assert.equal(p.layers.length,0);
 }
});
test('Pivots need visible neighbors and a completed confirmation',async()=>{
 const p=zoneScreen();p.range.from=p.bars[5].time;
 assert.equal((await p.ask(supply)).ok,false);
 p.bars.splice(12);p.range.from=p.bars[0].time;p.range.to=p.bars[11].time;
 assert.equal((await p.ask(demand)).ok,false);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
test('No partial matching of instructions, filters or ambiguous requests',()=>{
 for(const q of [both+' and approve it','Draw visible supply and supply','Mark supply or demand on my screen','Mark visible zones','Mark visible demand except broken zones','Do not draw visible supply zones'])
  assert.equal(tasks.chartDrawingIntent(q),null,q);
});
