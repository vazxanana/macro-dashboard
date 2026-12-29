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
const scan='Can you show me a trading opportunity on this chart?';
async function review(bar={low:7,open:9,close:10}){
 const p=zonePage();Object.assign(p.bars[58],bar);Object.assign(p.bars[59],{high:99,close:99});
 const result=await p.ask(scan);assert.ok(result.ok,result.text);return p;
}

const hold='did that setup hold?',change='what changed since the setup review?';
function close(p,close,low=close-1,high=close+1){
 const last=p.bars.at(-1);
 Object.assign(last,{open:close,high,low,close});
 p.bars.push({time:last.time+3600,open:10,high:99,low:3,close:99});
}
test('an original trade opportunity question stays local after a new close',async()=>{
 const p=await review();
 assert.match((await p.ask(hold)).text,/No new completed/);
 close(p,5,4,11);p.env.now=()=>3601000;
 assert.match((await p.ask(hold)).text,/Original demand 5 to 8. No close beyond/);
 assert.match((await p.ask(change)).text,/Then demand retest. Now no clear retest.*supply.*demand/);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
test('track first break, recovery and subsequent break using original boundaries',async()=>{
 const p=await review();
 close(p,4);close(p,5);close(p,3);
 const result=await p.ask('what happened after that setup?');
 assert.match(result.text,/3 new completed candles.*10 to 3.*First closing break.*on 4.*First return.*on 5.*Latest close is beyond/);
 assert.doesNotMatch(result.text,/99/);
});
test('supply and no setup are handled separately',async()=>{
 const p=await review({high:13,open:11,close:10});
 close(p,16);assert.match((await p.ask(hold)).text,/Original supply 12 to 15.*First closing break/);
 const other=await review({});close(other,11);
 assert.match((await other.ask(hold)).text,/no clear retest in the original review/);
});
for(const [name,mutate] of Object.entries({
 'panel switch':p=>p.state.activeChart=2,'corrected history':p=>p.bars[24].low--,
 'invalid later candle':p=>p.bars[59].high=0,'duplicate timestamp':p=>p.bars[59].time=p.bars[58].time,
 'hidden panel':p=>p.cx.visible=()=>false,'replay':p=>p.cx.replay=()=>true,
 'expired report':p=>p.env.now=()=>86401000
}))test('reject changed evidence after '+name,async()=>{
 const p=await review();close(p,8);mutate(p);
 assert.equal((await p.ask(change)).ok,false);
 assert.equal(p.layers.length,0);
});
test('a late comparison cannot overwrite a new setup',async()=>{
 const p=await review(),late=tasks.planContext(change,p.env);
 await p.ask(scan);
 assert.equal((await tasks.run(late,p.env)).ok,false);
 assert.match((await p.ask(hold)).text,/No new completed/);
});
test('inspect a demand break and follow later recovery without moving the chart',async()=>{
 const p=await review();
 for(const x of [5,4,3,5,7,4])close(p,x);
 for(const [q,re] of [
 ['how many times did it break',/2 closing breaks across 6/],
 ['show first wick probe',/wick crossed.*close 5/],
 ['show next break',/break 1.*close 4/],
 ['why did that count',/First close below/],
 ['how long did it take to recover',/2 candles later at 5/],
 ['what happened next',/close 4 to 3/],
 ['after three candles',/close 4 to 7.*High 8, low 2/],
 ['show next break',/break 2/],
 ['how long until it recovered',/No return in the next 0/],
 ['show previous recovery',/return 1.*close 5/]
 ])assert.match((await p.ask(q)).text,re,q);
 assert.deepEqual(p.layers,[]);
});
test('supply probe and correction follow completed evidence only',async()=>{
 const p=await review({high:13,open:11,close:10});
 close(p,15);close(p,16);close(p,14);
 assert.match((await p.ask('when did it break')).text,/supply edge 15.*above.*close 16/);
 assert.match((await p.ask('did it recover')).text,/return 1.*close 14/);
 assert.match((await p.ask('after 2 candles')).text,/Only 0 later/);
 p.bars[60].high=19;
 assert.match((await p.ask('what happened next')).text,/Earlier prices changed/);
 assert.match((await p.ask('show first break')).text,/high 19/);
});
test('a late follow-up cannot change the event and a missing event preserves it',async()=>{
 const p=await review();close(p,4);close(p,5);
 await p.ask('show first break');
 const delayed=tasks.planContext('show next return',p.env);
 assert.match((await p.ask('show first return')).text,/return 1/);
 assert.equal((await tasks.run(delayed,p.env)).ok,false);
 assert.match((await p.ask('show next return')).text,/No matching return/);
 assert.match((await p.ask('show that candle')).text,/return 1/);
 assert.equal(tasks.setupReviewTurn('show next break then approve drawing',p.env),null);
});
