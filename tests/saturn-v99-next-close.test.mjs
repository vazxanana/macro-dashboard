import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
function drawingPage(){
 const state={market:'xau',frame:'1h',ready:true,activeChart:1,layout:1},layers=[],ops=[];
 const bars=[1,1,5,1,1,7,1,1,4,1,1,9].map((n,i)=>({time:1700000000+3600*i,open:20,close:20,high:20+n,low:20-n}));
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
 chart:{timeScale:()=>({timeToCoordinate:t=>(t-1700000000)/3600})},
 series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1),priceToCoordinate:p=>100-p}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const ask=q=>tasks.run(tasks.planContext(q,env)||tasks.plan(q),env);
 const context={};for(const k of ['save','beginPath','moveTo','lineTo','rect','fillRect','stroke','restore','fillText'])context[k]=(...a)=>ops.push([k,...a]);
 const paint=()=>layers.at(-1).paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:500}})});
 return {ask,paint,ops,state,cx,bars,layers,env};
}
function zonePage(){
 const p=drawingPage();p.bars.splice(0,12,...Array.from({length:60},(_,i)=>({time:1700000000+i*3600,open:10,close:10,high:11,low:9,
 ...({52:{open:12,close:11,high:15,low:10},54:{close:9},55:{open:8,close:9,high:10,low:5},57:{close:11}})[i]})));return p;
}
const start='show a trade oppurtunity';
function finish(p,bar={}){
 const last=p.bars.at(-1);
 Object.assign(last,bar);
 p.bars.push({time:last.time+3600,open:10,low:9,close:10,high:11});
}
test('the actual next bar is checked against both original zones, with no later substitution',async()=>{
 const p=zonePage();await p.ask(start);
 assert.match((await p.ask('did the next candle meet those checks?')).text,/still forming/);
 finish(p,{open:9,low:7});finish(p,{open:11,high:13});
 const r=await p.ask('did the next candle qualify for both sides?');
 assert.match(r.text,/Met the checks.*Demand 5 to 8.*Did not qualify.*Supply 12 to 15.*Later candles were excluded/);
 assert.equal(p.layers.length,0);
});
test('earlier side discussion remains scoped after the close',async()=>{
 const p=zonePage();await p.ask(start);await p.ask('what about the next candle for supply?');
 finish(p,{open:11,high:13});
 const r=await p.ask('did the next candle confirm it?');
 assert.match(r.text,/Met the checks.*Supply/);assert.doesNotMatch(r.text,/Demand/);
 assert.match((await p.ask('how did the next bar do for demand?')).text,/Did not qualify.*Demand/);
});
test('missing original bar, changed history, panel or excessive delay blocks the check',async()=>{
 for(const change of [p=>p.bars.splice(59,1),p=>p.bars[53].low--,p=>p.state.activeChart++,p=>p.env.now=()=>86401000]){
  const p=zonePage();await p.ask(start);finish(p);finish(p);change(p);
  assert.equal((await p.ask('did the next candle qualify?')).ok,false);
 }
});
test('a close through the original zone is identified without any chart action',async()=>{
 const p=zonePage();await p.ask(start);finish(p,{low:4,close:4});
 assert.match((await p.ask('how did the next candle close for demand?')).text,/Invalidated by a close at 4 below 5/);
 assert.equal(p.layers.length,0);
});
