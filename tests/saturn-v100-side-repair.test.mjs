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
test('corrects the side without repeating the width question',async()=>{
 const p=zonePage();await p.ask(start);
 assert.match((await p.ask('how wide is supply?')).text,/Supply 12 to 15/);
 assert.match((await p.ask('no, I meant demand')).text,/Demand 5 to 8.*3/);
 assert.match((await p.ask('same question for the other side')).text,/Supply 12 to 15.*3/);
});
test('a misunderstanding requests a side and keeps the next-candle question',async()=>{
 const p=zonePage();await p.ask(start);await p.ask('what about the next candle for demand?');
 assert.match((await p.ask("that's not what I meant")).text,/demand or supply/);
 assert.match((await p.ask('supply')).text,/high inside.*below 12/);
 assert.equal(p.layers.length,0);
});
test('queued side corrections cannot inherit a revised question',async()=>{
 const p=zonePage();await p.ask(start);await p.ask('how wide is demand?');
 const fix=tasks.planContext('actually supply',p.env);
 await p.ask('what would invalidate demand?');
 assert.equal((await tasks.run(fix,p.env)).ok,false);
 assert.match((await p.ask('no, I meant supply')).text,/above 15/);
});
test('a correction retires a pending drawing before the user resolves the question',async()=>{
 const p=zonePage();Object.assign(p.bars[58],{low:7,open:9});
 await p.ask(start);await p.ask('mark that setup');await p.ask('how wide is demand?');
 await p.ask('you misunderstood me');
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
