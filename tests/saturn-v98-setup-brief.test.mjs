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
test('screenshot typo leads to a plain-language explanation and both next checks',async()=>{
 const p=zonePage();await p.ask(start);
 assert.match((await p.ask('in plain English?')).text,/No qualifying retest.*Demand 5 to 8.*never reached.*Supply 12 to 15.*never reached/);
 assert.match((await p.ask('what should I watch for next?')).text,/low inside.*above 8.*above the candle.*high inside.*below 12.*below the candle/);
 assert.equal(p.layers.length,0);
});
test('a close inside requires another close before a later retest, independently by side',async()=>{
 const p=zonePage();Object.assign(p.bars[58],{low:7,close:8});await p.ask(start);
 assert.match((await p.ask('explain that simply')).text,/did not close back above/);
 assert.match((await p.ask('what would the next candle need to do for demand?')).text,/new close above.*before a later retest/);
 assert.match((await p.ask('what about the next candle for supply?')).text,/high inside.*below 12/);
});
test('explaining a possible setup preserves pending approval and ignores ticks',async()=>{
 const p=zonePage();Object.assign(p.bars[58],{low:7,open:9});await p.ask(start);
 await p.ask('mark that setup');p.bars[59].high=200;
 assert.match((await p.ask('give me the short version')).text,/Possible demand.*rising candle/);
 assert.equal(p.layers.length,0);assert.ok((await p.ask('approve drawing')).ok);assert.equal(p.layers.length,1);
});
test('replaced review, hidden chart and changed candles prevent stale advice',async()=>{
 for(const change of [async p=>p.ask(start),async p=>p.cx.visible=()=>false,async p=>p.bars[58].high++]){
  const p=zonePage();await p.ask(start);
  const steps=tasks.planContext('what should I watch for next?',p.env);
  await change(p);assert.equal((await tasks.run(steps,p.env)).ok,false);
 }
});
test('switching the question to supply retires a pending demand drawing and carries context',async()=>{
 const p=zonePage();Object.assign(p.bars[58],{low:7,open:9});await p.ask(start);
 await p.ask('mark that setup');
 assert.match((await p.ask('what should I watch for next on supply?')).text,/high inside/);
 const answer=await p.ask('in plain English');
 assert.match(answer.text,/No qualifying supply retest.*never reached/);
 assert.doesNotMatch(answer.text,/Possible demand/);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
